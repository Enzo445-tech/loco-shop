// Espace d'administration (/admin) — un seul utilisateur, protégé par mot de passe
import { Hono } from 'hono';
import { checkPassword, endSession, hasPassword, isLoggedIn, sameOrigin, startSession, tooManyAttempts } from './auth.js';
import {
  adminLayout, placeholderView, dashboardView, loginView, messagesView, conversationView, orderDetailView, ordersView, ORDER_TABS, STATUS,
} from './views.js';
import { COUNTRIES, orderNumber } from '../orders.js';
import { productRoutes } from './products.js';
import { shopRoutes } from './shop.js';
import { menuRoutes } from './menus.js';
import { editorRoutes } from './editor.js';
import { customerRoutes } from './customers.js';
import { offerRoutes } from './offers.js';
import { domainRoutes } from './domain.js';
import { statsRoutes } from './stats.js';
import { manualOrderRoutes } from './manual.js';
import { notificationRoutes } from './notifications.js';
import { notifyOrder, notifyReply } from '../email.js';
import { orderReturnsCard, returnRoutes, returnsCount } from './returns.js';
import { parisOffset } from './sanitize.js';
import { isConfigured, refundTransaction, SumUpError } from '../sumup.js';
import { addReply, cleanBody, loadThread, newToken } from '../messages.js';
import { cancelParcel, createParcel, getParcel, intlPhone, labelPdf, pickMethod, relayPoints, sendcloudConfigured, sendcloudReasonFr, serviceCode, shippingMethods } from '../sendcloud.js';
import { pickupOf, shippingProfile } from '../shipping.js';
import { getSettings } from '../db.js';

const admin = new Hono();

// Jamais indexé, jamais mis en cache
admin.use('*', async (c, next) => {
  await next();
  c.header('x-robots-tag', 'noindex, nofollow');
  c.header('cache-control', 'no-store');
  c.header('x-frame-options', 'DENY');
});

// ---------- Connexion ----------
admin.get('/login', async (c) => {
  if (await isLoggedIn(c)) return c.redirect('/admin', 303);
  return c.html(loginView({ noPassword: !hasPassword(c.env) }));
});

admin.post('/login', async (c) => {
  if (!sameOrigin(c)) return c.text('Forbidden', 403);
  if (!hasPassword(c.env)) return c.html(loginView({ noPassword: true }), 503);
  if (await tooManyAttempts(c)) return c.html(loginView({ locked: true }), 429);
  const f = await c.req.parseBody();
  if (!(await checkPassword(c, String(f.password || '')))) return c.html(loginView({ error: true }), 401);
  await startSession(c);
  return c.redirect('/admin', 303);
});

admin.post('/logout', (c) => {
  endSession(c);
  return c.redirect('/admin/login', 303);
});

// Tout le reste demande d'être connecté
admin.use('*', async (c, next) => {
  if (!(await isLoggedIn(c))) return c.redirect('/admin/login', 303);
  if (c.req.method !== 'GET' && !sameOrigin(c)) return c.text('Forbidden', 403);
  // Adresse du site utilisée dans les e-mails (liens, logo) : celle où l'admin est ouverte (après la bascule : lococlothings.com)
  const origin = new URL(c.req.url).origin;
  const s = c.get('settings') || {};
  if (origin.startsWith('https://') && s.site_url !== origin) {
    await c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('site_url', ?)").bind(origin).run();
    s.site_url = origin;
  }
  await next();
});

// E-mail envoyé après la réponse (la page ne l'attend pas)
const later = (c, p) => { try { c.executionCtx.waitUntil(p); } catch { return p; } };

