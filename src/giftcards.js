// Cartes cadeaux LOCO Clothings
// - Achat sur /gift-card : 25 / 50 / 100 € (un design par montant), payé avec SumUp, envoyé au destinataire le jour choisi.
// - Le destinataire ouvre /gift/<jeton> : la carte se retourne et montre le code.
// - Le code se tape au paiement (même champ que les codes promo). Utilisable en plusieurs fois, valable 12 mois par défaut.
//
// Sécurité :
// - code de 12 caractères tirés au hasard (31 signes sans 0/O/1/I/L) : environ 7,9 × 10^17 possibilités ;
// - jamais stocké en clair : empreinte SHA-256 pour le retrouver, copie chiffrée (AES-GCM) pour l'afficher au destinataire ;
//   la clé de chiffrement est dans app_keys (jamais sauvegardée ni affichée) ;
// - 10 mauvais codes par heure et par adresse IP, en plus des limites de requêtes ;
// - le solde se retire en une seule requête (« seulement si le solde suffit ») : deux paiements en même temps
//   ne peuvent jamais dépenser deux fois le même argent.
import { createCheckout, getCheckout, isConfigured, isTestMode, refundTransaction } from './sumup.js';
import { notify, siteUrl } from './email.js';
import { getSettings } from './db.js';

export const AMOUNTS = [2500, 5000, 10000];
export const MIN_SUMUP = 100; // SumUp n'accepte pas moins de 1 €
// Design selon le montant : contour (petits), plein (moyens), noir sur noir (gros)
export const tierOf = (cents) => (cents >= 10000 ? 'black' : cents >= 5000 ? 'solid' : 'outline');
export const giftSettings = (s = {}) => ({
  on: s.gift_cards_on === '1',
  months: [6, 12, 24, 36].includes(Number(s.gift_validity_months)) ? Number(s.gift_validity_months) : 12,
  // Où la carte apparaît comme un article : boutique (tous les produits), menu Shop, catégories choisies
  in_all: s.gift_in_all !== '0',
  in_menu: s.gift_in_menu !== '0',
  cats: (() => { try { const a = JSON.parse(s.gift_in_categories || '[]'); return Array.isArray(a) ? a.filter((x) => typeof x === 'string').slice(0, 50) : []; } catch { return []; } })(),
});

const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const eur = (c) => `€${((c || 0) / 100).toFixed(2)}`;
const eurFr = (c) => `${((c || 0) / 100).toFixed(2).replace('.', ',')} €`;
const orderNo = (id) => `#${99 + Number(id)}`;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ---------- Codes ----------
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // 31 signes faciles à recopier
const CODE_LEN = 12;
export function newCode() {
  let out = '';
  while (out.length < CODE_LEN) {
    for (const b of crypto.getRandomValues(new Uint8Array(24))) {
      if (b < 248 && out.length < CODE_LEN) out += ALPHABET[b % 31]; // pas de biais (248 = 8 × 31)
    }
  }
  return out;
}
// « loco-7k2m 9qxp-a3fd » → « 7K2M9QXPA3FD »
export const normCode = (v) => {
  const s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.startsWith('LOCO') && s.length === CODE_LEN + 4 ? s.slice(4) : s;
};
export const isGiftCode = (v) => new RegExp(`^[${ALPHABET}]{${CODE_LEN}}$`).test(normCode(v));
export const formatCode = (c) => `LOCO-${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8, 12)}`;

const sha256 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const hashCode = (c) => sha256(`loco-gift:${normCode(c)}`);

