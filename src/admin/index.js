// Espace d'administration (/admin) — un seul utilisateur, protégé par mot de passe
import { speedCard, speedData, todayBar } from './speed.js';
import { Hono } from 'hono';
import { currentStaff, renewSession, sameOrigin } from './auth.js';
import { gateRoutes } from './gate.js';
import { teamRoutes, blockedView } from './team.js';
import { actorStore, allowed, can, describeAction, hasOpt, logAction, maskMoney, needsMask } from '../team.js';
import {
  adminLayout, placeholderView, dashboardView, messagesView, conversationView, orderDetailView, ordersView, ORDER_TABS, STATUS,
} from './views.js';
import { COUNTRIES, orderNumber } from '../orders.js';
import { productRoutes } from './products.js';
import { shopRoutes } from './shop.js';
import { editorRoutes } from './editor.js';
import { customerRoutes } from './customers.js';
import { offerRoutes } from './offers.js';
import { domainRoutes } from './domain.js';
import { statsRoutes } from './stats.js';
import { wrappedBanner, wrappedNotice, wrappedRoutes } from './wrapped.js';
import { manualOrderRoutes } from './manual.js';
import { notificationRoutes } from './notifications.js';
import { postmarkRoutes } from './postmark.js';
import { atelierRoutes } from './atelier.js';
import { deleteMessageUndoable, MAIL_DELAY_MS, saveUndo, toolsRoutes, undoInfo } from './tools.js';
import { healthRoutes } from './health.js';
import { bulkRoutes } from './bulk.js';
import { header as notifHeader, tabs as notifTabs } from './notifications.js';
import { notifyOrder, notifyReply } from '../email.js';
import { orderReturnsCard, returnRoutes, returnsCount } from './returns.js';
import { parisOffset } from './sanitize.js';
import { isConfigured, refundPayment, StripeError } from '../stripe.js';
import { addReply, cleanBody, loadThread, newToken } from '../messages.js';
import { pickupOf } from '../shipping.js';
import { accountingRoutes, orderDocsCard } from './accounting.js';
import { waitlistRoutes } from './waitlist.js';
import { welcomeRoutes } from './welcome.js';
import { giftCardRoutes } from './giftcards.js';
import { creditOrder } from '../giftcards.js';
import { documentsOf, syncInvoices } from '../invoices.js';
import { addEvent, cancelLabel, hasLabel, changeStatus, createLabel, labelInfo, labelPdfResponse, LabelError, loadOrder, refreshTracking, shipOrder } from '../labels.js';

const admin = new Hono();

// Jamais indexé, jamais mis en cache
admin.use('*', async (c, next) => {
  await next();
  c.header('x-robots-tag', 'noindex, nofollow');
  c.header('cache-control', 'no-store');
  c.header('x-frame-options', 'DENY');
});

// ---------- Connexion : appareil de confiance, profil, code (src/admin/gate.js) ----------
gateRoutes(admin);

