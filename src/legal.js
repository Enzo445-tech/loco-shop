// Conditions de retour : UNE seule source, reprise mot pour mot dans le formulaire /returns
// et dans la page Terms and Conditions (voir seed/legal-pages.mjs pour régénérer les pages légales).

export const RETURN_WINDOW_DAYS = 14;

// Règles de la vidéo obligatoire
export const VIDEO_RULES = [
  'Show the item from every side: turn it slowly all the way around (front, back, sides, inside and label).',
  'Show the problem clearly: film it up close, in good light, and keep it in view for a few seconds.',
  'One continuous video, without cuts or filters.',
];

// Conditions de retour (texte en anglais, HTML simple : <strong>, <a>)
export const RETURN_CONDITIONS = [
  `<strong>Time limit.</strong> You have ${RETURN_WINDOW_DAYS} days from the day you receive your order to request a return or an exchange.`,
  '<strong>Request first.</strong> Every return starts with the <a href="/returns">Returns form</a>. Do not send anything before we approve your request: we will reply by email with the return address. Parcels sent without approval may be refused.',
  '<strong>Video required.</strong> Each request must include a video of the item. It must show the item from every side, turning it slowly all the way around, and show the problem clearly. A request without such a video, or with a video where the item or the problem cannot be seen, may be refused.',
  '<strong>Condition of the items.</strong> Items must be unworn, unwashed and undamaged, with the original tag attached, properly folded and sent back in their original packaging with all accessories.',
  '<strong>Return shipping costs.</strong> Return shipping is at your expense, unless the return is due to our error (defective, damaged or wrong item): in that case, LOCO Clothings covers the return costs.',
  '<strong>Refund.</strong> Once your return is received and checked, the refund is issued to your original payment method within 14 days. If you return your whole order, the original standard shipping cost is refunded too.',
  '<strong>Exchange.</strong> Exchanges depend on stock. If the item you want is no longer available, we refund you instead.',
  '<strong>Refusal.</strong> A return may be refused, or the refund reduced, if these conditions are not met (item worn, washed, damaged, missing tag, no usable video…). In that case, the item can be sent back to you at your expense. This does not affect your statutory rights.',
];

export const returnConditionsHtml = () => `<ol>${RETURN_CONDITIONS.map((c) => `<li>${c}</li>`).join('')}</ol>`;

// Motifs de refus d'un retour : [libellé dans l'admin (français), phrase envoyée au client (anglais)]
export const REJECT_REASONS = {
  late: ['Délai de 14 jours dépassé', `Your request was sent after the ${RETURN_WINDOW_DAYS}-day return period.`],
  video: ['Vidéo manquante ou inexploitable', 'The video does not show the item from every side, or does not show the problem clearly.'],
  worn: ['Article porté, lavé ou abîmé', 'The item has been worn, washed or damaged after delivery.'],
  tag: ['Étiquette ou emballage d\'origine manquant', 'The original tag or packaging is missing.'],
  no_defect: ['Aucun défaut constaté', 'We could not find the problem described on the item.'],
  other: ['Autre (seulement ton message)', ''],
};

