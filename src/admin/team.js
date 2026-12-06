// Admin → Réglages → Équipe : personnes, rôles, appareils, historique ; « Mon profil et mon code » pour chacun
import { html, raw } from 'hono/html';
import { icon } from './views.js';
import { readDevice, startSession } from './auth.js';
import {
  AREAS, AVATARS, COLORS, LEVEL_NAMES, avatarHtml, checkPin, cleanPerms, fullName, initialsOf, loadTeam, logAction, parsePerms,
  pinFields, pinProblem,
} from '../team.js';

const dt = (s) => (s ? new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z')).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');
const when = (s) => {
  if (!s) return 'Jamais';
  const d = new Date(s.replace(' ', 'T') + 'Z');
  const day = (x) => x.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
  const hm = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  if (day(d) === day(new Date())) return `Aujourd'hui, ${hm}`;
  if (day(d) === day(new Date(Date.now() - 864e5))) return `Hier, ${hm}`;
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
};
const av = (s, size) => raw(avatarHtml(s, size));
const APP = { admin: 'Admin', postmark: 'Postmark' };

const header = (sub) => html`<header class="ph"><div><h1>Équipe</h1><p class="muted">${sub}</p></div>
  <a class="btn primary" href="/admin/team/people/new">${icon('plus')}Ajouter une personne</a></header>`;
const tabs = (on, pending = 0) => html`<nav class="tabs">
  <a href="/admin/team" class="${on === 'people' ? 'on' : ''}">Personnes</a>
  <a href="/admin/team/roles" class="${on === 'roles' ? 'on' : ''}">Rôles</a>
  <a href="/admin/team/devices" class="${on === 'devices' ? 'on' : ''}">Appareils${pending ? html` <b>${pending}</b>` : ''}</a>
  <a href="/admin/team/log" class="${on === 'log' ? 'on' : ''}">Historique</a></nav>`;

export const blockedView = () => html`
  <section class="card blocked">
    <div class="blocked-ic">${icon('eyeoff')}</div>
    <h2>Pas accessible avec ton profil</h2>
    <p class="muted">Cette partie est réservée. Si tu en as besoin, demande à l'administrateur de changer ton rôle.</p>
    <a class="btn" href="/admin">Retour à l'accueil</a>
  </section>`;

// ---------- Choix du rond (icône ou initiales, 4 couleurs) ----------
const avatarPicker = (p) => {
  const mode = AVATARS[p.avatar] ? 'icon' : 'ini';
  return html`
  <div class="avp" data-avatar-form>
    <div class="avp-prev">
      <div data-av-prev>${av(p, 'xl')}</div>
      <b data-av-name>${fullName(p) || 'Nouveau profil'}</b>
    </div>
    <div class="avp-main">
      <div class="grid2">
        <label class="fld"><span>Prénom</span><input name="first_name" value="${p.first_name || ''}" maxlength="30" required data-av-first autocomplete="off"></label>
        <label class="fld"><span>Nom</span><input name="last_name" value="${p.last_name || ''}" maxlength="40" data-av-last autocomplete="off"></label>
      </div>
      <div class="fld"><span>Photo de profil</span>
        <div class="eseg avp-mode">
          <label><input type="radio" name="mode" value="icon" ${mode === 'icon' ? raw('checked') : ''} data-av-mode>Icône</label>
          <label><input type="radio" name="mode" value="ini" ${mode === 'ini' ? raw('checked') : ''} data-av-mode>Initiales</label>
        </div>
        <div class="avp-icons" data-av-icons ${mode === 'ini' ? raw('hidden') : ''}>
          ${Object.keys(AVATARS).map((k) => html`<label class="avp-ic" title="${k}"><input type="radio" name="avatar" value="${k}" ${p.avatar === k ? raw('checked') : ''}>
            <span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${raw(AVATARS[k])}</svg></span></label>`)}
        </div>
        <label class="fld avp-ini" data-av-ini ${mode === 'icon' ? raw('hidden') : ''}><span>2 lettres</span>
          <input name="initials" value="${p.initials || ''}" maxlength="2" placeholder="${initialsOf(p.first_name ? p : { first_name: 'A', last_name: 'B' })}" autocomplete="off" data-av-initials></label>
      </div>
      <div class="avp-colors"><span class="muted">Couleur du rond</span>
        ${Object.entries(COLORS).map(([k, label]) => html`<label title="${label}"><input type="radio" name="color" value="${k}" ${(p.color || 'dark') === k ? raw('checked') : ''}><i class="sw-${k}"></i></label>`)}
      </div>
    </div>
  </div>`;
};

const pinField = (label, hint, required = false) => html`
  <label class="fld"><span>${label}</span>
    <input class="pin-in" name="pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="new-password" ${required ? raw('required') : ''} placeholder="••••">
    ${hint ? html`<small class="hint">${hint}</small>` : ''}</label>`;

