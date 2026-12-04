// Admin : clients (tirés des commandes, regroupés par adresse e-mail)
import { html } from 'hono/html';
import { media } from '../views/layout.js';
import { badge, eur, icon } from './views.js';
import { COUNTRIES } from '../orders.js';
import { RET_STATUS } from './returns.js';
import { customerTabs } from './waitlist.js';
import { returnNumber } from '../returns.js';

// Commandes qui comptent dans « total dépensé » (montant net, remboursements déduits)
const SPENT = "status IN ('paid','preparing','shipped','delivered','refunded') AND email != ''";
const WHEN = 'coalesce(paid_at, created_at)';
const SORTS = {
  recent: ['Dernière commande', 'last_at DESC'],
  spent: ['Total dépensé', 'spent DESC, last_at DESC'],
  orders: ['Nombre de commandes', 'orders DESC, last_at DESC'],
  name: ['Nom (A → Z)', 'lower(last_name), lower(first_name)'],
};

const day = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Paris' }) : '—');
const dt = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');
export const customerUrl = (email) => `/admin/customers/view?email=${encodeURIComponent(String(email || '').trim().toLowerCase())}`;
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;

// ---------- Liste ----------
const listView = ({ rows, q, sort, stats }) => html`
  <header class="ph"><h1>Clients</h1></header>
  ${customerTabs('list')}
  <p class="hint">Chaque personne qui a passé une commande payée apparaît ici, regroupée par adresse e-mail. Rien à saisir : la liste se remplit toute seule.</p>
  <section class="kpis">
    <div class="kpi"><span>Clients</span><b>${stats.customers}</b><small>au moins une commande</small></div>
    <div class="kpi"><span>Clients fidèles</span><b>${stats.repeat}</b><small>${stats.customers ? Math.round((stats.repeat / stats.customers) * 100) : 0} % ont commandé plusieurs fois</small></div>
    <div class="kpi"><span>Dépense moyenne</span><b>${stats.customers ? eur(Math.round(stats.spent / stats.customers)) : '—'}</b><small>par client</small></div>
    <div class="kpi"><span>Nouveaux ce mois-ci</span><b>${stats.newMonth}</b><small>première commande ce mois</small></div>
  </section>
  <form class="search cust-filters" method="get" action="/admin/customers" data-autosubmit>
    <input type="search" name="q" value="${q}" placeholder="Rechercher : nom, e-mail, téléphone, ville…" aria-label="Rechercher un client">
    <label class="export"><span>Trier par</span>
      <select name="sort">${Object.entries(SORTS).map(([k, [label]]) => html`<option value="${k}" ${k === sort ? 'selected' : ''}>${label}</option>`)}</select></label>
  </form>
  <section class="card flush">
    ${rows.length ? html`<table class="tbl big">
      <thead><tr><th>Client</th><th class="m-hide">Pays</th><th class="r">Commandes</th><th class="r">Total dépensé</th><th class="m-hide">Dernière commande</th></tr></thead>
      <tbody>${rows.map((r) => html`<tr data-href="${customerUrl(r.em)}">
        <td><a href="${customerUrl(r.em)}"><b>${r.first_name} ${r.last_name}</b></a>${r.only_test ? html` <span class="badge b-yellow">test</span>` : ''}<br><small class="muted">${r.em}</small></td>
        <td class="m-hide">${COUNTRIES[r.country] || r.country}</td>
        <td class="r">${r.orders}${r.orders > 1 ? html` <span class="badge b-green">fidèle</span>` : ''}</td>
        <td class="r"><b>${eur(r.spent || 0)}</b></td>
        <td class="m-hide">${day(r.last_at)}</td></tr>`)}</tbody></table>`
      : html`<p class="empty pad">${q ? 'Aucun client ne correspond à cette recherche.' : 'Pas encore de client : ils apparaîtront ici dès la première commande payée.'}</p>`}
  </section>
  ${rows.length >= 500 ? html`<p class="hint">Seuls les 500 premiers clients sont affichés : utilise la recherche pour trouver les autres.</p>` : ''}`;