// ---------- Outils ----------
const FLASH = {
  status: 'Statut mis à jour.',
  shipped: 'Commande marquée expédiée.',
  label: 'Étiquette créée chez Sendcloud. Télécharge-la et imprime-la.',
  tracking: 'Numéro de suivi récupéré.',
  label_cancelled: 'Étiquette annulée chez Sendcloud.',
  refunded: 'Remboursement envoyé à SumUp.',
  refunded_manual: 'Remboursement enregistré. Pense à rendre l\'argent au client par le même moyen que son paiement.',
  manual: 'Commande créée. Le stock a été mis à jour.',
  reset_template: 'Texte d\'origine remis.',
  note: 'Note ajoutée.',
  cancelled: 'Commande annulée, stock remis.',
  deleted: 'Message supprimé.',
  replied: 'Réponse envoyée. Le client la reçoit par e-mail, avec un bouton pour te répondre.',
  saved: 'Produit enregistré.',
  product_deleted: 'Produit supprimé.',
  cat: 'Catégories mises à jour.',
  cat_deleted: 'Catégorie supprimée.',
  settings: 'Modifications enregistrées.',
  slide_new: 'Diapositive ajoutée (masquée tant que tu ne coches pas « Affichée »).',
  deleted_item: 'Supprimé.',
  page: 'Page enregistrée.',
  promo: 'Code promo créé.',
  offer: 'Offre enregistrée.',
  stock: 'Stock enregistré.',
  nochange: 'Aucune modification à enregistrer.',
  domain_added: 'Domaine ajouté à Cloudflare. Passe maintenant à l\'étape 3.',
  domain_connected: 'La boutique est maintenant sur ton domaine.',
  domain_disconnected: 'Ton domaine affiche de nouveau l\'ancien site.',
  duplicated: 'Copie créée. Elle est masquée : change le nom, les photos ou les variantes, mets le stock, puis coche « En ligne ».',
  backup: 'Sauvegarde créée.',
  ret_status: 'Statut du retour mis à jour.',
  ret_note: 'Note enregistrée.',
  ret_deleted: 'Demande de retour supprimée.',
};

async function page(c, { title, active, body, status = 200 }) {
  const db = c.env.DB;
  const [todo, unread, returns] = await Promise.all([
    db.prepare("SELECT count(*) n FROM orders WHERE status IN ('paid','preparing')").first(),
    db.prepare('SELECT count(*) n FROM messages WHERE read = 0').first(),
    returnsCount(db),
  ]);
  const ok = FLASH[c.req.query('ok')];
  const err = c.req.query('err');
  const flash = ok ? { type: 'ok', text: ok } : err ? { type: 'err', text: err.slice(0, 300) } : null;
  return c.html(adminLayout({ title, active, body, settings: c.get('settings') || {}, counts: { todo: todo?.n, unread: unread?.n, returns: returns?.n }, flash }), status);
}

const parisDate = (d = new Date()) => new Date(d.getTime() + parisOffset(d) * 60000).toISOString().slice(0, 10);

const SOLD = "status IN ('paid','preparing','shipped','delivered')";
const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

async function addEvent(db, orderId, type, detail) {
  await db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)').bind(orderId, type, detail).run();
}