// ---------- Pages ----------
const peopleView = ({ team, meId, pending }) => html`
  ${header('Les personnes qui peuvent ouvrir l\'admin et Postmark, chacune avec son code à 4 chiffres.')}
  ${tabs('people', pending)}
  <section class="card flush"><table class="tbl big">
    <thead><tr><th>Personne</th><th>Rôle</th><th class="m-hide">Dernière connexion</th><th></th></tr></thead>
    <tbody>${team.map((s) => html`<tr data-href="/admin/team/people/${s.id}" class="${s.active ? '' : 'is-off'}">
      <td><div class="person">${av(s, 'md')}<div><b>${fullName(s)}</b><small class="muted">${s.id === meId ? 'C\'est toi' : !s.active ? `Désactivé le ${dt(s.disabled_at).slice(0, 10)}` : s.locked_until && new Date(s.locked_until.replace(' ', 'T') + 'Z') > new Date() ? 'Bloqué quelques minutes (codes faux)' : ''}</small></div></div></td>
      <td>${s.active ? html`<span class="badge ${s.isAdmin ? 'b-dark' : 'b-grey'}">${s.roleName}</span>` : html`<span class="badge b-red">Désactivé</span>`}</td>
      <td class="m-hide">${when(s.last_login_at)}${s.last_app ? html` <span class="muted">· ${APP[s.last_app] || ''}</span>` : ''}</td>
      <td class="r"><a class="btn small" href="/admin/team/people/${s.id}">Modifier</a></td></tr>`)}</tbody></table></section>
  ${team.filter((s) => s.active).length === 1 ? html`<p class="note">${icon('info')}<span>Tant que tu es seule, aucun code n'est demandé à l'ouverture : il te sera seulement redemandé une fois par mois, pour que tu ne l'oublies pas. Dès que tu ajoutes quelqu'un, chacun choisit son rond puis tape son code.</span></p>`
    : html`<p class="note">${icon('lock')}<span>Désactiver une personne coupe son accès tout de suite, sur tous ses appareils. Son historique reste.</span></p>`}`;

