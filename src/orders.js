// Création et suivi des commandes
import { createCheckout, getCheckout, isConfigured, isTestMode } from './sumup.js';
import { quoteCart } from './promos.js';
import { onOrderPaid } from './email.js';
import { COUNTRIES, shippingCountries } from './shipping.js';
import { ensureHold, holdForOrder } from './giftcards.js';

export { COUNTRIES, shippingCountries };

const randomToken = () => {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export class CheckoutError extends Error {}

// Numéro de commande affiché : #100, #101, #102… (la première commande, id 1, est la #100)
export const ORDER_NUMBER_START = 100;
export const orderNumber = (id) => `#${ORDER_NUMBER_START - 1 + Number(id)}`;

// Vérifie le panier et les coordonnées, enregistre la commande et crée le paiement SumUp
// Point relais envoyé par le navigateur : seulement des champs courts et propres
function cleanPickup(p, country) {
  if (!p || typeof p !== 'object') return null;
  const t = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
  const code = t(p.code, 40);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(code) || !t(p.name, 80)) return null;
  if (p.country && t(p.country, 2).toUpperCase() !== country) return null;
  const id = /^\d{1,20}$/.test(String(p.id ?? '')) ? String(p.id) : ''; // numéro du point chez Sendcloud (pour l'étiquette)
  return { code, ...(id ? { id } : {}), ...(p.locker === true ? { locker: true } : {}), name: t(p.name, 80), address: t(p.address, 120), postalCode: t(p.postalCode, 12), city: t(p.city, 60), country };
}

export async function startCheckout(env, settings, origin, body, { ip = 'local' } = {}) {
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
  if ((customer.phone.match(/\d/g) || []).length < 6) throw new CheckoutError('Please enter a phone number so the carrier can contact you about your delivery.');
  if (!shippingCountries(settings).includes(customer.country)) throw new CheckoutError('We do not ship to this country yet.');
  if (!body?.terms) throw new CheckoutError('Please accept the Terms and Conditions.');

  // Articles, offres, code promo et transporteur : tout est recalculé en base
  const asked = (Array.isArray(body?.items) ? body.items : []).filter((i) => Number(i.q) > 0);
  if (!asked.length) throw new CheckoutError('Your cart is empty.');
  const price = await quoteCart(env.DB, settings, asked, { code: body?.promo, country: customer.country, method: body?.method, env, email: customer.email, gift: body?.gift ? String(body.gift).slice(0, 40) : '', ip });
  const orderLines = price.lines;
  if (orderLines.length !== new Set(asked.map((i) => Number(i.v))).size) throw new CheckoutError('A product in your cart is no longer available. Please review your cart.');
  for (const l of orderLines) {
    if (l.stock < l.quantity) throw new CheckoutError(l.stock > 0 ? `Only ${l.stock} left of ${l.name}. Please update your cart.` : `${l.name} is sold out. Please update your cart.`);
  }
  if (price.codeError && body?.promo) throw new CheckoutError(price.codeError);
  if (price.giftError) throw new CheckoutError(price.giftError);
  if (!price.method) throw new CheckoutError('We cannot ship this order to your country. Please contact us and we will find a solution.');
  if (body?.method && body.method !== price.method) throw new CheckoutError('The delivery option you chose is no longer available. Please choose another one.');
  const chosen = price.methods.find((m) => m.id === price.method) || {};
  const pickup = chosen.pickup ? cleanPickup(body?.pickup, customer.country) : null;
  if (chosen.pickup && !pickup) throw new CheckoutError('Please choose a pickup point for your delivery.');
  const { subtotal, shipping, total, discount } = price;
  const allLines = [...orderLines, ...price.gifts];
  const weight = allLines.reduce((s, l) => s + (l.weight_g || 0) * l.quantity, 0);
  const token = randomToken();
  const test = isTestMode(settings) ? 1 : 0;

  const ins = await env.DB.prepare(
    `INSERT INTO orders (token, email, first_name, last_name, phone, address1, address2, postal_code, city, country,
       subtotal_cents, shipping_cents, discount_cents, promo_code, total_cents, weight_g, test_mode, shipping_method, offers,
       pickup_point, shipping_carrier, gift_card_id, gift_cents)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(token, customer.email, customer.first_name, customer.last_name, customer.phone, customer.address1, customer.address2,
    customer.postal_code, customer.city, customer.country, subtotal, shipping, discount, price.code || '', total, weight, test,
    price.methodName, JSON.stringify(price.offers.map((o) => ({ id: o.id, text: o.text }))),
    pickup ? JSON.stringify(pickup) : '', chosen.carrier || '', price.giftCard?.id || null, price.giftCard?.applied || 0).run();
  const orderId = ins.meta.last_row_id;
  const number = orderNumber(orderId);
  await env.DB.batch([
    env.DB.prepare('UPDATE orders SET number = ? WHERE id = ?').bind(number, orderId),
    ...allLines.map((l) => env.DB.prepare(
      `INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, sku, image_key, unit_price_cents, quantity, weight_g, is_gift)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(orderId, l.product_id, l.id, l.name, [l.size, l.color].filter(Boolean).join(' / '), l.sku || '', l.image_key, l.price_cents, l.quantity, l.weight_g || 0, l.is_gift ? 1 : 0)),
  ]);

  // Carte cadeau : le montant est retiré du solde maintenant (rendu si la commande n'est jamais payée)
  const gift = price.giftCard?.applied || 0;
  if (gift && !await holdForOrder(env.DB, price.giftCard.card, orderId, gift)) {
    throw new CheckoutError('The balance of your gift card has changed. Please apply it again.');
  }
  const due = total - gift;
  if (due <= 0) {
    // Tout est payé par la carte cadeau : pas de paiement par carte bancaire
    const upd = await env.DB.prepare(`UPDATE orders SET status = 'paid', paid_at = datetime('now'), updated_at = datetime('now'), payment_method = 'Carte cadeau'
      WHERE id = ? AND status = 'pending'`).bind(orderId).run();
    if (upd.meta.changes === 1) await finalizePaid(env, { id: orderId, promo_code: price.code || '', offers: JSON.stringify(price.offers.map((o) => ({ id: o.id }))) });
    return { token, number, paid: true, totalCents: 0, email: customer.email, test: Boolean(test) };
  }

  // Un nouveau checkout SumUp par tentative (la référence doit être unique)
  const checkout = await createCheckout(env, {
    reference: `LOCO-${orderId}-${Date.now().toString(36)}`,
    amountCents: due,
    currency: 'EUR',
    description: `LOCO Clothings ${number}`,
    returnUrl: `${origin}/api/sumup/webhook`,
    redirectUrl: `${origin}/order/${token}`,
  });
  await env.DB.prepare("UPDATE orders SET sumup_checkout_id = ?, updated_at = datetime('now') WHERE id = ?").bind(checkout.id, orderId).run();

  return { token, number, checkoutId: checkout.id, totalCents: due, email: customer.email, test: Boolean(test) };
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
    await ensureHold(env.DB, order); // carte cadeau (paiement très tardif)
    await finalizePaid(env, order);
  }
  return 'paid';
}