const b64 = (u8) => btoa(String.fromCharCode(...u8));
const unb64 = (s) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0));
async function giftKey(db) {
  let row = await db.prepare("SELECT value FROM app_keys WHERE key = 'gift'").first();
  if (!row) {
    await db.prepare("INSERT OR IGNORE INTO app_keys (key, value) VALUES ('gift', ?)").bind(b64(crypto.getRandomValues(new Uint8Array(32)))).run();
    row = await db.prepare("SELECT value FROM app_keys WHERE key = 'gift'").first();
  }
  return crypto.subtle.importKey('raw', unb64(row.value), 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encryptCode(db, code) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await giftKey(db), new TextEncoder().encode(code)));
  return `${b64(iv)}.${b64(ct)}`;
}
// Code lisible de la carte (null si la clé a été perdue, par ex. base restaurée ailleurs)
export async function cardCode(db, card) {
  if (!card?.code_enc) return null;
  try {
    const [iv, ct] = card.code_enc.split('.');
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await giftKey(db), unb64(ct));
    return formatCode(new TextDecoder().decode(plain));
  } catch { return null; }
}

async function event(db, cardId, kind, { orderId = null, amount = 0, balance = null, detail = '' } = {}) {
  await db.prepare('INSERT INTO gift_card_events (card_id, order_id, kind, amount_cents, balance_after, detail) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(cardId, orderId, kind, amount, balance, detail).run();
}
const balanceOf = async (db, id) => (await db.prepare('SELECT balance_cents FROM gift_cards WHERE id = ?').bind(id).first())?.balance_cents ?? null;

// Active une carte : crée son code, sa date de fin et son moment d'envoi
async function activate(db, card, { months, paidAt = null, txId = null }) {
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    try {
      const res = await db.prepare(`UPDATE gift_cards SET status = 'active', code_hash = ?, code_enc = ?, last4 = ?, balance_cents = amount_cents,
          paid_at = coalesce(?, paid_at), sumup_transaction_id = coalesce(?, sumup_transaction_id),
          expires_at = datetime('now', ?), send_at = ?, updated_at = datetime('now')
        WHERE id = ? AND status = 'pending'`)
        .bind(await hashCode(code), await encryptCode(db, code), code.slice(-4), paidAt, txId, `+${months} months`, card.send_status === 'none' ? null : sendMoment(card.send_on), card.id).run();
      return res.meta.changes === 1;
    } catch (e) {
      if (!String(e.message || e).includes('UNIQUE')) throw e; // même code tiré deux fois (quasi impossible) : on recommence
    }
  }
  throw new Error('gift code');
}

// ---------- Dates d'envoi (heure de Paris) ----------
export const parisDate = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
// « 2026-12-25 » à 8 h à Paris → date UTC (SQL)
function parisMorning(day) {
  const guess = new Date(`${day}T08:00:00Z`);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23' }).formatToParts(guess).map((x) => [x.type, x.value]));
  const shift = (Number(p.hour) - 8) * 3600e3; // 1 h l'hiver, 2 h l'été
  return new Date(guess.getTime() - shift).toISOString().slice(0, 19).replace('T', ' ');
}
// Aujourd'hui (ou sans date) : tout de suite ; plus tard : le matin du jour choisi
export const sendMoment = (day) => (!day || day <= parisDate() ? nowSql() : parisMorning(day));
export const cleanDay = (v) => {
  const d = String(v || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || Number.isNaN(Date.parse(`${d}T12:00:00Z`))) return null;
  const today = parisDate();
  const max = parisDate(new Date(Date.now() + 365 * 864e5));
  return d < today ? today : d > max ? null : d;
};
export const dayText = (day, fr = false) => (day ? new Date(`${day}T12:00:00Z`).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '');

// ---------- Recherche d'une carte au paiement ----------
export class GiftError extends Error {}
const TOO_MANY = 'Too many attempts. Please try again in an hour.';
const NOT_VALID = 'This gift card code is not valid.';

