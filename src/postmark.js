// Postmark : l'appli de préparation des colis (iPad), servie sur /postmark/ avec son propre nom et sa propre icône.
// Les données viennent toutes de la boutique : catalogue, commandes, étiquettes Sendcloud, expédition.
// Connexion : mêmes appareils de confiance et mêmes profils que l'admin (écran « Qui prépare ? » + code, src/admin/gate.js),
// avec une session à part (cookie HttpOnly, SameSite=Lax, chemin /postmark).
import { Hono } from 'hono';
import { currentStaff, endSession, renewSession, sameOrigin } from './admin/auth.js';
import { gate } from './admin/gate.js';
import { actorStore, avatarHtml, describeAction, fullName, logAction } from './team.js';
import { COUNTRIES, orderNumber } from './orders.js';
import { pickupOf } from './shipping.js';
import { SendcloudError, sendcloudConfigured, sendcloudReasonFr, serviceCode, shippingMethods } from './sendcloud.js';
import { media } from './views/layout.js';
import { carrierOf, changeStatus, createLabel, hasLabel, productWeights, weighItems, weightGaps, labelPdfResponse, LabelError, loadOrder, refreshTracking, cancelLabel, shipOrder } from './labels.js';
import indexHtml from '../public/postmark/index.html';
import pdfJs from '../public/postmark/pdf.min.js';
import pdfWorkerJs from '../public/postmark/pdf.worker.min.js';
import manifest from '../public/postmark/manifest.json';
import favicon from '../public/postmark/favicon.svg';
import icon192 from '../public/postmark/icon-192.png';
import icon512 from '../public/postmark/icon-512.png';
import appleIcon from '../public/postmark/apple-touch-icon.png';

const pm = new Hono();

// Version de l'appli (lue dans index.html) : affichée dans l'admin
export const APP_VERSION = (indexHtml.match(/const APP_VERSION = '([\d.]+)'/) || [])[1] || '';

// Éléments à ajouter dans chaque colis (stickers, petits cadeaux…) : gardés par la boutique, modifiables dans l'admin et sur l'iPad
export const cleanExtras = (list) => (Array.isArray(list) ? list : [])
  .map((x) => String(x ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 60)).filter(Boolean).slice(0, 20);
export async function readExtras(db) {
  const r = await db.prepare("SELECT value FROM settings WHERE key = 'postmark_extras'").first();
  if (!r) return null; // jamais enregistré : l'iPad garde sa liste et l'envoie
  try { return cleanExtras(JSON.parse(r.value)); } catch { return []; }
}
export const saveExtras = (db, list) => db.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('postmark_extras', ?)").bind(JSON.stringify(cleanExtras(list))).run();

const FILES = {
  '/': [indexHtml, 'text/html; charset=utf-8', 'no-cache'],
  '/pdf.min.js': [pdfJs, 'text/javascript; charset=utf-8', 'public, max-age=604800'],
  '/pdf.worker.min.js': [pdfWorkerJs, 'text/javascript; charset=utf-8', 'public, max-age=604800'],
  '/manifest.json': [manifest, 'application/manifest+json; charset=utf-8', 'public, max-age=3600'],
  '/favicon.svg': [favicon, 'image/svg+xml', 'public, max-age=86400'],
  '/icon-192.png': [icon192, 'image/png', 'public, max-age=86400'],
  '/icon-512.png': [icon512, 'image/png', 'public, max-age=86400'],
  '/apple-touch-icon.png': [appleIcon, 'image/png', 'public, max-age=86400'],
};

// Règles de sécurité de la page (CSP) : seuls nos propres scripts (empreintes SHA-256 des scripts de la page)
// peuvent tourner, et l'appli ne peut parler qu'à la boutique (connect-src 'self') : rien ne peut partir ailleurs.
let csp = null;
async function pageCsp() {
  if (csp) return csp;
  const hashes = [];
  for (const m of indexHtml.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)) {
    if (/<script[^>]*\ssrc=/.test(m[0])) continue;
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(m[1]));
    hashes.push(`'sha256-${btoa(String.fromCharCode(...new Uint8Array(d)))}'`);
  }
  csp = ["default-src 'none'", `script-src 'self' ${hashes.join(' ')}`, "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:", "font-src 'self' data: blob:", "connect-src 'self'", "worker-src 'self' blob:",
    "manifest-src 'self'", "media-src 'self' data: blob:", "form-action 'self'", "frame-ancestors 'none'",
    "base-uri 'none'", "object-src 'none'"].join('; ');
  return csp;
}

