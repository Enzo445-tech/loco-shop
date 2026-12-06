// Admin : « LOCO Clothings Wrapped » — le bilan animé de l'année (façon Spotify / Apple Music)
// Encart sur l'accueil du 1er au 31 janvier (impossible à masquer avant le 8), page plein écran /admin/wrapped?year=AAAA
import { html, raw } from 'hono/html';
import { eur, icon } from './views.js';
import { media } from '../views/layout.js';
import { parisDay } from '../stats.js';

const PAID = "('paid','preparing','shipped','delivered','refunded')";
const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const SOURCES = [
  [/instagram/, 'Instagram'], [/tiktok/, 'TikTok'], [/google\./, 'Google'], [/facebook|fb\.com/, 'Facebook'],
  [/pinterest/, 'Pinterest'], [/snapchat/, 'Snapchat'], [/youtube|youtu\.be/, 'YouTube'], [/bing\./, 'Bing'], [/t\.co$|twitter|x\.com/, 'X'],
];
const PAYMENT_HOSTS = /sumup|stripe/;
let regionNames;
try { regionNames = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch { /* ancien moteur */ }
const countryName = (code) => { try { return (code && regionNames?.of(code)) || code || 'Inconnu'; } catch { return code; } };

// Heure de Paris d'un horodatage SQLite (UTC)
const asDate = (s) => new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z'));
const PARTS = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23', weekday: 'short' });
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function parisParts(s) {
  const d = asDate(s);
  const p = Object.fromEntries(PARTS.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: parisDay(d), hour: Number(p.hour), wd: WD[p.weekday] ?? 0 };
}
const longDay = (day) => `${Number(day.slice(8))} ${MONTHS[Number(day.slice(5, 7)) - 1].toLowerCase()}`;

// Encart de l'accueil :
// - décembre : aperçu de l'année en cours (masquable tout de suite)
// - janvier : bilan complet de l'année finie (impossible à masquer avant le 8 : au moins une semaine)
export function wrappedNotice(settings, today = parisDay()) {
  const m = today.slice(5, 7); const day = Number(today.slice(8, 10)); const y = Number(today.slice(0, 4));
  if (m === '12') {
    if (settings.wrapped_hidden_preview === String(y)) return null;
    return { year: y, mode: 'preview', canHide: true, daysLeft: 32 - day, progress: Math.round(((334 + day) / 365) * 100) };
  }
  if (m !== '01') return null;
  const canHide = day >= 8;
  if (canHide && settings.wrapped_hidden === String(y - 1)) return null;
  return { year: y - 1, mode: 'full', canHide };
}

// ---------- Les chiffres de l'année ----------
export async function wrappedData(db, year) {
  const Y = String(year);
  const from = `${year - 1}-12-31 00:00:00`; const to = `${year + 1}-01-02 00:00:00`; // marge pour l'heure de Paris
  const real = 'test_mode = 0 AND source <> \'demo\'';
  const [ordersRes, itemsRes, productsRes, firstRes, hitsRes, srcRes, ctryRes, devRes, viewsRes, msgRes, repRes, retRes, shipRes] = await db.batch([
    db.prepare(`SELECT id, number, email, first_name, country, source, total_cents, refunded_cents, promo_code, shipping_carrier, shipping_method, paid_at
      FROM orders WHERE status IN ${PAID} AND ${real} AND paid_at >= ? AND paid_at < ? ORDER BY paid_at, id`).bind(from, to),
    db.prepare(`SELECT i.order_id, i.product_id, i.name, i.image_key, i.quantity - i.refunded_qty qty, (i.quantity - i.refunded_qty) * i.unit_price_cents cents
      FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE i.is_gift = 0 AND o.status IN ${PAID} AND o.test_mode = 0 AND o.source <> 'demo' AND o.paid_at >= ? AND o.paid_at < ?`).bind(from, to),
    db.prepare(`SELECT id, slug, name, (SELECT image_key FROM product_images x WHERE x.product_id = p.id ORDER BY position, id LIMIT 1) image_key FROM products p`),
    // Première commande de chaque client (pour compter les nouveaux)
    db.prepare(`SELECT lower(email) e, min(paid_at) first FROM orders WHERE status IN ${PAID} AND ${real} AND email <> '' GROUP BY lower(email)`),
    db.prepare("SELECT count(DISTINCT day || visitor) visits, count(*) views FROM stats_hits WHERE day LIKE ?").bind(`${Y}-%`),
    db.prepare(`SELECT referrer, count(*) n FROM stats_hits WHERE id IN (SELECT min(id) FROM stats_hits WHERE day LIKE ? GROUP BY day, visitor) GROUP BY referrer`).bind(`${Y}-%`),
    db.prepare(`SELECT country, count(DISTINCT day || visitor) n FROM stats_hits WHERE day LIKE ? AND country <> '' GROUP BY country ORDER BY n DESC`).bind(`${Y}-%`),
    db.prepare(`SELECT device, count(DISTINCT day || visitor) n FROM stats_hits WHERE day LIKE ? GROUP BY device`).bind(`${Y}-%`),
    db.prepare(`SELECT product, count(DISTINCT day || visitor) n FROM stats_hits WHERE day LIKE ? AND kind = 'product' GROUP BY product ORDER BY n DESC LIMIT 1`).bind(`${Y}-%`),
    db.prepare('SELECT count(*) n FROM messages WHERE created_at >= ? AND created_at < ?').bind(from, to),
    db.prepare("SELECT count(*) n FROM message_replies WHERE author = 'shop' AND created_at >= ? AND created_at < ?").bind(from, to),
    db.prepare('SELECT count(*) n FROM return_requests WHERE created_at >= ? AND created_at < ?').bind(from, to),
    db.prepare(`SELECT paid_at, shipped_at FROM orders WHERE ${real} AND shipped_at IS NOT NULL AND paid_at IS NOT NULL AND shipped_at >= ? AND shipped_at < ?`).bind(from, to),
  ]);

  const inYear = (s) => s && parisDay(asDate(s)).startsWith(`${Y}-`);
  const orders = ordersRes.results.filter((o) => inYear(o.paid_at)).map((o) => ({ ...o, net: o.total_cents - (o.refunded_cents || 0), ...parisParts(o.paid_at) }));
  const ids = new Set(orders.map((o) => o.id));
  const revenue = orders.reduce((s, o) => s + o.net, 0);

  // Mois, jour record, jour / heure préférés
  const months = MONTHS.map((m, i) => ({ label: m.slice(0, 3), name: m, cents: 0, n: 0, i }));
  const byDay = new Map(); const wd = Array(7).fill(0); const hours = Array(24).fill(0);
  for (const o of orders) {
    const m = months[Number(o.day.slice(5, 7)) - 1]; m.cents += o.net; m.n++;
    const d = byDay.get(o.day) || { day: o.day, cents: 0, n: 0 }; d.cents += o.net; d.n++; byDay.set(o.day, d);
    wd[o.wd]++; hours[o.hour]++;
  }
  const bestMonth = orders.length ? [...months].sort((a, b) => b.cents - a.cents)[0] : null;
  const record = [...byDay.values()].sort((a, b) => b.cents - a.cents)[0] || null;
  const peakWd = orders.length ? wd.indexOf(Math.max(...wd)) : null;
  const peakHour = orders.length ? hours.indexOf(Math.max(...hours)) : null;

  // Clients
  const firsts = new Map(firstRes.results.map((r) => [r.e, r.first]));
  const perClient = new Map();
  for (const o of orders) { const e = String(o.email || '').toLowerCase(); if (e) perClient.set(e, (perClient.get(e) || 0) + 1); }
  const customers = perClient.size;
  const newCustomers = [...perClient.keys()].filter((e) => inYear(firsts.get(e))).length;
  const loyal = [...perClient.values()].filter((n) => n >= 2).length;
  const topClientOrders = Math.max(0, ...perClient.values());

  // Produits
  const byId = new Map(productsRes.results.map((p) => [p.id, p]));
  const bySlug = new Map(productsRes.results.map((p) => [p.slug, p]));
  const prod = new Map(); let items = 0;
  for (const it of itemsRes.results) {
    if (!ids.has(it.order_id) || it.qty <= 0) continue;
    items += it.qty;
    const p = byId.get(it.product_id);
    const k = it.product_id ?? it.name;
    const t = prod.get(k) || { name: p?.name || it.name, image: media(p?.image_key || it.image_key), qty: 0, cents: 0 };
    t.qty += it.qty; t.cents += it.cents; prod.set(k, t);
  }
  const products = [...prod.values()].sort((a, b) => b.qty - a.qty || b.cents - a.cents).slice(0, 5);
  const viewed = viewsRes.results[0] ? { name: bySlug.get(viewsRes.results[0].product)?.name || '', views: viewsRes.results[0].n } : null;

  // Pays des commandes
  const ctry = new Map();
  for (const o of orders) ctry.set(o.country, (ctry.get(o.country) || 0) + 1);
  const countries = [...ctry.entries()].map(([code, n]) => ({ code, name: countryName(code), n })).sort((a, b) => b.n - a.n);

  // Visiteurs
  const visits = hitsRes.results[0]?.visits || 0;
  const views = hitsRes.results[0]?.views || 0;
  const src = new Map();
  for (const r of srcRes.results) {
    if (!r.referrer || PAYMENT_HOSTS.test(r.referrer)) continue;
    const name = SOURCES.find(([re]) => re.test(r.referrer))?.[1];
    if (name) src.set(name, (src.get(name) || 0) + r.n);
  }
  const sources = [...src.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n).slice(0, 4);
  const dev = Object.fromEntries(devRes.results.map((r) => [r.device, r.n]));
  const mobileShare = (dev.mobile || 0) + (dev.desktop || 0) ? Math.round(((dev.mobile || 0) / ((dev.mobile || 0) + (dev.desktop || 0))) * 100) : null;
  const visitorCountries = ctryRes.results.length;

  // Colis et livraison
  const shipped = shipRes.results.filter((r) => inYear(r.shipped_at));
  const delays = shipped.map((r) => (asDate(r.shipped_at) - asDate(r.paid_at)) / 36e5).filter((h) => h >= 0 && h < 24 * 60);
  const avgShipH = delays.length ? delays.reduce((s, h) => s + h, 0) / delays.length : null;
  const fast = delays.filter((h) => h <= 48).length;
  const carriers = { mr: 0, col: 0, other: 0 };
  for (const o of orders) {
    const c = String(o.shipping_carrier || '');
    if (c.startsWith('MR') || c.startsWith('MONR')) carriers.mr++; else if (c.startsWith('COL') || c.startsWith('POFR')) carriers.col++; else if (o.source !== 'manual') carriers.other++;
  }

  // Codes promo
  const codes = new Map();
  for (const o of orders) if (o.promo_code) codes.set(o.promo_code, (codes.get(o.promo_code) || 0) + 1);
  const promoOrders = [...codes.values()].reduce((s, n) => s + n, 0);
  const topCode = [...codes.entries()].sort((a, b) => b[1] - a[1])[0] || null;

  const biggest = orders.reduce((b, o) => (!b || o.net > b.net ? o : b), null);
  const first = orders[0] || null;
  const webOrders = orders.filter((o) => o.source !== 'manual').length;

  const d = {
    year, today: parisDay(), current: parisDay().startsWith(`${Y}-`),
    revenue, orders: orders.length, items, avg: orders.length ? Math.round(revenue / orders.length) : 0,
    months: months.map(({ label, name, cents, n }) => ({ label, name, cents, n })),
    bestMonth: bestMonth && bestMonth.cents > 0 ? { name: bestMonth.name, cents: bestMonth.cents, n: bestMonth.n } : null,
    record: record ? { label: longDay(record.day), cents: record.cents, n: record.n } : null,
    peakDay: peakWd === null ? null : DAYS[peakWd], peakHour,
    customers, newCustomers, loyal, topClientOrders,
    products, viewed,
    countries: countries.slice(0, 5), countryCount: countries.length,
    visits, views, sources, mobileShare, visitorCountries, conversion: visits ? Math.round((webOrders / visits) * 1000) / 10 : null,
    shipped: shipped.length, avgShipH, fast, carriers,
    messages: msgRes.results[0]?.n || 0, replies: repRes.results[0]?.n || 0, returns: retRes.results[0]?.n || 0,
    promoOrders, topCode: topCode ? { code: topCode[0], n: topCode[1] } : null,
    biggest: biggest ? { number: `#${99 + biggest.id}`, cents: biggest.net } : null,
    first: first ? { number: `#${99 + first.id}`, label: longDay(first.day), name: first.first_name || '', country: countryName(first.country) } : null,
  };
  d.persona = persona(d);
  return d;
}

// Profil de l'année (le plus marquant gagne)
function persona(d) {
  const list = [];
  if (d.avgShipH !== null && d.shipped >= 3 && d.avgShipH <= 30) list.push([90, 'Expédition éclair', `Tes colis partaient en ${hoursText(d.avgShipH)} en moyenne. Le facteur te connaît par ton prénom.`]);
  if (d.countryCount >= 5) list.push([80, 'Passeport plein', `${d.countryCount} pays ont reçu un colis LOCO Clothings. La marque voyage plus que toi.`]);
  if (d.peakHour !== null && (d.peakHour >= 22 || d.peakHour < 5) && d.orders >= 5) list.push([75, 'Oiseau de nuit', 'Tes clients commandent surtout quand tout le monde dort. Le streetwear ne dort jamais.']);
  if (d.loyal >= 3 && d.customers && d.loyal / d.customers >= 0.15) list.push([70, 'Aimant à fidèles', `${d.loyal} clients sont revenus commander. Ils ne peuvent plus s'en passer.`]);
  if (d.record && d.revenue && d.record.cents / d.revenue >= 0.2) list.push([60, 'Reine du drop', `Ton ${d.record.label} a fait ${Math.round((d.record.cents / d.revenue) * 100)} % de l'année en une journée.`]);
  if (d.orders >= 1) list.push([10, 'Créatrice en mouvement', 'Une année à construire, emballer, expédier et recommencer. Ça se voit.']);
  list.push([0, 'Les fondations', 'L\'année où tout s\'est mis en place. La suite s\'écrit maintenant.']);
  const [, name, text] = list.sort((a, b) => b[0] - a[0])[0];
  return { name, text };
}
const hoursText = (h) => (h < 24 ? `${Math.max(1, Math.round(h))} h` : `${Math.round((h / 24) * 10) / 10} jours`.replace('.', ','));

// ---------- Encart de l'accueil ----------
// Le décor et la phrase changent tout seuls chaque année (même année = même résultat)
const BANNER_TITLES = [
  (y) => `Ton LOCO Clothings Wrapped ${y} est là`, (y) => `${y}, l'année LOCO Clothings en story`,
  (y) => `Ton année ${y} t'attend`, (y) => `LOCO Clothings Wrapped ${y} : le bilan complet`, (y) => `Rembobine ton année ${y}`,
];
const BANNER_TEXTS = [
  'Ventes, produits stars, clients, pays, colis… toute ton année en une histoire animée.',
  'Ton produit star, ton meilleur mois, tes clients les plus fidèles et ton profil de l\'année.',
  'Chaque commande, chaque colis, chaque pays : ton année racontée en plein écran.',
];
export const wrappedBanner = (n) => {
  if (!n) return '';
  const v = n.year % 4; // décor de l'année
  if (n.mode === 'preview') {
    return html`
  <section class="wr-banner wr-preview wr-v${v}">
    <div class="wr-b-txt">
      <span class="wr-b-kicker">Aperçu · bilan complet le 1er janvier</span>
      <h2>Ton Wrapped ${n.year} se prépare</h2>
      <p>Jette un œil à ton année jusqu'ici. La version complète arrive dans ${n.daysLeft} jour${n.daysLeft > 1 ? 's' : ''}, avec une notification sur ton téléphone.</p>
      <div class="wr-b-prog" aria-label="Année écoulée à ${n.progress} %"><i style="width:${n.progress}%"></i></div>
    </div>
    <div class="wr-b-act">
      <span class="wr-b-count"><b>J-${n.daysLeft}</b><small>avant le bilan</small></span>
      <a class="wr-b-go" href="/admin/wrapped?year=${n.year}">Voir l'aperçu ${icon('next')}</a>
      <form method="post" action="/admin/wrapped/hide"><input type="hidden" name="year" value="${n.year}"><input type="hidden" name="mode" value="preview"><button class="wr-b-hide" type="submit">Masquer</button></form>
    </div>
  </section>`;
  }
  return html`
  <section class="wr-banner wr-full wr-v${v}">
    <div class="wr-b-bg" aria-hidden="true"><i></i><i></i><i></i><span class="wr-b-year">${n.year}</span></div>
    <div class="wr-b-txt">
      <span class="wr-b-kicker">Bilan complet · disponible maintenant</span>
      <h2>${BANNER_TITLES[n.year % BANNER_TITLES.length](n.year)}</h2>
      <p>${BANNER_TEXTS[n.year % BANNER_TEXTS.length]}</p>
    </div>
    <div class="wr-b-act">
      <a class="wr-b-go" href="/admin/wrapped?year=${n.year}">Voir mon Wrapped ${icon('next')}</a>
      ${n.canHide ? html`<form method="post" action="/admin/wrapped/hide"><input type="hidden" name="year" value="${n.year}"><button class="wr-b-hide" type="submit">Masquer</button></form>` : ''}
    </div>
  </section>`;
};

// ---------- Page plein écran ----------
const wrappedPage = (d, logo) => html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#000000">
<title>LOCO Clothings Wrapped ${d.year}</title>
<link rel="stylesheet" href="/admin-assets/wrapped.css?v=2">
</head>
<body>
<main class="wr" data-wrapped>
  <div class="wr-stage">
    <div class="wr-slides" data-stage></div>
    <button class="wr-nav wr-prev" type="button" data-prev aria-label="Précédent"></button>
    <button class="wr-nav wr-next" type="button" data-next aria-label="Suivant"></button>
    <div class="wr-bars" data-bars></div>
    <div class="wr-top"><span class="wr-brand">${logo ? html`<img src="${logo}" alt="">` : ''}<b>Wrapped ${d.year}</b></span>
      <span class="wr-tools">
        <button type="button" data-pause aria-label="Pause"></button>
        <a href="/admin/wrapped/all" aria-label="Fermer">${icon('x')}</a>
      </span></div>
  </div>
</main>
<script type="application/json" id="wr-data">${raw(JSON.stringify(d).replace(/</g, '\\u003c'))}</script>
<script src="/admin-assets/wrapped.js?v=3" defer></script>
</body>
</html>`;

// ---------- Archives : tous les Wrapped, de la première année à aujourd'hui ----------
const PAL = [['#000000', '#ffffff'], ['#0e0d0b', '#f3efe6'], ['#1b1c1e', '#e9eaeb'], ['#050505', '#d9dbde'], ['#0a0b10', '#fbfbfb']]; // mêmes couleurs que wrapped.js
const archiveView = (years, now) => html`
  <header class="ph"><h1>Mes Wrapped</h1></header>
  <p class="muted" style="margin:-6px 0 18px">Tous tes bilans annuels, à revoir quand tu veux. Chaque année a son propre design.</p>
  <section class="wr-arch">
    ${years.map((y) => {
      const [dk, lt] = PAL[y.year % PAL.length];
      return html`<a class="wr-card" href="/admin/wrapped?year=${y.year}" style="--dk:${dk};--lt:${lt}">
        <span class="wr-card-k">${y.year === now ? 'En cours · aperçu' : 'Bilan complet'}</span>
        <b class="wr-card-y wr-y${y.year % 3}">${y.year}</b>
        <span class="wr-card-s">${y.orders ? html`${eur(y.revenue)} · ${y.orders} commande${y.orders > 1 ? 's' : ''}` : 'Pas encore de commande'}</span>
        <span class="wr-card-go">Revoir ${icon('next')}</span>
      </a>`;
    })}
  </section>`;

export function wrappedRoutes(admin, page) {
  admin.get('/wrapped/all', async (c) => {
    const now = Number(parisDay().slice(0, 4));
    const { results } = await c.env.DB.prepare(`SELECT substr(paid_at, 1, 4) y, count(*) n, sum(total_cents - refunded_cents) s FROM orders
      WHERE status IN ${PAID} AND test_mode = 0 AND source <> 'demo' AND paid_at IS NOT NULL GROUP BY y`).all();
    const by = new Map(results.map((r) => [Number(r.y), r]));
    const first = Math.min(2026, ...[...by.keys()].filter((y) => y >= 2020));
    const years = [];
    for (let y = now; y >= first; y--) years.push({ year: y, orders: by.get(y)?.n || 0, revenue: by.get(y)?.s || 0 });
    return page(c, { title: 'Mes Wrapped', active: 'stats', body: archiveView(years, now) });
  });
  admin.get('/wrapped', async (c) => {
    const now = Number(parisDay().slice(0, 4));
    const q = parseInt(c.req.query('year') || '', 10);
    const year = q >= 2020 && q <= now ? q : (parisDay().slice(5, 7) === '01' ? now - 1 : now);
    const d = await wrappedData(c.env.DB, year);
    c.header('cache-control', 'no-store');
    return c.html(wrappedPage(d, media((c.get('settings') || {}).logo_key)));
  });
  admin.post('/wrapped/hide', async (c) => {
    const f = await c.req.parseBody();
    const y = parseInt(String(f.year || ''), 10);
    const key = f.mode === 'preview' ? 'wrapped_hidden_preview' : 'wrapped_hidden';
    if (y >= 2020 && y <= 2100) await c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, String(y)).run();
    return c.redirect('/admin');
  });
}
