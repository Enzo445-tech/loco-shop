// Admin : Statistiques — résumé, globe des visiteurs en direct, ventes, visites, conversion, produits, pays, provenance
import { html, raw } from 'hono/html';
import { eur, icon } from './views.js';
import { media } from '../views/layout.js';
import { parisDay } from '../stats.js';

const PAID = "('paid','preparing','shipped','delivered','refunded')";
const PERIODS = [['7', '7 jours'], ['30', '30 jours'], ['90', '90 jours'], ['365', '12 mois']];
const PERIOD_TEXT = { 7: '7 derniers jours', 30: '30 derniers jours', 90: '90 derniers jours', 365: '12 derniers mois' };

// ---------- Dates (jours de Paris, « AAAA-MM-JJ ») ----------
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const monday = (day) => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const shortDay = (d) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const tsDay = (s) => (s ? parisDay(new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z'))) : '');

const num = (n) => Math.round(n).toLocaleString('fr-FR');
const pct = (n) => `${(Math.round(n * 10) / 10).toLocaleString('fr-FR')} %`;
let regionNames;
try { regionNames = new Intl.DisplayNames(['fr'], { type: 'region' }); } catch { /* ancien moteur */ }
const countryName = (code) => { try { return (code && regionNames?.of(code)) || code || 'Inconnu'; } catch { return code; } };

const SOURCES = [
  [/instagram/, 'Instagram'], [/tiktok/, 'TikTok'], [/google\./, 'Google'], [/facebook|fb\.com/, 'Facebook'],
  [/pinterest/, 'Pinterest'], [/snapchat/, 'Snapchat'], [/youtube|youtu\.be/, 'YouTube'], [/bing\./, 'Bing'],
  [/t\.co$|twitter|x\.com/, 'X (Twitter)'], [/sumup/, 'SumUp (paiement)'],
];
const sourceName = (host) => (!host ? 'Accès direct' : (SOURCES.find(([re]) => re.test(host))?.[1] || host));

// ---------- Données ----------
async function loadStats(db, settings, period) {
  const n = Number(period);
  const today = parisDay();
  const start = addDays(today, -(n - 1));
  const prevStart = addDays(start, -n);
  const prevEnd = addDays(start, -1);
  const testOk = settings.payment_test_mode === '1'; // en mode test, les commandes de test comptent (pour voir la page vivre)
  const between = 'day BETWEEN ? AND ?';
  // Première page vue de chaque visite (un visiteur, un jour) : provenance, pays, appareil
  const firstHits = `SELECT * FROM stats_hits WHERE id IN (SELECT min(id) FROM stats_hits WHERE ${between} GROUP BY day, visitor)`;
  const [ordersRes, byDayRes, prevVisitsRes, funnelRes, viewsRes, refRes, ctryRes, devRes, lowRes] = await db.batch([
    db.prepare(`SELECT id, country, source, total_cents, refunded_cents, coalesce(paid_at, created_at) at FROM orders
      WHERE status IN ${PAID} ${testOk ? '' : 'AND test_mode = 0'} AND coalesce(paid_at, created_at) >= datetime(?, '-1 day')`).bind(prevStart),
    db.prepare(`SELECT day, count(*) views, count(DISTINCT visitor) visits FROM stats_hits WHERE ${between} GROUP BY day`).bind(start, today),
    db.prepare(`SELECT count(DISTINCT day || visitor) visits FROM stats_hits WHERE ${between}`).bind(prevStart, prevEnd),
    db.prepare(`SELECT kind, count(DISTINCT day || visitor) n FROM stats_hits WHERE ${between} GROUP BY kind`).bind(start, today),
    db.prepare(`SELECT product, count(DISTINCT day || visitor) n FROM stats_hits WHERE ${between} AND kind = 'product' GROUP BY product`).bind(start, today),
    db.prepare(`SELECT referrer, count(*) n FROM (${firstHits}) GROUP BY referrer ORDER BY n DESC`).bind(start, today),
    db.prepare(`SELECT country, count(*) n FROM (${firstHits}) GROUP BY country ORDER BY n DESC`).bind(start, today),
    db.prepare(`SELECT device, count(*) n FROM (${firstHits}) GROUP BY device`).bind(start, today),
    db.prepare(`SELECT count(*) n FROM variants v JOIN products p ON p.id = v.product_id WHERE p.active = 1 AND v.stock <= ?`)
      .bind(parseInt(settings.low_stock_threshold || '3', 10) || 0),
  ]);

  const orders = ordersRes.results.map((o) => ({ ...o, day: tsDay(o.at), net: o.total_cents - (o.refunded_cents || 0) }));
  const cur = orders.filter((o) => o.day >= start && o.day <= today);
  const prev = orders.filter((o) => o.day >= prevStart && o.day <= prevEnd);
  const sum = (list) => list.reduce((s, o) => s + o.net, 0);

  // Ventes par produit sur la période (sans les cadeaux)
  const ids = JSON.stringify(cur.map((o) => o.id));
  const [itemsRes, productsRes] = await db.batch([
    db.prepare(`SELECT i.product_id, max(i.name) name, max(i.image_key) image_key, sum(i.quantity - i.refunded_qty) qty,
        sum((i.quantity - i.refunded_qty) * i.unit_price_cents) revenue
      FROM order_items i WHERE i.is_gift = 0 AND i.order_id IN (SELECT value FROM json_each(?)) GROUP BY i.product_id`).bind(ids),
    db.prepare(`SELECT id, slug, name, (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY position, id LIMIT 1) image_key FROM products p`),
  ]);
  const bySlug = new Map(productsRes.results.map((p) => [p.slug, p]));
  const byId = new Map(productsRes.results.map((p) => [p.id, p]));
  const top = new Map();
  for (const it of itemsRes.results) {
    const p = byId.get(it.product_id);
    top.set(p?.slug || `#${it.product_id}`, { name: p?.name || it.name, image_key: p?.image_key || it.image_key, id: it.product_id, qty: it.qty || 0, revenue: it.revenue || 0, views: 0 });
  }
  for (const v of viewsRes.results) {
    const p = bySlug.get(v.product);
    if (!p) continue;
    const t = top.get(v.product) || { name: p.name, image_key: p.image_key, id: p.id, qty: 0, revenue: 0, views: 0 };
    t.views = v.n;
    top.set(v.product, t);
  }
  const products = [...top.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty || b.views - a.views).slice(0, 8);

  // Pays : visites + commandes
  const ctry = new Map();
  for (const r of ctryRes.results) ctry.set(r.country || '', { code: r.country || '', visits: r.n, orders: 0, revenue: 0 });
  for (const o of cur) {
    const t = ctry.get(o.country) || { code: o.country, visits: 0, orders: 0, revenue: 0 };
    t.orders++; t.revenue += o.net;
    ctry.set(o.country, t);
  }
  const countries = [...ctry.values()].sort((a, b) => b.revenue - a.revenue || b.visits - a.visits).slice(0, 8);

  // Provenance regroupée par source (Instagram, Google…)
  const src = new Map();
  for (const r of refRes.results) { const k = sourceName(r.referrer); src.set(k, (src.get(k) || 0) + r.n); }
  const sources = [...src.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n).slice(0, 7);

  // Courbes : jour (7 / 30 j), semaine (90 j), mois (12 mois)
  const unit = n <= 31 ? 'day' : n <= 120 ? 'week' : 'month';
  const keyOf = (d) => (unit === 'day' ? d : unit === 'week' ? monday(d) : d.slice(0, 7));
  const buckets = new Map();
  for (let i = 0; i <= daysBetween(start, today); i++) {
    const k = keyOf(addDays(start, i));
    if (!buckets.has(k)) buckets.set(k, { key: k, sales: 0, orders: 0, visits: 0 });
  }
  for (const o of cur) { const b = buckets.get(keyOf(o.day)); if (b) { b.sales += o.net; b.orders++; } }
  for (const r of byDayRes.results) { const b = buckets.get(keyOf(r.day)); if (b) b.visits += r.visits; }
  const label = (k) => (unit === 'month' ? `${MONTHS[Number(k.slice(5, 7)) - 1]} ${k.slice(2, 4)}` : shortDay(k));
  const series = [...buckets.values()].map((b) => ({ ...b, label: label(b.key), tipLabel: unit === 'week' ? `Semaine du ${shortDay(b.key)}` : label(b.key) }));

  const visits = byDayRes.results.reduce((s, r) => s + r.visits, 0);
  const prevVisits = prevVisitsRes.results[0]?.visits || 0;
  const funnel = Object.fromEntries(funnelRes.results.map((r) => [r.kind, r.n]));
  const dev = Object.fromEntries(devRes.results.map((r) => [r.device, r.n]));
  const web = (list) => list.filter((o) => o.source !== 'manual');
  const k = {
    revenue: sum(cur), prevRevenue: sum(prev), orders: cur.length, prevOrders: prev.length,
    visits, prevVisits,
    aov: cur.length ? sum(cur) / cur.length : 0, prevAov: prev.length ? sum(prev) / prev.length : 0,
    // conversion : seules les commandes passées sur le site (une vente manuelle ne vient pas d'une visite)
    webOrders: web(cur).length,
    conv: visits ? (web(cur).length / visits) * 100 : 0, prevConv: prevVisits ? (web(prev).length / prevVisits) * 100 : 0,
    mobile: (dev.mobile || 0) + (dev.desktop || 0) ? ((dev.mobile || 0) / ((dev.mobile || 0) + (dev.desktop || 0))) * 100 : 0,
    low: lowRes.results[0]?.n || 0,
  };
  return { n, start, today, unit, k, series, funnel, products, countries, sources, testOk, shopName: settings.site_title || 'LOCO Clothings', logo: settings.logo_key ? media(settings.logo_key) : '' };
}

// ---------- Morceaux d'affichage ----------
const delta = (now, before, money = false) => {
  if (!before && !now) return html`<span class="kpi-d">—</span>`;
  if (!before) return html`<span class="kpi-d up">nouveau</span>`;
  const d = ((now - before) / before) * 100;
  const r = Math.round(d);
  return html`<span class="kpi-d ${r > 0 ? 'up' : r < 0 ? 'down' : ''}" title="Par rapport à la période d'avant (${money ? eur(before) : num(before)})">${icon(r > 0 ? 'up' : r < 0 ? 'down' : 'right')}${r > 0 ? '+' : ''}${r} %</span>`;
};
const kpi = (label, value, d, hint) => html`<div class="kpi" ${hint ? raw(`title="${hint}"`) : ''}><span class="kpi-l">${label}</span><b class="kpi-v">${value}</b>${d}</div>`;

// Arrondi « joli » pour le haut de l'axe (1, 2, 5, 10, 20, 50…)
const niceMax = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };

// Diagramme en barres (une seule série : pas de légende, le titre la nomme). Survol : bulle d'info (stats.js)
function barChart(series, valueOf, fmt, axisFmt) {
  const W = 640; const H = 210; const L = 46; const B = 26; const T = 10;
  const max = niceMax(Math.max(...series.map(valueOf), 0));
  const step = (W - L) / Math.max(1, series.length);
  const bw = Math.max(3, Math.min(36, step - Math.max(2, step * 0.28)));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const labelEvery = Math.ceil(series.length / 7);
  const bar = (x, top, w, h) => {
    if (h <= 0) return '';
    const r = Math.min(4, w / 2, h);
    return `M${x},${top + h}V${top + r}Q${x},${top} ${x + r},${top}H${x + w - r}Q${x + w},${top} ${x + w},${top + r}V${top + h}Z`;
  };
  return html`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">
    ${[0, 0.5, 1].map((f) => html`<line x1="${L}" x2="${W}" y1="${y(max * f)}" y2="${y(max * f)}" class="${f === 0 ? 'axis' : 'grid'}"/>
      <text x="${L - 8}" y="${y(max * f) + 4}" text-anchor="end" class="tick">${axisFmt(max * f)}</text>`)}
    ${series.map((s, i) => {
      const v = valueOf(s); const x = L + i * step + (step - bw) / 2; const top = y(v);
      return html`<g class="bar-g" data-tip="${s.tipLabel} · ${fmt(v)}">
        <rect x="${L + i * step}" y="${T}" width="${step}" height="${H - T - B}" class="hit"/>
        <path d="${bar(x, top, bw, y(0) - top)}" class="bar"/>
        ${i % labelEvery === 0 ? html`<text x="${L + i * step + step / 2}" y="${H - 8}" text-anchor="middle" class="tick">${s.label}</text>` : ''}
      </g>`;
    })}
  </svg>`;
}

// Mini résumé en phrases simples
function summary(st, periodLabel, liveCount) {
  const { k, products, sources, countries } = st;
  const parts = [];
  const evo = (now, before) => (before ? ` (${now >= before ? '+' : ''}${Math.round(((now - before) / before) * 100)} % par rapport à la période d'avant)` : '');
  parts.push(html`Sur les <b>${periodLabel}</b> : <b>${eur(k.revenue)}</b> de ventes${evo(k.revenue, k.prevRevenue)}, <b>${num(k.orders)}</b> commande${k.orders > 1 ? 's' : ''} et <b>${num(k.visits)}</b> visite${k.visits > 1 ? 's' : ''}.`);
  const best = products.find((p) => p.qty > 0);
  if (best) parts.push(html`Ton meilleur produit : <b>${best.name}</b> (${num(best.qty)} vendu${best.qty > 1 ? 's' : ''}).`);
  else if (products[0]?.views) parts.push(html`Le produit le plus regardé : <b>${products[0].name}</b> (${num(products[0].views)} visites).`);
  const s = sources.find((x) => x.name !== 'Accès direct');
  const c = [...countries].sort((a, b) => b.visits - a.visits).find((x) => x.code);
  if (s || c) parts.push(html`Tes visiteurs viennent surtout ${s ? html`de <b>${s.name}</b>` : ''}${s && c ? ' et ' : ''}${c ? html`de <b>${countryName(c.code)}</b>` : ''}.`);
  if (k.low) parts.push(html`<a href="/admin/stock">${num(k.low)} variante${k.low > 1 ? 's sont' : ' est'} presque épuisée${k.low > 1 ? 's' : ''}</a>.`);
  parts.push(html`<span data-live-sentence>${liveCount ? html`<b>${num(liveCount)}</b> personne${liveCount > 1 ? 's' : ''} sur le site en ce moment.` : ''}</span>`);
  return parts.flatMap((x, i) => (i ? [' ', x] : [x]));
}

const FUNNEL = [['all', 'Visites'], ['product', 'Ont regardé un produit'], ['cart', 'Ont ouvert le panier'], ['checkout', 'Sont allés au paiement'], ['orders', 'Ont commandé']];

const statsView = (st, period, live) => {
  const { k } = st;
  const label = PERIODS.find(([v]) => v === period)[1];
  const f = { ...st.funnel, all: k.visits, orders: k.webOrders };
  const maxSrc = Math.max(1, ...st.sources.map((s) => s.n));
  return html`
  <header class="ph"><div><h1>Statistiques</h1><p class="muted">Visites comptées sans cookie, ventes payées${st.testOk ? ' (commandes de test comprises tant que la boutique est en mode test)' : ''}.</p></div>
    <div class="ph-actions"><nav class="tabs seg">${PERIODS.map(([v, l]) => html`<a href="/admin/stats?p=${v}" class="${v === period ? 'on' : ''}">${l}</a>`)}</nav>
    <button type="button" class="btn" data-screensaver>${icon('expand')}Écran de veille</button></div></header>

  <section class="card summary">${icon('info')}<p>${summary(st, PERIOD_TEXT[period], live.count)}</p></section>

  <div class="stats-top">
    <section class="card globe-card">
      <div class="globe-head"><h2>En ce moment</h2><span class="live-dot"></span><b data-live-count>${num(live.count)}</b><span class="muted" data-live-label>${live.count > 1 ? 'visiteurs' : 'visiteur'} en ligne</span></div>
      <div class="globe-wrap"><canvas data-globe width="440" height="440" aria-label="Globe des visiteurs"></canvas></div>
      <p class="globe-legend"><span class="lg live"></span>En ligne (5 dernières minutes)<span class="lg today"></span>Visiteurs des dernières 24 h</p>
      <ul class="live-list" data-live-list></ul>
    </section>
    <div class="stats-right"><div class="kpis">
      ${kpi('Ventes', eur(k.revenue), delta(k.revenue, k.prevRevenue, true), 'Total payé, moins les remboursements')}
      ${kpi('Commandes', num(k.orders), delta(k.orders, k.prevOrders))}
      ${kpi('Panier moyen', eur(k.aov), delta(k.aov, k.prevAov, true), 'Montant moyen d\'une commande')}
      ${kpi('Visites', num(k.visits), delta(k.visits, k.prevVisits), 'Une personne est comptée une fois par jour')}
      ${kpi('Taux de conversion', pct(k.conv), delta(k.conv, k.prevConv), 'Commandes sur le site ÷ visites')}
      ${kpi('Sur téléphone', pct(k.mobile), html`<span class="kpi-d">des visites</span>`)}
    </div>
    <section class="card chart-card"><h2>Ventes</h2>${barChart(st.series, (s) => s.sales / 100, (v) => eur(v * 100), (v) => `${num(v)} €`)}</section>
    </div>
  </div>

  <div class="stats-2">
    <section class="card chart-card"><h2>Visites</h2>${barChart(st.series, (s) => s.visits, (v) => `${num(v)} visite${v > 1 ? 's' : ''}`, (v) => num(v))}</section>
    <section class="card"><h2>Parcours des visiteurs</h2>
      <div class="funnel">${FUNNEL.map(([key, l]) => {
        const v = f[key] || 0; const p = k.visits ? (v / k.visits) * 100 : 0;
        return html`<div class="fn-row"><span class="fn-l">${l}</span><div class="fn-bar"><i style="width:${Math.max(p ? 0.8 : 0, Math.min(100, p))}%"></i></div><b>${num(v)}</b><span class="muted fn-p">${k.visits ? pct(p) : '—'}</span></div>`;
      })}</div>
      <p class="hint">Sur 100 visites, combien vont jusqu'à chaque étape. La dernière ligne, c'est ton taux de conversion.</p>
    </section>
  </div>

  <div class="stats-2">
    <section class="card"><h2>D'où viennent tes visiteurs</h2>
      ${st.sources.length ? html`<div class="funnel">${st.sources.map((s) => html`<div class="fn-row"><span class="fn-l">${s.name}</span><div class="fn-bar"><i style="width:${(s.n / maxSrc) * 100}%"></i></div><b>${num(s.n)}</b><span class="muted fn-p">${pct((s.n / Math.max(1, k.visits)) * 100)}</span></div>`)}</div>`
        : html`<p class="empty">Pas encore de visites sur cette période.</p>`}
    </section>
    <section class="card flush"><h2 class="pad-h">Produits</h2>
      ${st.products.length ? html`<table class="tbl"><thead><tr><th></th><th>Produit</th><th class="r">Vues</th><th class="r">Vendus</th><th class="r">Ventes</th></tr></thead>
        <tbody>${st.products.map((p) => html`<tr data-href="/admin/products/${p.id}"><td class="thumb">${p.image_key ? html`<img src="${media(p.image_key)}" alt="" width="36" height="36">` : html`<span class="noimg"></span>`}</td>
          <td><b>${p.name}</b></td><td class="r">${num(p.views)}</td><td class="r">${num(p.qty)}</td><td class="r">${eur(p.revenue)}</td></tr>`)}</tbody></table>`
        : html`<p class="empty pad">Rien sur cette période.</p>`}
    </section>
  </div>
  <div class="stats-1">
    <section class="card flush"><h2 class="pad-h">Pays</h2>
      ${st.countries.length ? html`<table class="tbl"><thead><tr><th>Pays</th><th class="r">Visites</th><th class="r">Commandes</th><th class="r">Ventes</th></tr></thead>
        <tbody>${st.countries.map((c) => html`<tr><td class="ctry">${c.code ? html`<img src="/media/flags/${c.code.toLowerCase()}.svg" alt="" width="20" height="15" loading="lazy">` : ''}${countryName(c.code)}</td>
          <td class="r">${num(c.visits)}</td><td class="r">${num(c.orders)}</td><td class="r">${eur(c.revenue)}</td></tr>`)}</tbody></table>`
        : html`<p class="empty pad">Rien sur cette période.</p>`}
    </section>
  </div>
  <div class="chart-tip" data-chart-tip hidden></div>
  <script src="/admin-assets/globe-data.js?v=1" defer></script>
  <div class="ss" data-ss hidden data-shop="${st.shopName}" data-logo="${st.logo}"></div>
  <script src="/admin-assets/stats.js?v=10" defer></script>`;
};

// Visiteurs pour le globe : en ligne (5 min) et dernières 24 h
async function liveData(db, products) {
  const { results } = await db.prepare(`SELECT lat, lon, city, country, path, last_seen >= datetime('now', '-5 minutes') live FROM stats_live
    WHERE last_seen >= datetime('now', '-1 day') ORDER BY last_seen DESC LIMIT 2000`).all();
  const names = products || new Map();
  const where = (p) => {
    if (p === '/') return "l'accueil";
    const m = p.match(/^\/product\/(.+)$/);
    if (m) return names.get(m[1]) || 'une fiche produit';
    if (p === '/cart') return 'le panier';
    if (p === '/checkout') return 'le paiement';
    if (p.startsWith('/category/') || p === '/products') return 'la boutique';
    if (p.startsWith('/order/')) return 'sa confirmation de commande';
    return p;
  };
  const live = results.filter((r) => r.live);
  return {
    count: live.length,
    live: live.slice(0, 200).map((r) => ({ lat: r.lat, lon: r.lon, place: [r.city, countryName(r.country)].filter(Boolean).join(', '), on: where(r.path) })),
    today: results.filter((r) => !r.live && r.lat != null).map((r) => [r.lat, r.lon]),
  };
}

// Écran de veille (iPad) : aujourd'hui, ce mois-ci, dernières commandes, plus vendus de la semaine
async function screenData(db, settings) {
  const today = parisDay();
  const yesterday = addDays(today, -1);
  const month = today.slice(0, 7);
  const testOk = settings.payment_test_mode === '1';
  const [ordersRes, visitsRes, recentRes] = await db.batch([
    db.prepare(`SELECT id, total_cents, refunded_cents, coalesce(paid_at, created_at) at FROM orders
      WHERE status IN ${PAID} ${testOk ? '' : 'AND test_mode = 0'} AND coalesce(paid_at, created_at) >= datetime('now', '-40 days')`),
    db.prepare('SELECT day, count(DISTINCT visitor) n FROM stats_hits WHERE day IN (?, ?) GROUP BY day').bind(today, yesterday),
    db.prepare(`SELECT o.id, o.number, o.city, o.country, o.total_cents, o.first_name, coalesce(o.paid_at, o.created_at) at,
        (SELECT sum(quantity) FROM order_items i WHERE i.order_id = o.id AND i.is_gift = 0) qty,
        (SELECT image_key FROM order_items i WHERE i.order_id = o.id AND i.is_gift = 0 ORDER BY i.id LIMIT 1) image_key
      FROM orders o WHERE o.status IN ${PAID} ${testOk ? '' : 'AND o.test_mode = 0'} ORDER BY coalesce(o.paid_at, o.created_at) DESC, o.id DESC LIMIT 5`),
  ]);
  const orders = ordersRes.results.map((o) => ({ day: tsDay(o.at), net: o.total_cents - (o.refunded_cents || 0) }));
  const tot = (f) => orders.filter(f).reduce((a, o) => [a[0] + o.net, a[1] + 1], [0, 0]);
  const [salesToday, ordersToday] = tot((o) => o.day === today);
  const [salesYesterday, ordersYesterday] = tot((o) => o.day === yesterday);
  const [salesMonth, ordersMonth] = tot((o) => o.day.startsWith(month));
  const visits = Object.fromEntries(visitsRes.results.map((r) => [r.day, r.n]));
  const since = addDays(today, -6);
  const { results: top } = await db.prepare(`SELECT max(i.name) name, max(i.image_key) image_key, sum(i.quantity - i.refunded_qty) qty
    FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE i.is_gift = 0 AND o.status IN ${PAID} ${testOk ? '' : 'AND o.test_mode = 0'} AND coalesce(o.paid_at, o.created_at) >= datetime(?, '-1 day')
    GROUP BY i.product_id HAVING qty > 0 ORDER BY qty DESC LIMIT 3`).bind(since).all();
  return {
    today: { sales: salesToday, orders: ordersToday, visits: visits[today] || 0 },
    yesterday: { sales: salesYesterday, orders: ordersYesterday, visits: visits[yesterday] || 0 },
    month: { sales: salesMonth, orders: ordersMonth, label: MONTHS_LONG[Number(month.slice(5)) - 1] },
    recent: recentRes.results.map((o) => ({ id: o.id, number: o.number, place: [o.city, o.country ? countryName(o.country) : ''].filter(Boolean).join(', '),
      country: o.country || '', total: o.total_cents, qty: o.qty || 0, at: o.at, name: o.first_name || '', image: o.image_key ? media(o.image_key) : '' })),
    top: top.map((p) => ({ name: p.name, qty: p.qty, image: p.image_key ? media(p.image_key) : '' })),
  };
}
const MONTHS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export function statsRoutes(admin, page) {
  const productNames = async (db) => new Map((await db.prepare('SELECT slug, name FROM products').all()).results.map((p) => [p.slug, p.name]));
  admin.get('/stats', async (c) => {
    const period = PERIODS.some(([v]) => v === c.req.query('p')) ? c.req.query('p') : '30';
    const db = c.env.DB;
    const [st, live] = await Promise.all([loadStats(db, c.get('settings') || {}, period), liveData(db, await productNames(db))]);
    return page(c, { title: 'Statistiques', active: 'stats', body: statsView(st, period, live) });
  });
  admin.get('/stats/live', async (c) => c.json(await liveData(c.env.DB, await productNames(c.env.DB))));
  // Rapport technique de l'écran de veille (navigateur, images par seconde, logo) : gardé pour le dépannage
  admin.post('/stats/diag', async (c) => {
    const body = (await c.req.text()).slice(0, 3000);
    await c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('ss_diag', ?)").bind(JSON.stringify({ at: new Date().toISOString(), d: body })).run();
    return c.body(null, 204);
  });
  admin.get('/stats/screen', async (c) => {
    const db = c.env.DB;
    const [live, data] = await Promise.all([liveData(db, await productNames(db)), screenData(db, c.get('settings') || {})]);
    return c.json({ count: live.count, live: live.live, past: live.today, ...data }); // past : points des dernières 24 h
  });
}