async function restock(db, orderId) {
  const { results } = await db.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL').bind(orderId).all();
  if (results.length) await db.batch(results.map((i) => db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?').bind(i.quantity, i.variant_id)));
}

const back = (c, id, q) => c.redirect(`/admin/orders/${id}?${q}`, 303);

// ---------- Accueil ----------
admin.get('/', async (c) => {
  const db = c.env.DB;
  const settings = c.get('settings') || {};
  const threshold = parseInt(settings.low_stock_threshold || '3', 10) || 0;
  const mod = `${parisOffset() >= 0 ? '+' : ''}${parisOffset()} minutes`;
  const [days, todo, low, best, unread] = await Promise.all([
    db.prepare(`SELECT date(paid_at, ?) d, count(*) n, sum(total_cents - refunded_cents) s FROM orders
                WHERE ${SOLD} AND paid_at >= datetime('now', '-70 days') GROUP BY d`).bind(mod).all(),
    db.prepare("SELECT * FROM orders WHERE status IN ('paid','preparing') ORDER BY paid_at LIMIT 20").all(),
    db.prepare(`SELECT v.product_id, v.stock, p.name, trim(coalesce(v.size,'') || ' ' || coalesce(v.color,'')) label
                FROM variants v JOIN products p ON p.id = v.product_id WHERE p.active = 1 AND v.stock <= ? ORDER BY v.stock, p.name LIMIT 20`).bind(threshold).all(),
    db.prepare(`SELECT i.name, sum(i.quantity) qty, sum(i.quantity * i.unit_price_cents) cents FROM order_items i JOIN orders o ON o.id = i.order_id
                WHERE o.${SOLD} AND o.paid_at >= datetime('now', '-30 days') GROUP BY i.name ORDER BY qty DESC LIMIT 5`).all(),
    db.prepare('SELECT count(*) n FROM messages WHERE read = 0').first(),
  ]);
  const byDay = new Map(days.results.map((r) => [r.d, r]));
  const today = parisDate();
  const month = today.slice(0, 7);
  const lm = new Date(`${month}-15T12:00:00Z`); lm.setUTCMonth(lm.getUTCMonth() - 1);
  const lastMonth = lm.toISOString().slice(0, 7);
  const sum = (pred) => days.results.filter((r) => pred(r.d)).reduce((a, r) => ({ s: a.s + (r.s || 0), n: a.n + r.n }), { s: 0, n: 0 });
  const t = sum((d) => d === today); const m = sum((d) => d.startsWith(month)); const l = sum((d) => d.startsWith(lastMonth));
  const chart = [];
  for (let i = 29; i >= 0; i--) {
    const d = parisDate(new Date(Date.now() - i * 864e5));
    chart.push({ label: `${d.slice(8, 10)}/${d.slice(5, 7)}`, cents: byDay.get(d)?.s || 0 });
  }
  return page(c, {
    title: 'Accueil', active: 'home',
    body: dashboardView({
      stats: { today: t.s, todayCount: t.n, month: m.s, monthCount: m.n, lastMonth: l.s, lastMonthCount: l.n },
      todo: todo.results, lowStock: low.results, threshold, best: best.results, unread: unread?.n || 0, chart,
    }),
  });
});

// ---------- Commandes ----------
function monthsList() {
  const out = [];
  const d = new Date(`${parisDate().slice(0, 7)}-15T12:00:00Z`);
  for (let i = 0; i < 12; i++) {
    const v = d.toISOString().slice(0, 7);
    out.push({ value: v, label: `${MONTHS_FR[d.getUTCMonth()]} ${d.getUTCFullYear()}` });
    d.setUTCMonth(d.getUTCMonth() - 1);
  }
  return out;
}

admin.get('/orders', async (c) => {
  const db = c.env.DB;
  const tab = ORDER_TABS[c.req.query('tab')] ? c.req.query('tab') : 'todo';
  const q = (c.req.query('q') || '').trim().slice(0, 100);
  const where = [ORDER_TABS[tab][1]];
  const binds = [];
  if (q) {
    where.push("(number LIKE ? OR email LIKE ? OR (first_name || ' ' || last_name) LIKE ? OR tracking_number LIKE ?)");
    binds.push(...Array(4).fill(`%${q}%`));
  }
  const [list, ...counts] = await Promise.all([
    db.prepare(`SELECT o.*, (SELECT coalesce(sum(quantity),0) FROM order_items WHERE order_id = o.id) qty FROM orders o
                WHERE ${where.join(' AND ')} ORDER BY coalesce(paid_at, created_at) DESC LIMIT 200`).bind(...binds).all(),
    ...['todo', 'pending'].map((k) => db.prepare(`SELECT count(*) n FROM orders WHERE ${ORDER_TABS[k][1]}`).first()),
  ]);
  return page(c, {
    title: 'Commandes', active: 'orders',
    body: ordersView({ orders: list.results, tab, q, counts: { todo: counts[0]?.n, pending: counts[1]?.n }, months: monthsList() }),
  });
});

// Export pour la compta (s'ouvre directement dans Excel / Numbers)
admin.get('/orders/export.csv', async (c) => {
  const month = /^\d{4}-\d{2}$/.test(c.req.query('month') || '') ? c.req.query('month') : parisDate().slice(0, 7);
  const mod = `${parisOffset() >= 0 ? '+' : ''}${parisOffset()} minutes`;
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM orders WHERE paid_at IS NOT NULL AND status != 'pending' AND strftime('%Y-%m', paid_at, ?) = ? ORDER BY paid_at`,
  ).bind(mod, month).all();
  const n = (cents) => ((cents || 0) / 100).toFixed(2).replace('.', ',');
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+@\t\r]|^-[^0-9]/.test(s)) s = `'${s}`; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [['Numéro', 'Date paiement', 'Client', 'E-mail', 'Pays', 'Sous-total', 'Livraison', 'Remise', 'Code promo', 'Total payé', 'Remboursé', 'Net', 'Statut', 'Canal', 'Paiement', 'Transaction SumUp', 'Livraison choisie', 'Point relais', 'Suivi', 'Test']];
  for (const o of results) {
    const d = new Date(o.paid_at.replace(' ', 'T') + 'Z');
    rows.push([o.number, d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }), `${o.first_name} ${o.last_name}`, o.email, o.country,
      n(o.subtotal_cents), n(o.shipping_cents), n(o.discount_cents), o.promo_code || '', n(o.total_cents), n(o.refunded_cents),
      n(o.total_cents - (o.refunded_cents || 0)), STATUS[o.status]?.[0] || o.status,
      o.source === 'manual' ? 'Commande manuelle' : 'Site', o.source === 'manual' ? o.payment_method : 'SumUp (en ligne)', o.sumup_transaction_code || '', o.shipping_method || '',
      (() => { const pp = pickupOf(o); return pp ? `${pp.name} (${pp.code}), ${pp.address}, ${pp.postalCode} ${pp.city}` : ''; })(), o.tracking_number || '', o.test_mode ? 'oui' : '']);
  }
  const csv = '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
  return c.body(csv, 200, {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="loco-commandes-${month}.csv"`,
  });
});

async function loadOrder(db, id) {
  const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(Number(id) || 0).first();
  if (!order) return null;
  const { results } = await db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(order.id).all();
  order.items = results;
  return order;
}

admin.get('/orders/:id{[0-9]+}', async (c) => {
  const order = await loadOrder(c.env.DB, c.req.param('id'));
  if (!order) return page(c, { title: 'Introuvable', active: 'orders', body: placeholderView('Commande introuvable', "Cette commande n'existe pas."), status: 404 });
  const [{ results: events }, { results: returns }] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id DESC').bind(order.id).all(),
    c.env.DB.prepare('SELECT id, type, status, created_at FROM return_requests WHERE order_id = ? ORDER BY id DESC').bind(order.id).all(),
  ]);
  return page(c, {
    title: order.number, active: 'orders',
    body: orderDetailView({ order, events, returnsCard: orderReturnsCard(returns), countryName: COUNTRIES[order.country] || order.country, canRefund: isConfigured(c.env) || order.source === 'manual', label: await labelInfo(c, order) }),
  });
});

const ALLOWED = { paid: ['preparing', 'cancelled'], preparing: ['paid', 'cancelled'], shipped: ['delivered'] };

admin.post('/orders/:id{[0-9]+}/status', async (c) => {
  const db = c.env.DB;
  const order = await loadOrder(db, c.req.param('id'));
  if (!order) return c.notFound();
  const to = String((await c.req.parseBody()).status || '');
  if (!(ALLOWED[order.status] || []).includes(to)) return back(c, order.id, 'err=' + encodeURIComponent('Ce changement de statut n\'est pas possible.'));
  const upd = await db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now')${to === 'delivered' ? ", delivered_at = datetime('now')" : ''} WHERE id = ? AND status = ?`)
    .bind(to, order.id, order.status).run();
  if (upd.meta.changes !== 1) return back(c, order.id, 'err=' + encodeURIComponent('La commande a changé entre-temps, recharge la page.'));
  if (to === 'cancelled') await restock(db, order.id);
  await addEvent(db, order.id, 'status', `Statut : ${STATUS[order.status][0]} → ${STATUS[to][0]}${to === 'cancelled' ? ' (stock remis)' : ''}`);
  const mail = { preparing: 'order_preparing', delivered: 'order_delivered', cancelled: 'order_cancelled' }[to];
  if (mail) later(c, notifyOrder(c.env, mail, order.id));
  return back(c, order.id, `ok=${to === 'cancelled' ? 'cancelled' : 'status'}`);
});

export function trackingUrl(carrier, number, postal = '') {
  if (!number) return null;
  if (carrier === 'laposte' || carrier === 'colissimo') return `https://www.laposte.fr/outils/suivre-vos-envois?code=${encodeURIComponent(number)}`;
  if (carrier === 'mondialrelay') return `https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=${encodeURIComponent(number)}&codePostal=${encodeURIComponent(postal)}`;
  return null;
}
const carrierOf = (code) => ({ MR: 'mondialrelay', MONR: 'mondialrelay', COL: 'colissimo', POFR: 'colissimo' }[String(code || '').split('-')[0]] || 'other');

// ---------- Étiquette Sendcloud ----------
// Ce qu'il faut pour la carte « Étiquette » de la fiche commande
async function labelInfo(c, o) {
  if (!o.shipping_carrier || o.source === 'manual' || ['pending', 'cancelled', 'refunded'].includes(o.status)) return null;
  const s = await getSettings(c.env.DB);
  const ids = o.items.map((i) => i.product_id).filter(Boolean);
  const packs = ids.length ? (await c.env.DB.prepare(`SELECT ship_pack_g FROM products WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results : [];
  const weight = o.items.reduce((t, i) => t + (i.weight_g || 0) * i.quantity, 0) + Math.max(0, ...packs.map((p) => p.ship_pack_g || 0));
  const missing = [];
  if (!sendcloudConfigured(c.env)) missing.push('les clés Sendcloud');
  if (!serviceCode(o.shipping_carrier)) missing.push('un transporteur Sendcloud pour ce mode de livraison');
  return { weight: weight || 100, box: shippingProfile(s).box, missing, phone: o.phone || '', carrierLabel: o.shipping_method, cost: o.label_cost_cents };
}

// Numéro Sendcloud du point relais choisi (les commandes d'avant Sendcloud n'ont que le code Mondial Relay)
async function servicePoint(env, o, pp) {
  if (pp.id) return { id: pp.id, locker: !!pp.locker };
  const points = await relayPoints(env, { country: pp.country || o.country, postalCode: pp.postalCode, city: pp.city, street: pp.address, code: o.shipping_carrier });
  const p = points.find((x) => x.code === pp.code);
  return { id: p?.id || '', locker: !!p?.locker };
}

admin.post('/orders/:id{[0-9]+}/label', async (c) => {
  const db = c.env.DB;
  const o = await loadOrder(db, c.req.param('id'));
  if (!o) return c.notFound();
  const fail = (msg) => back(c, o.id, 'err=' + encodeURIComponent(msg));
  if (o.label_id) return fail('Cette commande a déjà une étiquette.');
  const info = await labelInfo(c, o);
  if (!info) return fail('Pas d\'étiquette possible pour cette commande.');
  if (info.missing.length) return fail(`Il manque : ${info.missing.join(', ')}.`);
  const f = await c.req.parseBody();
  const num = (k, d, max) => Math.min(max, Math.max(1, parseInt(f[k], 10) || d));
  const weightG = num('weight_g', info.weight, 30000);
  const phone = intlPhone(f.phone || o.phone, o.country);
  if (!phone) return fail('Le téléphone du client est obligatoire pour l\'étiquette (format 06…, ou +32…).');
  if (phone !== intlPhone(o.phone, o.country)) await db.prepare('UPDATE orders SET phone = ? WHERE id = ?').bind(String(f.phone).slice(0, 40), o.id).run();
  let method; let spId = '';
  try {
    const list = await shippingMethods(c.env);
    method = pickMethod(list, o.shipping_carrier, o.country, weightG);
    const pp = pickupOf(o);
    if (pp) {
      const sp = await servicePoint(c.env, o, pp);
      spId = sp.id;
      if (!spId) return fail('Le point relais choisi par le client n\'existe plus chez Sendcloud. Contacte le client pour en choisir un autre.');
      // Casier Mondial Relay : tarif « Locker Delivery » (sinon le tarif point relais)
      if (sp.locker && serviceCode(o.shipping_carrier).startsWith('MR-')) method = pickMethod(list, 'MR-locker', o.country, weightG) || method;
    }
  } catch (e) { return fail(sendcloudReasonFr(e.message)); }
  if (!method) return fail(`Sendcloud ne propose pas ce transporteur vers ce pays pour un colis de ${weightG} g.`);
  const parcel = {
    name: `${o.first_name} ${o.last_name}`.trim().slice(0, 70),
    address: [o.address1, o.address2].filter(Boolean).join(', ').slice(0, 140),
    house_number: '',
    city: o.city,
    postal_code: o.postal_code,
    country: o.country,
    telephone: phone,
    email: o.email,
    weight: (Math.round(weightG) / 1000).toFixed(3),
    length: String(num('l', info.box.l, 150)), width: String(num('w', info.box.w, 150)), height: String(num('h', info.box.h, 150)),
    order_number: orderNumber(o.id),
    total_order_value: ((o.subtotal_cents - (o.discount_cents || 0)) / 100).toFixed(2),
    total_order_value_currency: 'EUR',
    shipment: { id: method.id },
    apply_shipping_rules: false,
    quantity: 1,
    ...(spId ? { to_service_point: Number(spId) } : {}),
  };
  let res;
  try {
    res = await createParcel(c.env, parcel);
  } catch (e) {
    const why = e.message === 'error' ? `Sendcloud a refusé l'étiquette${e.status ? ` (code ${e.status})` : ''}${e.code ? ` : ${e.code}` : ''}. Vérifie ton adresse d'expédition et ton moyen de paiement dans Sendcloud.` : sendcloudReasonFr(e.message);
    await addEvent(db, o.id, 'note', `Étiquette Sendcloud refusée${e.code ? ` (${e.code.slice(0, 120)})` : ''}`);
    return fail(why);
  }
  const url = res.trackingUrl || trackingUrl(carrierOf(o.shipping_carrier), res.tracking, o.postal_code) || '';
  await db.prepare("UPDATE orders SET label_id = ?, label_cost_cents = ?, carrier = ?, tracking_number = ?, tracking_url = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(res.id, method.ht, carrierOf(o.shipping_carrier), res.tracking.slice(0, 40), res.tracking ? url : '', o.id).run();
  await addEvent(db, o.id, 'note', `Étiquette Sendcloud créée : ${method.name} (${(method.ht / 100).toFixed(2).replace('.', ',')} € HT)${res.tracking ? `, suivi ${res.tracking}` : ''}`);
  return back(c, o.id, 'ok=label');
});

// Télécharger l'étiquette (PDF demandé à Sendcloud à chaque fois)
admin.get('/orders/:id{[0-9]+}/label.pdf', async (c) => {
  const o = await c.env.DB.prepare('SELECT id, label_id FROM orders WHERE id = ?').bind(Number(c.req.param('id'))).first();
  if (!o?.label_id) return c.notFound();
  const format = c.req.query('format') === 'a6' ? 'a6' : 'a4';
  try {
    const res = await labelPdf(c.env, o.label_id, format);
    return new Response(res.body, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="etiquette-${orderNumber(o.id).replace('#', '')}.pdf"`, 'cache-control': 'no-store' } });
  } catch (e) {
    return back(c, o.id, 'err=' + encodeURIComponent(e.message === 'error' ? 'L\'étiquette est encore en préparation chez Sendcloud. Réessaie dans une minute.' : sendcloudReasonFr(e.message)));
  }
});

