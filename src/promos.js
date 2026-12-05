// Calcul du total d'une commande : offres automatiques, code promo, transporteur.
// Le même calcul sert au panier, au résumé de paiement et à l'enregistrement de la commande.
import { getCartLines } from './db.js';
import { deliveryInfo, methodsFor } from './shipping.js';
import { welcomeCodeError } from './welcome.js';
import { findCard, giftAmount, GiftError } from './giftcards.js';

export class PromoError extends Error {}

export const cleanCode = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 40);

export async function findPromo(db, code) {
  if (!code) return null;
  return db.prepare('SELECT * FROM promo_codes WHERE code = ?').bind(code).first();
}

// Total minimum payable par carte
const MIN_TOTAL = 100;
const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

// Offres actives en ce moment
export async function activeOffers(db) {
  const now = nowSql();
  const { results } = await db.prepare(
    `SELECT * FROM offers WHERE active = 1 AND (starts_at IS NULL OR starts_at <= ?) AND (ends_at IS NULL OR ends_at > ?) ORDER BY id`,
  ).bind(now, now).all();
  return results;
}

// Articles du panier relus en base (prix, stock, catégorie, poids)
export async function cartLines(db, rawItems) {
  const items = (Array.isArray(rawItems) ? rawItems : []).slice(0, 50)
    .map((i) => ({ v: Number(i.v), q: Math.floor(Number(i.q)) }))
    .filter((i) => Number.isInteger(i.v) && i.q > 0 && i.q <= 99)
    .reduce((acc, i) => { const f = acc.find((x) => x.v === i.v); if (f) f.q += i.q; else acc.push(i); return acc; }, []);
  const rows = await getCartLines(db, items);
  const byId = new Map(rows.map((l) => [l.id, l]));
  return items.filter((i) => byId.has(i.v)).map((i) => ({ ...byId.get(i.v), quantity: i.q }));
}

const eligible = (lines, offer) => lines.filter((l) => !offer.category_id || l.category_id === offer.category_id);
const met = (lines, o) => {
  const ls = eligible(lines, o);
  const qty = ls.reduce((s, l) => s + l.quantity, 0);
  const amount = ls.reduce((s, l) => s + l.price_cents * l.quantity, 0);
  return { ok: qty >= (o.min_qty || 0) && amount >= (o.min_subtotal_cents || 0) && qty > 0, qty, amount };
};

// Article offert (variante), même s'il n'est pas en vente sur le site
async function giftVariant(db, id) {
  if (!id) return null;
  return db.prepare(`SELECT v.id, v.product_id, v.size, v.color, v.sku, v.stock, p.name, p.slug, p.weight_g, p.ship_pack_g,
    (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) AS image_key
    FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id = ?`).bind(id).first();
}

const fmt = (c) => `€${(c / 100).toFixed(2)}`;

// Message « il te manque… » pour une offre pas encore atteinte
function hint(o, m) {
  const text = o.public_text || o.name;
  if (o.min_qty && m.qty < o.min_qty) {
    const n = o.min_qty - m.qty;
    return `Add ${n} more item${n > 1 ? 's' : ''} to get: ${text}`;
  }
  if (o.min_subtotal_cents && m.amount < o.min_subtotal_cents) return `Spend ${fmt(o.min_subtotal_cents - m.amount)} more to get: ${text}`;
  return null;
}

/**
 * Devis complet.
 * opts : { code, country, method } — method = transporteur choisi (id)
 * Codes promo et remises automatiques ne se cumulent pas : la plus avantageuse s'applique.
 * Les cadeaux et la livraison offerte se cumulent avec tout.
 */
