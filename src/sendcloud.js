// Sendcloud : prix des transporteurs, points relais et étiquettes
// Clés : Secrets Cloudflare SENDCLOUD_PUBLIC_KEY et SENDCLOUD_SECRET_KEY (jamais affichées), en Basic.
// API v2 : https://panel.sendcloud.sc/api/v2 ; points relais : https://servicepoints.sendcloud.sc/api/v2
// SENDCLOUD_API_BASE / SENDCLOUD_SP_BASE (facultatifs) = autre adresse (faux Sendcloud local pour les tests).
//
// Les tarifs Sendcloud sont découpés par tranche de poids (« Mondial Relay Point Relais 0-0.25kg »…).
// Une « famille » = le nom sans la tranche ; un service de la boutique (MR-relay, COL-home…) = une ou
// plusieurs familles, dans l'ordre (ex. France puis international). Prix Sendcloud = hors taxes.

const API = (env) => (env.SENDCLOUD_API_BASE || 'https://panel.sendcloud.sc/api/v2').replace(/\/+$/, '');
const SP = (env) => (env.SENDCLOUD_SP_BASE || 'https://servicepoints.sendcloud.sc/api/v2').replace(/\/+$/, '');
export const sendcloudConfigured = (env) => Boolean(env.SENDCLOUD_PUBLIC_KEY && env.SENDCLOUD_SECRET_KEY);
const auth = (env) => `Basic ${btoa(`${env.SENDCLOUD_PUBLIC_KEY}:${env.SENDCLOUD_SECRET_KEY}`)}`;
const VAT = 1.2; // Sendcloud facture la TVA française en plus de ses prix

export class SendcloudError extends Error {
  constructor(message, status = 0, code = '') { super(message); this.status = status; this.code = code; }
}

async function call(env, method, url, { body, timeout = 15000, accept = 'application/json', raw = false } = {}) {
  if (!sendcloudConfigured(env)) throw new SendcloudError('not_configured');
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: auth(env), Accept: accept, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  } catch { throw new SendcloudError('unreachable'); }
  if (res.status === 401 || res.status === 403) throw new SendcloudError('refused', res.status);
  if (raw && res.ok) return res;
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    // { error: { code, message, request } } ou { parcel: { champ: ['message'] } }…
    const e = j?.error;
    const detail = e ? [e.code, e.message].filter(Boolean).join(' ') : Object.entries(j || {}).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(' ; ');
    throw new SendcloudError('error', res.status, String(detail || '').slice(0, 400));
  }
  return j;
}

// Message en français pour l'admin
export const sendcloudReasonFr = (r) => ({
  not_configured: 'Les clés SENDCLOUD_PUBLIC_KEY et SENDCLOUD_SECRET_KEY ne sont pas dans Cloudflare.',
  refused: 'Sendcloud refuse les clés : vérifie qu\'elles viennent bien de l\'intégration « Sendcloud API » et qu\'elles sont recopiées sans espace.',
  unreachable: 'Sendcloud ne répond pas pour le moment. Réessaie dans quelques minutes.',
}[r] || 'Sendcloud a renvoyé une erreur.');

// ---------- Services proposés par la boutique ----------
export const SERVICES = {
  'MR-relay': { brand: 'Mondial Relay', service: 'Point relais', pickup: true, sp: { carrier: 'mondial_relay', types: ['servicepoint', 'locker'] }, fams: ['Mondial Relay Point Relais', 'Mondial Relay Point Relais International'] },
  'MR-locker': { brand: 'Mondial Relay', service: 'Locker', pickup: true, sp: { carrier: 'mondial_relay', types: ['locker'] }, fams: ['Mondial Relay Locker Delivery'] },
  'MR-home': { brand: 'Mondial Relay', service: 'Domicile', pickup: false, fams: ['Mondial Relay Home Domestic', 'Mondial Relay Home International'] },
  'COL-home': { brand: 'Colissimo', service: 'Domicile', pickup: false, fams: ['Colissimo Home', 'Colissimo Domicile International sans Signature', 'Colissimo Domicile International avec Signature', 'Colissimo Home Overseas'] },
  'COL-sign': { brand: 'Colissimo', service: 'Domicile avec signature', pickup: false, fams: ['Colissimo Home Signature', 'Colissimo Domicile International avec Signature', 'Colissimo Home Overseas Signature'] },
};
// Anciens codes Boxtal (profils enregistrés avant Sendcloud)
const LEGACY = { 'MONR-CpourToi': 'MR-relay', 'MONR-DomicileFrance': 'MR-home', 'POFR-ColissimoAccess': 'COL-home', 'POFR-ColissimoExpert': 'COL-sign' };
export function serviceCode(code) {
  const c = String(code || '');
  if (SERVICES[c]) return c;
  if (LEGACY[c]) return LEGACY[c];
  return '';
}
export const opOf = (code) => String(code || '').split('-')[0]; // MR, COL