const personView = ({ p, roles, isNew, isMe, ownerNoPin }) => html`
  <header class="ph"><div><a class="back" href="/admin/team">${icon('back')}Équipe</a><h1>${isNew ? 'Ajouter une personne' : fullName(p)}</h1></div></header>
  ${ownerNoPin ? html`<p class="flash warn">${icon('alert')}<span>Choisis d'abord ton propre code dans <a href="/admin/team/me">Mon profil</a> : dès qu'il y aura deux personnes, il te sera demandé à l'ouverture.</span></p>` : ''}
  <form method="post" action="/admin/team/people/${isNew ? 'new' : p.id}" class="card" autocomplete="off">
    ${avatarPicker(p)}
    <div class="grid2 team-sec">
      <label class="fld"><span>Rôle</span>
        ${p.is_owner ? html`<input value="Administrateur (propriétaire)" disabled>` : html`<select name="role_id">${roles.map((r) => html`<option value="${r.id}" ${r.id === p.role_id ? raw('selected') : ''}>${r.name}</option>`)}</select>`}
        <small class="hint">${p.is_owner ? 'La propriétaire est toujours administratrice.' : html`Ce que chaque rôle permet : <a href="/admin/team/roles">Rôles</a>.`}</small></label>
      ${pinField(isNew ? 'Code à 4 chiffres' : 'Nouveau code à 4 chiffres', isNew ? 'Donne-le-lui de vive voix. Il pourra le changer dans « Mon profil ».' : 'Laisse vide pour garder le code actuel.', isNew)}
    </div>
    ${isNew ? html`<p class="note">${icon('desktop')}<span>Cette personne pourra se connecter sur un appareil que tu as déjà autorisé (l'iPad par exemple). Sur son propre téléphone, la première fois, tu recevras une demande à accepter.</span></p>` : ''}
    <div class="row-end">
      <a class="btn" href="/admin/team">Annuler</a>
      <button class="btn primary" type="submit">${isNew ? 'Créer le profil' : 'Enregistrer'}</button>
    </div>
  </form>
  ${!isNew && !p.is_owner && !isMe ? html`<section class="card">
    <h2>${p.active ? 'Désactiver' : 'Réactiver'}</h2>
    <p class="muted">${p.active ? 'Son accès est coupé tout de suite, sur tous ses appareils. Son historique reste.' : 'Cette personne pourra de nouveau se connecter avec son code.'}</p>
    <form method="post" action="/admin/team/people/${p.id}/toggle" ${p.active ? raw('data-confirm="Couper l\'accès de cette personne ?"') : ''}>
      <button class="btn ${p.active ? 'danger' : ''}" type="submit">${p.active ? 'Désactiver' : 'Réactiver'}</button></form>
  </section>` : ''}`;

const roleSummary = (r) => {
  if (r.is_admin) return 'Tout, sans exception';
  const perms = parsePerms(r.perms);
  const on = AREAS.filter((a) => a.key && perms[a.key]).map((a) => `${a.label.split(' (')[0]}${perms[a.key] === 1 && a.levels.includes(2) ? ' (voir)' : ''}`);
  return on.length ? on.join(', ') : 'Rien (accès à l\'accueil seulement)';
};
const rolesView = ({ roles, counts, pending }) => html`
  ${header('Pour chaque rôle, ce qui est masqué, visible ou modifiable. L\'administrateur a tout.')}
  ${tabs('roles', pending)}
  <section class="card flush"><table class="tbl big">
    <thead><tr><th>Rôle</th><th class="m-hide">Accès</th><th>Personnes</th><th></th></tr></thead>
    <tbody>${roles.map((r) => html`<tr ${r.is_admin ? '' : raw(`data-href="/admin/team/roles/${r.id}"`)}>
      <td><b>${r.name}</b></td><td class="m-hide muted">${roleSummary(r)}</td><td>${counts[r.id] || 0}</td>
      <td class="r">${r.is_admin ? html`<span class="muted small">${icon('lock', 'ic-s')} Non modifiable</span>` : html`<a class="btn small" href="/admin/team/roles/${r.id}">Modifier</a>`}</td></tr>`)}</tbody></table></section>
  <p><a class="btn" href="/admin/team/roles/new">${icon('plus')}Créer un rôle</a></p>`;

const roleView = ({ r, isNew, used }) => {
  const perms = parsePerms(r.perms);
  return html`
  <header class="ph"><div><a class="back" href="/admin/team/roles">${icon('back')}Rôles</a><h1>${isNew ? 'Nouveau rôle' : `Rôle · ${r.name}`}</h1></div></header>
  <form method="post" action="/admin/team/roles/${isNew ? 'new' : r.id}">
    <section class="card"><label class="fld"><span>Nom du rôle</span><input name="name" value="${r.name || ''}" maxlength="40" required placeholder="Ex. Préparation colis"></label>
      ${!isNew ? html`<p class="hint">Utilisé par ${used} personne${used > 1 ? 's' : ''}. Les changements s'appliquent tout de suite.</p>` : ''}</section>
    <section class="card flush"><table class="tbl perm">
      <thead><tr><th>Partie</th><th>Accès</th><th class="m-hide">Précision</th></tr></thead>
      <tbody>${AREAS.map((a) => (a.group ? html`<tr class="perm-grp"><td colspan="3">${a.group}</td></tr>` : html`<tr>
        <td>${a.label}</td>
        <td><div class="lvl">${a.levels.map((l) => html`<label><input type="radio" name="${a.key}" value="${l}" ${perms[a.key] === l ? raw('checked') : ''}><span>${LEVEL_NAMES[l]}</span></label>`)}</div></td>
        <td class="m-hide">${a.opt ? html`<label class="check"><input type="checkbox" name="${a.opt[0]}" value="1" ${perms[a.opt[0]] ? raw('checked') : ''}>${a.opt[1]}</label>` : html`<span class="muted">—</span>`}</td></tr>`))}
      <tr><td>Paramètres, Livraison, Notifications, Domaine, Sauvegardes, Équipe</td><td colspan="2"><span class="muted small">${icon('lock', 'ic-s')} Administrateur seulement</span></td></tr>
      </tbody></table></section>
    <p class="hint">Masqué : n'apparaît pas du tout. Voir : lecture seule, sans bouton pour modifier. Modifier : tout ce que la partie permet.
      Sans « Voir les prix », les montants sont remplacés par • • •. Rembourser donne aussi accès aux commandes et à leurs prix.</p>
    <div class="row-end"><a class="btn" href="/admin/team/roles">Annuler</a><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>
  ${!isNew ? html`<form method="post" action="/admin/team/roles/${r.id}/delete" class="role-del" data-confirm="Supprimer ce rôle ?">
    <button class="btn" type="submit" ${used ? raw('disabled') : ''}>${icon('trash')}Supprimer le rôle</button>
    ${used ? html`<span class="muted small">Change d'abord le rôle des personnes qui l'utilisent.</span>` : ''}</form>` : ''}`;
};

const STATUS_DEV = { approved: ['Autorisé', 'b-green'], pending: ['En attente', 'b-orange'], refused: ['Refusé', 'b-grey'], revoked: ['Retiré', 'b-grey'], expired: ['Demande expirée', 'b-grey'] };
const devicesView = ({ devices, names, current, pending }) => html`
  ${header('Les ordinateurs, téléphones et iPad autorisés à ouvrir l\'admin et Postmark. Un appareil inconnu doit être accepté ici.')}
  ${tabs('devices', pending)}
  ${devices.filter((d) => d.status === 'pending').map((d) => html`<section class="card dev-ask">
    <div class="dev-ask-ic">${icon('desktop')}</div>
    <div class="dev-ask-txt"><b>Un appareil demande l'accès</b><span>${d.label}${d.place ? ` · ${d.place}` : ''} · ${when(d.created_at)} · ${APP[d.app] || ''}</span>
      <span>Code affiché sur l'appareil : <b class="mono">${d.pair_code.slice(0, 2)} · ${d.pair_code.slice(2)}</b>. Vérifie que c'est le même.</span></div>
    <form method="post" action="/admin/team/devices/${d.id}/refuse"><button class="btn" type="submit">Refuser</button></form>
    <form method="post" action="/admin/team/devices/${d.id}/approve"><button class="btn primary" type="submit">${icon('check')}Autoriser</button></form>
  </section>`)}
  <section class="card flush"><table class="tbl big">
    <thead><tr><th>Appareil</th><th>État</th><th class="m-hide">Dernière utilisation</th><th></th></tr></thead>
    <tbody>${devices.filter((d) => d.status !== 'pending').map((d) => html`<tr class="${d.status === 'approved' ? '' : 'is-off'}">
      <td><form method="post" action="/admin/team/devices/${d.id}/rename" class="dev-name">
        <input name="label" value="${d.label}" maxlength="40" aria-label="Nom de l'appareil" ${d.status === 'approved' ? '' : raw('disabled')}>
        ${d.id === current ? html`<span class="badge b-blue">Cet appareil</span>` : ''}</form>
        <small class="muted">${d.place ? `${d.place} · ` : ''}autorisé le ${dt(d.approved_at || d.created_at).slice(0, 10)}${d.app === 'postmark' ? ' · Postmark' : ''}</small></td>
      <td><span class="badge ${STATUS_DEV[d.status]?.[1] || 'b-grey'}">${STATUS_DEV[d.status]?.[0] || d.status}</span></td>
      <td class="m-hide">${when(d.last_seen_at)}${d.last_staff_id && names[d.last_staff_id] ? html` <span class="muted">· ${names[d.last_staff_id]}</span>` : ''}</td>
      <td class="r">${d.status === 'approved' && d.id !== current ? html`<form method="post" action="/admin/team/devices/${d.id}/revoke" data-confirm="Retirer cet appareil ? Il faudra de nouveau l'autoriser.">
        <button class="btn small" type="submit">Retirer</button></form>` : ''}</td></tr>`)}</tbody></table></section>
  <p class="note">${icon('lock')}<span>Un appareil retiré ne peut plus rien ouvrir, même avec un bon code. S'il revient, il refait une demande. En cas de perte de tous tes appareils : bouton « Utiliser la clé de secours » à l'ouverture (mot de passe ADMIN_PASSWORD de Cloudflare).</span></p>`;

const logView = ({ rows, team, q, pending }) => html`
  ${header('Qui a fait quoi, et quand, dans l\'admin et dans Postmark.')}
  ${tabs('log', pending)}
  <form class="filters" method="get" action="/admin/team/log">
    <select name="who" onchange="this.form.submit()"><option value="">Tout le monde</option>${team.map((s) => html`<option value="${s.id}" ${q.who === s.id ? raw('selected') : ''}>${fullName(s)}</option>`)}</select>
    <select name="kind" onchange="this.form.submit()">${[['', 'Toutes les actions'], ['action', 'Actions'], ['login', 'Connexions'], ['security', 'Sécurité'], ['team', 'Équipe']].map(([v, l]) => html`<option value="${v}" ${q.kind === v ? raw('selected') : ''}>${l}</option>`)}</select>
    <select name="days" onchange="this.form.submit()">${[[7, '7 derniers jours'], [30, '30 derniers jours'], [90, '90 derniers jours'], [365, '12 mois']].map(([v, l]) => html`<option value="${v}" ${q.days === v ? raw('selected') : ''}>${l}</option>`)}</select>
    <noscript><button class="btn" type="submit">Filtrer</button></noscript>
  </form>
  <section class="card flush">${rows.length ? html`<table class="tbl log">
    <thead><tr><th>Quand</th><th>Qui</th><th class="m-hide">Où</th><th>Action</th></tr></thead>
    <tbody>${rows.map((r) => html`<tr>
      <td class="nowrap muted">${when(r.at)}${/Aujourd|Hier/.test(when(r.at)) ? '' : html` ${new Date(r.at.replace(' ', 'T') + 'Z').toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' })}`}</td>
      <td>${r.first_name ? html`<div class="person">${av(r, 'xs')}<span>${r.first_name}</span></div>` : html`<span class="muted">${r.kind === 'security' ? 'Sécurité' : 'Inconnu'}</span>`}</td>
      <td class="m-hide"><span class="badge ${r.kind === 'security' ? 'b-orange' : 'b-grey'}">${APP[r.app] || r.app}</span></td>
      <td>${r.order_id ? html`<a href="/admin/orders/${r.order_id}">${r.text}</a>` : r.text}${r.label ? html` <span class="muted small">· ${r.label}</span>` : ''}</td></tr>`)}</tbody></table>`
    : html`<p class="empty pad">Rien sur la période.</p>`}</section>`;

const meView = ({ me, forgot, needOld }) => html`
  <header class="ph"><div><h1>Mon profil et mon code</h1><p class="muted">${me.roleName}${me.multi ? '' : ' · tu es seule dans l\'équipe : ton code ne t\'est demandé qu\'une fois par mois.'}</p></div></header>
  <form method="post" action="/admin/team/me" class="card" autocomplete="off">
    <h2>Mon rond</h2>
    ${avatarPicker(me)}
    <div class="row-end"><button class="btn primary" type="submit" name="part" value="profile">Enregistrer</button></div>
  </form>
  <form method="post" action="/admin/team/me" class="card" id="pin" autocomplete="off">
    <h2>Mon code à 4 chiffres</h2>
    ${forgot ? html`<p class="flash warn">${icon('info')}<span>Pas grave : choisis un nouveau code ci-dessous.</span></p>` : ''}
    <p class="muted">${me.multi ? 'Il t\'est demandé à chaque ouverture de l\'admin et de Postmark.' : 'Tant que tu es seule, il n\'est demandé qu\'une fois par mois (pour que tu t\'en souviennes). Il servira dès que quelqu\'un rejoindra l\'équipe.'}</p>
    <div class="grid2">
      ${needOld ? html`<label class="fld"><span>Code actuel</span><input class="pin-in" name="old_pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="current-password" required placeholder="••••"></label>` : ''}
      ${pinField('Nouveau code', 'Évite 1234, 0000, ta date de naissance…', true)}
    </div>
    <div class="row-end"><button class="btn primary" type="submit" name="part" value="pin">Changer mon code</button></div>
  </form>`;

const welcomeView = ({ me }) => html`
  <header class="ph"><div><h1>Ton profil</h1><p class="muted">Nouveau : l'admin et Postmark ont maintenant des profils, pour quand tu auras des employés. Commence par le tien.</p></div></header>
  <form method="post" action="/admin/team/welcome" class="card" autocomplete="off">
    ${avatarPicker(me)}
    <div class="grid2 team-sec">${pinField('Ton code à 4 chiffres', 'Tant que tu es seule, il ne te sera demandé qu\'une fois par mois, pour que tu ne l\'oublies pas.', true)}</div>
    <div class="row-end"><button class="btn primary" type="submit">C'est parti</button></div>
  </form>`;

// ---------- Lecture du formulaire du rond ----------
function readProfile(f) {
  const first = String(f.first_name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 30);
  const last = String(f.last_name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40);
  const iconMode = f.mode !== 'ini';
  return {
    first_name: first, last_name: last,
    avatar: iconMode && AVATARS[f.avatar] ? f.avatar : '',
    initials: String(f.initials || '').replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2).toUpperCase(),
    color: COLORS[f.color] ? f.color : 'dark',
  };
}

export function teamRoutes(admin, page) {
  const pendingCount = async (db) => (await db.prepare("SELECT count(*) n FROM staff_devices WHERE status = 'pending' AND created_at > datetime('now', '-15 minutes')").first())?.n || 0;
  const done = (c, url, text) => c.redirect(`${url}${url.includes('?') ? '&' : '?'}okt=${encodeURIComponent(text)}`, 303);
  const fail = (c, url, text) => c.redirect(`${url}${url.includes('?') ? '&' : '?'}err=${encodeURIComponent(text)}`, 303);
  const log = (c, text, extra = {}) => logAction(c.env.DB, { staffId: c.get('me')?.id, kind: 'team', text, deviceId: c.get('me')?.device?.id, ...extra });
  // Changement de l'équipe : la session de la personne connectée est refaite (passage seule ↔ plusieurs)
  const refreshMine = async (c) => {
    const me = c.get('me');
    const team = (await loadTeam(c.env.DB)).filter((s) => s.active);
    const fresh = team.find((s) => s.id === me.id);
    if (fresh) await startSession(c, 'admin', fresh, me.device, team.length > 1);
  };

  admin.get('/team', async (c) => {
    const db = c.env.DB;
    return page(c, { title: 'Équipe', active: 'team', body: peopleView({ team: await loadTeam(db), meId: c.get('me').id, pending: await pendingCount(db) }) });
  });

  // Personnes
  admin.get('/team/people/:id{(?:[0-9]+|new)}', async (c) => {
    const db = c.env.DB;
    const isNew = c.req.param('id') === 'new';
    const roles = (await db.prepare('SELECT * FROM staff_roles ORDER BY is_admin DESC, id').all()).results;
    const p = isNew ? { color: 'dark', avatar: 'smile', role_id: roles.find((r) => !r.is_admin)?.id || 1 } : (await loadTeam(db)).find((s) => s.id === Number(c.req.param('id')));
    if (!p) return c.redirect('/admin/team', 303);
    const me = c.get('me');
    return page(c, { title: isNew ? 'Ajouter une personne' : fullName(p), active: 'team', body: personView({ p, roles, isNew, isMe: p.id === me.id, ownerNoPin: isNew && !me.pin_hash }) });
  });

  admin.post('/team/people/:id{(?:[0-9]+|new)}', async (c) => {
    const db = c.env.DB;
    const f = await c.req.parseBody();
    const isNew = c.req.param('id') === 'new';
    const url = `/admin/team/people/${c.req.param('id')}`;
    const prof = readProfile(f);
    if (!prof.first_name) return fail(c, url, 'Indique au moins le prénom.');
    const old = isNew ? null : await db.prepare('SELECT * FROM staff WHERE id = ?').bind(Number(c.req.param('id'))).first();
    if (!isNew && !old) return c.redirect('/admin/team', 303);
    const role = await db.prepare('SELECT id FROM staff_roles WHERE id = ?').bind(Number(f.role_id) || 0).first();
    const roleId = old?.is_owner ? 1 : role?.id || 1;
    const pin = String(f.pin || '').trim();
    if (pin || isNew) { const pb = pinProblem(pin); if (pb) return fail(c, url, pb); }
    if (isNew && !c.get('me').pin_hash) return fail(c, '/admin/team/me#pin', 'Choisis d\'abord ton propre code, il te sera demandé dès qu\'il y aura deux personnes.');
    const pf = pin ? await pinFields(pin) : null;
    let id = old?.id;
    if (isNew) {
      const r = await db.prepare(`INSERT INTO staff (first_name, last_name, avatar, initials, color, role_id, pin_hash, pin_salt, pin_checked_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now')) RETURNING id`).bind(prof.first_name, prof.last_name, prof.avatar, prof.initials, prof.color, roleId, pf.pin_hash, pf.pin_salt).first();
      id = r.id;
      await log(c, `a ajouté ${fullName(prof)} à l'équipe`);
    } else {
      await db.prepare(`UPDATE staff SET first_name = ?, last_name = ?, avatar = ?, initials = ?, color = ?, role_id = ?${pf ? ', pin_hash = ?, pin_salt = ?, failed = 0, locked_until = NULL, epoch = epoch + 1' : ''} WHERE id = ?`)
        .bind(prof.first_name, prof.last_name, prof.avatar, prof.initials, prof.color, roleId, ...(pf ? [pf.pin_hash, pf.pin_salt] : []), id).run();
      await log(c, `a modifié le profil de ${fullName(prof)}${pf ? ' (nouveau code)' : ''}${old.role_id !== roleId ? ' (nouveau rôle)' : ''}`);
    }
    if (isNew || id === c.get('me').id) await refreshMine(c);
    return done(c, '/admin/team', isNew ? `${prof.first_name} fait partie de l'équipe. Donne-lui son code de vive voix.` : 'Profil enregistré.');
  });

  admin.post('/team/people/:id{[0-9]+}/toggle', async (c) => {
    const db = c.env.DB;
    const p = await db.prepare('SELECT * FROM staff WHERE id = ?').bind(Number(c.req.param('id'))).first();
    if (!p || p.is_owner || p.id === c.get('me').id) return c.redirect('/admin/team', 303);
    if (p.active) await db.prepare("UPDATE staff SET active = 0, disabled_at = datetime('now'), epoch = epoch + 1 WHERE id = ?").bind(p.id).run();
    else await db.prepare('UPDATE staff SET active = 1, disabled_at = NULL, failed = 0, locked_until = NULL WHERE id = ?').bind(p.id).run();
    await log(c, `a ${p.active ? 'désactivé' : 'réactivé'} ${fullName(p)}`);
    await refreshMine(c);
    return done(c, '/admin/team', p.active ? `${p.first_name} ne peut plus se connecter.` : `${p.first_name} peut de nouveau se connecter.`);
  });

  // Rôles
  admin.get('/team/roles', async (c) => {
    const db = c.env.DB;
    const [roles, counts] = await Promise.all([
      db.prepare('SELECT * FROM staff_roles ORDER BY is_admin DESC, id').all(),
      db.prepare('SELECT CASE WHEN is_owner = 1 THEN 1 ELSE role_id END rid, count(*) n FROM staff WHERE active = 1 GROUP BY rid').all(),
    ]);
    return page(c, { title: 'Rôles', active: 'team', body: rolesView({ roles: roles.results, counts: Object.fromEntries(counts.results.map((r) => [r.rid, r.n])), pending: await pendingCount(db) }) });
  });
  admin.get('/team/roles/:id{(?:[0-9]+|new)}', async (c) => {
    const db = c.env.DB;
    const isNew = c.req.param('id') === 'new';
    const r = isNew ? { name: '', perms: '{}' } : await db.prepare('SELECT * FROM staff_roles WHERE id = ? AND is_admin = 0').bind(Number(c.req.param('id'))).first();
    if (!r) return c.redirect('/admin/team/roles', 303);
    const used = isNew ? 0 : (await db.prepare('SELECT count(*) n FROM staff WHERE role_id = ? AND is_owner = 0').bind(r.id).first())?.n || 0;
    return page(c, { title: isNew ? 'Nouveau rôle' : r.name, active: 'team', body: roleView({ r, isNew, used }) });
  });
  admin.post('/team/roles/:id{(?:[0-9]+|new)}', async (c) => {
    const db = c.env.DB;
    const f = await c.req.parseBody();
    const isNew = c.req.param('id') === 'new';
    const name = String(f.name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40);
    if (!name) return fail(c, `/admin/team/roles/${c.req.param('id')}`, 'Donne un nom au rôle.');
    const perms = JSON.stringify(cleanPerms(f));
    if (isNew) await db.prepare('INSERT INTO staff_roles (name, perms) VALUES (?, ?)').bind(name, perms).run();
    else await db.prepare('UPDATE staff_roles SET name = ?, perms = ? WHERE id = ? AND is_admin = 0').bind(name, perms, Number(c.req.param('id'))).run();
    await log(c, `a ${isNew ? 'créé' : 'modifié'} le rôle « ${name} »`);
    return done(c, '/admin/team/roles', 'Rôle enregistré.');
  });
  admin.post('/team/roles/:id{[0-9]+}/delete', async (c) => {
    const db = c.env.DB;
    const r = await db.prepare('SELECT * FROM staff_roles WHERE id = ? AND is_admin = 0').bind(Number(c.req.param('id'))).first();
    if (!r) return c.redirect('/admin/team/roles', 303);
    const used = (await db.prepare('SELECT count(*) n FROM staff WHERE role_id = ? AND is_owner = 0').bind(r.id).first())?.n || 0;
    if (used) return fail(c, `/admin/team/roles/${r.id}`, 'Ce rôle est encore utilisé (même par une personne désactivée) : change d\'abord leur rôle.');
    await db.prepare('DELETE FROM staff_roles WHERE id = ?').bind(r.id).run();
    await log(c, `a supprimé le rôle « ${r.name} »`);
    return done(c, '/admin/team/roles', 'Rôle supprimé.');
  });

  // Appareils
  admin.get('/team/devices', async (c) => {
    const db = c.env.DB;
    await db.prepare("UPDATE staff_devices SET status = 'expired' WHERE status = 'pending' AND created_at < datetime('now', '-15 minutes')").run();
    const [devices, team, cur] = await Promise.all([
      db.prepare("SELECT * FROM staff_devices WHERE status IN ('approved', 'pending') OR created_at > datetime('now', '-30 days') ORDER BY status = 'pending' DESC, status = 'approved' DESC, coalesce(last_seen_at, created_at) DESC LIMIT 100").all(),
      loadTeam(db), readDevice(c),
    ]);
    return page(c, { title: 'Appareils', active: 'team', body: devicesView({ devices: devices.results, names: Object.fromEntries(team.map((s) => [s.id, s.first_name])), current: cur?.id, pending: devices.results.filter((d) => d.status === 'pending').length }) });
  });
  admin.post('/team/devices/:id{[0-9]+}/:action{(?:approve|refuse|revoke|rename)}', async (c) => {
    const db = c.env.DB;
    const d = await db.prepare('SELECT * FROM staff_devices WHERE id = ?').bind(Number(c.req.param('id'))).first();
    const back = c.req.header('referer')?.includes('/admin/team/devices') ? '/admin/team/devices' : (() => { try { const p = new URL(c.req.header('referer') || '').pathname; return /^\/admin(\/[\w/-]*)?$/.test(p) ? p : '/admin/team/devices'; } catch { return '/admin/team/devices'; } })();
    if (!d) return c.redirect('/admin/team/devices', 303);
    const action = c.req.param('action');
    const me = c.get('me');
    if (action === 'approve') {
      if (d.status !== 'pending' || Date.now() - new Date(d.created_at.replace(' ', 'T') + 'Z').getTime() > 15 * 60000) return fail(c, back, 'Cette demande a expiré : il faut en refaire une depuis l\'appareil.');
      await db.prepare("UPDATE staff_devices SET status = 'approved', approved_at = datetime('now'), approved_by = ? WHERE id = ?").bind(me.id, d.id).run();
      await log(c, `a autorisé l'appareil ${d.label}${d.place ? ` (${d.place})` : ''}`, { kind: 'security' });
      return done(c, back, `${d.label} est autorisé. Sur l'appareil, l'écran « Qui es-tu ? » s'affiche tout seul.`);
    }
    if (action === 'refuse' && d.status === 'pending') {
      await db.prepare("UPDATE staff_devices SET status = 'refused' WHERE id = ?").bind(d.id).run();
      await log(c, `a refusé l'appareil ${d.label}`, { kind: 'security' });
      return done(c, back, 'Demande refusée.');
    }
    if (action === 'revoke' && d.status === 'approved' && d.id !== me.device?.id) {
      await db.prepare("UPDATE staff_devices SET status = 'revoked' WHERE id = ?").bind(d.id).run();
      await log(c, `a retiré l'appareil ${d.label}`, { kind: 'security' });
      return done(c, '/admin/team/devices', `${d.label} est retiré : il ne peut plus rien ouvrir.`);
    }
    if (action === 'rename') {
      const label = String((await c.req.parseBody()).label || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 40);
      if (label) await db.prepare('UPDATE staff_devices SET label = ? WHERE id = ?').bind(label, d.id).run();
      return done(c, '/admin/team/devices', 'Nom enregistré.');
    }
    return c.redirect('/admin/team/devices', 303);
  });

  // Historique
  admin.get('/team/log', async (c) => {
    const db = c.env.DB;
    const q = { who: Number(c.req.query('who')) || 0, kind: ['action', 'login', 'security', 'team'].includes(c.req.query('kind')) ? c.req.query('kind') : '', days: [7, 30, 90, 365].includes(Number(c.req.query('days'))) ? Number(c.req.query('days')) : 7 };
    const where = [`l.at > datetime('now', '-${q.days} days')`];
    const binds = [];
    if (q.who) { where.push('l.staff_id = ?'); binds.push(q.who); }
    if (q.kind) { where.push('l.kind = ?'); binds.push(q.kind); }
    const [rows, team] = await Promise.all([
      db.prepare(`SELECT l.*, s.first_name, s.last_name, s.avatar, s.initials, s.color, d.label FROM staff_log l
        LEFT JOIN staff s ON s.id = l.staff_id LEFT JOIN staff_devices d ON d.id = l.device_id AND l.kind IN ('login', 'security')
        WHERE ${where.join(' AND ')} ORDER BY l.id DESC LIMIT 400`).bind(...binds).all(),
      loadTeam(db),
    ]);
    return page(c, { title: 'Historique de l\'équipe', active: 'team', body: logView({ rows: rows.results.map((r) => ({ ...r, label: r.kind === 'login' || r.text.includes(r.label || '\u0000') ? '' : r.label })), team, q, pending: await pendingCount(db) }) });
  });

  // Mon profil et mon code (chacun)
  const needOld = (me) => Boolean(me.pin_hash) && me.multi && !me.isAdmin;
  admin.get('/team/me', (c) => {
    const me = c.get('me');
    return page(c, { title: 'Mon profil', active: 'team', body: meView({ me, forgot: c.req.query('forgot') === '1', needOld: needOld(me) }) });
  });
  admin.post('/team/me', async (c) => {
    const db = c.env.DB;
    const me = c.get('me');
    const f = await c.req.parseBody();
    if (f.part === 'pin') {
      const pin = String(f.pin || '').trim();
      const pb = pinProblem(pin);
      if (pb) return fail(c, '/admin/team/me#pin', pb);
      if (needOld(me)) {
        const r = await checkPin(db, me.staff, String(f.old_pin || ''));
        if (!r.ok) return fail(c, '/admin/team/me#pin', r.locked ? r.error : 'Code actuel incorrect.');
      }
      const pf = await pinFields(pin);
      await db.prepare("UPDATE staff SET pin_hash = ?, pin_salt = ?, pin_checked_at = datetime('now'), pin_remind_after = NULL, failed = 0, epoch = epoch + 1 WHERE id = ?").bind(pf.pin_hash, pf.pin_salt, me.id).run();
      await log(c, 'a changé son code');
      await refreshMine(c);
      return done(c, '/admin/team/me', 'Nouveau code enregistré. Retiens-le bien !');
    }
    const prof = readProfile(f);
    if (!prof.first_name) return fail(c, '/admin/team/me', 'Indique au moins ton prénom.');
    await db.prepare('UPDATE staff SET first_name = ?, last_name = ?, avatar = ?, initials = ?, color = ? WHERE id = ?').bind(prof.first_name, prof.last_name, prof.avatar, prof.initials, prof.color, me.id).run();
    return done(c, '/admin/team/me', 'Profil enregistré.');
  });

  // Premier passage de la propriétaire : son rond et son code
  admin.get('/team/welcome', (c) => {
    const me = c.get('me');
    if (me.pin_hash) return c.redirect('/admin', 303);
    return page(c, { title: 'Ton profil', active: 'team', body: welcomeView({ me }) });
  });
  admin.post('/team/welcome', async (c) => {
    const db = c.env.DB;
    const me = c.get('me');
    const f = await c.req.parseBody();
    const prof = readProfile(f);
    if (!prof.first_name) return fail(c, '/admin/team/welcome', 'Indique au moins ton prénom.');
    const pb = pinProblem(String(f.pin || '').trim());
    if (pb) return fail(c, '/admin/team/welcome', pb);
    const pf = await pinFields(String(f.pin).trim());
    await db.prepare("UPDATE staff SET first_name = ?, last_name = ?, avatar = ?, initials = ?, color = ?, pin_hash = ?, pin_salt = ?, pin_checked_at = datetime('now'), epoch = epoch + 1 WHERE id = ?")
      .bind(prof.first_name, prof.last_name, prof.avatar, prof.initials, prof.color, pf.pin_hash, pf.pin_salt, me.id).run();
    await log(c, 'a créé son profil');
    await refreshMine(c);
    return done(c, '/admin', `Bienvenue ${prof.first_name} ! Tu pourras ajouter des personnes dans Réglages → Équipe.`);
  });
}
