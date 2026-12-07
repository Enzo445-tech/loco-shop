// Admin : menu « Postmark » (l'appli iPad de préparation des colis)
// Vue d'ensemble : iPad (QR code, dernière visite, déconnexion), file de préparation, blocages, coût de la livraison, rythme d'envoi.
// Codes-barres : liste, création des codes manquants, impression. Réglages : éléments à ajouter dans les colis, données de démonstration.
import { html, raw } from 'hono/html';
import qrcode from 'qrcode-generator';
import { eur, icon } from './views.js';
import { logoutPostmark } from './auth.js';
import { isVatFree } from './shop.js';
import { orderNumber } from '../orders.js';
import { sendcloudConfigured, SERVICES, serviceCode } from '../sendcloud.js';
import { hasLabel, productWeights, weighItems } from '../labels.js';
import { APP_VERSION, cleanExtras, readExtras, saveExtras } from '../postmark.js';
import { createDemo, deleteDemo, demoCounts } from '../demo.js';
import { testRemoved } from './golive.js';
import { eanCreate, eanLabelSvg, eanValid } from '../barcode.js';

const VAT = 1.2;
const LATE_H = 48; // au-delà de 2 jours d'attente : en retard
const utc = (s) => (s ? new Date(String(s).replace(' ', 'T') + (String(s).endsWith('Z') ? '' : 'Z')) : null);
const parisDay = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' });
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const monthLabel = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
function ago(d) {
  if (!d) return '';
  const min = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (min < 2) return 'à l\'instant';
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} jours`;
}
function waited(d) {
  const h = (Date.now() - d.getTime()) / 3600e3;
  if (h < 1) return 'moins d\'1 h';
  if (h < 48) return `${Math.floor(h)} h`;
  return `${Math.floor(h / 24)} j`;
}
const brandOf = (code) => SERVICES[serviceCode(code)]?.brand || 'Autre';

const tabs = (on) => html`
  <header class="ph"><div><h1>Postmark</h1><p>L'appli de préparation des colis sur l'iPad.</p></div>
    <a class="btn" href="/postmark/" target="_blank" rel="noopener">${icon('external')}Ouvrir Postmark</a></header>
  <nav class="tabs">
    <a href="/admin/postmark" class="${on === 'home' ? 'on' : ''}">Vue d'ensemble</a>
    <a href="/admin/postmark/barcodes" class="${on === 'barcodes' ? 'on' : ''}">Codes-barres</a>
    <a href="/admin/postmark/settings" class="${on === 'settings' ? 'on' : ''}">Réglages</a>
  </nav>`;

// ---------- 1. L'iPad ----------
function qrSvg(text) {
  const q = qrcode(0, 'M');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
}
function seenInfo(s) {
  try { const x = JSON.parse(s.postmark_seen || 'null'); return x?.at ? { at: utc(x.at), v: x.v || '' } : null; } catch { return null; }
}
const ipadCard = (origin, s) => {
  const seen = seenInfo(s);
  return html`
  <section class="card pm-ipad">
    <div class="pm-qr">${raw(qrSvg(`${origin}/postmark/`))}</div>
    <div class="pm-ipad-txt">
      <h2>L'iPad</h2>
      <p>Pour installer Postmark : scanne ce code avec l'appareil photo de l'iPad, ouvre le lien dans Safari, puis <b>Partager → Sur l'écran d'accueil</b>. À la première ouverture, l'iPad demande l'accès : tu l'autorises depuis l'admin (Équipe → Appareils), puis chacun choisit son profil et tape son code.</p>
      <dl class="pm-dl">
        <dt>Version en ligne</dt><dd>${APP_VERSION || '—'}</dd>
        <dt>Dernière visite de l'iPad</dt><dd>${seen ? html`${ago(seen.at)}${seen.v ? html` · version ${seen.v}${seen.v !== APP_VERSION ? html` <span class="badge b-orange">se mettra à jour au prochain démarrage</span>` : ''}` : ''}` : 'pas encore (ou avant cette page)'}</dd>
      </dl>
      <form method="post" action="/admin/postmark/logout-ipad" data-confirm="Déconnecter Postmark sur tous les appareils ? L'iPad devra de nouveau être autorisé (demande d'accès). Ton admin reste connecté, et les préparations en cours sur l'iPad sont gardées.">
        <button class="btn" type="submit">${icon('logout')}Déconnecter l'iPad</button>
        <span class="hint">Seulement Postmark : ton admin reste connecté. Utile si l'iPad est perdu ou prêté.</span>
      </form>
    </div>
  </section>`;
};

// ---------- 2. File de préparation + blocages ----------
async function queueData(db) {
  const orders = (await db.prepare(`SELECT id, status, first_name, last_name, shipping_method, shipping_carrier, source, label_id, paid_at, created_at
    FROM orders WHERE status IN ('paid','preparing') ORDER BY coalesce(paid_at, created_at)`).all()).results;
  const ids = orders.map((o) => o.id);
  const items = ids.length
    ? (await db.prepare(`SELECT order_id, product_id, name, quantity, weight_g FROM order_items WHERE order_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results
    : [];
  const prods = await productWeights(db, items);
  // Produits sans poids ou sans emballage d'expédition, et commandes bloquées par eux
  const blockers = new Map();
  for (const o of orders) {
    if (o.source === 'manual' || !serviceCode(o.shipping_carrier) || hasLabel(o)) continue;
    const its = items.filter((i) => i.order_id === o.id);
    const w = weighItems(its, prods);
    if (!w.missing.length && !w.noPack) continue;
    for (const i of its) {
      const p = prods.get(i.product_id);
      if (!p || (p.weight_g && p.ship_pack_g)) continue;
      const b = blockers.get(p.id) || { id: p.id, name: p.name, noWeight: !p.weight_g, noPack: !p.ship_pack_g, orders: new Set() };
      b.orders.add(orderNumber(o.id));
      blockers.set(p.id, b);
    }
  }
  const incomplete = (await db.prepare(`SELECT id, name, weight_g, ship_pack_g FROM products WHERE active = 1 AND (coalesce(weight_g, 0) = 0 OR coalesce(ship_pack_g, 0) = 0) ORDER BY name`).all()).results
    .filter((p) => !blockers.has(p.id));
  return {
    todo: orders.filter((o) => o.status === 'paid' && !hasLabel(o) && o.label_id !== 'pending'),
    prep: orders.filter((o) => o.status === 'preparing' && !hasLabel(o) && o.label_id !== 'pending'),
    labeled: orders.filter((o) => hasLabel(o)),
    stuck: orders.filter((o) => o.label_id === 'pending'),
    blockers: [...blockers.values()],
    incomplete,
  };
}
const orderCard = (o) => {
  const d = utc(o.paid_at || o.created_at);
  const late = d && Date.now() - d.getTime() > LATE_H * 3600e3;
  return html`<a class="pm-o${late ? ' late' : ''}" href="/admin/orders/${o.id}">
    <span class="pm-o-top"><b>${orderNumber(o.id)}</b>${o.source === 'demo' ? html`<span class="badge b-grey">démo</span>` : ''}<span class="pm-wait${late ? ' late' : ''}" title="Temps d'attente depuis le paiement">${icon('clock')}${d ? waited(d) : '—'}</span></span>
    <span class="pm-o-name">${`${o.first_name} ${o.last_name}`.trim() || '—'}</span>
    <small>${o.shipping_method || (o.source === 'manual' ? 'Commande manuelle' : '')}</small>
  </a>`;
};
const column = (title, hint, list) => html`
  <div class="pm-col">
    <h3>${title} <span class="badge b-grey">${list.length}</span></h3>
    <p class="hint">${hint}</p>
    ${list.length ? list.map(orderCard) : html`<p class="pm-empty">Rien ici.</p>`}
  </div>`;