// ---------- Fiche client ----------
const detailView = ({ c, orders, returns, messages, products }) => {
  const addr = [`${c.first_name} ${c.last_name}`, c.address1, c.address2, `${c.postal_code} ${c.city}`, COUNTRIES[c.country] || c.country].filter(Boolean).join('\n');
  const paidCount = orders.filter((o) => o.counts).length;
  return html`
  <header class="ph">
    <div><a class="back" href="/admin/customers">${icon('back')}Clients</a>
      <h1>${c.first_name} ${c.last_name} ${paidCount > 1 ? html`<span class="badge b-green">fidèle</span>` : ''}</h1>
      <p>Client depuis le ${day(c.first_at)}</p></div>
    <div class="ph-actions"><a class="btn" href="mailto:${c.email}">${icon('mail')}Écrire un e-mail</a></div>
  </header>
  <section class="kpis">
    <div class="kpi"><span>Total dépensé</span><b>${eur(c.spent || 0)}</b><small>remboursements déduits</small></div>
    <div class="kpi"><span>Commandes</span><b>${paidCount}</b><small>${orders.length > paidCount ? `+ ${plural(orders.length - paidCount, 'annulée')}` : 'payées'}</small></div>
    <div class="kpi"><span>Panier moyen</span><b>${paidCount ? eur(Math.round((c.spent || 0) / paidCount)) : '—'}</b><small>par commande</small></div>
    <div class="kpi"><span>Dernière commande</span><b>${day(c.last_at)}</b><small>${c.last_number}</small></div>
  </section>
  <div class="cols wide">
    <div>
      <section class="card">
        <h2>Commandes <span class="muted">(${orders.length})</span></h2>
        <table class="tbl"><tbody>${orders.map((o) => html`<tr data-href="/admin/orders/${o.id}">
          <td><a href="/admin/orders/${o.id}"><b>${o.number}</b></a>${o.test_mode ? html` <span class="badge b-yellow">test</span>` : ''}<br><small class="muted">${dt(o.paid_at || o.created_at)}</small></td>
          <td>${plural(o.qty, 'article')}</td>
          <td>${badge(o.status)}</td>
          <td class="r"><b>${eur(o.total_cents)}</b>${o.refunded_cents ? html`<br><small class="neg">−${eur(o.refunded_cents)}</small>` : ''}</td></tr>`)}</tbody></table>
      </section>

      ${products.length ? html`
      <section class="card">
        <h2>Articles achetés</h2>
        <table class="tbl"><tbody>${products.map((p) => html`<tr>
          <td class="thumb">${p.image_key ? html`<img src="${media(p.image_key)}" alt="" width="44" height="44">` : ''}</td>
          <td>${p.product_id ? html`<a href="/admin/products/${p.product_id}"><b>${p.name}</b></a>` : html`<b>${p.name}</b>`}${p.labels ? html`<br><small class="muted">${p.labels}</small>` : ''}</td>
          <td class="r">${p.qty} ×</td></tr>`)}</tbody></table>
      </section>` : ''}

      ${messages.length ? html`
      <section class="card">
        <h2>Messages reçus <span class="muted">(${messages.length})</span></h2>
        <ul class="timeline">${messages.map((m) => html`<li><time>${dt(m.created_at)}</time><span>${m.subject ? html`<b>${m.subject}</b> — ` : ''}${m.body.length > 180 ? `${m.body.slice(0, 180)}…` : m.body}</span></li>`)}</ul>
        <p><a href="/admin/messages">Voir tous les messages</a></p>
      </section>` : ''}
    </div>

    <div>
      <section class="card">
        <h2>Contact</h2>
        <p><a href="mailto:${c.email}">${c.email}</a>${c.phone ? html`<br>${c.phone}` : ''}</p>
        <h3>Dernière adresse de livraison</h3>
        <pre class="addr">${addr}</pre>
        <button type="button" class="btn small" data-copy="${addr}">Copier l'adresse</button>
      </section>
      ${returns.length ? html`
      <section class="card">
        <h2>Retours</h2>
        <table class="tbl"><tbody>${returns.map((r) => { const [l, col] = RET_STATUS[r.status] || [r.status, 'grey']; return html`<tr data-href="/admin/returns/${r.id}">
          <td><a href="/admin/returns/${r.id}"><b>${returnNumber(r.id)}</b></a><br><small class="muted">${r.order_number} · ${day(r.created_at)}</small></td>
          <td>${r.type === 'refund' ? 'Remboursement' : 'Échange'}</td><td class="r"><span class="badge b-${col}">${l}</span></td></tr>`; })}</tbody></table>
      </section>` : ''}
    </div>
  </div>`;
};