// Récupérer le numéro de suivi chez Sendcloud
admin.post('/orders/:id{[0-9]+}/label/refresh', async (c) => {
  const db = c.env.DB;
  const o = await loadOrder(db, c.req.param('id'));
  if (!o?.label_id) return c.notFound();
  let t;
  try { t = await getParcel(c.env, o.label_id); } catch (e) { return back(c, o.id, 'err=' + encodeURIComponent(sendcloudReasonFr(e.message))); }
  if (!t.tracking) return back(c, o.id, 'err=' + encodeURIComponent('Pas encore de numéro de suivi chez Sendcloud. Il arrive en général peu après la création de l\'étiquette.'));
  const url = t.trackingUrl || trackingUrl(carrierOf(o.shipping_carrier), t.tracking, o.postal_code);
  await db.prepare("UPDATE orders SET tracking_number = ?, tracking_url = ?, updated_at = datetime('now') WHERE id = ?").bind(t.tracking.slice(0, 40), url || '', o.id).run();
  if (t.tracking !== o.tracking_number) await addEvent(db, o.id, 'note', `Numéro de suivi : ${t.tracking}`);
  return back(c, o.id, 'ok=tracking');
});

admin.post('/orders/:id{[0-9]+}/label/cancel', async (c) => {
  const db = c.env.DB;
  const o = await loadOrder(db, c.req.param('id'));
  if (!o?.label_id) return c.notFound();
  if (o.status === 'shipped' || o.status === 'delivered') return back(c, o.id, 'err=' + encodeURIComponent('Le colis est déjà expédié : l\'étiquette ne peut plus être annulée ici.'));
  try { await cancelParcel(c.env, o.label_id); } catch (e) {
    return back(c, o.id, 'err=' + encodeURIComponent(e.message === 'error' ? `Sendcloud refuse l'annulation${e.code ? ` (${e.code})` : ''} : le colis est peut-être déjà pris en charge.` : sendcloudReasonFr(e.message)));
  }
  await db.prepare("UPDATE orders SET label_id = '', label_cost_cents = NULL, tracking_number = '', tracking_url = '', updated_at = datetime('now') WHERE id = ?").bind(o.id).run();
  await addEvent(db, o.id, 'note', 'Étiquette Sendcloud annulée (remboursée par Sendcloud si le colis n\'a pas été pris en charge)');
  return back(c, o.id, 'ok=label_cancelled');
});