pm.use('*', async (c, next) => {
  await next();
  c.header('x-robots-tag', 'noindex, nofollow, noarchive, nosnippet, noimageindex');
  c.header('referrer-policy', 'no-referrer');
  c.header('x-frame-options', 'DENY');
  c.header('cross-origin-opener-policy', 'same-origin');
  c.header('cross-origin-resource-policy', 'same-origin');
  c.header('content-security-policy', await pageCsp());
});

// ---------- API (JSON) ----------
const api = new Hono();
const fail = (c, message, status = 400) => c.json({ error: message }, status);

api.use('*', async (c, next) => {
  c.header('cache-control', 'no-store');
  if (c.req.method !== 'GET' && !sameOrigin(c)) return fail(c, 'Requête refusée.', 403);
  const me = await currentStaff(c, 'postmark');
  if (!me) return fail(c, 'Connexion nécessaire.', 401);
  c.set('me', me);
  await renewSession(c, me);
  await actorStore.run({ id: me.id, name: me.first_name, multi: me.multi }, () => next());
  // Historique de l'équipe
  if (c.req.method === 'POST' && c.res.status < 400) {
    const d = await describeAction(c.env.DB, 'postmark', 'POST', c.req.path, {}).catch(() => null);
    if (d) await logAction(c.env.DB, { staffId: me.id, app: 'postmark', text: d.text, orderId: d.orderId || null, deviceId: me.device?.id });
  }
});

// Se déconnecter / changer de profil (l'appareil reste autorisé)
api.post('/logout', async (c) => {
  const me = c.get('me');
  endSession(c, 'postmark');
  await logAction(c.env.DB, { staffId: me.id, app: 'postmark', kind: 'login', text: 'Déconnexion de Postmark', deviceId: me.device?.id });
  return c.json({ ok: true, go: '/postmark/login' });
});

// Variante lisible : « M / Black »
const vLabel = (v) => [v.size, v.color].filter(Boolean).join(' / ');
const iso = (d) => (d ? `${String(d).replace(' ', 'T')}${/Z|[+-]\d\d:?\d\d$/.test(d) ? '' : 'Z'}` : null);

// Démarrage de l'iPad : Sendcloud répond-il ? (liste des tarifs, gardée 6 h par le serveur)
api.get('/check', async (c) => {
  if (!sendcloudConfigured(c.env)) return c.json({ sendcloud: 'off', message: sendcloudReasonFr('not_configured') });
  try { await shippingMethods(c.env, { timeout: 6000 }); return c.json({ sendcloud: 'ok' }); }
  catch (e) { return c.json({ sendcloud: 'error', message: e instanceof SendcloudError ? sendcloudReasonFr(e.message) : 'Sendcloud ne répond pas.' }); }
});

