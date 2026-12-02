// Codes promo et calcul du total (le même calcul sert au résumé et au paiement)
import { shippingFor } from './shipping.js';

export class PromoError extends Error {}

export const cleanCode = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, '').slice(0, 40);

export async function findPromo(db, code) {
  if (!code) return null;
  return db.prepare('SELECT * FROM promo_codes WHERE code = ?').bind(code).first();
}

// Total minimum payable par carte
const MIN_TOTAL = 100;

export async function priceCart(db, settings, subtotal, rawCode, country) {
  const code = cleanCode(rawCode);
  let discount = 0;
  let freeShipping = false;
  let promo = null;
  if (code) {
    promo = await findPromo(db, code);
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
    if (!promo || !promo.active) throw new PromoError('This discount code is not valid.');
    if (promo.starts_at && promo.starts_at > now) throw new PromoError('This discount code is not active yet.');
    if (promo.ends_at && promo.ends_at <= now) throw new PromoError('This discount code has expired.');
    if (promo.max_uses != null && promo.uses >= promo.max_uses) throw new PromoError('This discount code has reached its usage limit.');
    if (subtotal < promo.min_subtotal_cents) {
      throw new PromoError(`This code requires a minimum order of €${(promo.min_subtotal_cents / 100).toFixed(2)}.`);
    }
    if (promo.type === 'percent') discount = Math.round((subtotal * promo.value) / 100);
    else if (promo.type === 'amount') discount = promo.value;
    else freeShipping = true;
    discount = Math.max(0, Math.min(discount, subtotal - MIN_TOTAL));
  }
  const shipping = freeShipping ? 0 : shippingFor(settings, subtotal - discount, country);
  return { subtotal, discount, shipping, total: subtotal - discount + shipping, code: promo ? promo.code : null };
}
