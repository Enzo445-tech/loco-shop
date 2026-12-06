// Admin : menu « Domaine » — connecter lococlothings.com (ou un autre domaine) au site, pas à pas
import { html, raw } from 'hono/html';
import { icon } from './views.js';
import {
  ACCOUNT_ID, addZone, cleanDomain, connectSite, disconnectSite, dnsRecords, DomainError, getZone, hasDomainToken, recheckZone, WORKER, workerDomains,
} from '../domain.js';

// Lien qui ouvre la création de la clé Cloudflare avec les autorisations déjà cochées
const TOKEN_URL = 'https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys='
  + encodeURIComponent(JSON.stringify([
    { key: 'zone', type: 'edit' }, { key: 'dns', type: 'edit' }, { key: 'workers_routes', type: 'edit' }, { key: 'workers_scripts', type: 'edit' },
  ])) + `&name=${encodeURIComponent('LOCO admin - domaine')}&accountId=*&zoneId=all`;
const SECRETS_URL = `https://dash.cloudflare.com/${ACCOUNT_ID}/workers/services/view/${WORKER}/production/settings`;

const step = (n, title, state, body) => html`
  <section class="card dstep ${state}">
    <div class="dstep-h"><span class="dstep-n">${state === 'done' ? icon('check') : n}</span><h2>${title}</h2>
      ${state === 'done' ? html`<span class="badge b-green">Fait</span>` : state === 'wait' ? html`<span class="badge b-orange">En attente</span>` : ''}</div>
    ${state === 'todo' || state === 'wait' || state === 'now' ? html`<div class="dstep-b">${body}</div>` : ''}
  </section>`;

const copyBox = (v) => html`<div class="copybox"><code>${v}</code><button type="button" class="btn small" data-copy="${v}">${icon('copy')}Copier</button></div>`;

const domainView = ({ token, s, zone, records, connected, error, testMode }) => {
  const name = s.domain_name || '';
  const active = zone?.status === 'active';
  const isOn = connected.length > 0;
  return html`
  <header class="ph"><div><h1>Domaine</h1><p class="muted">Faire apparaître la boutique sur ton adresse (ex. lococlothings.com).</p></div></header>
  ${error ? html`<div class="flash err">${icon('alert')}<span>${error}</span></div>` : ''}

  ${step(1, "Autoriser l'admin à gérer ton domaine", token ? 'done' : 'now', html`
    <p>Une seule fois : tu crées dans ton compte Cloudflare une « clé » qui permet à l'admin de faire les réglages à ta place. Tu ne la colles nulle part ailleurs que dans Cloudflare.</p>
    <ol class="dlist">
      <li><a class="btn" href="${TOKEN_URL}" target="_blank" rel="noopener">${icon('external')}Créer la clé dans Cloudflare</a><br>
        <small class="muted">Vérifie que ces 4 autorisations sont cochées : <b>Zone · Zone · Edit</b>, <b>Zone · DNS · Edit</b>, <b>Zone · Workers Routes · Edit</b>, <b>Account · Workers Scripts · Edit</b>. Puis « Continue to summary » et « Create Token ». Copie la clé affichée.</small></li>
      <li><a class="btn" href="${SECRETS_URL}" target="_blank" rel="noopener">${icon('external')}Ouvrir les réglages du site dans Cloudflare</a><br>
        <small class="muted">Rubrique « Variables and Secrets » → « Add » → type <b>Secret</b>, nom <b>CF_API_TOKEN</b>, valeur : colle la clé → « Deploy ».</small></li>
      <li>Reviens ici et recharge la page.</li>
    </ol>`)}

  ${step(2, 'Ton nom de domaine', !token ? 'todo-off' : name ? 'done' : 'now', html`
    <form method="post" action="/admin/domain/add" class="row-form">
      <input name="domain" placeholder="lococlothings.com" value="lococlothings.com" required maxlength="253" aria-label="Nom de domaine">
      <button class="btn primary" type="submit">Ajouter le domaine</button>
    </form>
    <p class="hint">Cloudflare recopie automatiquement les réglages actuels du domaine (ton e-mail, l'ancien site SumUp…) : rien ne change pour l'instant.</p>`)}
  ${name ? html`<div class="dname">${icon('globe')}<b>${name}</b>${!isOn ? html`<form method="post" action="/admin/domain/forget" data-confirm="Changer de domaine ? (Rien n'est supprimé chez Cloudflare.)"><button class="link" type="submit">changer</button></form>` : ''}</div>` : ''}

  ${name && zone ? step(3, 'Changer les serveurs de noms chez ton registraire', active ? 'done' : 'wait', html`
    <p>C'est la seule manipulation à faire ailleurs : chez le site où tu as acheté le domaine${zone.original_registrar ? html` (<b>${zone.original_registrar}</b>)` : ''}, par exemple OVH, IONOS, GoDaddy, Gandi ou Squarespace.</p>
    <ol class="dlist">
      <li>Connecte-toi chez ton registraire et ouvre le domaine <b>${name}</b>, rubrique « Serveurs DNS », « Serveurs de noms » ou « Nameservers ».</li>
      <li>Si une option <b>DNSSEC</b> est activée, désactive-la d'abord.</li>
      <li>Remplace les serveurs actuels${zone.original_name_servers.length ? html` (${zone.original_name_servers.join(', ')})` : ''} par ces deux-là, et seulement eux :
        ${zone.name_servers.map(copyBox)}</li>
      <li>Enregistre. Cloudflare le voit en général en moins d'une heure (parfois jusqu'à 24 h). Pendant ce temps, l'ancien site reste en ligne normalement.</li>
    </ol>
    <form method="post" action="/admin/domain/check"><button class="btn" type="submit">${icon('clock')}Vérifier maintenant</button></form>
    ${records.length ? html`<details class="drecords"><summary>Réglages recopiés par Cloudflare (${records.length})</summary>
      <table class="tbl"><thead><tr><th>Type</th><th>Nom</th><th>Valeur</th></tr></thead>
      <tbody>${records.map((r) => html`<tr><td>${r.type}</td><td>${r.name}</td><td class="muted">${r.content}</td></tr>`)}</tbody></table>
      <p class="hint">Les lignes MX servent à ton e-mail : elles sont gardées telles quelles.</p></details>` : ''}`) : ''}

  ${name && zone ? step(4, 'Basculer la boutique sur ' + name, isOn ? 'done' : active ? 'now' : 'todo-off', html`
    <p>Quand tu cliques, <b>${name}</b> et <b>www.${name}</b> affichent cette nouvelle boutique à la place du site SumUp. Ton e-mail n'est pas touché. L'ancienne configuration est gardée : tu peux revenir en arrière en un clic.</p>
    ${testMode ? html`<div class="flash warn">${icon('alert')}<span>La boutique est encore en <b>mode test</b> : les clients ne pourraient pas payer pour de vrai. Fais d'abord les réglages de paiement de la mise en ligne.</span></div>` : ''}
    <form method="post" action="/admin/domain/connect" data-confirm="Basculer ${name} sur la nouvelle boutique ? Le site SumUp ne s'affichera plus à cette adresse.">
      <button class="btn primary" type="submit">Basculer la boutique sur ${name}</button></form>`)
    : ''}

  ${isOn ? html`<section class="card">
    <h2>C'est en ligne</h2>
    <p>Ta boutique s'affiche sur ${connected.map((d) => html`<a href="https://${d.hostname}" target="_blank" rel="noopener">${d.hostname}</a> `)}. Le certificat de sécurité (cadenas) peut mettre quelques minutes à s'activer. <b>www.${name}</b> renvoie automatiquement vers <b>${name}</b>.</p>
    <p class="hint">Dernière étape conseillée : inscrire le site dans Google Search Console. Claude peut te guider.</p>
    <form method="post" action="/admin/domain/disconnect" data-confirm="Revenir à l'ancien site ? ${name} n'affichera plus cette boutique.">
      <button class="link danger" type="submit">Revenir à l'ancien site</button></form>
  </section>` : ''}`;
};

