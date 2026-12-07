import { isParisMonday, sendWeekly } from './weekly.js';
import { Hono } from 'hono';
import { getCartLines, getCategories, getPage, getProductBySlug, getSettings, getSlides, listProducts, SORTS } from './db.js';
import { breadcrumbLd, layout, media, money, productLd } from './views/layout.js';
import { serveStatic } from './static.js';
import admin from './admin/index.js';
import postmark from './postmark.js';
import { get404, getClosed, isClosed } from './special.js';
import { fillHolidayDates, fillVat, holidayActive, returnExtension } from './legal.js';
import { createReturn, lookupOrder, MAX_PHOTOS, REASONS, ReturnError, uploadReturnFile } from './returns.js';
import { isLoggedIn } from './admin/auth.js';
import { getHomeSections } from './theme.js';
import { createBackup } from './backup.js';
import { processWaitlist, subscribe } from './waitlist.js';
import { confirmSignup, offerText, pruneWelcome, signup } from './welcome.js';
import { documentsOf, documentsPdf, pdfResponse, syncInvoices } from './invoices.js';
import { cardCode, giftSettings, GiftError, parisDate, processGiftCards, pruneGift, releaseStale, startGiftPurchase, verifyGiftPayment } from './giftcards.js';
import { giftBuyView, giftOrderView, giftRevealView, giftTile } from './views/gift.js';
import { isBot, parisDay, pruneStats, recordHit } from './stats.js';
import { pushAll } from './push.js';
import { COUNTRIES, CheckoutError, getOrderByToken, shippingCountries, startCheckout, verifyOrderPayment } from './orders.js';
import { isConfigured, isTestMode, readWebhook, StripeError } from './stripe.js';
import { quoteCart } from './promos.js';
import { rateFor } from './shipping.js';
import { franceShipping, googleFeed, indexNowKey, itemListLd, organizationLd, productMeta, productSeoData, returnPolicyLd, shippingLd, sitemapXml } from './seo.js';
import { addReply, cleanBody, loadThread, newToken } from './messages.js';
import { relayPoints, serviceCode } from './sendcloud.js';
import { notifyMessage } from './email.js';
import { ROBOT_MESSAGE, TURNSTILE_SCRIPT, turnstileKey, verifyTurnstile } from './turnstile.js';
import {
  cartView, categoryView, checkoutView, closedView, contactView, conversationView, orderView, returnsView, homeView, notFoundView,
  productsView, productView, searchView, textPageView, welcomeView,
} from './views/pages.js';

const app = new Hono();

// ---------- Sécurité : en-têtes sur toutes les réponses + limite de requêtes par adresse ----------
// Limites (par adresse IP et par minute, via les « rate limiters » gratuits de Cloudflare) :
// RL_STRICT 10/min (connexion admin, contact), RL_MEDIUM 30/min (paiement, retours), RL_LOOSE 120/min (panier, stats)
const LIMITS = [
  [(m, p) => m === 'POST' && (p === '/api/waitlist' || p === '/api/welcome' || p === '/admin/login' || p === '/admin/gate/request' || p === '/admin/gate/pin' || p === '/contact' || p.startsWith('/messages/')), 'RL_STRICT'],
  [(m, p) => m === 'POST' && (p === '/api/checkout' || p.startsWith('/api/returns') || p.startsWith('/api/orders/') || p.startsWith('/api/gift-cards')) || p === '/api/pickup-points' || p.startsWith('/gift/') || /^\/order\/[^/]+\/invoice\//.test(p), 'RL_MEDIUM'],
  [(m, p) => (m === 'POST' && (p === '/api/cart' || p === '/api/quote' || p === '/api/hit')) || p === '/api/search' || p === '/api/terminal/shop' || p === '/admin/gate/status' || p === '/admin/login' || p === '/postmark/login', 'RL_LOOSE'],
  // Postmark : actions sur les commandes (étiquettes, expédition) limitées, lecture plus large
  [(m, p) => m === 'POST' && p.startsWith('/postmark/api/'), 'RL_MEDIUM'],
  [(m, p) => p.startsWith('/postmark/api/'), 'RL_LOOSE'],
];
const TOO_MANY = 'Too many requests. Please wait a minute and try again.';
app.use('*', async (c, next) => {
  const p = c.req.path;
  const rule = LIMITS.find(([test]) => test(c.req.method, p));
  const limiter = rule && c.env[rule[1]];
  if (limiter) {
    const ip = c.req.header('cf-connecting-ip') || 'local';
    try {
      const { success } = await limiter.limit({ key: `${p.split('/').slice(0, 3).join('/')}:${ip}` });
      if (!success) {
        if (p === '/api/hit') return c.body(null, 204);
        if (p.startsWith('/postmark/api/')) return c.json({ error: 'Trop de demandes d\'un coup. Patiente une minute puis réessaie.' }, 429);
        return p.startsWith('/api/') ? c.json({ error: TOO_MANY }, 429) : c.text(TOO_MANY, 429);
      }
    } catch (e) { console.error('ratelimit', e); }
  }
  await next();
  const h = c.res.headers;
  try {
    h.set('x-content-type-options', 'nosniff');
    if (!h.has('referrer-policy')) h.set('referrer-policy', 'strict-origin-when-cross-origin');
    h.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), usb=(), interest-cohort=()');
    if (new URL(c.req.url).protocol === 'https:') h.set('strict-transport-security', 'max-age=31536000');
    // Le site ne peut pas être affiché dans le cadre d'un autre site (sauf l'aperçu de l'éditeur, même site)
    if (!h.has('x-frame-options')) h.set('x-frame-options', 'SAMEORIGIN');
    if (!h.has('content-security-policy')) h.set('content-security-policy', "frame-ancestors 'self'; object-src 'none'; base-uri 'self'");
  } catch { /* réponse aux en-têtes non modifiables */ }
});