// Tout ce dont l'appli a besoin : catalogue (une ligne par variante) + commandes à préparer et expédiées depuis 30 jours
api.get('/data', async (c) => {
  const db = c.env.DB;
  const [vars, ords] = await Promise.all([
    db.prepare(`SELECT v.id, v.product_id, v.size, v.color, v.sku, v.barcode, v.stock, coalesce(v.price_cents, p.price_cents) price_cents,
                       p.name, p.weight_g, p.active,
                       (SELECT image_key FROM product_images WHERE product_id = p.id ORDER BY position, id LIMIT 1) image_key
                FROM variants v JOIN products p ON p.id = v.product_id ORDER BY p.name, v.position, v.id`).all(),
    db.prepare(`SELECT * FROM orders WHERE status IN ('paid','preparing')
                OR (status IN ('shipped','delivered') AND shipped_at >= datetime('now', '-30 days'))
                ORDER BY coalesce(paid_at, created_at) LIMIT 300`).all(),
  ]);
  const orders = ords.results;
  const ids = orders.map((o) => o.id);
  let items = [];
  if (ids.length) {
    items = (await db.prepare(`SELECT i.*, coalesce(v.barcode, '') barcode, coalesce(v.sku, '') cur_sku FROM order_items i LEFT JOIN variants v ON v.id = i.variant_id
                               WHERE i.order_id IN (${ids.map(() => '?').join(',')}) ORDER BY i.id`).bind(...ids).all()).results;
  }
  const prods = await productWeights(db, items);
  const ready = sendcloudConfigured(c.env);
  // Dernière visite de l'iPad (affichée dans l'admin), notée au plus toutes les 5 minutes
  const seen = c.req.header('x-postmark-version') ? String(c.req.header('x-postmark-version')).replace(/[^\d.]/g, '').slice(0, 12) : '';
  try {
    c.executionCtx.waitUntil(db.prepare(`INSERT INTO settings (key, value) VALUES ('postmark_seen', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value
      WHERE json_extract(settings.value, '$.at') < datetime('now', '-5 minutes') OR json_extract(settings.value, '$.v') != json_extract(excluded.value, '$.v')`)
      .bind(JSON.stringify({ at: new Date().toISOString().slice(0, 19).replace('T', ' '), v: seen })).run());
  } catch { /* local */ }
  const me = c.get('me');
  return c.json({
    me: { name: fullName(me), first: me.first_name, role: me.roleName, avatar: avatarHtml(me, 'sm'), multi: me.multi },
    sendcloud: ready,
    extras: await readExtras(db),
    products: vars.results.map((v) => ({
      id: v.id, productId: v.product_id, name: v.name, variant: vLabel(v), price: (v.price_cents || 0) / 100,
      weight: v.weight_g || null, sku: v.sku || '', barcode: v.barcode || '', imageUrl: media(v.image_key) || null, active: !!v.active, stock: v.stock ?? null,
    })),
    orders: orders.map((o) => {
      const its = items.filter((i) => i.order_id === o.id);
      const pp = pickupOf(o);
      const w = weighItems(its, prods);
      const service = o.source === 'manual' ? '' : serviceCode(o.shipping_carrier);
      const country = COUNTRIES[o.country] || o.country;
      return {
        id: o.id, number: orderNumber(o.id), date: iso(o.paid_at || o.created_at), status: o.status, source: o.source,
        test: !!o.test_mode, customer: `${o.first_name} ${o.last_name}`.trim(), phone: o.phone,
        address: [`${o.first_name} ${o.last_name}`.trim(), o.address1, o.address2, `${o.postal_code} ${o.city}`.trim(), country].filter(Boolean),
        country: o.country, method: o.shipping_method || '', service,
        pickup: pp ? { code: pp.code, name: pp.name, address: pp.address, postalCode: pp.postalCode, city: pp.city, locker: !!pp.locker } : null,
        weight: w.grams, weightGaps: weightGaps(w), labelId: hasLabel(o) ? o.label_id : '', labelPending: o.label_id === 'pending', demo: o.source === 'demo', labelCost: o.label_cost_cents, tracking: o.tracking_number || '', trackingUrl: o.tracking_url || '',
        canLabel: !!service && (ready || o.source === 'demo') && !o.label_id && ['paid', 'preparing'].includes(o.status),
        shippedAt: iso(o.shipped_at),
        items: its.map((i) => ({
          id: i.id, vid: i.variant_id, pid: i.product_id, name: i.name, variant: i.variant_label || '', sku: i.cur_sku || i.sku || '', oldSku: i.cur_sku && i.sku && i.cur_sku !== i.sku ? i.sku : '', barcode: i.barcode || '',
          quantity: i.quantity, gift: !!i.is_gift, weight: (prods.has(i.product_id) ? prods.get(i.product_id).weight_g : i.weight_g) || null, imageUrl: media(i.image_key) || null,
        })),
      };
    }),
  });
});

// Éléments à ajouter dans les colis : enregistrés depuis l'iPad
api.post('/settings', async (c) => {
  let body = {};
  try { body = await c.req.json(); } catch { /* vide */ }
  if (!Array.isArray(body.extras)) return fail(c, 'Réglages illisibles.');
  await saveExtras(c.env.DB, body.extras);
  return c.json({ extras: await readExtras(c.env.DB) });
});

