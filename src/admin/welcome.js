// Admin : personnes inscrites par la pop-up de bienvenue (onglet de Clients)
import { html } from 'hono/html';
import { customerTabs } from './waitlist.js';
import { icon } from './views.js';
import { orderNumber } from '../orders.js';
import { getWelcome, offerText } from '../welcome.js';

const dt = (d) => (d ? new Date(String(d).replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');
const eur = (c) => `${((c || 0) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const MODE_FR = { screen: 'code affiché à l\'écran', email: 'code envoyé par e-mail', confirm: 'lien à cliquer dans un e-mail' };

const ROWS = `SELECT w.*, p.uses, p.ends_at, p.active AS code_active,
    (SELECT o.id FROM orders o WHERE o.promo_code = w.promo_code AND o.paid_at IS NOT NULL ORDER BY o.id LIMIT 1) AS order_id,
    (SELECT o.total_cents FROM orders o WHERE o.promo_code = w.promo_code AND o.paid_at IS NOT NULL ORDER BY o.id LIMIT 1) AS order_total
  FROM welcome_signups w LEFT JOIN promo_codes p ON p.code = w.promo_code`;

const state = (r) => {
  if (r.status !== 'confirmed') return html`<span class="badge b-yellow">Lien pas encore cliqué</span>`;
  if (r.order_id) return html`<a class="badge b-green" href="/admin/orders/${r.order_id}">Utilisé · ${orderNumber(r.order_id)}</a>`;
  if (r.ends_at && r.ends_at < new Date().toISOString().slice(0, 19).replace('T', ' ')) return html`<span class="badge b-grey">Expiré</span>`;
  if (r.code_active === 0) return html`<span class="badge b-grey">Désactivé</span>`;
  return html`<span class="badge b-blue">Pas encore utilisé</span>`;
};

const view = ({ w, rows, k, q }) => html`
  <header class="ph"><div><h1>Clients</h1></div>
    <div class="ph-actions"><a class="btn" href="/admin/customers/welcome.csv">${icon('download')} Exporter (Excel)</a><a class="btn primary" href="/admin/editor">Régler la pop-up</a></div></header>
  ${customerTabs('welcome')}
  <p class="hint">Les personnes qui ont laissé leur e-mail dans la pop-up de bienvenue. En ce moment : ${w.on ? html`<b>affichée</b>, ${offerText(w).replace('off', 'de réduction').replace('free shipping', 'livraison offerte')}, ${MODE_FR[w.mode]}` : html`<b>masquée</b> (à activer dans l'éditeur)`}. Chaque code est unique, ne sert qu'une fois${w.lock_email ? ', seulement avec l\'adresse d\'inscription' : ''}${w.first_order ? ', pour une première commande' : ''}.</p>
  <section class="kpis pm-k4">
    <div class="kpi"><span>Inscrits</span><b>${k.confirmed}</b>${k.pending ? html`<small class="muted">+ ${k.pending} en attente du clic</small>` : ''}</div>
    <div class="kpi"><span>Acceptent les e-mails</span><b>${k.consent}</b></div>
    <div class="kpi"><span>Codes utilisés</span><b>${k.used}</b><small class="muted">${k.confirmed ? Math.round((k.used / k.confirmed) * 100) : 0} % des inscrits</small></div>
    <div class="kpi"><span>Ventes avec ces codes</span><b>${eur(k.sales)}</b></div>
  </section>
  <section class="card">
    <form class="search" method="get" action="/admin/customers/welcome"><input type="search" name="q" value="${q}" placeholder="Rechercher un e-mail ou un code" aria-label="Rechercher" maxlength="40"></form>
    ${rows.length ? html`<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>E-mail</th><th class="m-hide">Inscrit le</th><th class="m-hide">E-mails boutique</th><th>Code</th><th class="m-hide">État</th><th></th></tr></thead>
      <tbody>${rows.map((r) => html`<tr>
        <td><a href="/admin/customers/view?email=${encodeURIComponent(r.email)}">${r.email}</a><span class="m-only muted"><br>${dt(r.created_at)}<br></span><span class="m-only">${state(r)}</span></td>
        <td class="m-hide">${dt(r.created_at)}</td>
        <td class="m-hide">${r.consent ? html`<span class="badge b-green">Oui</span>` : html`<span class="muted">Non</span>`}</td>
        <td>${r.promo_code ? html`<code>${r.promo_code}</code>${r.order_total ? html`<br><small class="muted">${eur(r.order_total)}</small>` : ''}` : html`<span class="muted">—</span>`}</td>
        <td class="m-hide">${state(r)}</td>
        <td class="r"><form method="post" action="/admin/customers/welcome/delete" data-confirm="Supprimer ${r.email} ? Son code ne marchera plus (s'il n'a pas servi).">
          <input type="hidden" name="id" value="${r.id}"><button class="iconbtn" type="submit" title="Supprimer" aria-label="Supprimer">${icon('trash')}</button></form></td>
      </tr>`)}</tbody></table></div>`
      : html`<p class="empty">${q ? 'Aucun résultat.' : 'Personne ne s\'est encore inscrit. Active la pop-up dans l\'éditeur (« Pop-up de bienvenue »), puis « Publier ».'}</p>`}
    <p class="hint">Si quelqu'un te demande d'effacer ses données, supprime-le ici. Les liens de confirmation jamais cliqués s'effacent seuls après 30 jours.</p>
  </section>`;

export function welcomeRoutes(admin, page) {
  admin.get('/customers/welcome', async (c) => {
    const db = c.env.DB;
    const q = String(c.req.query('q') || '').trim().toLowerCase().slice(0, 40);
    const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    const { results: rows } = await db.prepare(`${ROWS} ${q ? "WHERE w.email LIKE ? ESCAPE '\\' OR w.promo_code LIKE ? ESCAPE '\\'" : ''} ORDER BY w.id DESC LIMIT 500`)
      .bind(...(q ? [like, like] : [])).all();
    const k = await db.prepare(`SELECT sum(status = 'confirmed') confirmed, sum(status != 'confirmed') pending, sum(consent = 1 AND status = 'confirmed') consent,
      (SELECT count(DISTINCT o.promo_code) FROM orders o JOIN promo_codes p ON p.code = o.promo_code AND p.source = 'welcome' WHERE o.paid_at IS NOT NULL) used,
      (SELECT coalesce(sum(o.total_cents), 0) FROM orders o JOIN promo_codes p ON p.code = o.promo_code AND p.source = 'welcome' WHERE o.paid_at IS NOT NULL) sales
      FROM welcome_signups`).first();
    for (const x of ['confirmed', 'pending', 'consent', 'used', 'sales']) k[x] = k[x] || 0;
    return page(c, { title: 'Pop-up de bienvenue', active: 'customers', body: view({ w: getWelcome(c.get('settings') || {}), rows, k, q }) });
  });
  admin.get('/customers/welcome.csv', async (c) => {
    const { results } = await c.env.DB.prepare(`${ROWS} ORDER BY w.id`).all();
    const cell = (v) => { let x = String(v ?? ''); if (/^[=+@\t\r-]/.test(x)) x = `'${x}`; return /[;"\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const rows = [['E-mail', 'Inscrit le', 'Accepte les e-mails', 'Code', 'État', 'Commande'],
      ...results.map((r) => [r.email, dt(r.created_at), r.consent ? 'oui' : 'non', r.promo_code || '', r.status === 'confirmed' ? (r.order_id ? 'utilisé' : 'pas utilisé') : 'lien pas cliqué', r.order_id ? orderNumber(r.order_id) : ''])];
    return c.body('﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n', 200, {
      'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="popup-bienvenue.csv"', 'cache-control': 'no-store' });
  });
  admin.post('/customers/welcome/delete', async (c) => {
    const f = await c.req.parseBody();
    const db = c.env.DB;
    const row = await db.prepare('SELECT * FROM welcome_signups WHERE id = ?').bind(Number(f.id) || 0).first();
    if (row) {
      const stmts = [db.prepare('DELETE FROM welcome_signups WHERE id = ?').bind(row.id)];
      // Code pas encore utilisé : supprimé ; déjà utilisé : gardé (lié à une commande), sans l'adresse
      if (row.promo_code) stmts.push(db.prepare("DELETE FROM promo_codes WHERE code = ? AND source = 'welcome' AND uses = 0").bind(row.promo_code),
        db.prepare("UPDATE promo_codes SET email = NULL, active = 0 WHERE code = ? AND source = 'welcome'").bind(row.promo_code));
      await db.batch(stmts);
    }
    return c.redirect(`/admin/customers/welcome?okt=${encodeURIComponent('Inscription supprimée.')}`, 303);
  });
}