// Réglages + catégories chargés pour chaque page (menu, bandeau, logo)
app.use('*', async (c, next) => {
  const p = c.req.path;
  // Jamais dans Google : l'admin, l'aperçu de l'éditeur, panier / paiement / commandes,
  // et tout le site de test *.workers.dev (seul le vrai domaine sera référencé)
  const hidden = new URL(c.req.url).hostname.endsWith('.workers.dev') || p.startsWith('/admin') || p.startsWith('/postmark')
    || c.req.query('_preview') === '1' || ['/cart', '/checkout', '/__closed'].includes(p) || p.startsWith('/order/') || p.startsWith('/messages/') || p.startsWith('/api/')
    || p.startsWith('/gift/') || p.startsWith('/gift-card/order/');
  const file = serveStatic(p);
  if (file) {
    if (hidden && !file.headers.has('x-robots-tag')) file.headers.set('x-robots-tag', 'noindex, nofollow');
    return file;
  }
  // Outil de détourage de l'Atelier : moteur ONNX Runtime et modèle BiRefNet (gros fichiers, gardés dans R2)
  const bg = /^\/admin-assets\/bg\/([a-z0-9._-]+\.(?:mjs|wasm|onnx))$/.exec(p);
  if (bg) {
    const obj = await c.env.MEDIA.get(`tools/bg/${bg[1]}`);
    if (!obj) return c.notFound();
    const ext = bg[1].split('.').pop();
    return new Response(obj.body, { headers: {
      'content-type': { mjs: 'text/javascript; charset=utf-8', wasm: 'application/wasm', onnx: 'application/octet-stream' }[ext],
      'content-length': String(obj.size), 'cache-control': 'public, max-age=31536000, immutable', etag: obj.httpEtag,
      'x-robots-tag': 'noindex, nofollow', 'x-content-type-options': 'nosniff',
    } });
  }
  if (hidden) c.header('x-robots-tag', 'noindex, nofollow');
  // Postmark (appli de préparation des colis) : à part, jamais fermée avec la boutique
  if (p.startsWith('/media/') || p.startsWith('/api/') || p === '/postmark' || p.startsWith('/postmark/')) return next();
  let [settings, categories] = await Promise.all([getSettings(c.env.DB), getCategories(c.env.DB)]);
  // Aperçu de l'éditeur visuel : les modifications non publiées s'affichent (seulement pour l'admin connecté)
  if (c.req.query('_preview') === '1' && !p.startsWith('/admin') && await isLoggedIn(c)) {
    let draft = {};
    try { draft = JSON.parse(settings.draft || '{}'); } catch { /* vide */ }
    settings = { ...settings, ...(draft.settings || {}) };
    c.set('preview', draft);
    c.header('cache-control', 'no-store');
  }
  c.set('settings', settings);
  c.set('categories', categories);
  // www.lococlothings.com → lococlothings.com (une seule adresse pour Google)
  if (settings.domain_name && new URL(c.req.url).hostname === `www.${settings.domain_name}`) {
    const u = new URL(c.req.url);
    return c.redirect(`https://${settings.domain_name}${u.pathname}${u.search}`, 301);
  }
  // Domaine basculé : les pages publiques de l'ancienne adresse *.workers.dev renvoient vers le vrai domaine
  // (admin, Postmark, API (webhook Stripe), fichiers et aperçu de l'éditeur restent servis aux deux adresses)
  if (settings.domain_live === '1' && settings.domain_name && ['GET', 'HEAD'].includes(c.req.method) && !c.req.query('_preview')) {
    const u = new URL(c.req.url);
    if (u.hostname.endsWith('.workers.dev') && !/^\/(admin|admin-assets|postmark|api|media|js|css|fonts|vendor|img)(\/|$)/.test(u.pathname)) {
      return c.redirect(`https://${settings.domain_name}${u.pathname}${u.search}`, 301);
    }
  }
  // Aperçu de la page « boutique fermée » dans l'éditeur
  if (p === '/__closed' && c.get('preview')) {
    return c.html(layout(c, { title: getClosed(settings).title, bare: true, bodyClass: 'is-closed', body: closedView(getClosed(settings), settings) }));
  }
  // Boutique fermée : les visiteurs voient la page de fermeture (l'admin connectée voit le site normal)
  // Les pages de suivi de commande restent accessibles (paiements en cours, clients existants)
  if (isClosed(settings) && !p.startsWith('/admin') && !p.startsWith('/order/') && !p.startsWith('/gift/') && !p.startsWith('/gift-card/order/') && !p.startsWith('/api/gift-cards/') && p !== '/returns' && p !== '/robots.txt' && p !== '/favicon.ico' && !p.startsWith('/apple-touch-icon') && p !== '/api/waitlist' && !/^\/[a-f0-9]{32}\.txt$/.test(p)) {
    if (await isLoggedIn(c)) c.set('closedNotice', true);
    else {
      c.header('cache-control', 'no-store');
      return c.html(layout(c, { title: getClosed(settings).title, bare: true, bodyClass: 'is-closed', body: closedView(getClosed(settings), settings) }), 503);
    }
  }
  await next();
});

const sortParam = (c) => (SORTS[c.req.query('sort')] ? c.req.query('sort') : 'name-asc');

// ---------- Images (stockage R2) ----------
app.get('/media/*', async (c) => {
  const key = decodeURIComponent(c.req.path.slice('/media/'.length));
  // Les sauvegardes (données clients) ne sont jamais servies publiquement
  // Les sauvegardes et les fichiers des demandes de retour (données clients) ne sont jamais servis publiquement
  if (key.startsWith('backups/') || key.startsWith('returns/') || key.includes('..')) return c.notFound();
  // Lecture par morceaux (vidéos : Safari sur iPhone l'exige)
  const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header('range') || '');
  const opt = range && (range[1] || range[2])
    ? (range[1] ? { offset: Number(range[1]), ...(range[2] ? { length: Number(range[2]) - Number(range[1]) + 1 } : {}) } : { suffix: Number(range[2]) })
    : null;
  let obj;
  try { obj = await c.env.MEDIA.get(key, opt ? { range: opt } : undefined); } catch { return c.body(null, 416); }
  if (!obj) return c.notFound();
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get('content-type')) headers.set('content-type', guessType(key));
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('etag', obj.httpEtag);
  headers.set('accept-ranges', 'bytes');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  if (opt && obj.range) {
    const off = obj.range.offset ?? (obj.size - obj.range.suffix);
    const len = obj.range.length ?? (obj.size - off);
    headers.set('content-range', `bytes ${off}-${off + len - 1}/${obj.size}`);
    headers.set('content-length', String(len));
    return new Response(obj.body, { status: 206, headers });
  }
  return new Response(obj.body, { headers });
});