// Tout le reste demande d'être connecté, avec les droits du rôle
admin.use('*', async (c, next) => {
  const me = await currentStaff(c, 'admin');
  const path = c.req.path;
  const isGet = c.req.method === 'GET' || c.req.method === 'HEAD';
  const wantsPage = isGet && (c.req.header('accept') || '').includes('text/html');
  if (!me) {
    if (!(c.req.header('accept') || '').includes('text/html')) return c.json({ error: 'Connexion nécessaire.' }, 401);
    const url = new URL(c.req.url);
    return c.redirect(isGet ? `/admin/login?next=${encodeURIComponent(url.pathname + url.search)}` : '/admin/login', 303);
  }
  if (!isGet && !sameOrigin(c)) return c.text('Forbidden', 403);
  c.set('me', me);
  // Profil de la propriétaire pas encore réglé (prénom, rond, code)
  if (wantsPage && me.is_owner && !me.pin_hash && !path.startsWith('/admin/team/welcome')) return c.redirect('/admin/team/welcome', 303);
  // Seule utilisatrice : son code lui est redemandé une fois par mois, pour qu'elle s'en souvienne
  if (wantsPage && !me.multi && me.pin_hash && !path.startsWith('/admin/team')) {
    const old = (d) => !d || Date.now() - new Date(d.replace(' ', 'T') + 'Z').getTime() > 30 * 864e5;
    const after = me.pin_remind_after ? new Date(me.pin_remind_after.replace(' ', 'T') + 'Z').getTime() : 0;
    if (old(me.pin_checked_at) && Date.now() > after) {
      const url = new URL(c.req.url);
      return c.redirect(`/admin/login?remind=1&next=${encodeURIComponent(url.pathname + url.search)}`, 303);
    }
  }
  if (!allowed(me, c.req.method, path)) {
    if (wantsPage) return page(c, { title: 'Pas accessible', active: '', body: blockedView(), status: 403 });
    if (!isGet && (c.req.header('accept') || '').includes('text/html')) {
      return c.redirect(`/admin?err=${encodeURIComponent('Ton profil ne permet pas cette action.')}`, 303);
    }
    return c.json({ error: 'Ton profil ne permet pas cette action.' }, 403);
  }
  await renewSession(c, me);
  // Adresse du site utilisée dans les e-mails (liens, logo) : celle où l'admin est ouverte (après la bascule : lococlothings.com)
  const s = c.get('settings') || {};
  // Domaine basculé : toujours le vrai domaine, même si l'admin est ouverte sur l'ancienne adresse *.workers.dev
  const origin = s.domain_live === '1' && s.domain_name ? `https://${s.domain_name}` : new URL(c.req.url).origin;
  if (origin.startsWith('https://') && s.site_url !== origin) {
    await c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('site_url', ?)").bind(origin).run();
    s.site_url = origin;
  }
  await actorStore.run({ id: me.id, name: me.first_name, multi: me.multi }, () => next());
  // Historique de l'équipe : chaque action réussie, avec son auteur
  if (!isGet && c.res.status < 400 && !(c.res.headers.get('location') || '').includes('err=') && !path.startsWith('/admin/team')) {
    let f = {};
    try { f = (c.req.header('content-type') || '').includes('json') ? await c.req.json() : await c.req.parseBody(); } catch { /* déjà lu ou vide */ }
    const d = await describeAction(c.env.DB, 'admin', c.req.method, path, f).catch(() => null);
    if (d) await logAction(c.env.DB, { staffId: me.id, app: 'admin', text: d.text, orderId: d.orderId || null, deviceId: me.device?.id });
  }
  // Sans « Voir les prix » : montants masqués
  if (needsMask(me, path)) {
    const type = c.res.headers.get('content-type') || '';
    if (/text\/html|application\/json/.test(type)) {
      const text = maskMoney(await c.res.text());
      const h = new Headers(c.res.headers); h.delete('content-length');
      c.res = new Response(text, { status: c.res.status, headers: h });
    }
  }
});

// E-mail envoyé après la réponse (la page ne l'attend pas)
const later = (c, p) => { p = p?.wait || p; if (!p) return undefined; try { c.executionCtx.waitUntil(p); } catch { return p; } return undefined; };