export async function quoteCart(db, settings, rawItems, { code: rawCode = '', country = '', method = '', env = null, email = null, gift = '', ip = 'local' } = {}) {
  const lines = await cartLines(db, rawItems);
  const subtotal = lines.reduce((s, l) => s + l.price_cents * l.quantity, 0);
  const offers = await activeOffers(db);
  const applied = [];
  const hints = [];
  const gifts = [];
  let freeShipping = false;
  let auto = { amount: 0, offer: null };

  for (const o of offers) {
    const m = met(lines, o);
    if (!m.ok) { const h = hint(o, m); if (h && m.qty > 0) hints.push(h); continue; }
    if (o.type === 'gift') {
      const v = await giftVariant(db, o.gift_variant_id);
      const qty = Math.max(1, o.gift_qty || 1);
      if (!v || v.stock < qty) continue; // cadeau épuisé : l'offre s'arrête toute seule
      gifts.push({ ...v, quantity: qty, price_cents: 0, is_gift: 1, offer_id: o.id, label: [v.size, v.color].filter(Boolean).join(' / ') });
      applied.push({ id: o.id, type: o.type, text: o.public_text || o.name });
    } else if (o.type === 'free_shipping') {
      freeShipping = true;
      applied.push({ id: o.id, type: o.type, text: o.public_text || o.name });
    } else if (o.type === 'discount') {
      const amount = o.value_type === 'percent' ? Math.round((m.amount * o.value) / 100) : Math.min(o.value, m.amount);
      if (amount > auto.amount) auto = { amount, offer: o };
    }
  }

  // Code promo
  const code = cleanCode(rawCode);
  let promo = null;
  let codeDiscount = 0;
  let codeError = null;
  if (code) {
    promo = await findPromo(db, code);
    const now = nowSql();
    if (!promo || !promo.active) codeError = 'This discount code is not valid.';
    else if (promo.starts_at && promo.starts_at > now) codeError = 'This discount code is not active yet.';
    else if (promo.ends_at && promo.ends_at <= now) codeError = 'This discount code has expired.';
    else if (promo.max_uses != null && promo.uses >= promo.max_uses) codeError = 'This discount code has reached its usage limit.';
    else if (subtotal < promo.min_subtotal_cents) codeError = `This code requires a minimum order of ${fmt(promo.min_subtotal_cents)}.`;
    else codeError = await welcomeCodeError(db, promo, email); // code de la pop-up : adresse d'inscription, première commande
    if (codeError) promo = null;
    else if (promo.type === 'percent') codeDiscount = Math.round((subtotal * promo.value) / 100);
    else if (promo.type === 'amount') codeDiscount = promo.value;
    else freeShipping = true;
    if (promo && promo.type !== 'shipping' && auto.amount >= codeDiscount) {
      codeError = 'Your cart already has a better offer, so this code was not applied.';
      promo = null; codeDiscount = 0;
    }
  }
  let discount = 0;
  let discountLabel = '';
  if (promo && codeDiscount > 0) { discount = codeDiscount; discountLabel = promo.code; } else if (auto.offer) {
    discount = auto.amount; discountLabel = auto.offer.public_text || auto.offer.name;
    applied.push({ id: auto.offer.id, type: 'discount', text: discountLabel });
  }
  discount = Math.max(0, Math.min(discount, subtotal - MIN_TOTAL));

  // Transporteurs : poids des articles + cadeaux
  // Poids du colis : produits (dans leur emballage) + l'emballage d'expédition le plus lourd, compté une fois
  const weight = [...lines, ...gifts].reduce((s, l) => s + (l.weight_g || 0) * l.quantity, 0) + Math.max(0, ...lines.map((l) => l.ship_pack_g || 0));
  const methods = lines.length ? await methodsFor(settings, country, weight, subtotal - discount, freeShipping, env) : [];
  const chosen = methods.find((m) => m.id === method) || methods[0] || null;
  const shipping = chosen ? chosen.price_cents : 0;
  const info = deliveryInfo(settings, country);
  const total = subtotal - discount + shipping;

  // Carte cadeau : prise sur le total (articles + livraison), le reste se paie par carte bancaire
  let giftCard = null;
  let giftError = null;
  if (gift && lines.length) {
    try {
      const card = await findCard(env || { DB: db }, gift, ip);
      const use = giftAmount(card.balance_cents, total);
      if (use > 0) giftCard = { card, id: card.id, last4: card.last4, applied: use, balance: card.balance_cents, after: card.balance_cents - use };
      else giftError = 'This order is too small to use a gift card.';
    } catch (e) {
      if (!(e instanceof GiftError)) throw e;
      giftError = e.message;
    }
  }

  return {
    lines, gifts, subtotal, discount, discountLabel, code: promo ? promo.code : null, codeError,
    offers: applied, hints, freeShipping,
    methods, method: chosen ? chosen.id : null, methodName: chosen ? chosen.name : '',
    shipping, total, weight, giftCard, giftError, due: total - (giftCard?.applied || 0),
    delivery: info ? { ...info, days: chosen?.days || info.days } : null,
  };
}
