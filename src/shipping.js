// Livraison, façon Shopify : des zones (un nom + des pays), chacune avec un petit tableau de tarifs

import { autoPrice, matchOffer, quote, sendcloudConfigured, serviceCode } from './sendcloud.js';

// Régions « types » : servent à ranger les pays dans la fenêtre de choix et à créer les zones de départ
export const ZONES = [
  { id: 'fr', name: 'France métropolitaine', hint: 'Monaco compris.' },
  { id: 'eu', name: 'Union européenne', hint: 'Pas de douane ni de frais d\'import pour le client.' },
  { id: 'dom', name: 'Outre-mer (DOM-TOM)', hint: 'Des frais de douane locaux (octroi de mer) peuvent s\'appliquer.' },
  { id: 'europe', name: 'Europe hors UE', hint: 'Royaume-Uni, Suisse… Le client peut avoir des droits de douane à payer.' },
  { id: 'world', name: 'Reste du monde', hint: 'Le client peut avoir des droits de douane à payer.' },
];

// code pays → [nom anglais (affiché au client), zone]
const LIST = {
  FR: ['France', 'fr'], MC: ['Monaco', 'fr'],
  AT: ['Austria', 'eu'], BE: ['Belgium', 'eu'], BG: ['Bulgaria', 'eu'], HR: ['Croatia', 'eu'], CY: ['Cyprus', 'eu'],
  CZ: ['Czech Republic', 'eu'], DK: ['Denmark', 'eu'], EE: ['Estonia', 'eu'], FI: ['Finland', 'eu'], DE: ['Germany', 'eu'],
  GR: ['Greece', 'eu'], HU: ['Hungary', 'eu'], IE: ['Ireland', 'eu'], IT: ['Italy', 'eu'], LV: ['Latvia', 'eu'],
  LT: ['Lithuania', 'eu'], LU: ['Luxembourg', 'eu'], MT: ['Malta', 'eu'], NL: ['Netherlands', 'eu'], PL: ['Poland', 'eu'],
  PT: ['Portugal', 'eu'], RO: ['Romania', 'eu'], SK: ['Slovakia', 'eu'], SI: ['Slovenia', 'eu'], ES: ['Spain', 'eu'], SE: ['Sweden', 'eu'],
  GP: ['Guadeloupe', 'dom'], MQ: ['Martinique', 'dom'], GF: ['French Guiana', 'dom'], RE: ['Réunion', 'dom'], YT: ['Mayotte', 'dom'],
  PM: ['Saint Pierre and Miquelon', 'dom'], BL: ['Saint Barthélemy', 'dom'], MF: ['Saint Martin', 'dom'],
  NC: ['New Caledonia', 'dom'], PF: ['French Polynesia', 'dom'], WF: ['Wallis and Futuna', 'dom'],
  GB: ['United Kingdom', 'europe'], CH: ['Switzerland', 'europe'], NO: ['Norway', 'europe'], IS: ['Iceland', 'europe'],
  LI: ['Liechtenstein', 'europe'], AD: ['Andorra', 'europe'], SM: ['San Marino', 'europe'], RS: ['Serbia', 'europe'],
  BA: ['Bosnia and Herzegovina', 'europe'], ME: ['Montenegro', 'europe'], AL: ['Albania', 'europe'], MK: ['North Macedonia', 'europe'],
  MD: ['Moldova', 'europe'], UA: ['Ukraine', 'europe'], TR: ['Turkey', 'europe'],
  US: ['United States', 'world'], CA: ['Canada', 'world'], MX: ['Mexico', 'world'], BR: ['Brazil', 'world'],
  AU: ['Australia', 'world'], NZ: ['New Zealand', 'world'], JP: ['Japan', 'world'], KR: ['South Korea', 'world'],
  CN: ['China', 'world'], HK: ['Hong Kong', 'world'], SG: ['Singapore', 'world'], TH: ['Thailand', 'world'], IN: ['India', 'world'],
  AE: ['United Arab Emirates', 'world'], SA: ['Saudi Arabia', 'world'], QA: ['Qatar', 'world'], IL: ['Israel', 'world'],
  MA: ['Morocco', 'world'], DZ: ['Algeria', 'world'], TN: ['Tunisia', 'world'], SN: ['Senegal', 'world'], CI: ["Côte d'Ivoire", 'world'],
  ZA: ['South Africa', 'world'],
};