const famOf = (name) => String(name || '').replace(/^\(\s*nouvelle\s*\)\s*/i, '').replace(/\s+\d+(?:[.,]\d+)?\s*-\s*\d+(?:[.,]\d+)?\s*kg\s*$/i, '').trim();

// Liste des tarifs du compte (gardée 6 h tant que le worker reste en mémoire)
let methodsCache = null;
export async function shippingMethods(env, { timeout = 15000 } = {}) {
  const key = String(env.SENDCLOUD_PUBLIC_KEY || '').slice(0, 8);
  if (methodsCache && methodsCache.key === key && methodsCache.until > Date.now()) return methodsCache.list;
  const j = await call(env, 'GET', `${API(env)}/shipping_methods`, { timeout });
  const list = (j.shipping_methods || []).map((m) => ({
    id: m.id,
    name: String(m.name || ''),
    fam: famOf(m.name),
    carrier: m.carrier,
    min: parseFloat(m.min_weight) || 0,
    max: parseFloat(m.max_weight) || 0,
    pickup: m.service_point_input === 'required',
    prices: Object.fromEntries((m.countries || []).filter((c) => c.iso_2 && c.price != null).map((c) => [c.iso_2, Math.round(Number(c.price) * 100)])),
  })).filter((m) => m.fam && m.max > 0);
  methodsCache = { key, list, until: Date.now() + 6 * 3600e3 };
  return list;
}

// Tarif Sendcloud d'un service pour un pays et un poids : { id, name, ht } ou null
export function pickMethod(list, code, country, weightG) {
  const s = SERVICES[serviceCode(code)];
  if (!s) return null;
  const kg = Math.max(20, weightG || 0) / 1000;
  for (const fam of s.fams) {
    const m = list.find((x) => x.fam === fam && x.prices[country] != null && kg >= x.min && kg < x.max);
    if (m) return { id: m.id, name: m.name, ht: m.prices[country] };
  }
  return null;
}

export const GRID_WEIGHTS = [250, 500, 1000, 2000, 5000];

// Offres vers un pays pour un poids (même forme qu'avant : { code, operator, service, ht, ttc, pickup })
export async function quote(env, { to, weightG, timeout }) {
  const list = await shippingMethods(env, { timeout });
  return Object.entries(SERVICES).map(([code, s]) => {
    const m = pickMethod(list, code, to, weightG);
    return m ? { code, operator: s.brand, service: s.service, ht: m.ht, ttc: Math.round(m.ht * VAT), pickup: s.pickup, methodId: m.id } : null;
  }).filter(Boolean);
}

// Grille : prix de chaque service pour 250 g, 500 g, 1 kg, 2 kg, 5 kg vers un pays
export async function quoteGrid(env, { to }) {
  const list = await shippingMethods(env);
  return Object.entries(SERVICES).map(([code, s]) => ({
    code, operator: s.brand, service: s.service, pickup: s.pickup,
    prices: GRID_WEIGHTS.map((w) => { const m = pickMethod(list, code, to, w); return m ? { ht: m.ht, ttc: Math.round(m.ht * VAT) } : null; }),
  })).filter((o) => o.prices.some(Boolean)).sort((a, b) => (a.prices[0]?.ttc ?? 1e9) - (b.prices[0]?.ttc ?? 1e9));
}

// Offre d'un transporteur : l'offre exacte, sinon la même marque avec le même type (point relais / domicile)
export function matchOffer(offers, code, pickup) {
  const c = serviceCode(code) || code;
  return offers.find((o) => o.code === c) || offers.find((o) => opOf(o.code) === opOf(c) && o.pickup === !!pickup) || null;
}

// Prix automatique : prix TTC, moins ce que la boutique prend à sa charge, arrondi au x,90 € au-dessus si demandé
export function autoPrice(ttc, { minus = 0, round = false } = {}) {
  let p = Math.max(0, ttc - (minus || 0));
  if (round && p > 0) { const e = Math.floor(p / 100) * 100 + 90; p = e >= p ? e : e + 100; }
  return p;
}