function guessType(key) {
  const ext = key.split('.').pop().toLowerCase();
  return { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm' }[ext] || 'application/octet-stream';
}

// ---------- Pages publiques ----------
app.get('/', async (c) => {
  const db = c.env.DB;
  const settings = c.get('settings');
  const sections = getHomeSections(settings, settings.home_sections ? [] : await getSlides(db));
  // Produits de chaque section « Produits »
  const products = {};
  await Promise.all(sections.filter((x) => x.type === 'products' && !x.hidden).map(async (x) => {
    const cat = x.source === 'category' ? c.get('categories').find((k) => k.slug === x.category) : null;
    products[x.id] = await listProducts(db, {
      featured: x.source === 'featured',
      categoryId: x.source === 'category' ? (cat?.id || -1) : undefined,
      sort: x.source === 'all' ? 'name-asc' : 'newest',
      limit: x.limit,
    });
  }));
  // Produit de chaque section « Produit mis en avant » (seulement s'il est visible sur le site)
  const featured = {};
  await Promise.all(sections.filter((x) => x.type === 'featured_product' && x.product && !x.hidden).map(async (x) => {
    featured[x.id] = await getProductBySlug(db, x.product);
  }));
  const origin = new URL(c.req.url).origin; const s = c.get('settings');
  const ld = [organizationLd(s, origin),
  { '@context': 'https://schema.org', '@type': 'WebSite', name: s.site_title || 'LOCO Clothings', url: `${origin}/`,
    potentialAction: { '@type': 'SearchAction', target: `${origin}/search?q={search_term_string}`, 'query-input': 'required name=search_term_string' } }];
  return c.html(layout(c, { active: 'home', ld, body: homeView({ sections, data: { products, featured, gift: await giftOn(c) } }) }));
});

app.get('/products', async (c) => {
  const slug = c.req.query('category');
  if (slug) {
    const sort = c.req.query('sort');
    return c.redirect(`/category/${encodeURIComponent(slug)}${sort ? `?sort=${encodeURIComponent(sort)}` : ''}`);
  }
  const sort = sortParam(c);
  const products = await listProducts(c.env.DB, { sort });
  const origin = new URL(c.req.url).origin;
  const ld = [itemListLd(origin, 'Products', products), breadcrumbLd(origin, [['Home', '/'], ['Products', '/products']])];
  return c.html(layout(c, { title: 'Products', active: 'shop', ld, body: productsView({ products, categories: c.get('categories'), sort, extra: giftSettings(c.get('settings')).in_all && await giftOn(c) ? giftTile() : '' }) }));
});

app.get('/category/:slug', async (c) => {
  const category = c.get('categories').find((x) => x.slug === c.req.param('slug'));
  if (!category) return c.notFound();
  const sort = sortParam(c);
  const products = await listProducts(c.env.DB, { categoryId: category.id, sort });
  const origin = new URL(c.req.url).origin;
  const ld = [itemListLd(origin, category.name, products), breadcrumbLd(origin, [['Home', '/'], ['Products', '/products'], [category.name, `/category/${category.slug}`]])];
  return c.html(layout(c, { title: category.name, active: 'shop', ld, body: categoryView({ category, products, sort, extra: giftSettings(c.get('settings')).cats.includes(category.slug) && await giftOn(c) ? giftTile() : '' }) }));
});

app.get('/product/:slug', async (c) => {
  const product = await getProductBySlug(c.env.DB, c.req.param('slug'));
  if (!product) return c.notFound();
  const others = await listProducts(c.env.DB, { excludeId: product.id, sort: 'newest', limit: 4 });
  const url = new URL(c.req.url);
  return c.html(layout(c, {
    title: product.name,
    description: product.seo_description,
    image: product.images[0],
    active: 'shop',
    ogType: 'product',
    meta: productMeta(product),
    ld: [productLd(product, url.origin, c.get('settings'), {
      shipping: shippingLd(await franceShipping(c.get('settings'), product)),
      returns: returnPolicyLd(c.get('settings'), url.origin),
    }), breadcrumbLd(url.origin, [['Home', '/'], ['Products', '/products'],
      ...(product.category_slug ? [[product.category_name, `/category/${product.category_slug}`]] : []), [product.name, `/product/${product.slug}`]])],
    body: productView({ product, others, url: url.origin + url.pathname }),
  }));
});

app.get('/search', async (c) => {
  const q = (c.req.query('q') || '').trim().slice(0, 100);
  const products = q ? await listProducts(c.env.DB, { q, sort: 'name-asc' }) : [];
  const giftHit = q && /gift|card|cadeau|present|voucher/i.test(q) && await giftOn(c);
  return c.html(layout(c, { title: 'Search', body: searchView({ q, products, extra: giftHit ? giftTile() : '' }) }));
});

// Suggestions en direct (barre de recherche) : quelques produits, ceux dont le NOM correspond d'abord
app.get('/api/search', async (c) => {
  const q = (c.req.query('q') || '').trim().slice(0, 100);
  if (q.length < 2 || isClosed(await getSettings(c.env.DB))) return c.json({ items: [], total: 0 });
  const all = await listProducts(c.env.DB, { q, sort: 'name-asc' });
  const lq = q.toLowerCase();
  all.sort((a, b) => (b.name.toLowerCase().includes(lq) ? 1 : 0) - (a.name.toLowerCase().includes(lq) ? 1 : 0));
  c.header('cache-control', 'no-store');
  return c.json({
    total: all.length,
    items: all.slice(0, 5).map((p) => ({ name: p.name, url: `/product/${p.slug}`, image: media(p.image_key), price: money(p.price_cents),
      was: p.compare_at_cents > p.price_cents ? money(p.compare_at_cents) : '', soldOut: p.stock <= 0 })),
  });
});

// Easter egg (terminal du pied de page) : commande /shop = produits en ligne
app.get('/api/terminal/shop', async (c) => {
  if (isClosed(await getSettings(c.env.DB))) return c.json({ items: [] });
  const all = await listProducts(c.env.DB, { sort: 'newest', limit: 60 });
  c.header('cache-control', 'no-store');
  return c.json({ items: all.map((p) => ({ name: p.name, url: `/product/${p.slug}`, price: money(p.price_cents), soldOut: p.stock <= 0,
    available: p.sales_at ? new Date(p.sales_at.replace(' ', 'T') + 'Z').toLocaleDateString('en-GB', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' }).replace('/', '.') : '' })) });
});

const textPage = (slug, active) => async (c) => {
  let page = await getPage(c.env.DB, slug || c.req.param('slug'));
  const draftPage = c.get('preview')?.pages?.[slug || c.req.param('slug')];
  if (page && draftPage) page = { ...page, ...draftPage };
  if (!page) return c.notFound();
  // Page des retours des fêtes : visible seulement pendant la prolongation (l'admin connectée la voit toujours)
  const s = c.get('settings');
  if (page.slug === returnExtension(s).page && !holidayActive(s) && !c.get('preview') && !await isLoggedIn(c)) return c.notFound();
  page = { ...page, title: fillHolidayDates(page.title, s), body_html: fillVat(fillHolidayDates(page.body_html, s), s) };
  return c.html(layout(c, { title: page.title, active: active && page.slug === 'faq' ? 'faq' : '', body: textPageView(page) }));
};
app.get('/page/:slug', textPage(null, true));
app.get('/cookie-policy', textPage('cookie-policy'));

app.get('/cart', (c) => c.html(layout(c, { title: 'Shopping Cart', body: cartView() })));
app.get('/checkout', (c) => {
  const settings = c.get('settings');
  const countries = shippingCountries(settings).map((code) => [code, COUNTRIES[code]]).sort((a, b) => (a[0] === 'FR' ? -1 : b[0] === 'FR' ? 1 : a[1].localeCompare(b[1])));
  return c.html(layout(c, {
    title: 'Checkout',
    bodyClass: 'is-checkout',
    scripts: ['https://js.stripe.com/v3/', '/js/pay.js?v=1'],
    body: checkoutView({ countries, settings, configured: isConfigured(c.env), test: isTestMode(settings) }),
  }));
});

// Page de confirmation (lien privé du client)
app.get('/order/:token', async (c) => {
  let order = await getOrderByToken(c.env.DB, c.req.param('token'));
  if (!order) return c.notFound();
  if (order.status === 'pending' && isConfigured(c.env)) {
    try {
      if ((await verifyOrderPayment(c.env, order)) === 'paid') order = await getOrderByToken(c.env.DB, order.token);
    } catch (e) { console.error('verify on order page', e); }
  }
  c.header('cache-control', 'no-store');
  c.header('x-robots-tag', 'noindex');
  if (order.paid_at) await syncInvoices(c.env, order.id).catch((e) => console.error('invoice', e));
  const docs = order.paid_at ? await documentsOf(c.env.DB, order.id) : [];
  return c.html(layout(c, { title: `Order ${order.number}`, body: orderView({ order, docs, countryName: COUNTRIES[order.country] || order.country, vatFree: c.get('settings')?.vat_mode === 'franchise' }) }));
});

// Liste d'attente d'un drop (formulaire sous un compte à rebours)
app.post('/api/waitlist', async (c) => {
  let b = {};
  try { b = await c.req.json(); } catch { return c.json({ ok: false, error: 'Invalid request.' }, 400); }
  if (b.website) return c.json({ ok: true }); // champ piège rempli : robot
  const origin = c.req.header('origin');
  if (origin && origin !== new URL(c.req.url).origin) return c.json({ ok: false, error: 'Invalid request.' }, 403);
  const r = await subscribe(c.env, { key: b.drop, email: b.email });
  return c.json(r, r.ok ? 200 : 400);
});

// Pop-up de bienvenue : inscription (code promo unique)
app.post('/api/welcome', async (c) => {
  let b = {};
  try { b = await c.req.json(); } catch { return c.json({ ok: false, error: 'Invalid request.' }, 400); }
  if (b.website) return c.json({ ok: true, mode: 'email' }); // champ piège rempli : robot (on fait semblant)
  const origin = c.req.header('origin');
  if (!origin || origin !== new URL(c.req.url).origin) return c.json({ ok: false, error: 'Invalid request.' }, 403);
  if (!(await verifyTurnstile(c, b.captcha))) return c.json({ ok: false, error: ROBOT_MESSAGE, robot: true }, 400);
  try {
    const r = await signup(c.env, { email: b.email, consent: b.consent === true });
    return c.json(r, r.ok ? 200 : 400);
  } catch (e) {
    console.error('welcome', e);
    return c.json({ ok: false, error: 'Something went wrong. Please try again.' }, 500);
  }
});
// Lien de confirmation reçu par e-mail : le code apparaît
app.get('/welcome/:token{[a-f0-9]{32}}', async (c) => {
  const r = await confirmSignup(c.env, c.req.param('token'));
  if (!r) return c.notFound();
  c.header('cache-control', 'no-store');
  c.header('x-robots-tag', 'noindex, nofollow');
  c.header('referrer-policy', 'no-referrer');
  return c.html(layout(c, { title: 'Your code', body: welcomeView({ ...r, offer: offerText(r.w) }) }), r.ok ? 200 : 410);
});

// Facture / avoir du client (lien privé de sa commande)
app.get('/order/:token/invoice/:number{[A-Z0-9-]{6,24}}', async (c) => {
  const order = await getOrderByToken(c.env.DB, c.req.param('token'));
  if (!order) return c.notFound();
  const doc = await c.env.DB.prepare('SELECT * FROM invoices WHERE order_id = ? AND number = ?').bind(order.id, c.req.param('number')).first();
  if (!doc) return c.notFound();
  const res = pdfResponse(await documentsPdf([doc], c.get('settings')), `${doc.kind === 'credit' ? 'credit-note' : 'invoice'}-${doc.number}.pdf`);
  res.headers.set('referrer-policy', 'no-referrer');
  return res;
});

// Page Contact en forme de conversation (public/js/contact.js) ; formulaire simple si le JavaScript est bloqué
const contactPage = (c, props, status) => c.html(layout(c, {
  title: 'Contact', description: 'Contact LOCO Clothings: a question about an order, a piece or a collab? We answer within 24 to 48 hours.',
  body: contactView({ ...props, siteKey: turnstileKey(c.env), settings: c.get('settings') }), scripts: ['/js/contact.js?v=3'],
}), status);
const CONTACT_TOPICS = ['My order', 'Returns', 'A product', 'Collab', 'Other'];
app.get('/contact', (c) => contactPage(c, { sent: c.req.query('sent') === '1' }));

// Conversation privée (lien envoyé par e-mail quand la boutique répond) : le client lit et répond ici
const conversationPage = async (c, m, props = {}, status = 200) => {
  c.header('cache-control', 'no-store');
  c.header('x-robots-tag', 'noindex, nofollow');
  c.header('referrer-policy', 'no-referrer');
  return c.html(layout(c, { title: 'Your conversation', body: conversationView({ m, ...props }) }), status);
};
app.get('/messages/:token{[a-f0-9]{32}}', async (c) => {
  const m = await loadThread(c.env.DB, { token: c.req.param('token') });
  if (!m) return c.notFound();
  return conversationPage(c, m, { sent: c.req.query('sent') === '1' });
});
app.post('/messages/:token{[a-f0-9]{32}}', async (c) => {
  const db = c.env.DB;
  const m = await loadThread(db, { token: c.req.param('token') });
  if (!m) return c.notFound();
  const f = await c.req.parseBody();
  if (f.website) return c.redirect(`/messages/${m.token}?sent=1`, 303); // robot (champ piège rempli)
  const body = cleanBody(f.message);
  if (!body) return conversationPage(c, m, { error: 'Please write your message.' }, 400);
  await addReply(db, m.id, 'customer', body);
  c.executionCtx.waitUntil(notifyMessage(c.env, { id: m.id, name: m.name, email: m.email, subject: `Re: ${m.subject || '(sans sujet)'}`, message: body }).catch((e) => console.error('mail reply', e)));
  return c.redirect(`/messages/${m.token}?sent=1`, 303);
});
app.post('/contact', async (c) => {
  const f = await c.req.parseBody();
  // La conversation envoie en arrière-plan et attend une réponse JSON ; le formulaire simple attend une page
  const asJson = (c.req.header('accept') || '').includes('application/json');
  const topic = CONTACT_TOPICS.includes(f.topic) ? f.topic : '';
  const order = topic === 'My order' ? String(f.order || '').replace(/[^0-9A-Za-z#-]/g, '').slice(0, 20) : '';
  const v = {
    name: String(f.name || '').trim().slice(0, 100),
    email: String(f.email || '').trim().slice(0, 200),
    subject: (String(f.subject || '').trim() || [topic, order && (order.startsWith('#') ? order : `#${order}`)].filter(Boolean).join(' · ')).slice(0, 200),
    message: String(f.message || '').trim().slice(0, 5000),
  };
  const fail = (error) => (asJson ? c.json({ error }, 400) : contactPage(c, { error, values: v }, 400));
  if (f.website) return asJson ? c.json({ ok: true }) : c.redirect('/contact?sent=1', 303); // robot (champ piège rempli)
  if (!v.name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) || !v.message || !f.consent) {
    return fail('Please fill in all required fields and accept the terms.');
  }
  if (!(await verifyTurnstile(c, f['cf-turnstile-response']))) return fail(ROBOT_MESSAGE);
  const ins = await c.env.DB.prepare("INSERT INTO messages (name, email, subject, body, token, last_at) VALUES (?, ?, ?, ?, ?, datetime('now'))")
    .bind(v.name, v.email, v.subject, v.message, newToken()).run();
  c.executionCtx.waitUntil(notifyMessage(c.env, { ...v, id: ins.meta.last_row_id }).catch((e) => console.error('mail message', e)));
  return asJson ? c.json({ ok: true }) : c.redirect('/contact?sent=1', 303);
});

// ---------- Retours ----------
app.get('/returns', (c) => c.html(layout(c, {
  title: 'Returns', description: 'Request a return or an exchange for your LOCO Clothings order.',
  body: returnsView({ reasons: REASONS, maxPhotos: MAX_PHOTOS, siteKey: turnstileKey(c.env) }),
  scripts: ['/js/returns.js?v=5', ...(turnstileKey(c.env) ? [TURNSTILE_SCRIPT] : [])],
})));
const returnsApi = (fn) => async (c) => {
  try { return c.json(await fn(c)); } catch (e) {
    if (e instanceof ReturnError) return c.json({ error: e.message }, 400);
    console.error('returns', e);
    return c.json({ error: 'Something went wrong. Please try again in a moment.' }, 500);
  }
};
const jsonBody = async (c) => { try { return await c.req.json(); } catch { throw new ReturnError('Invalid request.'); } };
// Retrouver la commande : seule porte d'entrée (l'envoi des fichiers et de la demande exige le jeton qu'elle donne)
app.post('/api/returns/lookup', returnsApi(async (c) => {
  const body = await jsonBody(c);
  if (body.website) throw new ReturnError('We could not find an order with this number and email address. Please check both and try again.');
  if (!(await verifyTurnstile(c, body.captcha))) throw new ReturnError(ROBOT_MESSAGE);
  return lookupOrder(c.env, body);
}));
app.post('/api/returns/upload', returnsApi((c) => uploadReturnFile(c.env, c.req.query('token'),
  c.req.header('content-type'), c.req.header('content-length'), c.req.raw.body)));
app.post('/api/returns', returnsApi(async (c) => createReturn(c.env, await jsonBody(c))));

// ---------- Statistiques de visites (sans cookie) ----------
app.post('/api/hit', async (c) => {
  if (isBot(c.req.header('user-agent')) || await isLoggedIn(c)) return c.body(null, 204); // robots et admin non comptés
  let body = {};
  try { body = JSON.parse((await c.req.text()).slice(0, 2000)); } catch { /* vide */ }
  c.executionCtx.waitUntil(recordHit(c.env, c.req.raw, body).catch((e) => console.error('stats', e)));
  return c.body(null, 204);
});

// ---------- API panier : prix et stock à jour ----------
app.post('/api/cart', async (c) => {
  let items = [];
  try { items = (await c.req.json()).items || []; } catch { /* panier vide */ }
  if (!Array.isArray(items)) items = [];
  const lines = await getCartLines(c.env.DB, items);
  return c.json({ lines });
});

// Total du panier (avec code promo éventuel), calculé côté serveur
app.post('/api/quote', async (c) => {
  let body = {};
  try { body = await c.req.json(); } catch { /* vide */ }
  const settings = await getSettings(c.env.DB);
  const q = await quoteCart(c.env.DB, settings, body.items, {
    code: body.promo, country: String(body.country || '').toUpperCase().slice(0, 2), method: String(body.method || '').slice(0, 40), env: c.env,
    email: typeof body.email === 'string' && body.email.includes('@') ? body.email.slice(0, 254) : null,
    gift: typeof body.gift === 'string' ? body.gift.slice(0, 40) : '', ip: c.req.header('cf-connecting-ip') || 'local',
  });
  // Le client ne reçoit que ce qui est utile à l'affichage
  const gift = (g) => ({ name: g.name, label: g.label, image_key: g.image_key, quantity: g.quantity });
  return c.json({
    subtotal: q.subtotal, discount: q.discount, discountLabel: q.discountLabel, code: q.code, error: q.codeError,
    gifts: q.gifts.map(gift), offers: q.offers.map((o) => o.text), hints: q.hints,
    methods: q.methods, method: q.method, shipping: q.shipping, total: q.total, delivery: q.delivery,
    giftCard: q.giftCard ? { last4: q.giftCard.last4, applied: q.giftCard.applied, after: q.giftCard.after } : null, giftError: q.giftError, due: q.due,
  });
});

// Points relais près d'une adresse, pour le transporteur choisi au paiement
const pointCache = new Map(); // gardés 1 h tant que le worker reste en mémoire
app.get('/api/pickup-points', async (c) => {
  const q = (k, n) => String(c.req.query(k) || '').trim().slice(0, n);
  const country = q('country', 2).toUpperCase();
  const postalCode = q('postal', 12).replace(/[^0-9A-Za-z -]/g, '');
  const city = q('city', 60);
  if (!postalCode) return c.json({ error: 'Please enter a postal code.' }, 400);
  const settings = await getSettings(c.env.DB);
  const rate = rateFor(settings, country, q('method', 40));
  if (!rate?.pickup || !rate.carrier) return c.json({ error: 'This delivery option has no pickup points.' }, 400);
  const code = serviceCode(rate.carrier);
  const key = [code, country, postalCode.toUpperCase(), city.toLowerCase()].join('|');
  const hit = pointCache.get(key);
  if (hit && hit.until > Date.now()) return c.json({ points: hit.points });
  try {
    const points = await relayPoints(c.env, { country, postalCode, city, code });
    pointCache.set(key, { points, until: Date.now() + 3600e3 });
    if (pointCache.size > 500) pointCache.delete(pointCache.keys().next().value);
    return c.json({ points });
  } catch {
    return c.json({ error: 'We could not load pickup points right now. Please try again in a moment.' }, 502);
  }
});

// ---------- API paiement ----------
app.post('/api/checkout', async (c) => {
  let body;
  const st = await getSettings(c.env.DB);
  if (isClosed(st)) return c.json({ error: 'The shop is closed at the moment.' }, 503);
  try { body = await c.req.json(); } catch { return c.json({ error: 'Invalid request.' }, 400); }
  try {
    const settings = await getSettings(c.env.DB);
    const result = await startCheckout(c.env, settings, new URL(c.req.url).origin, body, { ip: c.req.header('cf-connecting-ip') || 'local' });
    return c.json(result);
  } catch (e) {
    if (e instanceof CheckoutError) return c.json({ error: e.message }, 400);
    console.error('checkout', e, e instanceof StripeError ? JSON.stringify(e.body) : '');
    return c.json({ error: 'Payment could not be started. Please try again in a moment.', ...(e instanceof StripeError && isTestMode(st) ? { detail: e.message } : {}) }, 502);
  }
});

app.post('/api/orders/:token/verify', async (c) => {
  const order = await getOrderByToken(c.env.DB, c.req.param('token'));
  if (!order) return c.json({ error: 'Order not found' }, 404);
  try {
    return c.json({ status: await verifyOrderPayment(c.env, order) });
  } catch (e) {
    console.error('verify', e);
    return c.json({ status: 'pending' });
  }
});

// Notification de Stripe (webhook) : signature vérifiée, puis le paiement est relu chez Stripe avant de valider
app.post('/api/stripe/webhook', async (c) => {
  const raw = await c.req.text();
  const event = await readWebhook(c.env, raw, c.req.header('stripe-signature'));
  if (!event) return c.json({ error: 'Invalid signature' }, 400);
  const pi = event.data?.object;
  if (['payment_intent.succeeded', 'payment_intent.canceled'].includes(event.type) && pi?.object === 'payment_intent' && /^pi_[A-Za-z0-9]+$/.test(pi.id || '')) {
    try {
      const row = await c.env.DB.prepare('SELECT token FROM orders WHERE stripe_intent_id = ?').bind(pi.id).first();
      if (row) await verifyOrderPayment(c.env, await getOrderByToken(c.env.DB, row.token));
      const card = row ? null : await c.env.DB.prepare('SELECT * FROM gift_cards WHERE stripe_intent_id = ?').bind(pi.id).first();
      if (card) await verifyGiftPayment(c.env, card);
    } catch (e) {
      console.error('stripe webhook', e);
      return c.json({ error: 'retry' }, 500); // Stripe renverra l'événement plus tard
    }
  }
  return c.json({ received: true });
});

// ---------- Cartes cadeaux ----------
// Aperçu de l'éditeur : comme les clients (rien si désactivées), sauf la page /gift-card elle-même (bouton « Voir la page »)
const giftOn = async (c, st = c.get('settings')) => giftSettings(st).on || Boolean(c.get('preview') && c.req.path.startsWith('/gift-card'));
app.get('/gift-card', async (c) => {
  if (!await giftOn(c)) return c.notFound();
  const settings = c.get('settings');
  const today = parisDate();
  return c.html(layout(c, {
    title: 'Gift Card', description: 'The LOCO Clothings gift card: sent by email on the day you choose, with your message.',
    bodyClass: 'is-gift', scripts: ['https://js.stripe.com/v3/', '/js/pay.js?v=1', '/js/giftcard.js?v=6'],
    body: giftBuyView({ g: giftSettings(settings), today, max: parisDate(new Date(Date.now() + 365 * 864e5)), configured: isConfigured(c.env), test: isTestMode(settings),
      others: await listProducts(c.env.DB, { sort: 'newest', limit: 4 }) }),
  }));
});
app.post('/api/gift-cards', async (c) => {
  const st = await getSettings(c.env.DB);
  if (isClosed(st)) return c.json({ error: 'The shop is closed at the moment.' }, 503);
  if (!await giftOn(c, st)) return c.json({ error: 'Gift cards are not available right now.' }, 404);
  let body;
  try { body = await c.req.json(); } catch { return c.json({ error: 'Invalid request.' }, 400); }
  try {
    return c.json(await startGiftPurchase(c.env, { ...st, gift_cards_on: '1' }, new URL(c.req.url).origin, body));
  } catch (e) {
    if (e instanceof GiftError) return c.json({ error: e.message }, 400);
    console.error('gift checkout', e, e instanceof StripeError ? JSON.stringify(e.body) : '');
    return c.json({ error: 'Payment could not be started. Please try again in a moment.', ...(e instanceof StripeError && isTestMode(st) ? { detail: e.message } : {}) }, 502);
  }
});
const giftByToken = (db, col, token) => (/^[0-9a-f]{32}$/.test(token || '') ? db.prepare(`SELECT * FROM gift_cards WHERE ${col} = ?`).bind(token).first() : null);
app.post('/api/gift-cards/:token/verify', async (c) => {
  const card = await giftByToken(c.env.DB, 'token', c.req.param('token'));
  if (!card) return c.json({ error: 'Not found' }, 404);
  try { return c.json({ status: await verifyGiftPayment(c.env, card) }); } catch (e) { console.error('gift verify', e); return c.json({ status: 'pending' }); }
});
app.get('/gift-card/order/:token', async (c) => {
  let card = await giftByToken(c.env.DB, 'token', c.req.param('token'));
  if (!card) return c.notFound();
  if (card.status === 'pending' && isConfigured(c.env)) {
    try { if ((await verifyGiftPayment(c.env, card)) === 'paid') card = await giftByToken(c.env.DB, 'token', card.token); } catch (e) { console.error('gift verify page', e); }
  }
  c.header('cache-control', 'no-store');
  c.header('referrer-policy', 'no-referrer');
  return c.html(layout(c, { title: 'Your gift card', bodyClass: 'is-gift', scripts: ['/js/giftcard.js?v=6'], body: giftOrderView({ card, months: giftSettings(c.get('settings')).months }) }));
});
// Page du cadeau (lien privé reçu par e-mail)
app.get('/gift/:token', async (c) => {
  const card = await giftByToken(c.env.DB, 'reveal_token', c.req.param('token'));
  if (!card || card.status === 'pending') return c.notFound();
  if (!card.revealed_at) await c.env.DB.prepare("UPDATE gift_cards SET revealed_at = datetime('now') WHERE id = ? AND revealed_at IS NULL").bind(card.id).run();
  c.header('cache-control', 'no-store');
  c.header('referrer-policy', 'no-referrer');
  const s = c.get('settings');
  return c.html(layout(c, { title: 'A gift for you', bodyClass: 'is-gift', scripts: ['/js/giftcard.js?v=6'],
    body: giftRevealView({ card, code: await cardCode(c.env.DB, card), logo: media(s.logo_key), balance: card.balance_cents }) }));
});

// ---------- Admin ----------
app.route('/admin', admin);
app.get('/postmark', (c) => c.redirect('/postmark/', 301));
app.route('/postmark', postmark);

// ---------- SEO ----------
// Petit logo de l'onglet : Google et les navigateurs le cherchent aussi à ces adresses fixes
const siteIcon = async (c) => {
  const st = c.get('settings') || {};
  const key = st.favicon_key || st.logo_key;
  const obj = key && await c.env.MEDIA.get(key);
  if (!obj) return c.notFound();
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get('content-type')) headers.set('content-type', guessType(key));
  headers.set('cache-control', 'public, max-age=86400');
  return new Response(obj.body, { headers });
};
app.get('/favicon.ico', siteIcon);
app.get('/apple-touch-icon.png', siteIcon);
app.get('/apple-touch-icon-precomposed.png', siteIcon);
app.get('/robots.txt', (c) => {
  const origin = new URL(c.req.url).origin;
  return c.text(`User-agent: *\nDisallow: /admin\nDisallow: /postmark\nDisallow: /api/\nDisallow: /cart\nDisallow: /checkout\nDisallow: /order/\nSitemap: ${origin}/sitemap.xml\n`);
});
app.get('/sitemap.xml', async (c) => {
  const origin = new URL(c.req.url).origin;
  const db = c.env.DB;
  const st = c.get('settings');
  const [products, pages] = await Promise.all([
    productSeoData(db),
    db.prepare('SELECT slug, updated_at FROM pages').all().then((r) => r.results),
  ]);
  const newest = products.reduce((m, p) => (p.updated_at > m ? p.updated_at : m), '');
  const entries = [{ loc: '/', lastmod: newest }, { loc: '/products', lastmod: newest },
    ...(giftSettings(st).on ? [{ loc: '/gift-card' }] : []), { loc: '/contact' }, { loc: '/returns' },
    ...c.get('categories').map((x) => ({ loc: `/category/${x.slug}` })),
    ...products.map((p) => ({ loc: `/product/${p.slug}`, lastmod: p.updated_at, images: p.images })),
    ...pages.filter((p) => holidayActive(st) || p.slug !== returnExtension(st).page)
      .map((p) => ({ loc: p.slug === 'cookie-policy' ? '/cookie-policy' : `/page/${p.slug}`, lastmod: p.updated_at }))];
  return c.body(sitemapXml(origin, entries), 200, { 'content-type': 'application/xml' });
});

// Flux de produits pour Google Merchant Center (onglets « Shopping » et fiches gratuites de Google)
app.get('/feeds/google.xml', async (c) => {
  const xml = await googleFeed(c.env.DB, c.get('settings'), new URL(c.req.url).origin);
  return c.body(xml, 200, { 'content-type': 'application/xml; charset=utf-8', 'x-robots-tag': 'noindex', 'cache-control': 'public, max-age=900' });
});

// Clé IndexNow (fichier de vérification demandé par Bing : /<clé>.txt)
app.get('/:file{[a-f0-9]{32}\\.txt}', async (c) => {
  const key = await indexNowKey(c.env.DB);
  if (c.req.param('file') !== `${key}.txt`) return c.notFound();
  return c.text(key);
});

// Anciennes adresses (site SumUp) ou contenus retirés : on envoie vers la page la plus proche plutôt qu'une erreur.
// /page/necklace → catégorie « necklaces », /category/keychains → tous les produits, /sitemap.products.xml → /sitemap.xml…
async function closestPage(c) {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return null;
  const path = c.req.path.toLowerCase();
  if (/^\/sitemap\.[a-z]+\.xml$/.test(path)) return '/sitemap.xml';
  const m = path.match(/^\/(page|category|categories|product|products|collections?)\/([a-z0-9-]{1,80})\/?$/);
  if (!m) return null;
  const slug = m[2]; const near = [slug, `${slug}s`, slug.replace(/s$/, '')];
  const cat = (c.get('categories') || []).find((x) => near.includes(x.slug));
  if (cat) return `/category/${cat.slug}`;
  if (m[1] !== 'product') {
    for (const sl of near) if (await getProductBySlug(c.env.DB, sl).catch(() => null)) return `/product/${sl}`;
  }
  // Rien de proche : redirection temporaire (302), pour qu'un produit ou une catégorie qui revient soit retrouvé(e)
  return { to: m[1] === 'page' ? '/' : '/products', temp: true };
}

app.notFound(async (c) => {
  if (!c.get('settings')) return c.text('Not found', 404);
  let to = await closestPage(c).catch(() => null);
  const temp = Boolean(to?.temp); if (to?.to) to = to.to;
  if (to && to !== c.req.path) return c.redirect(to, temp ? 302 : 301);
  const p404 = get404(c.get('settings'));
  return c.html(layout(c, { title: p404.title, body: notFoundView(p404) }), 404);
});

app.onError((err, c) => {
  console.error(err);
  return c.text('Something went wrong. Please try again.', 500);
});

export default {
  fetch: app.fetch,
  // Tâche de nuit : sauvegarde automatique
  async scheduled(event, env, ctx) {
    // Chaque minute : e-mails des listes d'attente dont le drop vient de sortir
    if (event.cron === '* * * * *') {
      ctx.waitUntil(processWaitlist(env).catch((e) => console.error('waitlist', e)));
      // Cartes cadeaux : envoi le jour choisi, paiements abandonnés rendus à la carte
      ctx.waitUntil(processGiftCards(env).catch((e) => console.error('gift send', e)));
      ctx.waitUntil(releaseStale(env).catch((e) => console.error('gift release', e)));
      return;
    }
    ctx.waitUntil(createBackup(env, 'auto').catch((e) => console.error('backup', e)));
    ctx.waitUntil(pruneStats(env).catch((e) => console.error('stats', e)));
    ctx.waitUntil(syncInvoices(env).catch((e) => console.error('invoices', e))); // factures / avoirs manquants
    // Listes d'attente : adresses effacées 6 mois après l'envoi (politique de confidentialité)
    ctx.waitUntil(env.DB.prepare("DELETE FROM waitlist WHERE notified_at < datetime('now', '-180 days')").run().catch((e) => console.error('waitlist purge', e)));
    ctx.waitUntil(pruneGift(env).catch((e) => console.error('gift purge', e)));
    ctx.waitUntil(pruneWelcome(env.DB).catch((e) => console.error('welcome purge', e))); // liens de la pop-up jamais cliqués
    // Équipe : historique gardé 2 ans, demandes d'accès d'appareils jamais acceptées effacées après 30 jours
    ctx.waitUntil(env.DB.batch([
      env.DB.prepare("DELETE FROM staff_log WHERE at < datetime('now', '-730 days')"),
      env.DB.prepare("DELETE FROM staff_devices WHERE status IN ('pending', 'expired', 'refused') AND created_at < datetime('now', '-30 days')"),
    ]).catch((e) => console.error('team purge', e)));
    // Lundi : rapport de la semaine par e-mail à la propriétaire
    if (isParisMonday()) ctx.waitUntil(sendWeekly(env).catch((e) => console.error('weekly', e)));
    // 1er janvier : notification « Ton Wrapped est prêt » sur ses appareils
    const today = parisDay();
    if (today.endsWith('-01-01')) {
      const y = Number(today.slice(0, 4)) - 1;
      ctx.waitUntil(pushAll(env, null, { title: `Ton LOCO Clothings Wrapped ${y} est prêt`, body: 'Ventes, produits stars, clients, pays : revis toute ton année.', url: `/admin/wrapped?year=${y}`, tag: `wrapped-${y}` }).catch((e) => console.error('wrapped push', e)));
    }
  },
};