const queueCard = (q, env) => {
  const late = [...q.todo, ...q.prep, ...q.labeled].filter((o) => { const d = utc(o.paid_at || o.created_at); return d && Date.now() - d.getTime() > LATE_H * 3600e3; }).length;
  const problems = q.stuck.length + q.blockers.length + q.incomplete.length + (sendcloudConfigured(env) ? 0 : 1);
  return html`
  <section class="card">
    <div class="pm-h"><h2>File de préparation</h2>${late ? html`<span class="badge b-orange">${plural(late, 'commande attend', 'commandes attendent')} depuis plus de 2 jours</span>` : ''}</div>
    <div class="pm-cols">
      ${column('À préparer', 'Payées, pas encore commencées.', q.todo)}
      ${column('En préparation', 'Commencées dans Postmark.', q.prep)}
      ${column('Étiquette achetée', 'Pas encore marquées expédiées.', q.labeled)}
    </div>
    <div class="pm-h pm-h2"><h3>Blocages</h3>${problems ? '' : html`<span class="badge b-green">${icon('check')}Aucun</span>`}</div>
    ${problems ? html`<ul class="pm-issues">
      ${sendcloudConfigured(env) ? '' : html`<li>${icon('alert')}<span>Sendcloud n'est pas relié (clés manquantes dans Cloudflare) : aucune étiquette ne peut être achetée.</span></li>`}
      ${q.stuck.map((o) => html`<li>${icon('alert')}<span><a href="/admin/orders/${o.id}">${orderNumber(o.id)}</a> : un achat d'étiquette est en cours ou s'est interrompu. Il se débloque tout seul au bout de 3 minutes ; recharge ensuite la fiche commande pour vérifier dans Sendcloud.</span></li>`)}
      ${q.blockers.map((b) => html`<li>${icon('alert')}<span><a href="/admin/products/${b.id}">${b.name}</a> : ${[b.noWeight ? 'poids du produit' : '', b.noPack ? 'poids de l\'emballage d\'expédition' : ''].filter(Boolean).join(' et ')} manquant. Bloque l'achat de l'étiquette pour ${[...b.orders].join(', ')}.</span></li>`)}
      ${q.incomplete.map((p) => html`<li class="soft">${icon('info')}<span><a href="/admin/products/${p.id}">${p.name}</a> : ${[!p.weight_g ? 'poids du produit' : '', !p.ship_pack_g ? 'poids de l\'emballage d\'expédition' : ''].filter(Boolean).join(' et ')} à compléter (en ligne, pas encore commandé).</span></li>`)}
    </ul>` : html`<p class="hint">Tout est prêt : poids complets, Sendcloud relié, aucun achat bloqué.</p>`}
  </section>`;
};