// ---------- Date limite de retour d'une commande ----------
// Point de départ = la réception : date « Livrée » si elle est connue, sinon date d'expédition + TRANSIT_DAYS
// (temps d'acheminement maximum). Pas encore expédiée : pas de limite.
// Prolongation des fêtes (Réglages → Paramètres) : commandes passées entre « from » et « ordersUntil » retournables
// jusqu'au « until » (ou plus tard si le délai normal finit après).
export const TRANSIT_DAYS = 7;
const parisDay = (d) => d.toLocaleDateString('en-CA', { timeZone: 'Europe/Paris' }); // AAAA-MM-JJ
const utc = (s) => (s ? new Date(String(s).replace(' ', 'T') + (String(s).endsWith('Z') ? '' : 'Z')) : null);
const addDays = (day, n) => { const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
export const HOLIDAY_PAGE = 'holiday-season-2026';

// Prolongation des fêtes : commandes passées du « from » au « ordersUntil » (inclus) retournables jusqu'au « until »
export const returnExtension = (s = {}) => {
  const from = isDay(s.return_ext_from) ? s.return_ext_from : '2026-11-30';
  const until = isDay(s.return_ext_until) ? s.return_ext_until : '2027-01-08';
  let ordersUntil = isDay(s.return_ext_orders_until) ? s.return_ext_orders_until : '2026-12-31';
  if (ordersUntil < from) ordersUntil = from;
  if (ordersUntil > until) ordersUntil = until;
  return {
    on: (s.return_ext_on ?? '1') === '1',
    from, ordersUntil, until,
    page: /^[a-z0-9-]{1,80}$/.test(s.return_ext_page || '') ? s.return_ext_page : HOLIDAY_PAGE,
  };
};

// La page « Holiday Returns » (et ses liens) n'existe pour les visiteurs que si la prolongation est activée
// et que le dernier jour de retour n'est pas passé
export const holidayActive = (s, now = new Date()) => { const e = returnExtension(s); return e.on && parisDay(now) <= e.until; };
export const holidayHref = (s) => `/page/${returnExtension(s).page}`;
export const isHolidayLink = (href, s) => String(href || '').split(/[?#]/)[0].replace(/\/$/, '') === holidayHref(s);

// Dates automatiques dans les textes : {{holiday_from}}, {{holiday_orders_until}}, {{holiday_until}}
export const usDate = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const HOLIDAY_TOKENS = { holiday_from: 'from', holiday_orders_until: 'ordersUntil', holiday_until: 'until' };
export function fillHolidayDates(text, s) {
  if (!text || !text.includes('{{')) return text;
  const e = returnExtension(s);
  return text.replace(/\{\{\s*(holiday_from|holiday_orders_until|holiday_until)\s*\}\}/g, (_, k) => usDate(e[HOLIDAY_TOKENS[k]]));
}

// Mention TVA automatique dans les textes : {{vat_prices}} suit le réglage Paramètres → TVA (vat_mode)
export const VAT_SENTENCES = {
  vat: 'Prices are shown in euros (€) and include VAT at the French rate in force.',
  franchise: 'Prices are shown in euros (€). VAT is not applicable (article 293 B of the French General Tax Code): the price shown is the final price you pay.',
};
export const fillVat = (text, s) => (text && text.includes('{{') ? text.replace(/\{\{\s*vat_prices\s*\}\}/g, VAT_SENTENCES[s?.vat_mode === 'franchise' ? 'franchise' : 'vat']) : text);

// → { deadline: 'AAAA-MM-JJ' | null, basis: 'delivered' | 'shipped' | 'pending', since: 'AAAA-MM-JJ' | null, extended, expired }
export function returnDeadline(order, settings, now = new Date()) {
  const delivered = utc(order.delivered_at);
  const shipped = utc(order.shipped_at);
  let basis = 'pending', since = null, deadline = null;
  if (delivered) { basis = 'delivered'; since = parisDay(delivered); deadline = addDays(since, RETURN_WINDOW_DAYS); }
  else if (shipped) { basis = 'shipped'; since = parisDay(shipped); deadline = addDays(since, TRANSIT_DAYS + RETURN_WINDOW_DAYS); }
  let extended = false;
  const ext = returnExtension(settings);
  const placed = utc(order.created_at);
  const placedDay = placed ? parisDay(placed) : null;
  // Commande passée pendant la période : le plus long des deux délais (le délai normal peut finir après le « until »)
  const eligible = Boolean(ext.on && placedDay && placedDay >= ext.from && placedDay <= ext.ordersUntil);
  if (deadline && eligible && ext.until > deadline) { deadline = ext.until; extended = true; }
  return { deadline, basis, since, extended, eligible, expired: Boolean(deadline) && parisDay(now) > deadline };
}

export const longDate = (day) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