export const COUNTRIES = Object.fromEntries(Object.entries(LIST).map(([k, v]) => [k, v[0]]));
export const zoneOf = (code) => LIST[code]?.[1] || null;
export const countriesOfZone = (zone) => Object.keys(LIST).filter((k) => LIST[k][1] === zone)
  .sort((a, b) => (a === 'FR' ? -1 : b === 'FR' ? 1 : LIST[a][0].localeCompare(LIST[b][0])));

export const regionOf = (code) => LIST[code]?.[1] || null;

// ---------- Profil de livraison (réglage JSON « shipping_profile ») ----------
// {
//   packaging_g: 0,                         poids de l'emballage, ajouté au poids des articles
//   zones: [{ id, name, countries: ['FR','MC'], free_over_cents: null,
//             rates: [{ id, name, days, min_g, max_g, price_cents, carrier, carrier_label, pickup }] }],
//   from_postal, from_city                  (ancien, inutilisé)
//   box: { l, w, h }                        taille de l'emballage en cm (étiquettes)
//   service: ''                             service d'expédition connecté (aucun pour l'instant)
// }
// Un tarif sans poids (min_g et max_g vides) vaut pour tous les colis.
// Plusieurs lignes au même nom = le même choix pour le client, à des poids différents
// (ex. « Colissimo » 0–250 g 4,90 €, « Colissimo » 251–500 g 6,90 €).
//
// Préparé pour un service d'expédition (Sendcloud, Colissimo…) : le jour où on en relie un,
// `service` dira lequel, et ses prix pourront s'ajouter à ceux du tableau dans methodsFor()
// (même format de sortie). Le tableau restera la solution de secours si le service ne répond pas.
export const SHIPPING_SERVICES = [
  { id: 'boxtal', name: 'Boxtal' },
  { id: 'sendcloud', name: 'Sendcloud' },
  { id: 'colissimo', name: 'Colissimo' },
];

const int = (v) => { if (v === '' || v == null) return null; const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : null; };
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const uid = (p, i) => `${p}${Date.now().toString(36)}${i}`;
export const DEFAULT_RATE_NAME = 'Standard shipping';
const DAYS = { fr: '2–4 business days', eu: '3–8 business days', dom: '5–10 business days', europe: '4–10 business days', world: '7–15 business days' };