export async function findCard(env, code, ip = 'local') {
  const db = env.DB;
  const hit = await db.prepare("SELECT count(*) n FROM gift_attempts WHERE ip = ? AND at > datetime('now', '-1 hour')").bind(ip).first();
  if ((hit?.n || 0) >= 10) throw new GiftError(TOO_MANY);
  const card = isGiftCode(code) ? await db.prepare('SELECT * FROM gift_cards WHERE code_hash = ?').bind(await hashCode(code)).first() : null;
  const s = await getSettings(db);
  if (!card || (card.test && !isTestMode(s))) {
    await db.prepare('INSERT INTO gift_attempts (ip) VALUES (?)').bind(ip).run();
    throw new GiftError(NOT_VALID);
  }
  // Montant réservé par un paiement commencé puis abandonné (retour en arrière) : il reviendra sur la carte au prochain essai
  const held = await db.prepare(`SELECT coalesce(sum(gift_cents), 0) n FROM orders WHERE gift_card_id = ? AND gift_hold = 1 AND status = 'pending'
    AND sumup_checkout_id IS NOT NULL AND updated_at < datetime('now', '-10 seconds')`).bind(card.id).first();
  card.balance_cents += held?.n || 0;
  if (card.status !== 'active') throw new GiftError('This gift card is no longer active. Please contact us.');
  if (card.expires_at && card.expires_at <= nowSql()) throw new GiftError('This gift card has expired.');
  if (card.balance_cents <= 0) throw new GiftError('This gift card has no balance left.');
  return card;
}

// Montant pris sur la carte : tout le total si possible, sinon le solde.
// Ce qui reste à payer par carte bancaire vaut 0 ou au moins 1 € (minimum de SumUp).
export function giftAmount(balance, total) {
  let use = Math.min(balance, total);
  if (total - use > 0 && total - use < MIN_SUMUP) use = total - MIN_SUMUP;
  return Math.max(0, use);
}

// ---------- Utilisation sur une commande ----------
// Retire le montant du solde (une seule fois, seulement s'il suffit)
export async function holdForOrder(db, card, orderId, amount) {
  // Paiements commencés puis abandonnés avec cette carte : leur montant revient d'abord sur la carte
  // (seulement ceux arrivés jusqu'au formulaire de carte bancaire il y a plus de 10 secondes : jamais un paiement en train de démarrer)
  const { results: old } = await db.prepare(`SELECT id FROM orders WHERE gift_card_id = ? AND gift_hold = 1 AND status = 'pending' AND id != ?
    AND sumup_checkout_id IS NOT NULL AND updated_at < datetime('now', '-10 seconds')`).bind(card.id, orderId).all();
  for (const o of old) await releaseOrder(db, o.id, 'paiement abandonné');
  const res = await db.prepare(`UPDATE gift_cards SET balance_cents = balance_cents - ?, updated_at = datetime('now')
    WHERE id = ? AND status = 'active' AND balance_cents >= ? AND (expires_at IS NULL OR expires_at > datetime('now'))`).bind(amount, card.id, amount).run();
  if (res.meta.changes !== 1) return false;
  const marked = await db.prepare('UPDATE orders SET gift_hold = 1 WHERE id = ? AND gift_hold = 0').bind(orderId).run();
  if (marked.meta.changes !== 1) { // déjà retiré (double appel) : on rend
    await db.prepare('UPDATE gift_cards SET balance_cents = balance_cents + ? WHERE id = ?').bind(amount, card.id).run();
    return true;
  }
  await event(db, card.id, 'use', { orderId, amount: -amount, balance: await balanceOf(db, card.id), detail: `Commande ${orderNo(orderId)}` });
  return true;
}

// Rend le montant à la carte (commande jamais payée)
export async function releaseOrder(db, orderId, why = '') {
  const o = await db.prepare("SELECT id, gift_card_id, gift_cents FROM orders WHERE id = ? AND gift_hold = 1 AND status = 'pending'").bind(orderId).first();
  if (!o) return false;
  const res = await db.prepare("UPDATE orders SET gift_hold = 0 WHERE id = ? AND gift_hold = 1 AND status = 'pending'").bind(o.id).run();
  if (res.meta.changes !== 1) return false;
  await db.prepare("UPDATE gift_cards SET balance_cents = balance_cents + ?, updated_at = datetime('now') WHERE id = ?").bind(o.gift_cents, o.gift_card_id).run();
  await event(db, o.gift_card_id, 'release', { orderId: o.id, amount: o.gift_cents, balance: await balanceOf(db, o.gift_card_id), detail: `Commande ${orderNo(o.id)} non payée${why ? ` (${why})` : ''}` });
  return true;
}