// Codes-barres créés par Postmark : gardés sur la variante (seulement si elle n'en a pas encore)
const eanOk = (c) => {
  if (!/^\d{13}$/.test(c)) return false;
  let s = 0; for (let i = 0; i < 12; i++) s += Number(c[i]) * (i % 2 ? 3 : 1);
  return String((10 - (s % 10)) % 10) === c[12];
};
api.post('/barcodes', async (c) => {
  const db = c.env.DB;
  let body = {};
  try { body = await c.req.json(); } catch { /* vide */ }
  const list = (Array.isArray(body.items) ? body.items : []).slice(0, 500)
    .map((x) => ({ id: Number(x?.id) || 0, barcode: String(x?.barcode || '') })).filter((x) => x.id && eanOk(x.barcode));
  if (list.length) {
    const used = new Set((await db.prepare("SELECT barcode FROM variants WHERE barcode != ''").all()).results.map((r) => r.barcode));
    const stmts = [];
    for (const x of list) {
      if (used.has(x.barcode)) continue;
      used.add(x.barcode);
      stmts.push(db.prepare("UPDATE variants SET barcode = ? WHERE id = ? AND barcode = ''").bind(x.barcode, x.id));
    }
    if (stmts.length) await db.batch(stmts);
  }
  const ids = list.map((x) => x.id);
  const saved = ids.length ? (await db.prepare(`SELECT id, barcode FROM variants WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results : [];
  return c.json({ barcodes: saved });
});

// Actions sur une commande
const later = (c, p) => { p = p?.wait || p; if (!p) return; try { c.executionCtx.waitUntil(p); } catch { /* local */ } };
const orderAction = (fn) => async (c) => {
  const o = await loadOrder(c.env.DB, c.req.param('id'));
  if (!o) return fail(c, 'Commande introuvable.', 404);
  let body = {};
  if (c.req.method === 'POST') { try { body = await c.req.json(); } catch { /* vide */ } }
  try {
    const out = await fn(c, o, body);
    return out instanceof Response ? out : c.json({ ok: true, ...(out || {}) });
  } catch (e) {
    if (e instanceof LabelError) return fail(c, e.message);
    console.error('postmark', e);
    return fail(c, 'Erreur inattendue. Réessaie dans un instant.', 500);
  }
};

// Préparation commencée : « Payée » → « En préparation » (e-mail au client si activé dans Notifications)
api.post('/orders/:id{[0-9]+}/start', orderAction(async (c, o) => {
  if (o.status === 'paid') later(c, await changeStatus(c.env, o, 'preparing', 'Postmark'));
}));

api.post('/orders/:id{[0-9]+}/label', orderAction(async (c, o) => {
  const r = await createLabel(c.env, o, { from: 'Postmark' });
  return { tracking: r.tracking, method: r.method, cost: r.cost, demo: !!r.demo };
}));

api.get('/orders/:id{[0-9]+}/label.pdf', orderAction(async (c, o) => {
  if (!hasLabel(o)) throw new LabelError('Pas d\'étiquette pour cette commande.');
  return labelPdfResponse(c.env, o, 'a6');
}));

api.post('/orders/:id{[0-9]+}/label/refresh', orderAction(async (c, o) => {
  if (!hasLabel(o)) throw new LabelError('Pas d\'étiquette pour cette commande.');
  return { tracking: await refreshTracking(c.env, o) };
}));

api.post('/orders/:id{[0-9]+}/label/cancel', orderAction(async (c, o) => {
  if (!hasLabel(o)) throw new LabelError('Pas d\'étiquette pour cette commande.');
  await cancelLabel(c.env, o);
}));

// Colis parti : « Expédiée » + e-mail avec le suivi (numéro Sendcloud, ou celui saisi pour une étiquette faite autrement)
api.post('/orders/:id{[0-9]+}/ship', orderAction(async (c, o, b) => {
  const tracking = hasLabel(o) ? o.tracking_number : String(b.tracking || '');
  const carrier = hasLabel(o) ? carrierOf(o.shipping_carrier) : (['mondialrelay', 'colissimo'].includes(b.carrier) ? b.carrier : 'other');
  later(c, await shipOrder(c.env, o, { carrier, tracking, from: 'Postmark' }));
}));

// Écran d'entrée : « Qui prépare ? » puis code (commun avec l'admin)
pm.get('/login', (c) => gate(c, 'postmark'));

pm.route('/api', api);
pm.all('/api/*', (c) => fail(c, 'Introuvable.', 404));

// ---------- Fichiers de l'appli ----------
pm.get('/*', (c) => {
  const f = FILES[c.req.path.slice('/postmark'.length) || '/'];
  if (!f) return c.notFound();
  return new Response(f[0], { headers: { 'content-type': f[1], 'cache-control': f[2] } });
});

export default pm;