export function cleanProfile(p) {
  const used = new Set();
  const zones = (Array.isArray(p?.zones) ? p.zones : []).slice(0, 30).map((z, i) => ({
    id: /^[a-z0-9-]{1,30}$/.test(z?.id || '') ? z.id : uid('z', i),
    name: str(z?.name, 60) || 'Zone',
    countries: (Array.isArray(z?.countries) ? z.countries : []).filter((c) => LIST[c] && !used.has(c) && used.add(c)),
    free_over_cents: int(z?.free_over_cents) || null,
    rates: (Array.isArray(z?.rates) ? z.rates : []).slice(0, 40).map((r, j) => {
      let min = int(r?.min_g); let max = int(r?.max_g);
      if (min !== null && max !== null && min > max) [min, max] = [max, min];
      return {
        id: /^[a-z0-9-]{1,30}$/.test(r?.id || '') ? r.id : uid('r', `${i}${j}`),
        name: str(r?.name, 60) || DEFAULT_RATE_NAME,
        days: str(r?.days, 60),
        description: str(r?.description, 160),
        min_g: min || null,
        max_g: max,
        price_cents: int(r?.price_cents),
        carrier: serviceCode(r?.carrier), // service Sendcloud, ex. MR-relay (anciens codes Boxtal convertis)
        carrier_label: str(r?.carrier_label, 80),
        pickup: r?.pickup === true,
        // Pays de la zone que ce transporteur dessert ([] = tous)
        countries: (Array.isArray(r?.countries) ? r.countries : []).filter((c) => LIST[c]).slice(0, 300),
        // Prix automatique (tarif Sendcloud au paiement, sans prix de secours) ; price_cents vaut alors 0 et ne sert pas
        auto: r?.auto === true && Boolean(serviceCode(r?.carrier)),
        auto_minus_cents: Math.min(100000, int(r?.auto_minus_cents) || 0),
        auto_round: r?.auto_round === true,
      };
    }).filter((r) => r.price_cents !== null),
  }));
  const cm = (v, d) => Math.min(150, Math.max(1, int(v) || d));
  return {
    packaging_g: Math.min(5000, int(p?.packaging_g) || 0),
    box: { l: cm(p?.box?.l, 25), w: cm(p?.box?.w, 18), h: cm(p?.box?.h, 3) },
    from_postal: str(p?.from_postal, 10).replace(/[^0-9A-Za-z -]/g, ''),
    from_city: str(p?.from_city, 60),
    zones,
    service: SHIPPING_SERVICES.some((x) => x.id === p?.service) ? p.service : '',
  };
}

// Anciens réglages (prix par zone, pays cochés, transporteurs) → profil, tant qu'il n'a pas été enregistré
function legacyProfile(settings) {
  const on = new Set(String(settings.shipping_countries || 'FR').split(',').map((c) => c.trim()));
  let old = {};
  try { old = JSON.parse(settings.shipping_rates || '{}') || {}; } catch { /* rien */ }
  let methods = [];
  try { methods = JSON.parse(settings.shipping_methods || '[]') || []; } catch { /* rien */ }
  const oldPrice = int(settings.shipping_price_cents) ?? 0;
  const zones = ZONES.map((z) => {
    const countries = countriesOfZone(z.id).filter((c) => on.has(c));
    const r = old[z.id] || {};
    let rates = methods.filter((m) => m?.active !== false && (m?.zones || []).includes(z.id)).flatMap((m) => {
      let prev = 0;
      return (m.rates || []).map((t) => { const row = { name: m.name, days: m.days, min_g: prev ? prev + 1 : null, max_g: t.max_g, price_cents: t.price_cents }; prev = t.max_g; return row; });
    });
    if (!rates.length) rates = [{ name: DEFAULT_RATE_NAME, days: typeof r.days === 'string' ? r.days : DAYS[z.id], min_g: null, max_g: null, price_cents: int(r.price_cents) ?? oldPrice }];
    const free = r.price_cents !== undefined ? int(r.free_cents) : int(settings.free_shipping_threshold_cents);
    return { id: z.id, name: z.name, countries, free_over_cents: free, rates };
  }).filter((z) => z.countries.length);
  return cleanProfile({ packaging_g: settings.packaging_weight_g, zones });
}

export function shippingProfile(settings) {
  if (settings.shipping_profile) {
    try { return cleanProfile(JSON.parse(settings.shipping_profile)); } catch { /* repli sur les anciens réglages */ }
  }
  return legacyProfile(settings);
}

const zoneFor = (profile, country) => profile.zones.find((z) => z.countries.includes(country)) || null;

// Pays proposés au client = tous les pays des zones (France d'abord, puis ordre alphabétique)
const serves = (r, country) => !r.countries.length || r.countries.includes(country);
export function shippingCountries(settings) {
  return shippingProfile(settings).zones.flatMap((z) => z.countries.filter((c) => z.rates.some((r) => serves(r, c))))
    .sort((a, b) => (a === 'FR' ? -1 : b === 'FR' ? 1 : LIST[a][0].localeCompare(LIST[b][0])));
}

export const packagingWeight = (settings) => shippingProfile(settings).packaging_g;
const fits = (r, w) => (r.min_g === null || w >= r.min_g) && (r.max_g === null || w <= r.max_g);
const optionId = (name) => name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'standard';

