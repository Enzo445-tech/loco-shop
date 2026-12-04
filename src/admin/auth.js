// Connexion à l'admin : un seul mot de passe (secret Cloudflare ADMIN_PASSWORD)
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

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
export async function logoutEverywhere(c) {
  await c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('session_epoch', ?)").bind(String(Date.now())).run();
}
export async function logoutPostmark(c) {
  await c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('postmark_epoch', ?)").bind(String(Date.now())).run();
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

export async function isLoggedIn(c, kind = 'admin') {
  if (!hasPassword(c.env)) return false;
  const v = getCookie(c, KINDS[kind].cookie);
  if (!v) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(sessionSecret(c.env, await sessionEpoch(c, kind), kind), exp));
}

export async function startSession(c, kind = 'admin') {
  const exp = String(Date.now() + DAYS * 864e5);
  const sig = await hmac(sessionSecret(c.env, await sessionEpoch(c, kind), kind), exp);
  setCookie(c, KINDS[kind].cookie, `${exp}.${sig}`, {
    path: KINDS[kind].path, httpOnly: true, sameSite: 'Strict', maxAge: DAYS * 86400,
    secure: new URL(c.req.url).protocol === 'https:',
  });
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
  if (!origin) return c.req.header('sec-fetch-site') === 'same-origin' || !c.req.header('sec-fetch-site');
  return origin === new URL(c.req.url).origin;
}
