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
