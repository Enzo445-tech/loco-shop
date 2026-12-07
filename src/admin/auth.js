// Connexion : appareils de confiance + profils de l'équipe (code à 4 chiffres, voir src/team.js).
// Le mot de passe ADMIN_PASSWORD (secret Cloudflare) ne sert plus que de clé de secours.
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { can, deviceLabel, pairCode, randomHex, sha256, withRights } from '../team.js';

const DAYS = 30;
// Deux sessions séparées : l'admin (tout le site) et Postmark (seulement /postmark, clé différente).
// Une session Postmark n'ouvre jamais l'admin, et inversement.
const KINDS = {
  admin: { cookie: 'loco_admin', path: '/', key: 'session' },
  postmark: { cookie: 'loco_pm', path: '/postmark', key: 'postmark' },
};
const enc = new TextEncoder();

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Comparaison à temps constant (via HMAC) pour ne rien laisser deviner
async function safeEqual(a, b) {
  const k = 'cmp';
  return (await hmac(k, String(a))) === (await hmac(k, String(b)));
}

// La clé des sessions dépend du mot de passe ET d'un numéro (session_epoch) : changer l'un ou l'autre
// déconnecte tous les appareils
// Postmark a en plus son propre numéro (postmark_epoch) : « Déconnecter l'iPad » ne coupe que Postmark.
const sessionSecret = (env, epoch, kind = 'admin') => `${KINDS[kind].key}:${epoch || 0}:${env.ADMIN_PASSWORD}`;
async function sessionEpoch(c, kind = 'admin') {
  let s = c.get('settings');
  if (!s || !('session_epoch' in s) || (kind === 'postmark' && !('postmark_epoch' in s))) {
    const { results } = await c.env.DB.prepare("SELECT key, value FROM settings WHERE key IN ('session_epoch', 'postmark_epoch')").all();
    s = Object.fromEntries(results.map((r) => [r.key, r.value]));
  }
  const base = s.session_epoch || 0;
  return kind === 'postmark' && s.postmark_epoch ? `${base}.${s.postmark_epoch}` : base;
}
// Coupe toutes les sessions et retire la confiance de tous les autres appareils (celui-ci reste autorisé)
export async function logoutEverywhere(c) {
  const dev = await readDevice(c);
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('session_epoch', ?)").bind(String(Date.now())),
    c.env.DB.prepare("UPDATE staff_devices SET status = 'revoked' WHERE status IN ('approved', 'pending') AND id != ?").bind(dev?.id || 0),
  ]);
}
// « Déconnecter l'iPad » : coupe Postmark et retire la confiance des appareils ouverts depuis Postmark
export async function logoutPostmark(c) {
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('postmark_epoch', ?)").bind(String(Date.now())),
    c.env.DB.prepare("UPDATE staff_devices SET status = 'revoked' WHERE app = 'postmark' AND status = 'approved'"),
  ]);
}

// Jeton signé pour un usage précis (ex. « returns ») : valable jusqu'à exp (ms)
export async function signToken(env, purpose, data, exp) {
  return `${data}.${exp}.${await hmac(`${purpose}:${env.ADMIN_PASSWORD}`, `${data}.${exp}`)}`;
}
export async function readToken(env, purpose, token) {
  const [data, exp, sig] = String(token || '').split('.');
  if (!data || !exp || !sig || !hasPassword(env) || Number(exp) < Date.now()) return null;
  return (await safeEqual(sig, await hmac(`${purpose}:${env.ADMIN_PASSWORD}`, `${data}.${exp}`))) ? data : null;
}

export const hasPassword = (env) => typeof env.ADMIN_PASSWORD === 'string' && env.ADMIN_PASSWORD.length >= 8;

// ---------- Anciennes sessions (avant les profils) : reconnues une dernière fois pour faire confiance à l'appareil ----------
export async function legacyLoggedIn(c, kind = 'admin') {
  if (!hasPassword(c.env)) return false;
  const v = getCookie(c, KINDS[kind].cookie);
  if (!v || v.startsWith('s2.')) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(sessionSecret(c.env, await sessionEpoch(c, kind), kind), exp));
}

