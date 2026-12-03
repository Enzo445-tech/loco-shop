// Livraison : pays classés par zone, tarif par zone (prix, livraison offerte, délai affiché)

export const ZONES = [
  { id: 'fr', name: 'France métropolitaine', hint: 'Monaco compris (même tarif La Poste).' },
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

export function shippingCountries(settings) {
  return String(settings.shipping_countries || 'FR').split(',').map((c) => c.trim()).filter((c) => LIST[c]);
}

const int = (v) => { const n = parseInt(v ?? '', 10); return Number.isFinite(n) && n >= 0 ? n : null; };

// Tarifs par zone ; à défaut, l'ancien tarif unique s'applique partout
export function shippingRates(settings) {
  let saved = {};
  try { saved = JSON.parse(settings.shipping_rates || '{}') || {}; } catch { /* défaut */ }
  const oldPrice = int(settings.shipping_price_cents) ?? 0;
  const oldFree = int(settings.free_shipping_threshold_cents);
  const DAYS = { fr: '2–4 business days', eu: '3–8 business days', dom: '5–10 business days', europe: '4–10 business days', world: '7–15 business days' };
  return Object.fromEntries(ZONES.map((z) => {
    const r = saved[z.id] || {};
    return [z.id, {
      price_cents: int(r.price_cents) ?? oldPrice,
      free_cents: r.price_cents !== undefined ? int(r.free_cents) : (oldFree || null),
      days: typeof r.days === 'string' ? r.days.slice(0, 60) : DAYS[z.id],
    }];
  }));
}

// Frais de livraison pour un pays (sans pays : France, ou la première zone active)
export function shippingFor(settings, subtotalCents, country) {
  const rates = shippingRates(settings);
  const zone = zoneOf(country) || zoneOf(shippingCountries(settings)[0]) || 'fr';
  const r = rates[zone];
  if (r.free_cents && subtotalCents >= r.free_cents) return 0;
  return r.price_cents;
}

export const deliveryInfo = (settings, country) => {
  const zone = zoneOf(country);
  return zone ? { zone, days: shippingRates(settings)[zone].days, customs: zone === 'europe' || zone === 'world' || zone === 'dom' } : null;
};

// ---------- Transporteurs (réglage JSON « shipping_methods ») ----------
// { id, name, description, days, zones: ['fr','eu'…], rates: [{ max_g, price_cents }], free_cents, active }
// Le client choisit un transporteur au paiement ; le prix dépend de la tranche de poids du colis.
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const zoneIds = new Set(ZONES.map((z) => z.id));

export function cleanMethods(list) {
  return (Array.isArray(list) ? list : []).slice(0, 20).map((m, i) => ({
    id: /^[a-z0-9-]{1,30}$/.test(m?.id || '') ? m.id : `m${Date.now().toString(36)}${i}`,
    name: str(m?.name, 60),
    description: str(m?.description, 160),
    days: str(m?.days, 60),
    zones: (Array.isArray(m?.zones) ? m.zones : []).filter((z) => zoneIds.has(z)),
    rates: (Array.isArray(m?.rates) ? m.rates : []).slice(0, 30)
      .map((r) => ({ max_g: int(r?.max_g), price_cents: int(r?.price_cents) }))
      .filter((r) => r.max_g && r.price_cents !== null)
      .sort((a, b) => a.max_g - b.max_g),
    free_cents: int(m?.free_cents) || null,
    active: m?.active !== false,
  })).filter((m) => m.name);
}

export function shippingMethods(settings) {
  try { return cleanMethods(JSON.parse(settings.shipping_methods || '[]')); } catch { return []; }
}

export const packagingWeight = (settings) => int(settings.packaging_weight_g) || 0;

// Transporteurs possibles pour un pays et un poids, avec leur prix
// Sans transporteur réglé : l'ancien tarif par zone sert de « Standard shipping »
export function methodsFor(settings, country, weightG, subtotalCents, freeShipping = false) {
  const zone = zoneOf(country) || zoneOf(shippingCountries(settings)[0]) || 'fr';
  const all = shippingMethods(settings);
  if (!all.length) {
    const r = shippingRates(settings)[zone];
    const price = freeShipping || (r.free_cents && subtotalCents >= r.free_cents) ? 0 : r.price_cents;
    return [{ id: 'standard', name: 'Standard shipping', description: '', days: r.days, price_cents: price }];
  }
  const w = weightG + packagingWeight(settings);
  return all.filter((m) => m.active && m.zones.includes(zone)).map((m) => {
    const rate = m.rates.find((r) => w <= r.max_g);
    if (!rate) return null; // colis trop lourd pour ce transporteur
    const free = freeShipping || (m.free_cents && subtotalCents >= m.free_cents);
    return { id: m.id, name: m.name, description: m.description, days: m.days, price_cents: free ? 0 : rate.price_cents };
  }).filter(Boolean);
}
