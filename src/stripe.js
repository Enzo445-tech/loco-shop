// Connexion à l'API Stripe (paiements en ligne : carte bancaire, Apple Pay, Google Pay, Link…)
//
// Secrets Cloudflare (saisis par la propriétaire, jamais dans le code) :
// - STRIPE_SECRET_KEY       : clé secrète (sk_test_… en test, sk_live_… en vrai)
// - STRIPE_PUBLISHABLE_KEY  : clé publique (pk_test_… / pk_live_…), envoyée au navigateur
// - STRIPE_WEBHOOK_SECRET   : secret de signature du webhook (whsec_…)
// STRIPE_API_BASE (facultatif) : faux Stripe local pour les tests.
//
// Fonctionnement : le serveur crée un « PaymentIntent » (montant recalculé en base), le navigateur affiche
// le formulaire de Stripe (Payment Element) avec le « client secret », puis le serveur revérifie toujours
// le paiement auprès de Stripe avant de valider une commande (jamais sur la seule parole du navigateur).
const API = 'https://api.stripe.com/v1';

export class StripeError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const isConfigured = (env) => Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PUBLISHABLE_KEY);
// Mode test de la boutique : réglage « payment_test_mode » = 1 (commandes marquées « test »)
export const isTestMode = (settings) => settings?.payment_test_mode === '1';
// Type de clé en place : 'test', 'live' ou '' (absente)
export const keyMode = (env) => {
  const k = String(env.STRIPE_SECRET_KEY || '');
  return k.startsWith('sk_live_') || k.startsWith('rk_live_') ? 'live' : k ? 'test' : '';
};
export const publishableKey = (env) => String(env.STRIPE_PUBLISHABLE_KEY || '');

// Paramètres au format attendu par Stripe : a[b][c]=… (formulaire urlencoded)
function encode(params, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(params || {})) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') encode(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function call(env, method, path, params, { idempotencyKey } = {}) {
  if (!env.STRIPE_SECRET_KEY) throw new StripeError('Stripe secret key is missing', 0);
  const headers = { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, accept: 'application/json' };
  let url = (env.STRIPE_API_BASE || API) + path;
  let body;
  if (method === 'GET') {
    const q = encode(params).toString();
    if (q) url += `?${q}`;
  } else {
    headers['content-type'] = 'application/x-www-form-urlencoded';
    body = encode(params).toString();
    if (idempotencyKey) headers['idempotency-key'] = idempotencyKey;
  }
  const res = await fetch(url, { method, headers, body });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && data.error && (data.error.message || data.error.code)) || `HTTP ${res.status}`;
    throw new StripeError(`Stripe: ${msg}`, res.status, data);
  }
  return data;
}

// Moyens de paiement jamais proposés (en plus de ce qui est coupé dans le tableau de bord Stripe)
// Liste donnée par Stripe (décembre 2026) : tout sauf « card ». Link se coupe dans le tableau de bord (et wallets.link dans pay.js).
export const EXCLUDED = [
  'acss_debit', 'affirm', 'afterpay_clearpay', 'alipay', 'alma', 'amazon_pay', 'au_becs_debit', 'bacs_debit',
  'bancontact', 'billie', 'bizum', 'blik', 'boleto', 'cashapp', 'crypto', 'customer_balance', 'eps', 'fpx', 'giropay',
  'grabpay', 'ideal', 'kakao_pay', 'klarna', 'konbini', 'kr_card', 'mb_way', 'mobilepay', 'multibanco', 'naver_pay',
  'nz_bank_account', 'oxxo', 'p24', 'pay_by_bank', 'payco', 'paynow', 'paypal', 'paypay', 'payto', 'pix', 'promptpay',
  'revolut_pay', 'samsung_pay', 'satispay', 'scalapay', 'sepa_debit', 'sequra', 'sofort', 'sunbit', 'swish', 'twint',
  'upi', 'us_bank_account', 'wechat_pay', 'wero', 'zip',
];

// Paiement à faire (montant en centimes, euros). metadata : { kind: 'order' | 'gift', id }
// Seulement la carte bancaire (choix de la propriétaire) : Apple Pay et Google Pay en font partie ;
// Klarna, Amazon Pay, Bancontact, Link… ne sont jamais proposés, même s'ils sont activés dans le tableau de bord Stripe.
export function createPayment(env, { amountCents, description, metadata, idempotencyKey }) {
  return call(env, 'POST', '/payment_intents', {
    amount: Math.round(amountCents),
    currency: 'eur',
    automatic_payment_methods: { enabled: true },
    excluded_payment_method_types: EXCLUDED,
    description,
    metadata,
  }, { idempotencyKey });
}

export const getPayment = (env, id) => call(env, 'GET', `/payment_intents/${encodeURIComponent(id)}`);

// État d'un paiement vu par la boutique : 'paid' (montant exact reçu), 'failed' (annulé) ou 'pending'
export function paymentState(pi, { amountCents, kind, id }) {
  if (!pi || pi.object !== 'payment_intent') return 'pending';
  if (pi.metadata?.kind !== kind || String(pi.metadata?.id) !== String(id)) {
    console.error('stripe: payment does not match', pi.id, kind, id);
    return 'pending';
  }
  if (pi.status === 'canceled') return 'failed';
  if (pi.status !== 'succeeded') return 'pending';
  if (pi.currency !== 'eur' || Number(pi.amount_received) !== Number(amountCents)) {
    console.error('stripe: amount mismatch', pi.id, pi.amount_received, amountCents);
    return 'pending';
  }
  return 'paid';
}

// Remboursement total (amountCents absent) ou partiel
export const refundPayment = (env, intentId, amountCents, idempotencyKey) => call(env, 'POST', '/refunds', {
  payment_intent: intentId,
  ...(amountCents ? { amount: Math.round(amountCents) } : {}),
}, { idempotencyKey });

// Petit test de la clé (Santé de la boutique) : lit le solde du compte
export const checkKey = (env) => call(env, 'GET', '/balance');

// ---------- Webhook : vérification de la signature (en-tête Stripe-Signature) ----------
const enc = new TextEncoder();
const toHex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// Renvoie l'événement si la signature est bonne et récente (5 minutes), sinon null
export async function readWebhook(env, rawBody, header, now = Date.now()) {
  const secret = env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !header) return null;
  const parts = String(header).split(',').map((p) => p.trim().split('='));
  const t = Number(parts.find(([k]) => k === 't')?.[1]);
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v || '');
  if (!Number.isFinite(t) || !sigs.length || Math.abs(now / 1000 - t) > 300) return null;
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const expected = toHex(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${rawBody}`)));
  if (!sigs.some((s) => safeEqual(s, expected))) return null;
  try { return JSON.parse(rawBody); } catch { return null; }
}

