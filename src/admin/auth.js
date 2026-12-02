// Connexion à l'admin : un seul mot de passe (secret Cloudflare ADMIN_PASSWORD)
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';

const COOKIE = 'loco_admin';
const DAYS = 30;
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

const sessionSecret = (env) => `session:${env.ADMIN_PASSWORD}`;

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

export async function isLoggedIn(c) {
  if (!hasPassword(c.env)) return false;
  const v = getCookie(c, COOKIE);
  if (!v) return false;
  const [exp, sig] = v.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(sessionSecret(c.env), exp));
}

export async function startSession(c) {
  const exp = String(Date.now() + DAYS * 864e5);
  const sig = await hmac(sessionSecret(c.env), exp);
  setCookie(c, COOKIE, `${exp}.${sig}`, {
    path: '/', httpOnly: true, sameSite: 'Strict', maxAge: DAYS * 86400,
    secure: new URL(c.req.url).protocol === 'https:',
  });
}

export const endSession = (c) => deleteCookie(c, COOKIE, { path: '/' });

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