// Paiements commencés il y a plus de 2 h et jamais terminés : l'argent revient sur la carte
export async function releaseStale(env) {
  const { results } = await env.DB.prepare("SELECT id FROM orders WHERE gift_hold = 1 AND status = 'pending' AND created_at < datetime('now', '-2 hours') LIMIT 50").all();
  for (const o of results) await releaseOrder(env.DB, o.id, 'délai dépassé');
}

// Paiement validé alors que le montant était revenu sur la carte (paiement très tardif) : on le retire à nouveau
export async function ensureHold(db, stale) {
  const order = await db.prepare('SELECT id, gift_card_id, gift_cents, gift_hold FROM orders WHERE id = ?').bind(stale.id).first();
  if (!order || !order.gift_card_id || !order.gift_cents || order.gift_hold) return true;
  const card = await db.prepare('SELECT * FROM gift_cards WHERE id = ?').bind(order.gift_card_id).first();
  const ok = card ? await holdForOrder(db, card, order.id, order.gift_cents) : false;
  if (!ok) {
    await db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)').bind(order.id, 'note',
      `Attention : le solde de la carte cadeau •••• ${card?.last4 || '?'} ne suffisait plus pour retirer ${eurFr(order.gift_cents)}. Vérifie la carte dans le menu Cartes cadeaux.`).run();
  }
  return ok;
}

// Remboursement d'une commande : la part payée avec la carte revient sur la carte
export async function creditOrder(db, order, amount, detail) {
  if (!order.gift_card_id || amount <= 0) return;
  await db.batch([
    db.prepare("UPDATE gift_cards SET balance_cents = balance_cents + ?, updated_at = datetime('now') WHERE id = ?").bind(amount, order.gift_card_id),
    db.prepare('UPDATE orders SET gift_refunded_cents = gift_refunded_cents + ? WHERE id = ?').bind(amount, order.id),
  ]);
  await event(db, order.gift_card_id, 'refund', { orderId: order.id, amount, balance: await balanceOf(db, order.gift_card_id), detail });
}

// ---------- Achat d'une carte sur le site ----------
export async function startGiftPurchase(env, settings, origin, body) {
  const g = giftSettings(settings);
  if (!g.on) throw new GiftError('Gift cards are not available right now.');
  if (!isConfigured(env)) throw new GiftError('Online payment is not available right now. Please try again later.');
  const amount = Number(body?.amount);
  if (!AMOUNTS.includes(amount)) throw new GiftError('Please choose an amount.');
  const f = {
    to_name: clean(body?.to_name, 60), to_email: clean(body?.to_email, 200).toLowerCase(),
    buyer_name: clean(body?.buyer_name, 60), buyer_email: clean(body?.buyer_email, 200).toLowerCase(),
    message: String(body?.message ?? '').replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, 300),
  };
  if (!f.to_name || !f.buyer_name) throw new GiftError('Please fill in all required fields.');
  if (!EMAIL.test(f.to_email)) throw new GiftError('Please enter a valid email address for the recipient.');
  if (!EMAIL.test(f.buyer_email)) throw new GiftError('Please enter a valid email address.');
  const day = cleanDay(body?.send_on || parisDate());
  if (!day) throw new GiftError('Please choose a sending date within the next 12 months.');
  if (!body?.terms) throw new GiftError('Please accept the Terms and Conditions.');
  const token = hex(16);
  const test = isTestMode(settings) ? 1 : 0;
  const ins = await env.DB.prepare(`INSERT INTO gift_cards (token, reveal_token, amount_cents, source, test, buyer_name, buyer_email, to_name, to_email, message, send_on)
    VALUES (?, ?, ?, 'web', ?, ?, ?, ?, ?, ?, ?)`).bind(token, hex(16), amount, test, f.buyer_name, f.buyer_email, f.to_name, f.to_email, f.message, day).run();
  const id = ins.meta.last_row_id;
  const co = await createCheckout(env, {
    reference: `GIFT-${id}-${Date.now().toString(36)}`, amountCents: amount, currency: 'EUR',
    description: `LOCO Clothings gift card ${eur(amount)}`,
    returnUrl: `${origin}/api/sumup/webhook`, redirectUrl: `${origin}/gift-card/order/${token}`,
  });
  await env.DB.prepare("UPDATE gift_cards SET sumup_checkout_id = ?, updated_at = datetime('now') WHERE id = ?").bind(co.id, id).run();
  return { token, checkoutId: co.id, totalCents: amount, email: f.buyer_email, test: Boolean(test) };
}

