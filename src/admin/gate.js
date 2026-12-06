// Écran d'entrée de l'admin et de Postmark : appareil de confiance → « Qui es-tu ? » → code à 4 chiffres.
// Seule utilisatrice : on entre directement (le code n'est demandé qu'une fois par mois, pour s'en souvenir).
import { html, raw } from 'hono/html';
import {
  approveDevice, checkPassword, currentStaff, deviceTrusted, endSession, hasPassword, legacyLoggedIn, newDevice, readDevice,
  sameOrigin, startSession, tooManyAttempts,
} from './auth.js';
import { avatarHtml, can, checkPin, ensureOwner, fullName, loadTeam, logAction } from '../team.js';
import { pushAll } from '../push.js';

const PENDING_MIN = 15; // une demande d'appareil expire après 15 minutes
const fresh = (d) => d && Date.now() - new Date(d.created_at.replace(' ', 'T') + 'Z').getTime() < PENDING_MIN * 60000;
const safeNext = (v, app) => {
  const s = String(v || '');
  if (app === 'postmark') return '/postmark/';
  return /^\/admin(\/[\w\-/.?=&%]*)?$/.test(s) && !s.startsWith('/admin/login') && !s.startsWith('/admin/gate') ? s : '/admin';
};
const home = (app) => (app === 'postmark' ? '/postmark/' : '/admin');

const ICON = {
  device: '<rect x="3" y="4" width="13" height="10" rx="1.5"/><path d="M1.5 17h16"/><rect x="17" y="8" width="5.5" height="11" rx="1.3"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8.5-8.5M16 6l2.5 2.5M14 8l2 2"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
};
const svg = (n) => raw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[n]}</svg>`);

const keypad = (extraLeft = 'Retour', extraRight = 'Effacer') => html`
  <div class="g-dots" data-dots aria-live="polite"><i></i><i></i><i></i><i></i></div>
  <p class="g-err" data-err role="alert"></p>
  <div class="g-keys" data-keys>
    ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => html`<button type="button" data-k="${n}">${n}</button>`)}
    <button type="button" class="g-ghost" data-k="left">${extraLeft}</button><button type="button" data-k="0">0</button><button type="button" class="g-ghost" data-k="del">${extraRight}</button>
  </div>`;

function gateView({ state, app, list = [], next = '', dev = null, refused = false, error = '', who = null, current = null }) {
  const brand = app === 'postmark' ? 'POSTMARK' : 'LOCO CLOTHINGS';
  return html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#0a0a0a">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="black">
${app === 'postmark' ? html`<meta name="apple-mobile-web-app-title" content="Postmark"><link rel="apple-touch-icon" href="/postmark/apple-touch-icon.png"><link rel="manifest" href="/postmark/manifest.json">`
    : html`<meta name="apple-mobile-web-app-title" content="LOCO Admin"><link rel="apple-touch-icon" href="/admin-assets/icon-180.png"><link rel="manifest" href="/admin-assets/manifest.webmanifest">`}
<title>${app === 'postmark' ? 'Postmark' : 'Connexion · Admin LOCO'}</title>
<link rel="stylesheet" href="/admin-assets/gate.css?v=2"><script src="/admin-assets/gate.js?v=1" defer></script></head>
<body class="g" data-app="${app}" data-next="${next}" data-state="${state}">
<div class="g-brand">${brand}</div><div class="g-where">${app === 'postmark' ? 'Préparation des colis' : 'Admin'}</div>
<main class="g-main">
${state === 'nopass' ? html`<section class="g-box"><h1>Connexion impossible</h1><p class="g-p">Le mot de passe de secours <code>ADMIN_PASSWORD</code> n'existe pas encore dans Cloudflare (Workers et Pages → loco-shop → Paramètres → Variables et secrets).</p></section>` : ''}