// ---------- Appareils de confiance (cookie loco_dev = « id.jeton », la base ne garde que l'empreinte du jeton) ----------
const DEV = 'loco_dev';
const secure = (c) => new URL(c.req.url).protocol === 'https:';
export async function readDevice(c) {
  if (c.get('device') !== undefined) return c.get('device');
  let dev = null;
  const [id, token] = String(getCookie(c, DEV) || '').split('.');
  if (/^\d+$/.test(id || '') && /^[a-f0-9]{32,64}$/.test(token || '')) {
    const row = await c.env.DB.prepare('SELECT * FROM staff_devices WHERE id = ?').bind(Number(id)).first();
    if (row && await safeEqual(row.token_hash, await sha256(token))) dev = row;
  }
  c.set('device', dev);
  return dev;
}
export const deviceTrusted = (dev) => dev?.status === 'approved';
// Nouvel appareil (en attente, ou approuvé directement : clé de secours, ancienne session)
export async function newDevice(c, { status = 'pending', app = 'admin', approvedBy = null } = {}) {
  const token = randomHex(24);
  const cf = c.req.raw.cf || {};
  const place = [cf.city, cf.country].filter(Boolean).join(', ').slice(0, 60);
  const row = await c.env.DB.prepare(`INSERT INTO staff_devices (token_hash, label, place, status, pair_code, app, approved_at, approved_by)
      VALUES (?, ?, ?, ?, ?, ?, ${status === 'approved' ? "datetime('now')" : 'NULL'}, ?) RETURNING *`)
    .bind(await sha256(token), deviceLabel(c.req.header('user-agent') || ''), place, status, pairCode(), app, approvedBy).first();
  setCookie(c, DEV, `${row.id}.${token}`, { path: '/', httpOnly: true, sameSite: 'Lax', maxAge: 400 * 86400, secure: secure(c) });
  c.set('device', row);
  return row;
}
export async function approveDevice(c, dev, by = null, app = 'admin') {
  if (!dev) return newDevice(c, { status: 'approved', approvedBy: by, app });
  await c.env.DB.prepare("UPDATE staff_devices SET status = 'approved', approved_at = datetime('now'), approved_by = ? WHERE id = ?").bind(by, dev.id).run();
  const row = { ...dev, status: 'approved' };
  c.set('device', row);
  return row;
}

// ---------- Sessions par personne (cookie « s2.personne.appareil.expiration.signature ») ----------
// La clé dépend du mot de passe de secours, du numéro global (« Déconnecter tous les appareils ») et du numéro de la personne
// (changé quand son code change ou qu'elle est désactivée) : chacun coupe les sessions concernées.
const IDLE_MS = 30 * 60 * 1000; // plusieurs personnes : la session tombe après 30 minutes sans rien faire
const LONG_MS = DAYS * 864e5; // seule utilisatrice : comme avant
const personSecret = async (c, kind, staff) => `${sessionSecret(c.env, await sessionEpoch(c, kind), kind)}:${staff.id}:${staff.epoch || 0}`;

export async function currentStaff(c, kind = 'admin') {
  const key = `me_${kind}`;
  if (c.get(key) !== undefined) return c.get(key);
  c.set(key, null);
  if (!hasPassword(c.env)) return null;
  // Plusieurs cookies du même nom (ancien cookie sur un autre chemin) : on prend celui du nouveau format
  const name = KINDS[kind].cookie;
  const all = String(c.req.header('cookie') || '').split(/;\s*/).filter((x) => x.startsWith(`${name}=`)).map((x) => x.slice(name.length + 1));
  const v = all.find((x) => x.startsWith('s2.')) || '';
  const [tag, sid, did, exp, sig] = v.split('.');
  if (tag !== 's2' || !/^\d+$/.test(sid || '') || !/^\d+$/.test(did || '') || !sig || Number(exp) < Date.now()) return null;
  const dev = await readDevice(c);
  if (!deviceTrusted(dev) || dev.id !== Number(did)) return null;
  const row = await c.env.DB.prepare(`SELECT s.*, r.name role_name, r.is_admin role_admin, r.perms role_perms,
      (SELECT count(*) FROM staff WHERE active = 1) team_size
    FROM staff s LEFT JOIN staff_roles r ON r.id = s.role_id WHERE s.id = ? AND s.active = 1`).bind(Number(sid)).first();
  if (!row) return null;
  // Équipe passée à plusieurs personnes : les longues sessions d'avant ne valent plus (choix du profil + code)
  if (row.team_size > 1 && Number(exp) - Date.now() > IDLE_MS + 60000) return null;
  if (!(await safeEqual(sig, await hmac(await personSecret(c, kind, row), `${sid}.${did}.${exp}`)))) return null;
  const me = { ...withRights(row), staff: row, device: dev, multi: row.team_size > 1, exp: Number(exp), kind };
  if (kind === 'postmark' && !can(me, 'postmark', 2)) return null;
  // Anciens cookies « Strict » : l'appli de l'écran d'accueil de l'iPhone ne les envoie pas au démarrage
  // (écran « Nouvel appareil » à chaque ouverture). On les réécrit une fois en « Lax » (marque « loco_lax_admin » / « loco_lax_postmark »).
  if (getCookie(c, `loco_lax_${kind}`) !== '1') {
    const sec = secure(c);
    setCookie(c, DEV, String(getCookie(c, DEV)), { path: '/', httpOnly: true, sameSite: 'Lax', maxAge: 400 * 86400, secure: sec });
    const left = Math.floor((Number(exp) - Date.now()) / 1000);
    setCookie(c, name, v, { path: KINDS[kind].path, httpOnly: true, sameSite: 'Lax', secure: sec, ...(row.team_size > 1 ? {} : { maxAge: left }) });
    setCookie(c, `loco_lax_${kind}`, '1', { path: '/', httpOnly: true, sameSite: 'Lax', maxAge: 400 * 86400, secure: sec });
  }
  c.set(key, me);
  return me;
}