export function customerRoutes(admin, page) {
  admin.get('/customers', async (c) => {
    const db = c.env.DB;
    const q = (c.req.query('q') || '').trim().slice(0, 40);
    const sort = SORTS[c.req.query('sort')] ? c.req.query('sort') : 'recent';
    const binds = [];
    let filter = '';
    if (q) {
      filter = `AND lower(email) IN (SELECT lower(email) FROM orders WHERE ${SPENT} AND
        (email LIKE ? OR (first_name || ' ' || last_name) LIKE ? OR (last_name || ' ' || first_name) LIKE ? OR phone LIKE ? OR city LIKE ? OR postal_code LIKE ? OR number LIKE ?))`;
      binds.push(...Array(7).fill(`%${q}%`));
    }
    // SQLite : avec max(), les autres colonnes viennent de la commande la plus récente (nom, pays à jour)
    const base = `SELECT lower(email) em, count(*) orders, sum(total_cents - refunded_cents) spent, min(${WHEN}) first_at, max(${WHEN}) last_at,
                  first_name, last_name, country, min(test_mode) only_test FROM orders WHERE ${SPENT}`;
    const [list, stats] = await Promise.all([
      db.prepare(`${base} ${filter} GROUP BY em ORDER BY ${SORTS[sort][1]} LIMIT 500`).bind(...binds).all(),
      db.prepare(`SELECT count(*) customers, coalesce(sum(orders > 1), 0) repeat, coalesce(sum(spent), 0) spent,
                  coalesce(sum(strftime('%Y-%m', first_at) = strftime('%Y-%m', 'now')), 0) newMonth FROM (${base} GROUP BY em)`).first(),
    ]);
    return page(c, { title: 'Clients', active: 'customers', body: listView({ rows: list.results, q, sort, stats: stats || {} }) });
  });

  admin.get('/customers/view', async (c) => {
    const db = c.env.DB;
    const email = (c.req.query('email') || '').trim().toLowerCase().slice(0, 200);
    const { results: orders } = await db.prepare(
      `SELECT o.*, ${SPENT} counts, (SELECT coalesce(sum(quantity),0) FROM order_items WHERE order_id = o.id) qty
       FROM orders o WHERE lower(email) = ? AND status != 'pending' ORDER BY ${WHEN} DESC`,
    ).bind(email).all();
    if (!email || !orders.length) {
      return page(c, { title: 'Introuvable', active: 'customers', status: 404,
        body: html`<header class="ph"><div><a class="back" href="/admin/customers">${icon('back')}Clients</a><h1>Client introuvable</h1></div></header>
          <section class="card"><p>Aucune commande avec cette adresse e-mail.</p></section>` });
    }
    const counted = orders.filter((o) => o.counts);
    const latest = orders[0];
    const customer = {
      ...latest,
      spent: counted.reduce((s, o) => s + o.total_cents - (o.refunded_cents || 0), 0),
      first_at: orders[orders.length - 1].paid_at || orders[orders.length - 1].created_at,
      last_at: latest.paid_at || latest.created_at,
      last_number: latest.number,
    };
    const ids = orders.map((o) => o.id);
    const marks = ids.map(() => '?').join(',');
    const [returns, messages, products] = await Promise.all([
      db.prepare(`SELECT r.id, r.type, r.status, r.created_at, o.number order_number FROM return_requests r JOIN orders o ON o.id = r.order_id
                  WHERE r.order_id IN (${marks}) ORDER BY r.id DESC`).bind(...ids).all(),
      db.prepare('SELECT * FROM messages WHERE lower(email) = ? ORDER BY id DESC LIMIT 20').bind(email).all(),
      db.prepare(`SELECT i.product_id, i.name, max(i.image_key) image_key, sum(i.quantity - i.refunded_qty) qty,
                  group_concat(DISTINCT nullif(i.variant_label, '')) labels
                  FROM order_items i JOIN orders o ON o.id = i.order_id
                  WHERE i.order_id IN (${marks}) AND o.${SPENT} GROUP BY coalesce(i.product_id, i.name) HAVING qty > 0 ORDER BY qty DESC, i.name LIMIT 30`).bind(...ids).all(),
    ]);
    for (const p of products.results) if (p.labels) p.labels = p.labels.split(',').join(', ');
    return page(c, {
      title: `${customer.first_name} ${customer.last_name}`, active: 'customers',
      body: detailView({ c: customer, orders, returns: returns.results, messages: messages.results, products: products.results }),
    });
  });
}