export function domainRoutes(admin, page) {
  const save = (db, kv) => db.batch(Object.entries(kv).map(([k, v]) => (v == null
    ? db.prepare('DELETE FROM settings WHERE key = ?').bind(k)
    : db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v))));
  const back = (c, err) => c.redirect(`/admin/domain${err ? `?err=${encodeURIComponent(err)}` : ''}`, 303);
  const run = (fn) => async (c) => {
    try { return await fn(c); } catch (e) {
      if (e instanceof DomainError) return back(c, e.message);
      throw e;
    }
  };

  admin.get('/domain', async (c) => {
    const s = c.get('settings') || {};
    const token = hasDomainToken(c.env);
    let zone = null; let records = []; let connected = []; let error = '';
    if (token && s.domain_name) {
      try {
        zone = await getZone(c.env, s.domain_name);
        if (zone) {
          [records, connected] = await Promise.all([dnsRecords(c.env, zone.id), workerDomains(c.env)]);
          connected = connected.filter((d) => d.zone_id === zone.id);
        }
      } catch (e) { if (e instanceof DomainError) error = e.message; else throw e; }
    }
    return page(c, { title: 'Domaine', active: 'domain', body: domainView({ token, s, zone, records, connected, error, testMode: s.payment_test_mode === '1' }) });
  });

  admin.post('/domain/add', run(async (c) => {
    const f = await c.req.parseBody();
    const name = cleanDomain(f.domain);
    if (!name) return back(c, "Ce nom de domaine n'est pas valide (exemple : lococlothings.com).");
    await addZone(c.env, name);
    await save(c.env.DB, { domain_name: name });
    return c.redirect('/admin/domain?ok=domain_added', 303);
  }));

  admin.post('/domain/check', run(async (c) => {
    const zone = await getZone(c.env, (c.get('settings') || {}).domain_name || '');
    if (zone && zone.status !== 'active') await recheckZone(c.env, zone.id);
    return back(c);
  }));

  admin.post('/domain/forget', run(async (c) => {
    await save(c.env.DB, { domain_name: null, domain_backup: null, domain_live: null });
    return back(c);
  }));

  admin.post('/domain/connect', run(async (c) => {
    const s = c.get('settings') || {};
    const zone = await getZone(c.env, s.domain_name || '');
    if (!zone) return back(c, "Ajoute d'abord ton domaine (étape 2).");
    if (zone.status !== 'active') return back(c, "Cloudflare n'a pas encore vu les nouveaux serveurs de noms (étape 3). Réessaie un peu plus tard.");
    const backup = await connectSite(c.env, zone);
    // On garde la copie la plus ancienne (celle de l'ancien site), même si on bascule plusieurs fois
    await save(c.env.DB, { domain_backup: s.domain_backup && s.domain_backup !== '[]' ? s.domain_backup : JSON.stringify(backup), domain_live: '1' });
    return c.redirect('/admin/domain?ok=domain_connected', 303);
  }));

  admin.post('/domain/disconnect', run(async (c) => {
    const s = c.get('settings') || {};
    const zone = await getZone(c.env, s.domain_name || '');
    if (!zone) return back(c);
    let backup = [];
    try { backup = JSON.parse(s.domain_backup || '[]'); } catch { /* vide */ }
    await disconnectSite(c.env, zone, backup);
    await save(c.env.DB, { domain_backup: null, domain_live: null });
    return c.redirect('/admin/domain?ok=domain_disconnected', 303);
  }));
}