// Vérifie le paiement auprès de SumUp puis active la carte (une seule fois)
export async function verifyGiftPayment(env, card) {
  if (!card) return null;
  if (card.status !== 'pending') return card.status === 'active' || card.status === 'disabled' ? 'paid' : card.status;
  if (!card.sumup_checkout_id) return 'pending';
  const co = await getCheckout(env, card.sumup_checkout_id);
  if (co.status !== 'PAID') return co.status === 'FAILED' || co.status === 'EXPIRED' ? 'failed' : 'pending';
  const tx = (co.transactions || []).find((t) => t.status === 'SUCCESSFUL') || (co.transactions || [])[0] || {};
  const s = await getSettings(env.DB);
  if (await activate(env.DB, card, { months: giftSettings(s).months, paidAt: nowSql(), txId: tx.id || null })) {
    await event(env.DB, card.id, 'purchase', { amount: card.amount_cents, balance: card.amount_cents, detail: `Achetée par ${card.buyer_name} (${card.buyer_email})` });
    const fresh = await env.DB.prepare('SELECT * FROM gift_cards WHERE id = ?').bind(card.id).first();
    await notify(env, 'gift_purchased', giftVars(s, fresh), { to: fresh.buyer_email, toName: fresh.buyer_name, settings: s });
    await notify(env, 'admin_gift_sold', giftVars(s, fresh, true), { settings: s });
    await processGiftCards(env, fresh.id);
  }
  return 'paid';
}

// Carte créée à la main dans l'admin (concours, geste commercial…)
export async function createManualCard(env, { amount, to_name, to_email, message, send_on, note, test, send }) {
  const db = env.DB;
  const s = await getSettings(db);
  const token = hex(16);
  const ins = await db.prepare(`INSERT INTO gift_cards (token, reveal_token, amount_cents, source, test, buyer_name, to_name, to_email, message, send_on, note, send_status)
    VALUES (?, ?, ?, 'manual', ?, ?, ?, ?, ?, ?, ?, ?)`).bind(token, hex(16), amount, test ? 1 : 0, s.site_title?.replace(/®/g, '').trim() || 'LOCO Clothings',
    to_name, to_email, message, send ? send_on : null, note, send ? '' : 'none').run();
  const card = await db.prepare('SELECT * FROM gift_cards WHERE id = ?').bind(ins.meta.last_row_id).first();
  await activate(db, card, { months: giftSettings(s).months });
  await event(db, card.id, 'create', { amount, balance: amount, detail: `Créée dans l'admin${note ? ` : ${note}` : ''}` });
  if (send) await processGiftCards(env, card.id);
  return card.id;
}

// ---------- Envoi au destinataire ----------
export function giftVars(settings, card, fr = false) {
  const base = siteUrl(settings);
  return {
    shop_name: settings.site_title || 'LOCO Clothings', shop_url: base,
    gift_amount: (fr ? eurFr : eur)(card.amount_cents), gift_from: card.buyer_name || 'LOCO Clothings', gift_to: card.to_name || '',
    gift_to_email: card.to_email || '', gift_buyer_email: card.buyer_email || '', gift_send_date: dayText(card.send_on || parisDate(), fr),
    gift_expires: card.expires_at ? dayText(card.expires_at.slice(0, 10), fr) : '', gift_last4: card.last4 || '',
    _gift_url: `${base}/gift/${card.reveal_token}`, _gift_order_url: `${base}/gift-card/order/${card.token}`, _admin_gift: `${base}/admin/gift-cards/${card.id}`,
  };
}