${state === 'new' ? html`
<section class="g-box g-new" data-new>
  <div class="g-big">${svg('device')}</div>
  <h1>Nouvel appareil</h1>
  ${dev ? html`
    <p class="g-p">Cet appareil n'est pas encore autorisé. L'administrateur vient de recevoir ta demande : vérifiez ensemble que ce code est le même chez lui.</p>
    <div class="g-code" data-code>${dev.pair_code.slice(0, 2)} · ${dev.pair_code.slice(2)}</div>
    <div class="g-wait" data-wait><span class="g-spin"></span>En attente de l'autorisation…</div>`
    : html`
    <p class="g-p">${refused ? 'La demande a été refusée. Tu peux en refaire une.' : 'Pour des raisons de sécurité, chaque nouvel ordinateur, téléphone ou iPad doit d\'abord être autorisé par l\'administrateur.'}</p>
    <button type="button" class="g-btn g-primary" data-request>Demander l'accès</button>
    <p class="g-err" data-err role="alert"></p>`}
  <details class="g-rescue" ${error ? raw('open') : ''}>
    <summary>${svg('key')}Utiliser la clé de secours</summary>
    <form method="post" action="/admin/login">
      <input type="hidden" name="app" value="${app}"><input type="hidden" name="next" value="${next}">
      <p class="g-small">C'est le mot de passe de la boutique gardé dans Cloudflare (ADMIN_PASSWORD). Il autorise cet appareil et ouvre le profil de l'administrateur.</p>
      ${error ? html`<p class="g-err g-on" role="alert">${error}</p>` : ''}
      <input type="password" name="password" autocomplete="current-password" aria-label="Clé de secours" required>
      <button class="g-btn" type="submit">Entrer avec la clé</button>
    </form>
  </details>
</section>` : ''}

${state === 'pick' ? html`
<section class="g-pick" data-pick>
  <h1>${app === 'postmark' ? 'Qui prépare ?' : 'Qui es-tu ?'}</h1>
  ${list.length ? html`<div class="g-who">
    ${list.map((s) => html`<button type="button" class="g-person ${current === s.id ? 'is-current' : ''}" data-person="${s.id}" data-name="${fullName(s)}" data-role="${s.roleName}" data-av="${avatarHtml(s, 'lg')}">
      ${raw(avatarHtml(s, 'xl'))}<span class="g-name">${s.first_name}</span><small>${s.roleName}</small></button>`)}
  </div>` : html`<p class="g-p">Aucun profil n'a accès à Postmark. L'administrateur peut le donner dans l'admin : Équipe → Rôles.</p>`}
</section>
<section class="g-pin" data-pin hidden>
  <div class="g-pin-av" data-pin-av></div>
  <div class="g-pin-name" data-pin-name></div><div class="g-pin-role" data-pin-role></div>
  ${keypad()}
</section>` : ''}

${state === 'remind' && who ? html`
<section class="g-pin g-remind" data-pin data-remind data-person-id="${who.id}">
  <div class="g-pin-av">${raw(avatarHtml(who, 'lg'))}</div>
  <div class="g-pin-name">Petit rappel du mois</div>
  <p class="g-p">Tape ton code à 4 chiffres, juste pour vérifier que tu t'en souviens. Il te servira le jour où tu ajouteras quelqu'un à l'équipe.</p>
  ${keypad('Plus tard')}
  <a class="g-link" href="/admin/team/me?forgot=1#pin">Je ne m'en souviens plus</a>
</section>` : ''}
</main>
${state === 'pick' || state === 'new' ? html`<div class="g-foot">${state === 'pick' ? html`<a href="${home(app) === '/admin' ? '/' : '/admin'}">${app === 'postmark' ? 'Ouvrir l\'admin' : 'Voir la boutique'}</a>` : ''}</div>` : ''}
</body></html>`;
}

const noStore = (c) => { c.header('cache-control', 'no-store'); c.header('x-robots-tag', 'noindex, nofollow'); c.header('referrer-policy', 'no-referrer'); };