export async function isLoggedIn(c, kind = 'admin') {
  return Boolean(await currentStaff(c, kind));
}

export async function startSession(c, kind, staff, dev, multi) {
  const exp = String(Date.now() + (multi ? IDLE_MS : LONG_MS));
  const sig = await hmac(await personSecret(c, kind, staff), `${staff.id}.${dev.id}.${exp}`);
  setCookie(c, KINDS[kind].cookie, `s2.${staff.id}.${dev.id}.${exp}.${sig}`, {
    path: KINDS[kind].path, httpOnly: true, sameSite: 'Lax', secure: secure(c),
    ...(multi ? {} : { maxAge: DAYS * 86400 }), // plusieurs personnes : cookie effacé à la fermeture du navigateur
  });
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE staff SET last_login_at = datetime('now'), last_app = ? WHERE id = ?").bind(kind, staff.id),
    c.env.DB.prepare("UPDATE staff_devices SET last_seen_at = datetime('now'), last_staff_id = ? WHERE id = ?").bind(staff.id, dev.id),
  ]);
}
// Plusieurs personnes : chaque passage repousse la fin de session de 30 minutes
export async function renewSession(c, me) {
  if (!me?.multi || me.exp - Date.now() > IDLE_MS - 5 * 60 * 1000) return;
  await startSession(c, me.kind, me.staff, me.device, true);
}

export const endSession = (c, kind = 'admin') => deleteCookie(c, KINDS[kind].cookie, { path: KINDS[kind].path, secure: new URL(c.req.url).protocol === 'https:' });

// Infos affichées dans Paramètres → Sécurité (jamais le mot de passe lui-même)
export async function securityInfo(c) {
  const r = await c.env.DB.prepare("SELECT count(*) AS n, count(DISTINCT ip) AS ips FROM login_attempts WHERE at > datetime('now', '-1 day')").first();
  const len = typeof c.env.ADMIN_PASSWORD === 'string' ? c.env.ADMIN_PASSWORD.length : 0;
  return { strong: len >= 12, failed: r?.n || 0, ips: r?.ips || 0 };
}

const clientIp = (c) => c.req.header('cf-connecting-ip') || 'local';

// 5 essais ratés par quart d'heure et par adresse IP
export async function tooManyAttempts(c) {
  const r = await c.env.DB.prepare("SELECT count(*) AS n FROM login_attempts WHERE ip = ? AND at > datetime('now', '-15 minutes')")
    .bind(clientIp(c)).first();
  return (r?.n || 0) >= 5;
}

export async function checkPassword(c, password) {
  if (!hasPassword(c.env)) return false;
  const ok = await safeEqual(password || '', c.env.ADMIN_PASSWORD);
  if (!ok) {
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO login_attempts (ip) VALUES (?)').bind(clientIp(c)),
      c.env.DB.prepare("DELETE FROM login_attempts WHERE at < datetime('now', '-1 day')"),
    ]);
  }
  return ok;
}

// Les formulaires de l'admin ne sont acceptés que s'ils viennent du site lui-même
export function sameOrigin(c) {
  const origin = c.req.header('origin');
  // Page sans référent (écran d'entrée, Postmark) : le navigateur envoie « Origin: null », on se fie alors à Sec-Fetch-Site
  if (origin === 'null') return c.req.header('sec-fetch-site') === 'same-origin';
  if (!origin) return c.req.header('sec-fetch-site') === 'same-origin' || !c.req.header('sec-fetch-site');
  return origin === new URL(c.req.url).origin;
}
