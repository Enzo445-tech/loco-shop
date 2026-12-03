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

// Points relais d'un réseau (MONR = Mondial Relay, SOGP = Relais Colis…) autour d'une adresse (10 au plus, du plus proche au plus loin)
export async function relayPoints(env, { country = 'FR', postalCode = '', city = '', street = '', op = 'MONR' }) {
  const q = { countryIsoCode: country, postalCode, city, street };
  let j;
  try {
    j = await get(env, '/shipping/v3.2/parcel-point-by-network', { ...q, searchNetworks: [`${op}_NETWORK`] });
  } catch (e) {
    if (['refused', 'not_configured', 'unreachable'].includes(e.message)) throw e;
    // Repli : ancienne recherche, filtrée sur Mondial Relay
    j = await get(env, '/shipping/v3.1/parcel-point', q);
    j.content = (j.content || []).filter((x) => String((x.parcelPoint || x.parcelpoint || {}).network || '').startsWith(op));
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

// ---------- Tarifs (cotation) ----------
// L'API v3 n'a pas encore de devis : on passe par l'API v1 (XML), qui accepte les mêmes clés en Basic.
// GET https://www.envoimoinscher.com/api/v1/cotation?colis_1.poids=0.25&colis_1.longueur=…&expediteur.code_postal=…
const V1 = (env) => (env.BOXTAL_V1_BASE || 'https://www.envoimoinscher.com/api/v1').replace(/\/+$/, '');

// Destination type de chaque pays (pour la grille de prix d'une zone)
export const REF_CITIES = {
  FR: ['75001', 'Paris'], BE: ['1000', 'Bruxelles'], LU: ['1111', 'Luxembourg'], DE: ['10115', 'Berlin'], NL: ['1011', 'Amsterdam'],
  ES: ['28001', 'Madrid'], IT: ['00118', 'Roma'], PT: ['1100-148', 'Lisboa'], AT: ['1010', 'Wien'], IE: ['D01', 'Dublin'],
  BG: ['1000', 'Sofia'], HR: ['10000', 'Zagreb'], CY: ['1010', 'Nicosia'], CZ: ['11000', 'Praha'], DK: ['1050', 'København'],
  EE: ['10111', 'Tallinn'], FI: ['00100', 'Helsinki'], GR: ['10431', 'Athina'], HU: ['1051', 'Budapest'], LV: ['1050', 'Riga'],
  LT: ['01100', 'Vilnius'], MT: ['VLT 1000', 'Valletta'], PL: ['00-001', 'Warszawa'], RO: ['010011', 'Bucuresti'], SK: ['81101', 'Bratislava'],
  SI: ['1000', 'Ljubljana'], SE: ['11120', 'Stockholm'],
  GB: ['SW1A 1AA', 'London'], CH: ['1201', 'Genève'], NO: ['0150', 'Oslo'], US: ['10001', 'New York'], CA: ['H2X 1Y4', 'Montréal'],
};
export const GRID_WEIGHTS = [250, 500, 1000, 2000, 5000];

const xmlText = (s) => s.replace(/&amp;apos;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
const pick = (s, re) => { const m = s.match(re); return m ? xmlText(m[1]) : ''; };
const workDays = (a, b) => {
  if (!a || !b) return null;
  let d = new Date(`${a}T12:00:00Z`); const end = new Date(`${b}T12:00:00Z`); let n = 0;
  while (d < end && n < 60) { d = new Date(d.getTime() + 864e5); if (d.getUTCDay() % 6) n += 1; }
  return n || 1;
};

export function parseQuote(xml) {
  if (/^\s*(<\?xml[^>]*>)?\s*<error>/.test(xml)) throw new BoxtalError('error', 0, pick(xml, /<code>(.*?)<\/code>/).slice(0, 80));
  return (xml.match(/<offer>[\s\S]*?(?=<offer>|<\/shipment>)/g) || []).map((o) => {
    o = o.replace(/<options>[\s\S]*?<\/options>|<mandatory_informations>[\s\S]*?<\/mandatory_informations>|<characteristics>[\s\S]*?<\/characteristics>/g, '');
    const op = pick(o, /<operator><code>(.*?)<\/code>/); const sv = pick(o, /<service><code>(.*?)<\/code>/);
    if (!op || !sv) return null;
    return {
      code: `${op}-${sv}`,
      operator: pick(o, /<operator><code>.*?<\/code><label>(.*?)<\/label>/),
      service: pick(o, /<service><code>.*?<\/code><label>(.*?)<\/label>/),
      ht: Math.round(parseFloat(pick(o, /<tax-exclusive>(.*?)</)) * 100) || null,
      ttc: Math.round(parseFloat(pick(o, /<tax-inclusive>(.*?)</)) * 100) || null,
      dropoff: pick(o, /<collection><type><code>(.*?)</),
      pickup: pick(o, /<delivery><type><code>(.*?)</) === 'PICKUP_POINT',
      days: workDays(pick(o, /<collection>[\s\S]*?<date>(.*?)<\/date>/), pick(o, /<delivery>[\s\S]*?<date>(.*?)<\/date>/)),
    };
  }).filter((x) => x && x.ttc && !/retour/i.test(x.service));
}

const quoteCache = new Map(); // devis gardés 6 h tant que le worker reste en mémoire

export async function quote(env, { fromPc, fromCity, to, weightG, box, timeout = 15000 }) {
  const [toPc, toCity] = REF_CITIES[to];
  const q = new URLSearchParams({
    'colis_1.poids': String(Math.max(0.01, weightG / 1000)), 'colis_1.longueur': String(box.l), 'colis_1.largeur': String(box.w), 'colis_1.hauteur': String(box.h),
    code_contenu: '30100', 'expediteur.pays': 'FR', 'expediteur.code_postal': fromPc, 'expediteur.ville': fromCity, 'expediteur.type': 'entreprise',
    'destinataire.pays': to, 'destinataire.code_postal': toPc, 'destinataire.ville': toCity, 'destinataire.type': 'particulier',
  });
  const url = `${V1(env)}/cotation?${q}`;
  const hit = quoteCache.get(url);
  if (hit && hit.until > Date.now()) return hit.offers;
  if (!boxtalConfigured(env)) throw new BoxtalError('not_configured');
  let res;
  try {
    res = await fetch(url, { headers: { Authorization: `Basic ${btoa(`${env.BOXTAL_ACCESS_KEY}:${env.BOXTAL_SECRET_KEY}`)}`, Accept: 'application/xml' }, signal: AbortSignal.timeout(timeout) });
  } catch { throw new BoxtalError('unreachable'); }
  if (res.status === 401 || res.status === 403) throw new BoxtalError('refused', res.status);
  const offers = parseQuote(await res.text());
  if (!res.ok && !offers.length) throw new BoxtalError('error', res.status);
  quoteCache.set(url, { offers, until: Date.now() + 6 * 3600e3 });
  return offers;
}

// Grille : prix de chaque offre Boxtal pour 250 g, 500 g, 1 kg, 2 kg, 5 kg vers la ville type du pays
export async function quoteGrid(env, { fromPc, fromCity, to, box }) {
  const all = await Promise.all(GRID_WEIGHTS.map((weightG) => quote(env, { fromPc, fromCity, to, weightG, box }).catch((e) => (weightG === GRID_WEIGHTS[0] ? Promise.reject(e) : []))));
  const map = new Map();
  all.forEach((offers, i) => offers.forEach((o) => {
    if (!map.has(o.code)) map.set(o.code, { code: o.code, operator: o.operator, service: o.service, pickup: o.pickup, dropoff: o.dropoff, days: o.days, prices: GRID_WEIGHTS.map(() => null) });
    map.get(o.code).prices[i] = { ht: o.ht, ttc: o.ttc };
  }));
  return [...map.values()].sort((a, b) => (a.prices[0]?.ttc ?? 1e9) - (b.prices[0]?.ttc ?? 1e9));
}

// Offre d'un transporteur dans un devis : l'offre exacte, sinon la même marque avec le même type (point relais / domicile)
export function matchOffer(offers, code, pickup) {
  const op = String(code || '').split('-')[0];
  return offers.find((o) => o.code === code) || offers.find((o) => o.code.split('-')[0] === op && o.pickup === !!pickup) || null;
}

// Prix automatique : prix Boxtal TTC, moins ce que la boutique prend à sa charge, arrondi au x,90 € au-dessus si demandé
export function autoPrice(ttc, { minus = 0, round = false } = {}) {
  let p = Math.max(0, ttc - (minus || 0));
  if (round && p > 0) { const e = Math.floor(p / 100) * 100 + 90; p = e >= p ? e : e + 100; }
  return p;
}