// Ouverture de l'admin ou de Postmark
export async function gate(c, app) {
  noStore(c);
  const db = c.env.DB;
  const next = safeNext(c.req.query('next'), app);
  if (!hasPassword(c.env)) return c.html(gateView({ state: 'nopass', app }), 503);
  let dev = await readDevice(c);
  // Ancienne connexion (avant les profils) encore valable : l'appareil devient de confiance tout seul
  if (!deviceTrusted(dev) && await legacyLoggedIn(c, app)) {
    dev = await approveDevice(c, dev?.status === 'pending' ? dev : null, null, app);
    await logAction(db, { kind: 'security', app, text: `Appareil reconnu automatiquement (déjà connecté avant les profils) : ${dev.label}`, deviceId: dev.id });
  }
  if (!deviceTrusted(dev)) {
    return c.html(gateView({ state: 'new', app, next, dev: dev?.status === 'pending' && fresh(dev) ? dev : null, refused: dev?.status === 'refused', error: c.get('gateError') || '' }), c.get('gateError') ? 401 : 200);
  }
  await ensureOwner(db, c.get('settings') || {});
  const team = (await loadTeam(db)).filter((s) => s.active);
  const me = await currentStaff(c, app === 'postmark' ? 'postmark' : 'admin');
  if (app === 'admin' && c.req.query('remind') === '1' && me) return c.html(gateView({ state: 'remind', app, next, who: me.staff }));
  if (team.length === 1) {
    if (!me || me.id !== team[0].id) await startSession(c, app, team[0], dev, false);
    return c.redirect(next, 303);
  }
  const list = app === 'postmark' ? team.filter((s) => can(s, 'postmark', 2)) : team;
  return c.html(gateView({ state: 'pick', app, list, next, current: me?.id }));
}