// ---------- 3. Coût de la livraison + 4. rythme d'envoi ----------
async function moneyData(db, s, withDemo) {
  const testOk = s.payment_test_mode === '1';
  const where = `${withDemo ? '' : "AND source != 'demo'"} ${testOk || withDemo ? '' : 'AND test_mode = 0'}`;
  const [labels, shipped] = await Promise.all([
    db.prepare(`SELECT paid_at, created_at, label_cost_cents, shipping_cents, shipping_refunded, shipping_carrier FROM orders
      WHERE label_cost_cents IS NOT NULL AND status NOT IN ('pending','cancelled') ${where}
      AND coalesce(paid_at, created_at) >= datetime('now', '-13 months')`).all(),
    db.prepare(`SELECT paid_at, created_at, shipped_at FROM orders WHERE shipped_at IS NOT NULL AND shipped_at >= datetime('now', '-70 days') ${where}`).all(),
  ]);
  const vatFree = isVatFree(s);
  const real = (ht) => (vatFree ? Math.round(ht * VAT) : ht);
  // Par mois (6 derniers) et par transporteur
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i -= 1) { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 15)); months.push(d.toISOString().slice(0, 7)); }
  const byMonth = Object.fromEntries(months.map((m) => [m, { n: 0, cost: 0, paid: 0 }]));
  const byBrand = {};
  for (const r of labels.results) {
    const m = parisDay(utc(r.paid_at || r.created_at)).slice(0, 7);
    const cost = real(r.label_cost_cents || 0);
    const paid = r.shipping_refunded ? 0 : r.shipping_cents || 0;
    if (byMonth[m]) { byMonth[m].n += 1; byMonth[m].cost += cost; byMonth[m].paid += paid; }
    if (months.includes(m)) { const b = (byBrand[brandOf(r.shipping_carrier)] ||= { n: 0, cost: 0, paid: 0 }); b.n += 1; b.cost += cost; b.paid += paid; }
  }
  // Rythme : colis expédiés par jour (14 jours) et par semaine (8 semaines), délai paiement → expédition (30 jours)
  const days = [];
  for (let i = 13; i >= 0; i -= 1) days.push(parisDay(new Date(Date.now() - i * 864e5)));
  const perDay = Object.fromEntries(days.map((d) => [d, 0]));
  const weeks = Array.from({ length: 8 }, () => 0);
  const delays = [];
  for (const r of shipped.results) {
    const sd = utc(r.shipped_at);
    const day = parisDay(sd);
    if (day in perDay) perDay[day] += 1;
    const w = Math.floor((Date.now() - sd.getTime()) / (7 * 864e5));
    if (w < 8) weeks[7 - w] += 1;
    const pd = utc(r.paid_at || r.created_at);
    if (pd && Date.now() - sd.getTime() < 30 * 864e5 && sd > pd) delays.push((sd - pd) / 3600e3);
  }
  delays.sort((a, b) => a - b);
  return {
    vatFree, months, byMonth, byBrand, perDay, weeks,
    avgDelay: delays.length ? delays.reduce((a, b) => a + b, 0) / delays.length : null,
    medDelay: delays.length ? delays[Math.floor(delays.length / 2)] : null,
    nDelay: delays.length,
  };
}
const hours = (h) => (h == null ? '—' : h < 24 ? `${Math.round(h)} h` : `${(h / 24).toFixed(1).replace('.', ',')} jours`);
const bars = (entries, label) => {
  const max = Math.max(1, ...entries.map(([, v]) => v));
  return html`<div class="pm-bars" role="img" aria-label="${label}">${entries.map(([k, v]) => html`
    <div class="pm-bar" title="${k} : ${plural(v, 'colis', 'colis')}"><span style="height:${Math.round((v / max) * 100)}%"></span><b>${v || ''}</b><small>${k}</small></div>`)}</div>`;
};
const moneyCard = (m, withDemo) => {
  const cur = m.byMonth[m.months[m.months.length - 1]];
  const total = Object.values(m.byMonth).reduce((a, x) => ({ n: a.n + x.n, cost: a.cost + x.cost, paid: a.paid + x.paid }), { n: 0, cost: 0, paid: 0 });
  const charge = (x) => x.cost - x.paid;
  return html`
  <section class="card">
    <div class="pm-h"><h2>Ce que te coûte la livraison</h2>
      ${m.demoToggle ? html`<a class="btn small" href="/admin/postmark${withDemo ? '' : '?demo=1'}">${withDemo ? 'Masquer les commandes de démonstration' : 'Voir avec les commandes de démonstration'}</a>` : ''}</div>
    <p class="hint">Étiquettes achetées avec Sendcloud, comptées au mois du paiement de la commande. ${m.vatFree
      ? html`Prix <b>TTC</b> : tu es en franchise de TVA (Paramètres), tu paies donc la TVA des étiquettes.`
      : html`Prix <b>hors TVA</b> : tu récupères la TVA des étiquettes (Paramètres → TVA).`} ${withDemo ? html`<b>Commandes de démonstration incluses (prix indicatifs).</b>` : ''}</p>
    ${total.n ? html`
    <section class="kpis pm-k4">
      <div class="kpi"><span>Colis ce mois-ci</span><b>${cur.n}</b><small>étiquettes achetées</small></div>
      <div class="kpi"><span>Étiquettes ce mois-ci</span><b>${eur(cur.cost)}</b><small>${cur.n ? `${eur(Math.round(cur.cost / cur.n))} par colis en moyenne` : '—'}</small></div>
      <div class="kpi"><span>Payé par les clients</span><b>${eur(cur.paid)}</b><small>frais de livraison ce mois-ci</small></div>
      <div class="kpi"><span>À ta charge ce mois-ci</span><b class="${charge(cur) > 0 ? 'neg' : ''}">${eur(charge(cur))}</b><small>${charge(cur) < 0 ? 'les clients paient plus que les étiquettes' : 'étiquettes − payé par les clients'}</small></div>
    </section>
    <div class="pm-two">
      <table class="tbl">
        <thead><tr><th>Mois</th><th class="pm-num">Colis</th><th class="pm-num">Étiquettes</th><th class="pm-num m-hide">Payé clients</th><th class="pm-num">À ta charge</th></tr></thead>
        <tbody>${[...m.months].reverse().map((k) => { const x = m.byMonth[k]; return html`<tr><td>${monthLabel(k)}</td><td class="pm-num">${x.n}</td><td class="pm-num">${eur(x.cost)}</td><td class="pm-num m-hide">${eur(x.paid)}</td><td class="pm-num"><b>${eur(charge(x))}</b></td></tr>`; })}</tbody>
        <tfoot><tr><th>6 mois</th><th class="pm-num">${total.n}</th><th class="pm-num">${eur(total.cost)}</th><th class="pm-num m-hide">${eur(total.paid)}</th><th class="pm-num">${eur(charge(total))}</th></tr></tfoot>
      </table>
      <table class="tbl">
        <thead><tr><th>Transporteur (6 mois)</th><th class="pm-num">Colis</th><th class="pm-num">Coût moyen</th><th class="pm-num">À ta charge</th></tr></thead>
        <tbody>${Object.entries(m.byBrand).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => html`<tr><td>${k}</td><td class="pm-num">${x.n}</td><td class="pm-num">${eur(Math.round(x.cost / x.n))}</td><td class="pm-num">${eur(charge(x))}</td></tr>`)}</tbody>
      </table>
    </div>` : html`<p class="pm-empty">Pas encore d'étiquette achetée ces 6 derniers mois. Les chiffres apparaîtront dès la première${withDemo || !m.demoToggle ? '' : html` (les commandes de démonstration ne comptent pas : <a href="/admin/postmark?demo=1">les inclure pour voir</a>)`}.</p>`}
  </section>`;
};
const paceCard = (m) => {
  const dayEntries = Object.entries(m.perDay).map(([d, v]) => [`${d.slice(8, 10)}/${d.slice(5, 7)}`, v]);
  const weekEntries = m.weeks.map((v, i) => [i === 7 ? 'cette sem.' : `S-${7 - i}`, v]);
  return html`
  <section class="card">
    <h2>Rythme d'envoi</h2>
    <section class="kpis pm-k4">
      <div class="kpi"><span>Délai moyen</span><b>${hours(m.avgDelay)}</b><small>entre le paiement et l'expédition (30 jours)</small></div>
      <div class="kpi"><span>Délai médian</span><b>${hours(m.medDelay)}</b><small>la moitié des colis partent plus vite</small></div>
      <div class="kpi"><span>Expédiés (14 jours)</span><b>${Object.values(m.perDay).reduce((a, b) => a + b, 0)}</b><small>délais calculés sur ${plural(m.nDelay, 'colis', 'colis')} (30 jours)</small></div>
      <div class="kpi"><span>Expédiés cette semaine</span><b>${m.weeks[7]}</b><small>7 derniers jours</small></div>
    </section>
    <div class="pm-two">
      <div><h3>Par jour</h3>${bars(dayEntries, 'Colis expédiés par jour sur 14 jours')}</div>
      <div><h3>Par semaine</h3>${bars(weekEntries, 'Colis expédiés par semaine sur 8 semaines')}</div>
    </div>
  </section>`;
};

// ---------- 5. Codes-barres ----------
async function variantsList(db) {
  return (await db.prepare(`SELECT v.id, v.size, v.color, v.sku, v.barcode, p.id pid, p.name, p.active, coalesce(v.price_cents, p.price_cents) price_cents
    FROM variants v JOIN products p ON p.id = v.product_id ORDER BY p.active DESC, p.name, v.position, v.id`).all()).results;
}
const vName = (v) => [v.size, v.color].filter(Boolean).join(' / ');
const barcodesView = (rows, sel) => {
  const missing = rows.filter((v) => !eanValid(v.barcode || ''));
  return html`
  ${tabs('barcodes')}
  <section class="card">
    <div class="pm-h"><h2>Codes-barres du catalogue</h2>
      <span>${missing.length ? html`<span class="badge b-orange">${plural(missing.length, 'article')} sans code</span>` : html`<span class="badge b-green">${icon('check')}Tous les articles ont un code</span>`}</span></div>
    <p class="hint">Chaque article (taille / couleur) a son code-barres : Postmark le scanne pour vérifier les colis. Les codes sont créés ici ou par l'iPad, et restent les mêmes partout.</p>
    ${missing.length ? html`<form method="post" action="/admin/postmark/barcodes/create"><button class="btn primary" type="submit">${icon('plus')}Créer les ${plural(missing.length, 'code manquant', 'codes manquants')}</button>
      <span class="hint">Ils seront ensuite cochés ci-dessous, prêts à imprimer.</span></form>` : ''}
  </section>
  <form class="card flush" method="get" action="/admin/postmark/barcodes/print" target="_blank" data-bc>
    <div class="pm-bc-bar">
      <label class="check"><input type="checkbox" data-bc-all> Tout cocher</label>
      <label class="check"><input type="checkbox" data-bc-hide> Cacher les produits masqués</label>
      <div class="pm-bc-print">
      <label class="fld inline"><span>Taille (mm)</span><input type="number" name="w" value="60" min="20" max="150" required> × <input type="number" name="h" value="30" min="10" max="150" required></label>
      <label class="fld inline"><span>Impression</span><select name="sheet"><option value="0">Imprimante d'étiquettes</option><option value="1">Feuille A4</option></select></label>
      <button class="btn primary" type="submit">${icon('printer')}Imprimer la sélection</button>
      </div>
    </div>
    <table class="tbl">
      <thead><tr><th class="m-hide"></th><th>Article</th><th class="m-hide">SKU</th><th>Code-barres</th><th class="pm-num">Exemplaires</th></tr></thead>
      <tbody>${rows.map((v) => { const ok = eanValid(v.barcode || ''); return html`
        <tr data-bc-row data-hidden="${v.active ? '0' : '1'}">
          <td class="m-hide"><input type="checkbox" name="id" value="${v.id}" ${sel.has(v.id) ? 'checked' : ''} ${ok ? '' : 'disabled'} aria-label="Imprimer ${v.name}"></td>
          <td><b>${v.name}</b>${v.active ? '' : html` <span class="badge b-grey">masqué</span>`}<br><small class="muted">${vName(v) || 'Article unique'}</small></td>
          <td class="m-hide"><code>${v.sku || '—'}</code></td>
          <td>${ok ? html`<span class="pm-bc">${raw(eanLabelSvg(v.barcode, 50, 15))}</span>` : html`<span class="badge b-orange">aucun</span>`}</td>
          <td class="pm-num"><input class="pm-qty" type="number" name="q_${v.id}" value="1" min="1" max="200" ${ok ? '' : 'disabled'} aria-label="Exemplaires"></td>
        </tr>`; })}</tbody>
    </table>
  </form>`;
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
function printPage(labels, w, h, sheet) {
  // Étiquette thermique : seulement le code (style « chiffres au-dessus », adapté au format).
  // Feuille A4 : petit nom de l'article en plus, pour savoir quelle étiquette coller où.
  const pad = Math.min(2, w * 0.05, h * 0.08);
  const cap = sheet ? Math.min(3.2, h * 0.16) : 0;
  const iw = w - 2 * pad; const ih = h - 2 * pad - cap;
  const one = (v) => `<div class="lab">${sheet ? `<div class="t">${esc([v.name, vName(v)].filter(Boolean).join(' · '))}</div>` : ''}<div class="c">${eanLabelSvg(v.barcode, iw, ih)}</div></div>`;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Codes-barres · LOCO Clothings</title><meta name="robots" content="noindex">
<link rel="preload" href="/fonts/roboto-mono-700.woff2" as="font" type="font/woff2" crossorigin>
<style>
@font-face { font-family: 'Roboto Mono'; font-weight: 700; src: url(/fonts/roboto-mono-700.woff2) format('woff2'); }
@page { ${sheet ? 'size: A4; margin: 8mm;' : `size: ${w}mm ${h}mm; margin: 0;`} }
* { box-sizing: border-box; } body { margin: 0; font: 11px -apple-system, system-ui, sans-serif; color: #000; background: #fff; }
.bar { position: sticky; top: 0; display: flex; gap: 12px; align-items: center; padding: 10px 14px; background: #1a1a1a; color: #fff; font-size: 13px; }
.bar button { font: inherit; font-weight: 600; padding: 6px 14px; border-radius: 8px; border: 0; cursor: pointer; }
.wrap { ${sheet ? `display: grid; grid-template-columns: repeat(auto-fill, ${w}mm); gap: 2mm; padding: 8mm;` : ''} }
.lab { width: ${w}mm; height: ${h}mm; padding: ${pad}mm; display: flex; flex-direction: column; overflow: hidden; ${sheet ? 'outline: 0.2mm dashed #bbb;' : 'page-break-after: always; break-after: page;'} }
.t { height: ${cap}mm; font: 400 ${Math.max(5, cap * 2.1).toFixed(1)}pt 'Roboto Mono', ui-monospace, monospace; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.c { width: ${iw}mm; height: ${ih}mm; } .c svg { display: block; width: 100%; height: 100%; }
@media print { .bar { display: none; } .wrap { padding: 0; } }
</style></head><body>
<div class="bar"><span>${labels.length} étiquette${labels.length > 1 ? 's' : ''} · ${w} × ${h} mm${sheet ? ' · feuille A4' : ''}</span><button type="button" onclick="print()">Imprimer</button></div>
<div class="wrap">${labels.map(one).join('')}</div>
<script>addEventListener('load', () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => setTimeout(() => print(), 300)));</script>
</body></html>`;
}

