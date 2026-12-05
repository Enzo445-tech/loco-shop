// Connexion à l'API SumUp (paiements en ligne)
const API = 'https://api.sumup.com';

export class SumUpError extends Error {
  constructor(message, status, body) {
    super(message);
    this.status = status;
    this.body = body;
  }
}

export const isConfigured = (env) => Boolean(env.SUMUP_API_KEY);
// Mode test : réglage « payment_test_mode » = 1 (compte sandbox SumUp)
export const isTestMode = (settings) => settings?.payment_test_mode === '1';

async function call(env, method, path, body) {
  if (!env.SUMUP_API_KEY) throw new SumUpError('SumUp API key is missing', 0);
  // SUMUP_API_BASE (facultatif) : faux SumUp local pour les tests
  const res = await fetch((env.SUMUP_API_BASE || API) + path, {
    method,
    headers: {
      authorization: `Bearer ${env.SUMUP_API_KEY}`,
      'content-type': 'application/json',
      accept: 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    const msg = (data && (data.message || data.error_message || data.detail || data.title)) || `HTTP ${res.status}`;
    throw new SumUpError(`SumUp: ${msg}`, res.status, data);
  }
  return data;
}

// Code marchand : lu une fois via l'API puis gardé dans les réglages
export async function getMerchantCode(env) {
  const saved = await env.DB.prepare("SELECT value FROM settings WHERE key = 'sumup_merchant_code'").first();
  if (saved?.value) return saved.value;
  let code = null;
  try {
    const me = await call(env, 'GET', '/v0.1/me');
    code = me?.merchant_profile?.merchant_code || me?.merchant_code || null;
  } catch (e) {
    if (e.status === 401) throw e;
  }
  if (!code) {
    const m = await call(env, 'GET', '/v0.1/memberships');
    const merchant = (m?.items || []).find((i) => i.type === 'merchant' && i.status !== 'disabled') || (m?.items || [])[0];
    code = merchant?.resource?.id || merchant?.resource_id || null;
  }
  if (!code) throw new SumUpError('Could not find the SumUp merchant code', 0);
  await env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('sumup_merchant_code', ?)").bind(code).run();
  return code;
}

export async function createCheckout(env, { reference, amountCents, currency, description, returnUrl, redirectUrl }) {
  const merchant_code = await getMerchantCode(env);
  return call(env, 'POST', '/v0.1/checkouts', {
    checkout_reference: reference,
    amount: Math.round(amountCents) / 100,
    currency,
    merchant_code,
    description,
    return_url: returnUrl,
    redirect_url: redirectUrl,
  });
}

export const getCheckout = (env, id) => call(env, 'GET', `/v0.1/checkouts/${encodeURIComponent(id)}`);

// Remboursement total (amountCents absent) ou partiel
export async function refundTransaction(env, transactionId, amountCents) {
  const merchant = await getMerchantCode(env);
  return call(env, 'POST', `/v1.0/merchants/${encodeURIComponent(merchant)}/payments/${encodeURIComponent(transactionId)}/refunds`,
    amountCents ? { amount: Math.round(amountCents) } : undefined);
}