export function gateRoutes(admin) {
  admin.get('/login', (c) => gate(c, 'admin'));

  // Clé de secours (ADMIN_PASSWORD) : autorise l'appareil et ouvre le profil de la propriétaire
  admin.post('/login', async (c) => {
    if (!sameOrigin(c)) return c.text('Forbidden', 403);
    const f = await c.req.parseBody();
    const app = f.app === 'postmark' ? 'postmark' : 'admin';
    const back = (msg) => { c.set('gateError', msg); return gate(c, app); };
    if (!hasPassword(c.env)) return gate(c, app);
    if (await tooManyAttempts(c)) return back('Trop d\'essais. Réessaie dans 15 minutes.');
    if (!(await checkPassword(c, String(f.password || '')))) return back('Clé de secours incorrecte.');
    const db = c.env.DB;
    let dev = await readDevice(c);
    if (!deviceTrusted(dev)) dev = await approveDevice(c, dev?.status === 'pending' ? dev : null, null, app);
    const ownerId = await ensureOwner(db, c.get('settings') || {});
    const team = (await loadTeam(db)).filter((s) => s.active);
    const owner = team.find((s) => s.id === ownerId);
    await startSession(c, app, owner, dev, team.length > 1);
    await logAction(db, { staffId: owner.id, app, kind: 'security', text: `Clé de secours utilisée sur ${dev.label}`, deviceId: dev.id });
    return c.redirect(app === 'postmark' ? '/postmark/' : safeNext(f.next, app), 303);
  });

  // Demande d'accès d'un nouvel appareil
  admin.post('/gate/request', async (c) => {
    noStore(c);
    if (!sameOrigin(c)) return c.json({ error: 'Requête refusée.' }, 403);
    const db = c.env.DB;
    let body = {}; try { body = await c.req.json(); } catch { /* vide */ }
    const app = body.app === 'postmark' ? 'postmark' : 'admin';
    let dev = await readDevice(c);
    if (deviceTrusted(dev)) return c.json({ status: 'approved' });
    if (dev?.status === 'pending' && fresh(dev)) return c.json({ status: 'pending', code: dev.pair_code });
    await db.prepare(`UPDATE staff_devices SET status = 'expired' WHERE status = 'pending' AND created_at < datetime('now', '-${PENDING_MIN} minutes')`).run();
    const n = await db.prepare("SELECT count(*) n FROM staff_devices WHERE status = 'pending'").first();
    if ((n?.n || 0) >= 5) return c.json({ error: 'Trop de demandes en attente. Réessaie dans 15 minutes.' }, 429);
    dev = await newDevice(c, { status: 'pending', app });
    await logAction(db, { kind: 'security', app, text: `Demande d'accès : ${dev.label}${dev.place ? ` (${dev.place})` : ''}, code ${dev.pair_code}`, deviceId: dev.id });
    const p = pushAll(c.env, null, { title: 'Un appareil demande l\'accès', body: `${dev.label}${dev.place ? ` · ${dev.place}` : ''} · code ${dev.pair_code.slice(0, 2)} ${dev.pair_code.slice(2)}`, url: '/admin/team/devices', tag: `device-${dev.id}` }, c.get('settings'));
    try { c.executionCtx.waitUntil(p); } catch { await p; }
    return c.json({ status: 'pending', code: dev.pair_code });
  });

  admin.get('/gate/status', async (c) => {
    noStore(c);
    const dev = await readDevice(c);
    return c.json({ status: !dev ? 'none' : dev.status === 'pending' && !fresh(dev) ? 'expired' : dev.status });
  });

  // Code à 4 chiffres
  admin.post('/gate/pin', async (c) => {
    noStore(c);
    if (!sameOrigin(c)) return c.json({ error: 'Requête refusée.' }, 403);
    const db = c.env.DB;
    let body = {}; try { body = await c.req.json(); } catch { /* vide */ }
    const app = body.app === 'postmark' ? 'postmark' : 'admin';
    const dev = await readDevice(c);
    if (!deviceTrusted(dev)) return c.json({ error: 'Cet appareil n\'est plus autorisé.', reload: true }, 403);
    const team = (await loadTeam(db)).filter((s) => s.active);
    const who = team.find((s) => s.id === Number(body.id));
    if (!who || (app === 'postmark' && !can(who, 'postmark', 2))) return c.json({ error: 'Profil introuvable.', reload: true }, 404);
    const res = await checkPin(db, who, String(body.pin || ''));
    if (res.justLocked) {
      await logAction(db, { staffId: null, app, kind: 'security', text: `5 codes faux sur le profil ${fullName(who)} : bloqué 15 minutes (${dev.label})`, deviceId: dev.id });
      const p = pushAll(c.env, null, { title: 'Profil bloqué', body: `5 codes faux sur le profil ${who.first_name} (${dev.label}). Bloqué 15 minutes.`, url: '/admin/team/log', tag: `lock-${who.id}` }, c.get('settings'));
      try { c.executionCtx.waitUntil(p); } catch { await p; }
    }
    if (!res.ok) return c.json({ error: res.error, locked: Boolean(res.locked) }, res.locked ? 429 : 401);
    await db.prepare("UPDATE staff SET pin_checked_at = datetime('now'), pin_remind_after = NULL WHERE id = ?").bind(who.id).run();
    if (body.remind) {
      const me = await currentStaff(c, 'admin');
      if (!me || me.id !== who.id) return c.json({ error: 'Session expirée.', reload: true }, 401);
      return c.json({ go: safeNext(body.next, 'admin') });
    }
    await startSession(c, app, who, dev, team.length > 1);
    await logAction(db, { staffId: who.id, app, kind: 'login', text: `Connexion ${app === 'postmark' ? 'à Postmark' : 'à l\'admin'} (${dev.label})`, deviceId: dev.id });
    return c.json({ go: app === 'postmark' ? '/postmark/' : safeNext(body.next, 'admin') });
  });

  // Rappel du mois : « Plus tard » (redemandé demain)
  admin.post('/gate/later', async (c) => {
    if (!sameOrigin(c)) return c.json({ error: 'Requête refusée.' }, 403);
    const me = await currentStaff(c, 'admin');
    if (me) await c.env.DB.prepare("UPDATE staff SET pin_remind_after = datetime('now', '+1 day') WHERE id = ?").bind(me.id).run();
    let body = {}; try { body = await c.req.json(); } catch { /* vide */ }
    return c.json({ go: safeNext(body.next, 'admin') });
  });

  // Se déconnecter / changer de profil
  admin.post('/logout', async (c) => {
    const me = await currentStaff(c, 'admin');
    endSession(c);
    if (me) await logAction(c.env.DB, { staffId: me.id, kind: 'login', text: 'Déconnexion de l\'admin', deviceId: me.device?.id });
    return c.redirect('/admin/login', 303);
  });
}