// ---------- 6. Démo + 7. extras ----------
const settingsView = (extras, demo, removed = false) => html`
  ${tabs('settings')}
  <form class="card" method="post" action="/admin/postmark/extras">
    <h2>À ajouter dans chaque colis</h2>
    <p class="hint">Rappels affichés à l'étape « Emballage » de Postmark (carte de remerciement, sticker, petit cadeau…). Gardés par la boutique : modifiables ici ou sur l'iPad, rien n'est perdu si l'iPad est réinitialisé. Vide une ligne pour la retirer.</p>
    <div class="pm-extras">
      ${[...extras, '', '', ''].slice(0, Math.max(extras.length + 3, 3)).map((x, i) => html`<input name="extra" value="${x}" maxlength="60" placeholder="${i === 0 ? 'Ex. carte de remerciement' : i === 1 ? 'Ex. sticker LOCO' : ''}" aria-label="Élément ${i + 1}">`)}
    </div>
    <div class="savebar"><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>
  ${removed && !demo.orders && !demo.products ? '' : html`<section class="card">
    <h2>Données de démonstration</h2>
    <p class="hint">Des commandes « démo » et des produits masqués « TEST · … » pour s'entraîner dans Postmark. Les étiquettes y sont simulées (rien n'est acheté ni envoyé aux clients). À supprimer avant la vraie mise en ligne.</p>
    <p>En ce moment : <b>${plural(demo.orders, 'commande', 'commandes')} de démonstration</b> et <b>${plural(demo.products, 'produit', 'produits')} TEST</b>.</p>
    <div class="pm-actions">
      ${demo.orders || demo.products ? html`<form method="post" action="/admin/postmark/demo/delete" data-confirm="Supprimer toutes les commandes de démonstration et les produits TEST ? Les vraies commandes et tes produits ne sont pas touchés.">
        <button class="btn danger" type="submit">${icon('trash')}Supprimer les données de démonstration</button></form>` : ''}
      ${removed ? '' : html`<form method="post" action="/admin/postmark/demo/create"><button class="btn" type="submit">${icon('plus')}${demo.orders ? 'Compléter' : 'Créer'} les données de démonstration</button></form>`}
    </div>
  </section>`}`;

