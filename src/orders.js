// Création et suivi des commandes
import { getCartLines } from './db.js';
import { createCheckout, getCheckout, isConfigured, isTestMode } from './sumup.js';
import { priceCart, PromoError } from './promos.js';
import { shippingFor } from './orders-shipping.js';

export { shippingFor };

export const COUNTRIES = {
  AT: 'Austria', BE: 'Belgium', BG: 'Bulgaria', HR: 'Croatia', CY: 'Cyprus', CZ: 'Czech Republic', DK: 'Denmark',
  EE: 'Estonia', FI: 'Finland', FR: 'France', DE: 'Germany', GR: 'Greece', HU: 'Hungary', IE: 'Ireland', IT: 'Italy',
  LV: 'Latvia', LT: 'Lithuania', LU: 'Luxembourg', MT: 'Malta', NL: 'Netherlands', PL: 'Poland', PT: 'Portugal',
  RO: 'Romania', SK: 'Slovakia', SI: 'Slovenia', ES: 'Spain', SE: 'Sweden',
};

export function shippingCountries(settings) {
  return String(settings.shipping_countries || 'FR').split(',').map((c) => c.trim()).filter((c) => COUNTRIES[c]);
}

const randomToken = () => {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export class CheckoutError extends Error {}

// Vérifie le panier et les coordonnées, enregistre la commande et crée le paiement SumUp
export async function startCheckout(env, settings, origin, body) {
  if (!isConfigured(env)) throw new CheckoutError('Online payment is not available right now. Please try again later.');
  const c = body?.customer || {};
  const customer = {
    email: clean(c.email, 200).toLowerCase(),
    first_name: clean(c.first_name, 80),
    last_name: clean(c.last_name, 80),
    phone: clean(c.phone, 40),
    address1: clean(c.address1, 150),
    address2: clean(c.address2, 150),
    postal_code: clean(c.postal_code, 20),
    city: clean(c.city, 100),
    country: clean(c.country, 2).toUpperCase(),
  };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) throw new CheckoutError('Please enter a valid email address.');
  for (const k of ['first_name', 'last_name', 'address1', 'postal_code', 'city']) {
    if (!customer[k]) throw new CheckoutError('Please fill in all required fields.');
  }
  if (!shippingCountries(settings).includes(customer.country)) throw new CheckoutError('We do not ship to this country yet.');
  if (!body?.terms) throw new CheckoutError('Please accept the Terms and Conditions.');

  // Articles : prix et stock relus en base
  const items = (Array.isArray(body?.items) ? body.items : [])
    .map((i) => ({ v: Number(i.v), q: Math.floor(Number(i.q)) }))
    .filter((i) => Number.isInteger(i.v) && i.q > 0 && i.q <= 99)
    .reduce((acc, i) => { const f = acc.find((x) => x.v === i.v); if (f) f.q += i.q; else acc.push(i); return acc; }, []);
  if (!items.length) throw new CheckoutError('Your cart is empty.');
  const lines = await getCartLines(env.DB, items);
  const byId = new Map(lines.map((l) => [l.id, l]));
  const orderLines = [];
  for (const i of items) {
    const l = byId.get(i.v);
    if (!l) throw new CheckoutError('A product in your cart is no longer available. Please review your cart.');
    if (l.stock < i.q) throw new CheckoutError(l.stock > 0 ? `Only ${l.stock} left of ${l.name}. Please update your cart.` : `${l.name} is sold out. Please update your cart.`);
    orderLines.push({ ...l, quantity: i.q });
  }
  const subtotal = orderLines.reduce((s, l) => s + l.price_cents * l.quantity, 0);
  let price;
  try { price = await priceCart(env.DB, settings, subtotal, body?.promo); } catch (e) {
    if (e instanceof PromoError) throw new CheckoutError(e.message);
    throw e;
  }
  const { shipping, total, discount } = price;
  const weight = orderLines.reduce((s, l) => s + (l.weight_g || 0) * l.quantity, 0);
  const token = randomToken();
  const test = isTestMode(settings) ? 1 : 0;

  const ins = await env.DB.prepare(
    `INSERT INTO orders (token, email, first_name, last_name, phone, address1, address2, postal_code, city, country,
       subtotal_cents, shipping_cents, discount_cents, promo_code, total_cents, weight_g, test_mode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(token, customer.email, customer.first_name, customer.last_name, customer.phone, customer.address1, customer.address2,
    customer.postal_code, customer.city, customer.country, subtotal, shipping, discount, price.code, total, weight, test).run();
  const orderId = ins.meta.last_row_id;
  const number = `LOCO-${1000 + orderId}`;
  await env.DB.batch([
    env.DB.prepare('UPDATE orders SET number = ? WHERE id = ?').bind(number, orderId),
    ...orderLines.map((l) => env.DB.prepare(
      `INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, sku, image_key, unit_price_cents, quantity, weight_g)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(orderId, l.product_id, l.id, l.name, [l.size, l.color].filter(Boolean).join(' / '), l.sku || '', l.image_key, l.price_cents, l.quantity, l.weight_g || 0)),
  ]);

  // Un nouveau checkout SumUp par tentative (la référence doit être unique)
  const checkout = await createCheckout(env, {
    reference: `${number}-${Date.now().toString(36)}`,
    amountCents: total,
    currency: 'EUR',
    description: `LOCO Clothings ${number}`,
    returnUrl: `${origin}/api/sumup/webhook`,
    redirectUrl: `${origin}/order/${token}`,
  });
  await env.DB.prepare("UPDATE orders SET sumup_checkout_id = ?, updated_at = datetime('now') WHERE id = ?").bind(checkout.id, orderId).run();

  return { token, number, checkoutId: checkout.id, totalCents: total, email: customer.email, test: Boolean(test) };
}

// Vérifie auprès de SumUp que le paiement est bien passé, puis valide la commande (une seule fois)
export async function verifyOrderPayment(env, order) {
  if (!order || order.status !== 'pending' || !order.sumup_checkout_id) return order?.status;
  const co = await getCheckout(env, order.sumup_checkout_id);
  if (co.status !== 'PAID') return co.status === 'FAILED' || co.status === 'EXPIRED' ? 'failed' : 'pending';
  const tx = (co.transactions || []).find((t) => t.status === 'SUCCESSFUL') || (co.transactions || [])[0] || {};
  const upd = await env.DB.prepare(
    `UPDATE orders SET status = 'paid', paid_at = datetime('now'), updated_at = datetime('now'),
       sumup_transaction_id = ?, sumup_transaction_code = ?
     WHERE id = ? AND status = 'pending'`,
  ).bind(tx.id || null, tx.transaction_code || null, order.id).run();
  if (upd.meta.changes === 1) {
    if (order.promo_code) await env.DB.prepare('UPDATE promo_codes SET uses = uses + 1 WHERE code = ?').bind(order.promo_code).run();
    // Seule la première validation retire le stock
    const { results: items } = await env.DB.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ?').bind(order.id).all();
    const res = await env.DB.batch(items.filter((i) => i.variant_id).map((i) =>
      env.DB.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?').bind(i.quantity, i.variant_id, i.quantity)));
    if (res.some((r) => r.meta.changes !== 1)) {
      await env.DB.prepare('UPDATE orders SET stock_issue = 1 WHERE id = ?').bind(order.id).run();
    }
  }
  return 'paid';
}

export async function getOrderByToken(db, token) {
  if (!token || token.length > 64) return null;
  const order = await db.prepare('SELECT * FROM orders WHERE token = ?').bind(token).first();
  if (!order) return null;
  const { results } = await db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(order.id).all();
  order.items = results;
  return order;
}