// ---------- Outils ----------
const FLASH = {
  pm_logout: 'Postmark est déconnecté sur l\'iPad : il devra de nouveau être autorisé (Équipe → Appareils).',
  pm_codes: 'Codes-barres créés. Ils sont cochés ci-dessous, prêts à imprimer.',
  pm_extras: 'Liste enregistrée : l\'iPad la reprendra à sa prochaine mise à jour.',
  pm_demo: 'Données de démonstration créées.',
  pm_demo_del: 'Données de démonstration supprimées.',
  status: 'Statut mis à jour.',
  shipped: 'Commande marquée expédiée.',
  label: 'Étiquette créée chez Sendcloud. Télécharge-la et imprime-la.',
  tracking: 'Numéro de suivi récupéré.',
  label_cancelled: 'Étiquette annulée chez Sendcloud.',
  refunded: 'Remboursement envoyé à Stripe.',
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
  const ok = FLASH[c.req.query('ok')] || (c.req.query('okt') || '').slice(0, 300);
  const err = c.req.query('err');
  const undo = c.req.query('undo') ? await undoInfo(db, c.req.query('undo')) : null;
  const flash = undo ? { type: 'ok', text: undo.label, undo } : ok ? { type: 'ok', text: ok } : null;
  const flashErr = err ? { type: 'err', text: err.slice(0, 600) } : null;
  const me = c.get('me');
  const counts = { todo: can(me, 'orders') ? todo?.n : 0, unread: can(me, 'messages') ? unread?.n : 0, returns: can(me, 'returns') ? returns?.n : 0 };
  const ro = me && !me.isAdmin && !allowed(me, 'POST', c.req.path); // « Voir » seulement : les formulaires sont cachés
  return c.html(adminLayout({ title, active, body, settings: c.get('settings') || {}, counts, flash, flashErr, me, ro }), status);
}

const parisDate = (d = new Date()) => new Date(d.getTime() + parisOffset(d) * 60000).toISOString().slice(0, 10);

const SOLD = "status IN ('paid','preparing','shipped','delivered')";
const MONTHS_FR = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const back = (c, id, q) => c.redirect(`/admin/orders/${id}?${q}`, 303);