admin.post('/orders/:id{[0-9]+}/ship', async (c) => {
  const db = c.env.DB;
  const order = await loadOrder(db, c.req.param('id'));
  if (!order) return c.notFound();
  const f = await c.req.parseBody();
  const carrier = ['mondialrelay', 'colissimo', 'laposte', 'other'].includes(f.carrier) ? f.carrier : 'other';
  const tracking = String(f.tracking_number || '').replace(/\s+/g, '').toUpperCase().slice(0, 40);
  // Numéro venu de Sendcloud : on garde son lien de suivi
  const url = tracking && tracking === order.tracking_number && order.tracking_url ? order.tracking_url : trackingUrl(carrier, tracking, order.postal_code);
  if (!['paid', 'preparing'].includes(order.status)) return back(c, order.id, 'err=' + encodeURIComponent('Cette commande ne peut pas être expédiée.'));
  await db.prepare(`UPDATE orders SET status = 'shipped', shipped_at = datetime('now'), updated_at = datetime('now'),
                    carrier = ?, tracking_number = ?, tracking_url = ? WHERE id = ?`)
    .bind(carrier, tracking || '', url || '', order.id).run();
  await addEvent(db, order.id, 'shipped', `Expédiée${tracking ? ` — suivi ${tracking}` : ' (sans numéro de suivi)'}`);
  later(c, notifyOrder(c.env, 'order_shipped', order.id));
  return back(c, order.id, 'ok=shipped');
});