// ---------- Points relais ----------
const hours = (v) => (Array.isArray(v) ? v : []).map((x) => String(x).replace(/\s*-\s*/, '–')).filter((x) => x.length > 2);
function cleanPoint(p) {
  if (!p?.id || !p.code) return null;
  return {
    id: String(p.id).slice(0, 20),
    code: String(p.code).slice(0, 40),
    name: String(p.name || '').replace(/''/g, "'").slice(0, 80),
    address: [p.house_number, String(p.street || '').replace(/''/g, "'")].filter(Boolean).join(' ').slice(0, 120),
    postalCode: String(p.postal_code || '').slice(0, 12),
    city: String(p.city || '').slice(0, 60),
    country: String(p.country || '').slice(0, 2),
    lat: Number(p.latitude) || null,
    lng: Number(p.longitude) || null,
    distance: Number(p.distance) || null, // en mètres
    locker: p.general_shop_type === 'locker', // casier (consigne automatique)
    hours: [0, 1, 2, 3, 4, 5, 6].map((d) => hours(p.formatted_opening_times?.[d] ?? p.formatted_opening_times?.[String(d)])), // lundi → dimanche
  };
}

// Points relais d'un service autour d'une adresse (10 au plus, du plus proche au plus loin)
export async function relayPoints(env, { country = 'FR', postalCode = '', city = '', street = '', code = 'MR-relay' }) {
  const s = SERVICES[serviceCode(code)] || SERVICES['MR-relay'];
  const q = new URLSearchParams({ country, address: [street, postalCode, city].filter(Boolean).join(' '), carrier: s.sp?.carrier || 'mondial_relay', radius: '15000' });
  const j = await call(env, 'GET', `${SP(env)}/service-points?${q}`, { timeout: 10000 });
  return (Array.isArray(j) ? j : [])
    .filter((p) => p.is_active !== false && (!s.sp?.types || s.sp.types.includes(p.general_shop_type || 'servicepoint')))
    .map(cleanPoint).filter(Boolean)
    .sort((a, b) => (a.distance ?? 1e9) - (b.distance ?? 1e9)).slice(0, 10);
}

// ---------- Étiquettes (colis) ----------
// Téléphone au format international (+33612345678) à partir de ce que le client a tapé
const DIAL = { FR: '33', BE: '32', LU: '352', DE: '49', NL: '31', ES: '34', IT: '39', PT: '351', AT: '43', IE: '353', BG: '359', HR: '385', CY: '357', CZ: '420', DK: '45', EE: '372', FI: '358', GR: '30', HU: '36', LV: '371', LT: '370', MT: '356', PL: '48', RO: '40', SK: '421', SI: '386', SE: '46', GB: '44', CH: '41', NO: '47', MC: '377' };
export function intlPhone(raw, country = 'FR') {
  let p = String(raw || '').replace(/[^\d+]/g, '');
  if (!p) return '';
  if (p.startsWith('00')) p = `+${p.slice(2)}`;
  if (!p.startsWith('+')) p = `+${DIAL[country] || '33'}${p.replace(/^0/, '')}`;
  return /^\+\d{8,15}$/.test(p) ? p : '';
}

// Adresses d'expédition enregistrées dans Sendcloud
export async function senderAddresses(env) {
  const j = await call(env, 'GET', `${API(env)}/user/addresses/sender`);
  return (j.sender_addresses || []).map((a) => ({ id: a.id, label: [a.company_name || a.contact_name, `${a.postal_code} ${a.city}`].filter(Boolean).join(', ') }));
}

const parcelOut = (p) => ({
  id: String(p.id),
  status: p.status?.message || '',
  tracking: p.tracking_number || '',
  trackingUrl: /^https:\/\//.test(p.tracking_url || '') ? p.tracking_url : '',
  carrier: p.carrier?.code || '',
});

// Crée le colis et achète l'étiquette (payant) → { id, tracking, trackingUrl, status }
export async function createParcel(env, parcel) {
  const j = await call(env, 'POST', `${API(env)}/parcels`, { body: { parcel: { ...parcel, request_label: true } }, timeout: 30000 });
  if (!j.parcel?.id) throw new SendcloudError('error', 0, 'no_id');
  return parcelOut(j.parcel);
}
export async function getParcel(env, id) {
  const j = await call(env, 'GET', `${API(env)}/parcels/${encodeURIComponent(id)}`);
  return parcelOut(j.parcel || {});
}
// Étiquette PDF (A4 : normal_printer, 10×15 : label_printer)
export async function labelPdf(env, id, format = 'a4') {
  const path = format === 'a6' ? `labels/label_printer/${encodeURIComponent(id)}` : `labels/normal_printer/${encodeURIComponent(id)}?start_from=0`;
  return call(env, 'GET', `${API(env)}/${path}`, { accept: 'application/pdf', raw: true, timeout: 20000 });
}
// Annule l'étiquette (remboursée par Sendcloud si le colis n'a pas encore été pris en charge)
export const cancelParcel = (env, id) => call(env, 'POST', `${API(env)}/parcels/${encodeURIComponent(id)}/cancel`);