// Commande qui vient d'être payée : compteurs des codes / offres, stock, e-mails
async function finalizePaid(env, order) {
  {
    if (order.promo_code) await env.DB.prepare('UPDATE promo_codes SET uses = uses + 1 WHERE code = ?').bind(order.promo_code).run();
    // Compteur d'utilisation des offres automatiques
    let used = [];
    try { used = JSON.parse(order.offers || '[]'); } catch { /* ancien format */ }
    if (used.length) await env.DB.batch(used.map((o) => env.DB.prepare('UPDATE offers SET uses = uses + 1 WHERE id = ?').bind(Number(o.id) || 0)));
    // Seule la première validation retire le stock
    const { results: items } = await env.DB.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ?').bind(order.id).all();
    const res = await env.DB.batch(items.filter((i) => i.variant_id).map((i) =>
      env.DB.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?').bind(i.quantity, i.variant_id, i.quantity)));
    if (res.some((r) => r.meta.changes !== 1)) {
      await env.DB.prepare('UPDATE orders SET stock_issue = 1 WHERE id = ?').bind(order.id).run();
    }
    // E-mails : confirmation au client, alerte à la propriétaire, stock bas (jamais bloquant)
    await onOrderPaid(env, order.id);
  }
}

export async function getOrderByToken(db, token) {
  if (!token || token.length > 64) return null;
  const order = await db.prepare('SELECT * FROM orders WHERE token = ?').bind(token).first();
  if (!order) return null;
  const { results } = await db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(order.id).all();
  order.items = results;
  return order;
}