// ---------- Routes ----------
export function postmarkRoutes(admin, page) {
  const back = (c, path, ok) => c.redirect(`${path}?ok=${encodeURIComponent(ok)}`, 303);

  admin.get('/postmark', async (c) => {
    const s = c.get('settings') || {};
    const demoToggle = !testRemoved(s);
    const withDemo = demoToggle && c.req.query('demo') === '1';
    const [q, m] = await Promise.all([queueData(c.env.DB), moneyData(c.env.DB, s, withDemo)]);
    m.demoToggle = demoToggle;
    return page(c, { title: 'Postmark', active: 'tablet', body: html`${tabs('home')}${ipadCard(new URL(c.req.url).origin, s)}${queueCard(q, c.env)}${moneyCard(m, withDemo)}${paceCard(m)}` });
  });

  admin.post('/postmark/logout-ipad', async (c) => {
    await logoutPostmark(c);
    return back(c, '/admin/postmark', 'pm_logout');
  });

  admin.get('/postmark/barcodes', async (c) => {
    const sel = new Set(String(c.req.query('sel') || '').split(',').map(Number).filter(Boolean));
    return page(c, { title: 'Codes-barres · Postmark', active: 'tablet', body: barcodesView(await variantsList(c.env.DB), sel) });
  });

  // Codes manquants créés ici (même format que Postmark), puis cochés pour l'impression
  admin.post('/postmark/barcodes/create', async (c) => {
    const db = c.env.DB;
    const rows = await variantsList(db);
    const used = new Set(rows.map((v) => v.barcode).filter(Boolean));
    const todo = rows.filter((v) => !eanValid(v.barcode || ''));
    const made = todo.map((v) => ({ id: v.id, code: eanCreate(used) }));
    if (made.length) await db.batch(made.map((x) => db.prepare("UPDATE variants SET barcode = ? WHERE id = ? AND (barcode = '' OR barcode IS NULL OR length(barcode) != 13)").bind(x.code, x.id)));
    return c.redirect(`/admin/postmark/barcodes?sel=${made.map((x) => x.id).join(',')}&ok=pm_codes`, 303);
  });

  admin.get('/postmark/barcodes/print', async (c) => {
    const ids = c.req.queries('id')?.map(Number).filter(Boolean).slice(0, 500) || [];
    const w = Math.min(150, Math.max(20, Number(c.req.query('w')) || 60));
    const h = Math.min(150, Math.max(10, Number(c.req.query('h')) || 30));
    const sheet = c.req.query('sheet') === '1';
    if (!ids.length) return c.redirect('/admin/postmark/barcodes?err=' + encodeURIComponent('Coche au moins un article à imprimer.'), 303);
    const rows = (await c.env.DB.prepare(`SELECT v.id, v.size, v.color, v.barcode, p.name FROM variants v JOIN products p ON p.id = v.product_id
      WHERE v.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.filter((v) => eanValid(v.barcode || ''));
    const labels = [];
    for (const id of ids) {
      const v = rows.find((r) => r.id === id);
      if (!v) continue;
      const n = Math.min(200, Math.max(1, Number(c.req.query(`q_${id}`)) || 1));
      for (let k = 0; k < n && labels.length < 1000; k += 1) labels.push(v);
    }
    c.header('cache-control', 'no-store');
    return c.html(printPage(labels, w, h, sheet));
  });

  admin.get('/postmark/settings', async (c) => {
    const [extras, demo] = await Promise.all([readExtras(c.env.DB), demoCounts(c.env.DB)]);
    return page(c, { title: 'Réglages · Postmark', active: 'tablet', body: settingsView(extras || [], demo, testRemoved(c.get('settings'))) });
  });

  admin.post('/postmark/extras', async (c) => {
    const f = await c.req.parseBody({ all: true });
    const list = [].concat(f.extra ?? []);
    await saveExtras(c.env.DB, cleanExtras(list));
    return back(c, '/admin/postmark/settings', 'pm_extras');
  });

  admin.post('/postmark/demo/create', async (c) => {
    if (testRemoved(c.get('settings'))) return c.redirect('/admin/postmark/settings', 303);
    await createDemo(c.env.DB);
    return back(c, '/admin/postmark/settings', 'pm_demo');
  });

  admin.post('/postmark/demo/delete', async (c) => {
    await deleteDemo(c.env.DB);
    return back(c, '/admin/postmark/settings', 'pm_demo_del');
  });
}