// ---------- Accueil ----------
admin.get('/', async (c) => {
  const db = c.env.DB;
  const settings = c.get('settings') || {};
  const threshold = parseInt(settings.low_stock_threshold || '3', 10) || 0;
  const mod = `${parisOffset() >= 0 ? '+' : ''}${parisOffset()} minutes`;
  const [days, todo, low, best, unread, speed] = await Promise.all([
    db.prepare(`SELECT date(paid_at, ?) d, count(*) n, sum(total_cents - refunded_cents) s FROM orders
                WHERE ${SOLD} AND paid_at >= datetime('now', '-70 days') GROUP BY d`).bind(mod).all(),
    db.prepare("SELECT * FROM orders WHERE status IN ('paid','preparing') ORDER BY paid_at LIMIT 20").all(),
    db.prepare(`SELECT v.product_id, v.stock, p.name, trim(coalesce(v.size,'') || ' ' || coalesce(v.color,'')) label
                FROM variants v JOIN products p ON p.id = v.product_id WHERE p.active = 1 AND v.stock <= ? ORDER BY v.stock, p.name LIMIT 20`).bind(threshold).all(),
    db.prepare(`SELECT i.name, sum(i.quantity) qty, sum(i.quantity * i.unit_price_cents) cents FROM order_items i JOIN orders o ON o.id = i.order_id
                WHERE o.${SOLD} AND o.paid_at >= datetime('now', '-30 days') GROUP BY i.name ORDER BY qty DESC LIMIT 5`).all(),
    db.prepare('SELECT count(*) n FROM messages WHERE read = 0').first(),
    speedData(db, settings),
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
      todo: todo.results, lowStock: low.results, threshold, best: best.results, unread: unread?.n || 0, chart, today: todayBar(speed), speed: speedCard(speed), wrapped: wrappedBanner(wrappedNotice(settings)),
      see: { money: can(c.get('me'), 'stats'), orders: can(c.get('me'), 'orders'), products: can(c.get('me'), 'products'), messages: can(c.get('me'), 'messages') },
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
  const q = (c.req.query('q') || '').trim().slice(0, 40);
  const where = [ORDER_TABS[tab][1]];
  const binds = [];
  if (q) {
    where.push("(number LIKE ? OR email LIKE ? OR (first_name || ' ' || last_name) LIKE ? OR tracking_number LIKE ?)");
    binds.push(...Array(4).fill(`%${q}%`));
  }
  const PER = 100;
  const pageNo = Math.max(1, Math.min(1000, parseInt(c.req.query('page') || '1', 10) || 1));
  const [list, total, ...counts] = await Promise.all([
    db.prepare(`SELECT o.*, (SELECT coalesce(sum(quantity),0) FROM order_items WHERE order_id = o.id) qty FROM orders o
                WHERE ${where.join(' AND ')} ORDER BY coalesce(paid_at, created_at) DESC LIMIT ${PER} OFFSET ${(pageNo - 1) * PER}`).bind(...binds).all(),
    db.prepare(`SELECT count(*) n FROM orders WHERE ${where.join(' AND ')}`).bind(...binds).first(),
    ...['todo', 'pending'].map((k) => db.prepare(`SELECT count(*) n FROM orders WHERE ${ORDER_TABS[k][1]}`).first()),
  ]);
  return page(c, {
    title: 'Commandes', active: 'orders',
    body: ordersView({ orders: list.results, tab, q, counts: { todo: counts[0]?.n, pending: counts[1]?.n }, months: monthsList(),
      pager: { page: pageNo, pages: Math.max(1, Math.ceil((total?.n || 0) / PER)), total: total?.n || 0 } }),
  });
});

// Commandes → CSV (s'ouvre dans Excel / Numbers)
function ordersCsv(results) {
  const n = (cents) => ((cents || 0) / 100).toFixed(2).replace('.', ',');
  const cell = (v) => { let s = String(v ?? ''); if (/^[=+@\t\r]|^-[^0-9]/.test(s)) s = `'${s}`; return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const rows = [['Numéro', 'Date paiement', 'Client', 'E-mail', 'Pays', 'Sous-total', 'Livraison', 'Remise', 'Code promo', 'Total payé', 'Remboursé', 'Net', 'Statut', 'Canal', 'Paiement', 'Référence paiement', 'Livraison choisie', 'Point relais', 'Suivi', 'Test']];
  for (const o of results) {
    const d = new Date(String(o.paid_at || o.created_at).replace(' ', 'T') + 'Z');
    rows.push([o.number, d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris' }), `${o.first_name} ${o.last_name}`, o.email, o.country,
      n(o.subtotal_cents), n(o.shipping_cents), n(o.discount_cents), o.promo_code || '', n(o.total_cents), n(o.refunded_cents),
      n(o.total_cents - (o.refunded_cents || 0)), STATUS[o.status]?.[0] || o.status,
      o.source === 'manual' ? 'Commande manuelle' : o.source === 'demo' ? 'Démo (test)' : 'Site', o.source !== 'web' ? o.payment_method : o.stripe_intent_id ? 'Stripe (en ligne)' : o.sumup_transaction_code ? 'SumUp (en ligne)' : (o.payment_method || 'En ligne'), o.stripe_intent_id || o.sumup_transaction_code || '', o.shipping_method || '',
      (() => { const pp = pickupOf(o); return pp ? `${pp.name} (${pp.code}), ${pp.address}, ${pp.postalCode} ${pp.city}` : ''; })(), o.tracking_number || '', o.test_mode ? 'oui' : '']);
  }
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

// Export pour la compta (s'ouvre directement dans Excel / Numbers)
admin.get('/orders/export.csv', async (c) => {
  const month = /^\d{4}-\d{2}$/.test(c.req.query('month') || '') ? c.req.query('month') : parisDate().slice(0, 7);
  const mod = `${parisOffset() >= 0 ? '+' : ''}${parisOffset()} minutes`;
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM orders WHERE paid_at IS NOT NULL AND status != 'pending' AND strftime('%Y-%m', paid_at, ?) = ? ORDER BY paid_at`,
  ).bind(mod, month).all();
  const csv = ordersCsv(results);
  return c.body(csv, 200, {
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="loco-commandes-${month}.csv"`,
  });
});

admin.get('/orders/:id{[0-9]+}', async (c) => {
  const order = await loadOrder(c.env.DB, c.req.param('id'));
  if (!order) return page(c, { title: 'Introuvable', active: 'orders', body: placeholderView('Commande introuvable', "Cette commande n'existe pas."), status: 404 });
  if (order.paid_at) await syncInvoices(c.env, order.id).catch((e) => console.error('invoice', e));
  const [{ results: events }, { results: returns }, docs] = await Promise.all([
    c.env.DB.prepare('SELECT * FROM order_events WHERE order_id = ? ORDER BY id DESC').bind(order.id).all(),
    c.env.DB.prepare('SELECT id, type, status, created_at FROM return_requests WHERE order_id = ? ORDER BY id DESC').bind(order.id).all(),
    documentsOf(c.env.DB, order.id),
  ]);
  return page(c, {
    title: order.number, active: 'orders',
    body: orderDetailView({ order, events, returnsCard: orderReturnsCard(returns), docsCard: orderDocsCard(docs), countryName: COUNTRIES[order.country] || order.country, canRefund: can(c.get('me'), 'refunds', 2) && (isConfigured(c.env) || ['manual', 'demo'].includes(order.source)), label: await labelInfo(c.env, order) }),
  });
});

admin.post('/orders/:id{[0-9]+}/status', async (c) => {
  const order = await loadOrder(c.env.DB, c.req.param('id'));
  if (!order) return c.notFound();
  const to = String((await c.req.parseBody()).status || '');
  const undoable = to !== 'cancelled'; // une annulation remet le stock : elle se confirme avant, sans « Annuler »
  try {
    const mail = await changeStatus(c.env, order, to, '', { delayMs: undoable ? MAIL_DELAY_MS : 0 });
    if (mail) later(c, mail);
  } catch (e) { if (e instanceof LabelError) return back(c, order.id, 'err=' + encodeURIComponent(e.message)); throw e; }
  if (!undoable) return back(c, order.id, 'ok=cancelled');
  const token = await saveUndo(c.env.DB, 'status', { orders: [{ id: order.id, from: order.status, to, delivered_at: order.delivered_at }] }, `Statut mis à jour : ${STATUS[to]?.[0] || to}.`);
  return back(c, order.id, `undo=${token}`);
});

// ---------- Étiquette Sendcloud (code commun avec Postmark : src/labels.js) ----------
const labelRoute = (fn, ok) => async (c) => {
  const o = await loadOrder(c.env.DB, c.req.param('id'));
  if (!o) return c.notFound();
  try { await fn(c, o); } catch (e) { if (e instanceof LabelError) return back(c, o.id, 'err=' + encodeURIComponent(e.message)); throw e; }
  return back(c, o.id, c.get('undo') ? `undo=${c.get('undo')}` : `ok=${ok}`);
};

admin.post('/orders/:id{[0-9]+}/label', labelRoute(async (c, o) => {
  const f = await c.req.parseBody();
  await createLabel(c.env, o, { phone: f.phone, l: f.l, w: f.w, h: f.h });
}, 'label'));

// Télécharger l'étiquette (PDF demandé à Sendcloud à chaque fois)
admin.get('/orders/:id{[0-9]+}/label.pdf', async (c) => {
  const o = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(Number(c.req.param('id'))).first();
  if (!hasLabel(o)) return c.notFound();
  try { return await labelPdfResponse(c.env, o, c.req.query('format')); } catch (e) {
    if (e instanceof LabelError) return back(c, o.id, 'err=' + encodeURIComponent(e.message));
    throw e;
  }
});

admin.post('/orders/:id{[0-9]+}/label/refresh', labelRoute(async (c, o) => {
  if (!hasLabel(o)) throw new LabelError('Pas d\'étiquette pour cette commande.');
  await refreshTracking(c.env, o);
}, 'tracking'));

admin.post('/orders/:id{[0-9]+}/label/cancel', labelRoute(async (c, o) => {
  if (!hasLabel(o)) throw new LabelError('Pas d\'étiquette pour cette commande.');
  await cancelLabel(c.env, o);
}, 'label_cancelled'));

admin.post('/orders/:id{[0-9]+}/ship', labelRoute(async (c, o) => {
  const f = await c.req.parseBody();
  const before = { id: o.id, from: o.status, carrier: o.carrier, tracking_number: o.tracking_number, tracking_url: o.tracking_url };
  later(c, await shipOrder(c.env, o, { carrier: f.carrier, tracking: f.tracking_number, delayMs: MAIL_DELAY_MS }));
  c.set('undo', await saveUndo(c.env.DB, 'ship', { orders: [before] }, 'Commande marquée expédiée (e-mail au client dans quelques secondes).'));
}, 'shipped'));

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
  const manual = ['manual', 'demo'].includes(order.source); // démo : remboursement seulement enregistré
  if ((!order.stripe_intent_id && !manual && !order.gift_cents) || ['pending', 'refunded', 'cancelled'].includes(order.status)) return fail('Cette commande ne peut pas être remboursée.');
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
  // Carte cadeau : l'argent payé par carte bancaire est remboursé d'abord, le reste revient sur la carte cadeau
  const paidByCard = order.total_cents - (order.gift_cents || 0);
  const cardLeft = Math.max(0, paidByCard - ((order.refunded_cents || 0) - (order.gift_refunded_cents || 0)));
  const toCard = Math.min(amount, cardLeft);
  const toGift = amount - toCard;
  // Commande manuelle : payée hors site, le remboursement est seulement enregistré ici
  if (!manual && toCard > 0 && !order.stripe_intent_id) return fail('Cette commande a été payée avec l\'ancien système (SumUp) : rembourse-la depuis SumUp.');
  if (!manual && toCard > 0) try {
    // Clé anti-doublon : un double clic ne rembourse jamais deux fois
    await refundPayment(c.env, order.stripe_intent_id, toCard, `refund-${order.id}-${order.refunded_cents || 0}-${toCard}`);
  } catch (e) {
    console.error('refund', e, e instanceof StripeError ? JSON.stringify(e.body) : '');
    return fail(`Stripe a refusé le remboursement : ${e.message.replace(/^Stripe: /, '')}`);
  }
  if (toGift > 0) await creditOrder(db, order, toGift, `Remboursement de la commande ${order.number || ''}`.trim());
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
  await syncInvoices(c.env, order.id).catch((e) => console.error('credit note', e)); // avoir
  later(c, notifyOrder(c.env, 'order_refunded', order.id, { refund_cents: amount }));
  if (toGift > 0) return back(c, order.id, 'okt=' + encodeURIComponent(`Remboursement fait : ${toCard ? `${(toCard / 100).toFixed(2).replace('.', ',')} € sur la carte bancaire (Stripe) et ` : ''}${(toGift / 100).toFixed(2).replace('.', ',')} € remis sur la carte cadeau.`));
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
  if (action === 'delete') {
    const token = await deleteMessageUndoable(db, id);
    return c.redirect(`/admin/messages${token ? `?undo=${token}` : ''}`, 303);
  }
  await db.prepare('UPDATE messages SET read = ? WHERE id = ?').bind(action === 'read' ? 1 : 0, id).run();
  return c.redirect('/admin/messages', 303);
});

// ---------- Autres pages ----------
teamRoutes(admin, page);
toolsRoutes(admin, page, { tabs: notifTabs, header: notifHeader }); // avant notificationRoutes (/notifications/devices)
healthRoutes(admin, page);
bulkRoutes(admin, { later, ordersCsv });
productRoutes(admin, page);
shopRoutes(admin, page);
accountingRoutes(admin, page);
editorRoutes(admin);
returnRoutes(admin, page);
customerRoutes(admin, page);
waitlistRoutes(admin, page);
welcomeRoutes(admin, page);
giftCardRoutes(admin, page);
offerRoutes(admin, page);
domainRoutes(admin, page);
statsRoutes(admin, page);
wrappedRoutes(admin, page);
manualOrderRoutes(admin, page);
notificationRoutes(admin, page);
postmarkRoutes(admin, page);
atelierRoutes(admin, page);

// Anciennes pages (remplacées par l'éditeur visuel) : on y renvoie les vieux liens
for (const old of ['/shop', '/menus', '/shop/slides', '/shop/pages', '/shop/pages/*']) admin.get(old, (c) => c.redirect('/admin/editor', 303));

admin.notFound((c) => c.redirect('/admin', 303));

export default admin;
