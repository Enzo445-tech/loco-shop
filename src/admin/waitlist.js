// Admin : listes d'attente des drops (onglet de Clients)
import { html } from 'hono/html';
import { waitlistSummary } from '../waitlist.js';
import { icon } from './views.js';

const dt = (d) => (d ? new Date(d instanceof Date ? d : String(d).replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');
const KIND = { product: 'Produit', section: 'Accueil', reopen: 'Réouverture' };
const BREVO_DAY = 300; // e-mails par jour de l'offre gratuite de Brevo

export const customerTabs = (active) => html`<nav class="tabs">
  <a href="/admin/customers" class="${active === 'list' ? 'on' : ''}">Clients</a>
  <a href="/admin/customers/waitlist" class="${active === 'waitlist' ? 'on' : ''}">Listes d'attente</a>
  <a href="/admin/customers/welcome" class="${active === 'welcome' ? 'on' : ''}">Pop-up de bienvenue</a></nav>`;

const state = (r) => {
  const d = r.drop;
  if (!d) return html`<span class="badge b-grey">Drop supprimé</span>`;
  if (r.done >= r.n) return html`<span class="badge b-green">E-mails envoyés</span>`;
  if (!d.active) return html`<span class="badge b-grey">Masqué : rien ne part</span>`;
  if (d.at && d.at <= new Date()) return html`<span class="badge b-blue">Envoi en cours</span>`;
  return html`<span class="badge b-yellow">En attente de la sortie</span>`;
};

const view = ({ rows, open, list }) => html`
  <header class="ph"><div><h1>Clients</h1></div></header>
  ${customerTabs('waitlist')}
  <p class="hint">Les personnes qui ont laissé leur e-mail sous un compte à rebours (produit pas encore en vente, section « Compte à rebours » de l'accueil, boutique fermée). À l'heure exacte de la sortie, chacune reçoit <b>un seul e-mail</b> (modèle « Drop disponible » dans <a href="/admin/notifications">Notifications</a>), puis plus rien.</p>
  ${rows.some((r) => r.n - r.done > BREVO_DAY) ? html`<div class="flash err" role="alert">${icon('alert')}<span>Plus de ${BREVO_DAY} inscrits sur un drop : l'offre gratuite de Brevo envoie ${BREVO_DAY} e-mails par jour. Les suivants seront refusés par Brevo ce jour-là (notés « échec »).</span></div>` : ''}
  ${rows.length ? html`<section class="card"><div class="tbl-wrap"><table class="tbl">
    <thead><tr><th>Drop</th><th class="m-hide">Sortie</th><th class="r">Inscrits</th><th class="m-hide">État</th><th></th></tr></thead>
    <tbody>${rows.map((r) => html`<tr>
      <td><b>${r.drop?.name || r.drop_key}</b><br><small class="muted">${KIND[r.drop?.kind] || ''}</small><span class="m-only"><br>${state(r)}</span></td>
      <td class="m-hide">${r.drop?.at ? dt(r.drop.at) : '—'}</td>
      <td class="r"><b>${r.n}</b>${r.done ? html`<br><small class="muted">${r.sent} envoyé${r.sent > 1 ? 's' : ''}${r.failed ? `, ${r.failed} en échec` : ''}</small>` : ''}</td>
      <td class="m-hide">${state(r)}</td>
      <td class="r nowrap"><a class="btn small" href="/admin/customers/waitlist?key=${encodeURIComponent(r.drop_key)}#list">Voir</a>
        <a class="btn small" href="/admin/customers/waitlist.csv?key=${encodeURIComponent(r.drop_key)}" title="Exporter (Excel)">${icon('download')}</a></td>
    </tr>`)}</tbody></table></div></section>` : html`<section class="card empty-card"><p class="empty">Personne n'est encore inscrit. Le champ e-mail apparaît tout seul sous un compte à rebours : produit programmé, section « Compte à rebours » de l'accueil (à activer dans l'éditeur), page « boutique fermée » avec réouverture programmée.</p></section>`}
  ${open ? html`<section class="card" id="list">
    <h2>${open.drop?.name || open.drop_key} — ${list.length} inscrit${list.length > 1 ? 's' : ''}</h2>
    <table class="tbl"><thead><tr><th>E-mail</th><th class="m-hide">Inscrit le</th><th class="m-hide">E-mail envoyé</th><th></th></tr></thead>
    <tbody>${list.map((w) => html`<tr><td>${w.email}<span class="m-only muted"><br>${dt(w.created_at)}</span></td><td class="m-hide">${dt(w.created_at)}</td>
      <td class="m-hide">${w.notified_at ? html`${dt(w.notified_at)} ${w.status && w.status !== 'sent' ? html`<span class="badge b-red">${w.status === 'not_configured' ? 'Brevo non relié' : w.status === 'disabled' ? 'modèle désactivé' : 'échec'}</span>` : ''}` : html`<span class="muted">pas encore</span>`}</td>
      <td class="r"><form method="post" action="/admin/customers/waitlist/delete" data-confirm="Retirer ${w.email} de la liste ?"><input type="hidden" name="id" value="${w.id}"><input type="hidden" name="key" value="${open.drop_key}">
        <button class="iconbtn" type="submit" title="Retirer de la liste" aria-label="Retirer">${icon('trash')}</button></form></td></tr>`)}</tbody></table>
    <p class="hint">Si quelqu'un te demande de supprimer son adresse, retire-la ici : elle ne recevra rien.</p>
  </section>` : ''}`;

export function waitlistRoutes(admin, page) {
  admin.get('/customers/waitlist', async (c) => {
    const db = c.env.DB;
    const rows = await waitlistSummary(db, c.get('settings') || {});
    const key = String(c.req.query('key') || '').slice(0, 50);
    const open = rows.find((r) => r.drop_key === key) || null;
    const list = open ? (await db.prepare('SELECT * FROM waitlist WHERE drop_key = ? ORDER BY id DESC LIMIT 2000').bind(key).all()).results : [];
    return page(c, { title: 'Listes d\'attente', active: 'customers', body: view({ rows, open, list }) });
  });
  admin.get('/customers/waitlist.csv', async (c) => {
    const key = String(c.req.query('key') || '').slice(0, 50);
    const { results } = await c.env.DB.prepare('SELECT email, created_at, notified_at, status FROM waitlist WHERE drop_key = ? ORDER BY id').bind(key).all();
    const cell = (v) => { let x = String(v ?? ''); if (/^[=+@\t\r-]/.test(x)) x = `'${x}`; return /[;"\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const rows = [['E-mail', 'Inscrit le', 'E-mail envoyé le', 'Résultat'], ...results.map((r) => [r.email, dt(r.created_at), r.notified_at ? dt(r.notified_at) : '', r.status])];
    return c.body('﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n', 200, {
      'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="liste-attente.csv"', 'cache-control': 'no-store' });
  });
  admin.post('/customers/waitlist/delete', async (c) => {
    const f = await c.req.parseBody();
    await c.env.DB.prepare('DELETE FROM waitlist WHERE id = ?').bind(Number(f.id) || 0).run();
    return c.redirect(`/admin/customers/waitlist?key=${encodeURIComponent(String(f.key || ''))}&okt=${encodeURIComponent('Adresse retirée de la liste.')}#list`, 303);
  });
}