// Cartes dont le jour d'envoi est arrivé (chaque minute). Une seule fois par carte, même si deux tâches tournent en même temps.
export async function processGiftCards(env, onlyId = null) {
  const db = env.DB;
  const { results } = await db.prepare(`UPDATE gift_cards SET sent_at = datetime('now'), send_tries = send_tries + 1
    WHERE id IN (SELECT id FROM gift_cards WHERE status = 'active' AND sent_at IS NULL AND send_at IS NOT NULL AND send_at <= datetime('now')
      AND send_tries < 5 AND to_email != ''${onlyId ? ' AND id = ?' : ''} LIMIT 20) RETURNING *`).bind(...(onlyId ? [onlyId] : [])).all();
  if (!results.length) return 0;
  const s = await getSettings(db);
  for (const card of results) {
    const status = await notify(env, 'gift_received', giftVars(s, card), { to: card.to_email, toName: card.to_name, settings: s });
    if (status === 'sent' || status === 'disabled') {
      await db.prepare('UPDATE gift_cards SET send_status = ? WHERE id = ?').bind(status, card.id).run();
      await event(db, card.id, 'sent', { detail: status === 'sent' ? `E-mail du cadeau envoyé à ${card.to_email}` : 'E-mail du cadeau désactivé (Notifications) : rien envoyé' });
    } else {
      // Pas parti : nouvel essai à la prochaine minute (5 essais au plus)
      await db.prepare('UPDATE gift_cards SET sent_at = NULL, send_status = ? WHERE id = ?').bind(status, card.id).run();
    }
  }
  return results.length;
}

// Renvoie l'e-mail du cadeau tout de suite (admin)
export async function resendGift(env, id) {
  await env.DB.prepare("UPDATE gift_cards SET sent_at = NULL, send_tries = 0, send_at = datetime('now'), send_status = '' WHERE id = ? AND status = 'active'").bind(id).run();
  return processGiftCards(env, id);
}

// Remboursement de l'achat d'une carte pas encore utilisée (admin)
export async function refundPurchase(env, card) {
  if (card.source !== 'web' || !card.sumup_transaction_id || card.refunded_cents) throw new GiftError('Cette carte ne peut pas être remboursée.');
  const res = await env.DB.prepare("UPDATE gift_cards SET status = 'disabled', balance_cents = 0, updated_at = datetime('now') WHERE id = ? AND balance_cents = amount_cents AND status = 'active'").bind(card.id).run();
  if (res.meta.changes !== 1) throw new GiftError('La carte a déjà servi (ou est désactivée) : elle ne peut plus être remboursée entièrement.');
  try {
    if (!card.test) await refundTransaction(env, card.sumup_transaction_id);
  } catch (e) {
    await env.DB.prepare("UPDATE gift_cards SET status = 'active', balance_cents = amount_cents WHERE id = ?").bind(card.id).run();
    throw new GiftError(`SumUp a refusé le remboursement : ${String(e.message || '').replace(/^SumUp: /, '')}`);
  }
  await env.DB.prepare('UPDATE gift_cards SET refunded_cents = amount_cents WHERE id = ?').bind(card.id).run();
  await event(env.DB, card.id, 'refund', { amount: -card.amount_cents, balance: 0, detail: `Achat remboursé à ${card.buyer_name} (${eurFr(card.amount_cents)}), carte désactivée` });
}

export async function pruneGift(env) {
  await env.DB.prepare("DELETE FROM gift_attempts WHERE at < datetime('now', '-1 day')").run();
  // Achats jamais payés : effacés après 7 jours
  await env.DB.prepare("DELETE FROM gift_cards WHERE status = 'pending' AND created_at < datetime('now', '-7 days')").run();
}

export const cardEvent = event;