// Choix proposés au client pour un pays et un poids d'articles (l'emballage est ajouté ici), du moins cher au plus cher
// [] = rien ne convient (pays hors zones, ou colis trop lourd pour tous les tarifs)
// Avec env : les transporteurs en prix automatique demandent leur prix à Sendcloud (sans réponse : non proposés)
// Ligne de tarif derrière un choix du client (id = nom en minuscules), pour un pays
export function rateFor(settings, country, methodId) {
  const zone = zoneFor(shippingProfile(settings), country);
  return zone?.rates.find((r) => serves(r, country) && optionId(r.name) === methodId) || null;
}

export async function methodsFor(settings, country, weightG, subtotalCents, freeShipping = false, env = null) {
  const profile = shippingProfile(settings);
  const zone = zoneFor(profile, country) || (country ? null : profile.zones[0]);
  if (!zone) return [];
  const w = (weightG || 0) + profile.packaging_g;
  const free = freeShipping || (zone.free_over_cents && subtotalCents >= zone.free_over_cents);
  const seen = new Set();
  const picked = zone.rates.filter((r) => serves(r, country) && (r.auto || fits(r, w))).filter((r) => {
    const id = optionId(r.name);
    if (seen.has(id)) return false;
    seen.add(id); return true;
  });
  const out = await Promise.all(picked.map(async (r) => {
    let price = r.price_cents;
    if (r.auto) {
      const live = await livePrice(settings, profile, r, country || 'FR', w, env);
      if (live === null) return null; // pas de prix Sendcloud (offre absente ou Sendcloud injoignable) : transporteur non proposé
      price = live;
    }
    return { id: optionId(r.name), name: r.name, description: r.description, days: r.days, price_cents: free ? 0 : price, carrier: r.carrier, pickup: r.pickup };
  }));
  const list = out.filter(Boolean).sort((a, b) => a.price_cents - b.price_cents);
  if (testShippingOn(settings)) list.push(TEST_METHOD);
  return list;
}

// Livraison de test : proposée seulement tant que le mode test est actif (paiements SumUp de test).
// Elle disparaît d'elle-même avec « Supprimer le mode test » (payment_test_mode passe à 0).
// Pas de transporteur : aucune étiquette, la commande s'expédie à la main (« Marquer expédiée »).
export const TEST_METHOD_ID = 'test-delivery-no-label';
const TEST_METHOD = { id: TEST_METHOD_ID, name: 'Test delivery (no label)', description: 'Test mode only. No parcel is sent.', days: '', price_cents: 0, carrier: '', pickup: false };
export const testShippingOn = (settings) => settings?.payment_test_mode === '1' && !settings?.test_mode_removed;

// Prix Sendcloud en direct : nombre (centimes), ou null (offre absente, Sendcloud injoignable ou non réglé)
async function livePrice(settings, profile, r, country, weightG, env) {
  if (!env || !sendcloudConfigured(env)) return null;
  try {
    const offers = await quote(env, { to: country, weightG: Math.max(50, Math.ceil(weightG / 50) * 50), timeout: 6000 });
    const o = matchOffer(offers, r.carrier, r.pickup);
    return o ? autoPrice(o.ttc, { minus: r.auto_minus_cents, round: r.auto_round }) : null;
  } catch { return null; }
}

export const deliveryInfo = (settings, country) => {
  const zone = zoneFor(shippingProfile(settings), country);
  if (!zone) return null;
  const region = regionOf(country);
  return { zone: zone.id, days: zone.rates[0]?.days || '', customs: region === 'europe' || region === 'world' || region === 'dom' };
};

// Point relais d'une commande (objet { code, name, address, postalCode, city, country } ou null)
export function pickupOf(order) {
  if (!order?.pickup_point) return null;
  try { const p = JSON.parse(order.pickup_point); return p?.code ? p : null; } catch { return null; }
}
