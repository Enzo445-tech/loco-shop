// Boxtal (API v3) : connexion et recherche de points relais Mondial Relay
// Clés : Secrets Cloudflare BOXTAL_ACCESS_KEY et BOXTAL_SECRET_KEY (jamais affichées).
// Jeton : POST /iam/account-app/token en Basic (clé d'accès:clé secrète) → { accessToken, expiresIn }.
// Doc officielle : developer.boxtal.com (application « API v3 ») ; détails vérifiés sur des clients publics
// (le champ renvoyé est « parcelPoint » avec un P majuscule, malgré la spec).
// BOXTAL_API_BASE (facultatif) = autre adresse, ex. https://api.boxtal.build pour le bac à sable.

const BASE = (env) => (env.BOXTAL_API_BASE || 'https://api.boxtal.com').replace(/\/+$/, '');
export const boxtalConfigured = (env) => Boolean(env.BOXTAL_ACCESS_KEY && env.BOXTAL_SECRET_KEY);

export class BoxtalError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}

let cached = null; // { token, until, key } — gardé tant que le worker reste en mémoire

async function token(env) {
  if (!boxtalConfigured(env)) throw new BoxtalError('not_configured');
  const key = env.BOXTAL_ACCESS_KEY.slice(0, 6);
  if (cached && cached.key === key && cached.until > Date.now()) return cached.token;
  let res;
  try {
    res = await fetch(`${BASE(env)}/iam/account-app/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${btoa(`${env.BOXTAL_ACCESS_KEY}:${env.BOXTAL_SECRET_KEY}`)}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
  } catch { throw new BoxtalError('unreachable'); }
  if (res.status === 401 || res.status === 403) throw new BoxtalError('refused', res.status);
  if (!res.ok) throw new BoxtalError('error', res.status);
  const j = await res.json().catch(() => ({}));
  if (!j.accessToken) throw new BoxtalError('error', res.status);
  cached = { token: j.accessToken, key, until: Date.now() + Math.max(60, (j.expiresIn || 600) - 60) * 1000 };
  return cached.token;
}

async function get(env, path, query) {
  const url = new URL(BASE(env) + path);
  for (const [k, v] of Object.entries(query)) {
    if (Array.isArray(v)) v.forEach((x) => url.searchParams.append(k, x));
    else if (v != null && v !== '') url.searchParams.set(k, v);
  }
  const call = async () => fetch(url, { headers: { Authorization: `Bearer ${await token(env)}`, Accept: 'application/json' }, signal: AbortSignal.timeout(10000) });
  let res;
  try {
    res = await call();
    if (res.status === 401) { cached = null; res = await call(); } // jeton expiré
  } catch (e) { if (e instanceof BoxtalError) throw e; throw new BoxtalError('unreachable'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new BoxtalError('error', res.status, String(j?.errors?.[0]?.code || j?.code || '').slice(0, 80));
  return j;
}

// Connexion : demande un jeton (ne coûte rien, ne crée rien)
export async function checkBoxtal(env) {
  try { await token(env); return { ok: true }; } catch (e) { return { ok: false, reason: e.message, status: e.status || 0 }; }
}

const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const hhmm = (t) => String(t || '').slice(0, 5);

function cleanPoint(item) {
  const p = item?.parcelPoint || item?.parcelpoint || {};
  const l = p.location || {};
  if (!p.code) return null;
  return {
    code: String(p.code).slice(0, 40),
    name: String(p.name || '').slice(0, 80),
    address: [l.number, l.street].filter(Boolean).join(' ').slice(0, 120),
    postalCode: String(l.postalCode || '').slice(0, 12),
    city: String(l.city || '').slice(0, 60),
    country: String(l.countryIsoCode || '').slice(0, 2),
    lat: Number(l.position?.latitude) || null,
    lng: Number(l.position?.longitude) || null,
    distance: Number(item.distanceFromSearchLocation) || null, // en mètres
    hours: DAYS.map((d) => (p.openingDays?.[d] || []).map((o) => `${hhmm(o.openingTime)}–${hhmm(o.closingTime)}`).filter((x) => x.length > 1)),
  };
}

// Points relais Mondial Relay autour d'une adresse (10 au plus, du plus proche au plus loin)
export async function relayPoints(env, { country = 'FR', postalCode = '', city = '', street = '' }) {
  const q = { countryIsoCode: country, postalCode, city, street };
  let j;
  try {
    j = await get(env, '/shipping/v3.2/parcel-point-by-network', { ...q, searchNetworks: ['MONR_NETWORK'] });
  } catch (e) {
    if (['refused', 'not_configured', 'unreachable'].includes(e.message)) throw e;
    // Repli : ancienne recherche, filtrée sur Mondial Relay
    j = await get(env, '/shipping/v3.1/parcel-point', q);
    j.content = (j.content || []).filter((x) => /^MONR/.test((x.parcelPoint || x.parcelpoint || {}).network || ''));
  }
  return (j.content || []).map(cleanPoint).filter(Boolean)
    .sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9)).slice(0, 10);
}

// Message en français pour l'admin
export const boxtalReasonFr = (r) => ({
  not_configured: 'Les clés BOXTAL_ACCESS_KEY et BOXTAL_SECRET_KEY ne sont pas dans Cloudflare.',
  refused: 'Boxtal refuse les clés : vérifie qu\'elles viennent bien d\'une application « API v3 » et qu\'elles sont recopiées sans espace.',
  unreachable: 'Boxtal ne répond pas pour le moment. Réessaie dans quelques minutes.',
}[r] || 'Boxtal a renvoyé une erreur.');