admin.post('/orders/:id{[0-9]+}/note', async (c) => {
  const order = await loadOrder(c.env.DB, c.req.param('id'));
  if (!order) return c.notFound();
  const note = String((await c.req.parseBody()).note || '').trim().slice(0, 500);
  if (note) await addEvent(c.env.DB, order.id, 'note', `Note : ${note}`);
  return back(c, order.id, 'ok=note');
});

admin.post('/orders/:id{[0-9]+}/refund', async (c) => {
  const db = c.env.DB;
  const order = await loadOrder(db, c.req.param('id'));
  if (!order) return c.notFound();
  const f = await c.req.parseBody();
  const refundable = order.total_cents - (order.refunded_cents || 0);
  const amount = Math.round(parseFloat(String(f.amount || '').replace(/\s|€/g, '').replace(',', '.')) * 100);
  const fail = (msg) => back(c, order.id, 'err=' + encodeURIComponent(msg));
  const manual = order.source === 'manual';
  if ((!order.sumup_transaction_id && !manual) || ['pending', 'refunded', 'cancelled'].includes(order.status)) return fail('Cette commande ne peut pas être remboursée.');
  // Articles choisis (jamais plus que ce qui reste à rembourser)
  const picked = [];
  for (const i of order.items) {
    const q = Math.floor(Number(f[`qty_${i.id}`] || 0));
    if (q < 0 || q > i.quantity - (i.refunded_qty || 0)) return fail('Quantité invalide.');
    if (q > 0) picked.push({ ...i, q });
  }
  const shipping = Boolean(f.shipping) && order.shipping_cents > 0 && !order.shipping_refunded;
  if (!picked.length && !shipping && !Number.isFinite(amount)) return fail('Choisis au moins un article.');
  if (!Number.isFinite(amount) || amount <= 0) return fail('Montant invalide.');
  if (amount > refundable) return fail(`Le montant dépasse ce qui reste remboursable (${(refundable / 100).toFixed(2).replace('.', ',')} €).`);
  const full = amount === refundable;
  // Commande manuelle : payée hors site, le remboursement est seulement enregistré ici
  if (!manual) try {
    // Remboursement total sans montant : SumUp rembourse tout ce qui reste
    await refundTransaction(c.env, order.sumup_transaction_id, full && !order.refunded_cents ? undefined : amount);
  } catch (e) {
    console.error('refund', e, e instanceof SumUpError ? JSON.stringify(e.body) : '');
    return fail(`SumUp a refusé le remboursement : ${e.message.replace(/^SumUp: /, '')}`);
  }
  const done = order.refunded_cents + amount >= order.total_cents;
  const restock = Boolean(f.restock);
  await db.batch([
    db.prepare(`UPDATE orders SET refunded_cents = refunded_cents + ?, shipping_refunded = shipping_refunded OR ?, updated_at = datetime('now')${done ? ", status = 'refunded'" : ''} WHERE id = ?`)
      .bind(amount, shipping ? 1 : 0, order.id),
    ...picked.map((i) => db.prepare('UPDATE order_items SET refunded_qty = refunded_qty + ? WHERE id = ?').bind(i.q, i.id)),
    ...(restock ? picked.filter((i) => i.variant_id).map((i) => db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?').bind(i.q, i.variant_id)) : []),
  ]);
  const what = [...picked.map((i) => `${i.q} × ${i.name}${i.variant_label ? ` (${i.variant_label})` : ''}`), ...(shipping ? ['livraison'] : [])].join(', ');
  await addEvent(db, order.id, 'refund', `Remboursement${manual ? ' hors site' : ''} de ${(amount / 100).toFixed(2).replace('.', ',')} €${done ? ' (total)' : ' (partiel)'}${what ? ` — ${what}` : ''}${restock && picked.length ? ', remis en stock' : ''}`);
  later(c, notifyOrder(c.env, 'order_refunded', order.id, { refund_cents: amount }));
  return back(c, order.id, manual ? 'ok=refunded_manual' : 'ok=refunded');
});

// ---------- Messages ----------
admin.get('/messages', async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT m.*, (SELECT count(*) FROM message_replies r WHERE r.message_id = m.id) n,
      (SELECT r.body FROM message_replies r WHERE r.message_id = m.id ORDER BY r.id DESC LIMIT 1) last_body,
      (SELECT r.author FROM message_replies r WHERE r.message_id = m.id ORDER BY r.id DESC LIMIT 1) last_author
    FROM messages m ORDER BY m.read, coalesce(m.last_at, m.created_at) DESC, m.id DESC LIMIT 200`).all();
  return page(c, { title: 'Messages', active: 'messages', body: messagesView({ messages: results }) });
});

// Une conversation : le message, les réponses, et la case pour répondre (lue en l'ouvrant)
admin.get('/messages/:id{[0-9]+}', async (c) => {
  const db = c.env.DB;
  const m = await loadThread(db, { id: c.req.param('id') });
  if (!m) return c.notFound();
  if (!m.read) await db.prepare('UPDATE messages SET read = 1 WHERE id = ?').bind(m.id).run();
  const email = m.email.trim().toLowerCase();
  const orders = (await db.prepare("SELECT id FROM orders WHERE lower(trim(email)) = ? AND status != 'pending' ORDER BY id DESC LIMIT 5").bind(email).all()).results;
  return page(c, { title: 'Message', active: 'messages', body: conversationView({ m, orders: orders.map((o) => ({ id: o.id, number: orderNumber(o.id) })), mailReady: Boolean(c.env.BREVO_API_KEY) }) });
});

admin.post('/messages/:id{[0-9]+}/reply', async (c) => {
  const db = c.env.DB;
  const m = await loadThread(db, { id: c.req.param('id') });
  if (!m) return c.notFound();
  const body = cleanBody((await c.req.parseBody()).body);
  if (!body) return c.redirect(`/admin/messages/${m.id}?err=${encodeURIComponent('Écris ta réponse avant d\'envoyer.')}`, 303);
  if (!m.token) { m.token = newToken(); await db.prepare('UPDATE messages SET token = ? WHERE id = ?').bind(m.token, m.id).run(); }
  await addReply(db, m.id, 'shop', body);
  later(c, notifyReply(c.env, m, body));
  return c.redirect(`/admin/messages/${m.id}?ok=replied`, 303);
});

admin.post('/messages/:id{[0-9]+}/:action{(?:read|unread|delete)}', async (c) => {
  const id = Number(c.req.param('id'));
  const action = c.req.param('action');
  const db = c.env.DB;
  if (action === 'delete') await db.batch([db.prepare('DELETE FROM message_replies WHERE message_id = ?').bind(id), db.prepare('DELETE FROM messages WHERE id = ?').bind(id)]);
  else await db.prepare('UPDATE messages SET read = ? WHERE id = ?').bind(action === 'read' ? 1 : 0, id).run();
  return c.redirect(`/admin/messages${action === 'delete' ? '?ok=deleted' : ''}`, 303);
});

// ---------- Bientôt ----------
productRoutes(admin, page);
shopRoutes(admin, page);
menuRoutes(admin, page);
editorRoutes(admin);
returnRoutes(admin, page);
customerRoutes(admin, page);
offerRoutes(admin, page);
domainRoutes(admin, page);
statsRoutes(admin, page);
manualOrderRoutes(admin, page);
notificationRoutes(admin, page);

admin.notFound((c) => c.redirect('/admin', 303));

export default admin;
