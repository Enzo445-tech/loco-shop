// E-mails automatiques : modèles modifiables (menu Notifications), mise en page, envoi par Brevo.
// Sans la clé BREVO_API_KEY (Secret Cloudflare), rien ne part : l'e-mail est noté « pas encore connecté »
// dans l'historique, ce qui permet de vérifier que tout se déclenche au bon moment.
import { weeklyVars } from './weekly.js';
import { pushAll, pushFromEmail } from './push.js';
import { getSettings } from './db.js';
import { orderNumber } from './orders.js';
import { COUNTRIES, pickupOf } from './shipping.js';
import { REJECT_REASONS } from './legal.js';
import { syncInvoices } from './invoices.js';

const BREVO = 'https://api.brevo.com/v3/smtp/email';
export const isEmailConfigured = (env) => Boolean(env.BREVO_API_KEY);

// ---------- Informations insérables dans les modèles ----------
// [code, libellé affiché dans l'admin]
export const VARS = {
  first_name: 'Prénom du client',
  last_name: 'Nom du client',
  order_number: 'N° de commande',
  order_total: 'Total de la commande',
  order_date: 'Date de la commande',
  items: 'Liste des articles',
  shipping_address: 'Adresse de livraison',
  shipping_method: 'Mode de livraison',
  tracking_number: 'N° de suivi',
  refund_amount: 'Montant remboursé',
  return_number: 'N° de retour',
  return_address: 'Adresse de retour',
  return_type: 'Type de retour',
  reject_reason: 'Motif du refus',
  reject_note: 'Ton message (refus)',
  shop_name: 'Nom de la boutique',
  shop_url: 'Adresse du site',
  contact_url: 'Lien du formulaire de contact',
  customer_email: 'E-mail du client',
  payment: 'Moyen de paiement',
  message_name: 'Nom (message)',
  message_email: 'E-mail (message)',
  message_subject: 'Sujet (message)',
  message_body: 'Texte du message',
  week_range: 'Semaine (rapport)',
  week_sales: 'Ventes de la semaine',
  week_orders: 'Commandes de la semaine',
  drop_name: 'Nom du drop',
  welcome_code: 'Code de bienvenue',
  welcome_offer: 'Réduction (ex. 10% off)',
  welcome_expires: 'Date de fin du code',
  gift_amount: 'Montant de la carte cadeau',
  gift_from: 'De (acheteur de la carte)',
  gift_to: 'Pour (destinataire de la carte)',
  gift_to_email: 'E-mail du destinataire',
  gift_send_date: 'Date d\'envoi de la carte',
  gift_expires: 'Fin de validité de la carte',
};

const P = (...lines) => lines.map((l) => `<p>${l}</p>`).join('');

// ---------- Modèles par défaut ----------
// group : client (en anglais, pour les clients) ou admin (en français, pour toi)
// button : lien du bouton (order, tracking, admin_order, admin_returns, admin_messages, admin_stock)
export const TEMPLATES = {
  order_confirmed: {
    group: 'client', label: 'Confirmation de commande', icon: 'check',
    when: 'Dès que le paiement est validé (et pour une commande manuelle, si tu le choisis).',
    vars: ['first_name', 'last_name', 'order_number', 'order_total', 'order_date', 'items', 'shipping_address', 'shipping_method', 'shop_name'],
    button: 'order',
    d: {
      subject: 'Order {{order_number}} confirmed',
      heading: 'Thank you, {{first_name}}!',
      body: P('We have received your order <strong>{{order_number}}</strong> and we are getting it ready with care.', '{{items}}',
        'It will be shipped to:<br>{{shipping_address}}', 'You will receive another email as soon as your parcel is on its way.'),
      button_label: 'View my order',
    },
  },
  order_preparing: {
    group: 'client', label: 'Commande en préparation', icon: 'products',
    when: 'Quand tu passes la commande « En préparation ».',
    vars: ['first_name', 'order_number', 'items', 'shop_name'],
    button: 'order',
    d: {
      subject: 'Your order {{order_number}} is being prepared',
      heading: 'We are preparing your order',
      body: P('Hi {{first_name}},', 'Good news: your order <strong>{{order_number}}</strong> is being packed right now.', 'We will let you know as soon as it ships.'),
      button_label: 'View my order',
    },
  },
  order_shipped: {
    group: 'client', label: 'Commande expédiée', icon: 'shipping',
    when: 'Quand tu marques la commande « Expédiée ».',
    vars: ['first_name', 'order_number', 'tracking_number', 'shipping_method', 'shipping_address', 'items', 'shop_name'],
    button: 'tracking',
    d: {
      subject: 'Your order {{order_number}} is on its way',
      heading: 'Your order has shipped',
      body: P('Hi {{first_name}},', 'Your order <strong>{{order_number}}</strong> has left our workshop.', 'Tracking number: <strong>{{tracking_number}}</strong>', '{{items}}'),
      button_label: 'Track my parcel',
    },
  },
  order_delivered: {
    group: 'client', label: 'Commande livrée', icon: 'home',
    when: 'Quand tu marques la commande « Livrée ».',
    vars: ['first_name', 'order_number', 'shop_name', 'shop_url', 'contact_url'],
    button: 'order',
    d: {
      subject: 'Your order {{order_number}} has been delivered',
      heading: 'Enjoy your order!',
      body: P('Hi {{first_name}},', 'Your order <strong>{{order_number}}</strong> has been delivered. We hope you love it.',
        'Tag us on Instagram when you wear it, we would love to see it.', 'If anything is wrong, please <a href="{{contact_url}}">contact us through our contact form</a>.'),
      button_label: 'View my order',
    },
  },
  order_cancelled: {
    group: 'client', label: 'Commande annulée', icon: 'x',
    when: 'Quand tu annules une commande, ou l\'étiquette d\'une commande déjà marquée expédiée.',
    vars: ['first_name', 'order_number', 'order_total', 'items', 'shop_name', 'contact_url'],
    button: 'order',
    d: {
      subject: 'Your order {{order_number}} has been cancelled',
      heading: 'Your order has been cancelled',
      body: P('Hi {{first_name}},', 'Your order <strong>{{order_number}}</strong> has been cancelled.', '{{items}}',
        'If you have any question, please <a href="{{contact_url}}">contact us through our contact form</a>.'),
      button_label: 'View my order',
    },
  },
  order_refunded: {
    group: 'client', label: 'Remboursement effectué', icon: 'returns',
    when: 'Quand tu fais un remboursement (total ou partiel) sur une commande.',
    vars: ['first_name', 'order_number', 'refund_amount', 'payment', 'shop_name'],
    button: 'order',
    d: {
      subject: 'Refund for your order {{order_number}}',
      heading: 'Your refund is on its way',
      body: P('Hi {{first_name}},', 'We have refunded <strong>{{refund_amount}}</strong> for your order <strong>{{order_number}}</strong>.',
        'Depending on your bank, it can take 5 to 10 days to appear on your account.'),
      button_label: 'View my order',
    },
  },
  return_received: {
    group: 'client', label: 'Demande de retour reçue', icon: 'returns',
    when: 'Quand un client envoie le formulaire de retour.',
    vars: ['first_name', 'order_number', 'return_number', 'return_type', 'items', 'shop_name'],
    button: 'order',
    d: {
      subject: 'We received your return request {{return_number}}',
      heading: 'Return request received',
      body: P('Hi {{first_name}},', 'We have received your return request <strong>{{return_number}}</strong> for order {{order_number}} ({{return_type}}).', '{{items}}',
        'We will review your photos and video and get back to you within a few days. Please do not send anything before we confirm.'),
      button_label: '',
    },
  },
  return_accepted: {
    group: 'client', label: 'Retour accepté', icon: 'check',
    when: 'Quand tu acceptes une demande de retour (envoie l\'adresse de retour).',
    vars: ['first_name', 'order_number', 'return_number', 'return_address', 'items', 'shop_name'],
    button: '',
    d: {
      subject: 'Your return {{return_number}} has been accepted',
      heading: 'Your return is accepted',
      body: P('Hi {{first_name}},', 'Your return request <strong>{{return_number}}</strong> has been accepted. Please send the items below to:',
        '<strong>{{return_address}}</strong>', '{{items}}',
        'Write your return number <strong>{{return_number}}</strong> on a note inside the parcel. Keep your shipping receipt until the return is complete.'),
      button_label: '',
    },
  },
  return_rejected: {
    group: 'client', label: 'Retour refusé', icon: 'x',
    when: 'Quand tu refuses une demande de retour (avec le motif choisi et ton message).',
    vars: ['first_name', 'order_number', 'return_number', 'reject_reason', 'reject_note', 'shop_name', 'contact_url'],
    button: 'return_conditions',
    d: {
      subject: 'About your return request {{return_number}}',
      heading: 'About your return request',
      body: P('Hi {{first_name}},', 'Unfortunately we cannot accept your return request <strong>{{return_number}}</strong> for order {{order_number}}.',
        '{{reject_reason}}', '{{reject_note}}',
        'You can read our return conditions with the button below. If you would like more details, please <a href="{{contact_url}}">contact us through our contact form</a>.'),
      button_label: 'Read our return conditions',
    },
  },
  return_completed: {
    group: 'client', label: 'Retour terminé (remboursé ou échangé)', icon: 'check',
    when: 'Quand tu marques un retour « Remboursé » ou « Échangé ».',
    vars: ['first_name', 'order_number', 'return_number', 'return_type', 'shop_name'],
    button: '',
    d: {
      subject: 'Your return {{return_number}} is complete',
      heading: 'Your return is complete',
      body: P('Hi {{first_name}},', 'We have received your parcel and your return <strong>{{return_number}}</strong> is now complete ({{return_type}}).',
        'Thank you for shopping with us.'),
      button_label: '',
    },
  },
  admin_new_order: {
    group: 'admin', label: 'Nouvelle commande', icon: 'orders',
    when: 'À chaque commande payée sur le site.',
    vars: ['order_number', 'order_total', 'first_name', 'last_name', 'customer_email', 'items', 'shipping_address', 'shipping_method'],
    button: 'admin_order',
    d: {
      subject: 'Nouvelle commande {{order_number}} — {{order_total}}',
      heading: 'Nouvelle commande {{order_number}}',
      body: P('<strong>{{first_name}} {{last_name}}</strong> ({{customer_email}}) vient de commander pour <strong>{{order_total}}</strong>.', '{{items}}',
        'Livraison : {{shipping_method}}<br>{{shipping_address}}'),
      button_label: 'Voir la commande',
    },
  },
  admin_low_stock: {
    group: 'admin', label: 'Stock bas', icon: 'alert',
    when: 'Quand une vente fait passer un article sous ton seuil de stock bas.',
    vars: ['items', 'order_number'],
    button: 'admin_stock',
    d: {
      subject: 'Stock bas après la commande {{order_number}}',
      heading: 'Stock bas',
      body: P('Ces articles arrivent bientôt en rupture :', '{{items}}'),
      button_label: 'Voir le stock',
    },
  },
  admin_new_return: {
    group: 'admin', label: 'Nouvelle demande de retour', icon: 'returns',
    when: 'Quand un client envoie le formulaire de retour.',
    vars: ['return_number', 'order_number', 'first_name', 'last_name', 'customer_email', 'return_type', 'items'],
    button: 'admin_returns',
    d: {
      subject: 'Nouvelle demande de retour {{return_number}}',
      heading: 'Nouvelle demande de retour',
      body: P('<strong>{{first_name}} {{last_name}}</strong> demande un retour ({{return_type}}) pour la commande {{order_number}}.', '{{items}}'),
      button_label: 'Voir la demande',
    },
  },
  message_reply: {
    group: 'client', label: 'Réponse à un message', icon: 'messages',
    when: 'Quand tu réponds à un message depuis le menu Messages. Le bouton ouvre la conversation sur le site, où le client peut te répondre.',
    vars: ['message_name', 'message_subject', 'reply_body', 'shop_name'],
    button: 'conversation',
    d: {
      subject: 'Re: {{message_subject}}',
      heading: 'A reply to your message',
      body: P('Hi {{message_name}},', '{{reply_body}}', 'To answer, please use the button below: your reply will reach us directly.'),
      button_label: 'Reply',
    },
  },
  drop_live: {
    group: 'client', label: 'Drop disponible (liste d\'attente)', icon: 'clock',
    when: 'À l\'heure exacte de la sortie, à chaque personne inscrite sous le compte à rebours (une seule fois).',
    vars: ['drop_name', 'shop_name'],
    button: 'drop',
    d: {
      subject: '{{drop_name}} is available now',
      heading: 'It\'s live.',
      body: P('<strong>{{drop_name}}</strong> is available now.', '{{items}}', 'You asked us to let you know, so here it is. Quantities are limited.', 'This is the only email you will receive about this drop.'),
      button_label: 'Shop now',
    },
  },
  welcome_code: {
    group: 'client', label: 'Code de bienvenue (pop-up)', icon: 'promos',
    when: 'Quand quelqu\'un laisse son e-mail dans la pop-up de bienvenue (ou clique sur le lien de confirmation, selon le mode choisi dans l\'éditeur).',
    vars: ['welcome_code', 'welcome_offer', 'welcome_expires', 'shop_name'],
    button: 'shop',
    d: {
      subject: 'Your {{welcome_offer}} code is here',
      heading: 'Welcome to LOCO.',
      body: P('Thanks for joining us. Here is your code for <strong>{{welcome_offer}}</strong>:', '{{items}}', 'Enter it at checkout, with this email address.'),
      button_label: 'Shop now',
    },
  },
  welcome_confirm: {
    group: 'client', label: 'Confirmer l\'e-mail (pop-up)', icon: 'mail',
    when: 'Mode « lien à cliquer » de la pop-up de bienvenue : le code n\'est créé que lorsque la personne clique sur le bouton de cet e-mail.',
    vars: ['welcome_offer', 'shop_name'],
    button: 'welcome_confirm',
    d: {
      subject: 'Confirm your email to unlock {{welcome_offer}}',
      heading: 'One click left.',
      body: P('Confirm your email address and your code for <strong>{{welcome_offer}}</strong> appears right away.', 'If you did not ask for this, simply ignore this email.'),
      button_label: 'Unlock my code',
      },
    },
  gift_received: {
    group: 'client', label: 'Carte cadeau reçue (destinataire)', icon: 'gift',
    when: 'Le jour d\'envoi choisi par l\'acheteur (le matin, heure de Paris), à la personne qui reçoit la carte. Rien n\'est dévoilé : le bouton ouvre la page du cadeau.',
    vars: ['gift_to', 'gift_from', 'gift_amount', 'shop_name'],
    button: 'gift',
    d: {
      subject: 'Someone sent you something.',
      heading: 'Someone sent you something.',
      body: P('Hi {{gift_to}},', '{{gift_from}} sent you a gift from LOCO Clothings.', 'Open it when you\'re ready.'),
      button_label: 'Open my gift',
    },
  },
  gift_purchased: {
    group: 'client', label: 'Carte cadeau achetée (acheteur)', icon: 'gift',
    when: 'Dès que le paiement d\'une carte cadeau est validé, à la personne qui l\'a achetée.',
    vars: ['gift_from', 'gift_to', 'gift_to_email', 'gift_amount', 'gift_send_date', 'gift_expires', 'shop_name'],
    button: 'gift_order',
    d: {
      subject: 'Your gift card for {{gift_to}} is ready',
      heading: 'Thank you, {{gift_from}}.',
      body: P('Your <strong>{{gift_amount}}</strong> LOCO Clothings gift card for <strong>{{gift_to}}</strong> is paid.', 'It will be sent to {{gift_to_email}} on {{gift_send_date}}, in the morning (Paris time). The code is only revealed to {{gift_to}}: it stays a surprise.', 'It can be used on everything, in several orders, until {{gift_expires}}.'),
      button_label: 'View my gift card',
    },
  },
  shop_reopened: {
    group: 'client', label: 'Réouverture de la boutique (liste d\'attente)', icon: 'home',
    when: 'Quand la boutique rouvre (à la date programmée, ou quand tu la rouvres toi-même), à chaque personne inscrite sur la page « boutique fermée » (une seule fois).',
    vars: ['shop_name'],
    button: 'drop',
    d: {
      subject: '{{shop_name}} is open again',
      heading: 'We\'re back.',
      body: P('The wait is over: <strong>{{shop_name}}</strong> is open again.', 'You asked us to let you know, so here it is. New pieces are waiting for you, and quantities are limited.', 'This is the only email you will receive about the reopening.'),
      button_label: 'Visit the shop',
    },
  },
  admin_weekly: {
    group: 'admin', label: 'Rapport du lundi', icon: 'chart',
    when: 'Chaque lundi matin : ta semaine (ventes, plus vendus, stock à surveiller, note de rapidité d\'envoi).',
    vars: ['week_range', 'week_sales', 'week_orders', 'items'],
    button: 'admin_home',
    d: {
      subject: 'Ta semaine : {{week_sales}} de ventes',
      heading: 'Ta semaine en bref',
      body: P('Voici ta semaine {{week_range}}.', '{{items}}', 'Bonne semaine !'),
      button_label: 'Ouvrir l\'admin',
    },
  },
  admin_gift_sold: {
    group: 'admin', label: 'Carte cadeau vendue', icon: 'gift',
    when: 'Quand quelqu\'un achète une carte cadeau sur le site.',
    vars: ['gift_amount', 'gift_from', 'gift_to', 'gift_send_date'],
    button: 'admin_gift',
    d: {
      subject: 'Carte cadeau vendue : {{gift_amount}}',
      heading: 'Carte cadeau vendue',
      body: P('<strong>{{gift_from}}</strong> vient d\'acheter une carte cadeau de <strong>{{gift_amount}}</strong> pour {{gift_to}}.', 'Envoi prévu le {{gift_send_date}}.'),
      button_label: 'Voir la carte',
    },
  },
  admin_new_message: {
    group: 'admin', label: 'Nouveau message', icon: 'messages',
    when: 'Quand quelqu\'un écrit par le formulaire de contact, ou répond à une de tes réponses.',
    vars: ['message_name', 'message_email', 'message_subject', 'message_body'],
    button: 'admin_messages',
    d: {
      subject: 'Nouveau message de {{message_name}}',
      heading: 'Nouveau message',
      body: P('<strong>{{message_name}}</strong> ({{message_email}})', '<strong>{{message_subject}}</strong>', '{{message_body}}'),
      button_label: 'Voir les messages',
    },
  },
};

export const EMAIL_DEFAULTS = {
  sender_name: 'LOCO Clothings',
  sender_email: '',
  reply_to: '',
  admin_email: '',
  return_address: '',
  footer: 'Please do not reply to this email: replies are not read.',
};

const parse = (v) => { try { const o = JSON.parse(v || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
export const emailSettings = (s) => ({ ...EMAIL_DEFAULTS, ...parse(s.email_settings) });
// Modèle enregistré (ou celui par défaut), activé par défaut
export function getTemplate(s, key) {
  const t = TEMPLATES[key];
  const saved = parse(s.email_templates)[key] || {};
  return { key, ...t, enabled: saved.enabled !== false, subject: saved.subject ?? t.d.subject, heading: saved.heading ?? t.d.heading,
    body: saved.body ?? t.d.body, button_label: saved.button_label ?? t.d.button_label, custom: Boolean(saved.subject || saved.body || saved.heading) };
}
export const siteUrl = (s) => (s.site_url || 'https://loco-shop.lococlothings.workers.dev').replace(/\/+$/, '');

// ---------- Mise en page ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const eurEn = (c) => `€${((c || 0) / 100).toFixed(2)}`;
const eurFr = (c) => `${((c || 0) / 100).toFixed(2).replace('.', ',')} €`;
const mediaUrl = (base, key) => (key ? `${base}/media/${String(key).split('/').map(encodeURIComponent).join('/')}` : '');

function itemsTable(items, base, fr, totals = []) {
  if (!items?.length) return '';
  const rows = items.map((i) => `<tr>
    <td style="padding:10px 0;border-bottom:1px solid #eee;width:56px;vertical-align:top">${i.image_key ? `<img src="${esc(mediaUrl(base, i.image_key))}" width="48" height="48" alt="" style="display:block;width:48px;height:48px;object-fit:cover;border-radius:4px;background:#f3f3f3">` : ''}</td>
    <td style="padding:10px 12px;border-bottom:1px solid #eee;vertical-align:top;font-size:14px;color:#111"><strong>${esc(i.name)}</strong>${i.label ? `<br><span style="color:#777;font-size:13px">${esc(i.label)}</span>` : ''}${i.note ? `<br><span style="color:#777;font-size:13px">${esc(i.note)}</span>` : ''}</td>
    <td style="padding:10px 0;border-bottom:1px solid #eee;vertical-align:top;text-align:right;font-size:14px;color:#111;white-space:nowrap">${i.price != null ? `${i.qty} × ${fr ? eurFr(i.price) : eurEn(i.price)}` : esc(i.right || '')}</td></tr>`).join('');
  const tot = totals.map(([l, v, strong]) => `<tr><td></td><td style="padding:${strong ? '10px' : '6px'} 12px 0;font-size:14px;color:${strong ? '#111' : '#555'}">${strong ? `<strong>${esc(l)}</strong>` : esc(l)}</td>
    <td style="padding:${strong ? '10px' : '6px'} 0 0;text-align:right;font-size:14px;color:#111;white-space:nowrap">${strong ? `<strong>${esc(v)}</strong>` : esc(v)}</td></tr>`).join('');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:8px 0 18px">${rows}${tot}</table>`;
}

// Remplace {{code}} par la valeur (toujours échappée ; {{items}} et les adresses deviennent des blocs)
function fill(text, vars, { html }) {
  return String(text || '').replace(/\{\{\s*([a-z_]+)\s*\}\}/g, (m, k) => {
    if (k === 'items') return html ? vars.items_html || '' : '';
    if (!(k in vars) || k.startsWith('_')) return '';
    const v = String(vars[k] ?? '');
    return html ? esc(v).replace(/\n/g, '<br>') : v;
  });
}

export function renderEmail({ settings, tpl, vars, buttonUrl, test }) {
  const es = emailSettings(settings);
  const base = siteUrl(settings);
  vars = { ...vars, contact_url: `${base}/contact` };
  // E-mails clients : on ne répond pas à l'e-mail, tout passe par le formulaire de contact (un seul endroit)
  const help = tpl.group === 'admin' ? '' : `Need help? <a href="${esc(base)}/contact" style="color:#888">Contact us through our contact form</a>.<br>`;
  const shop = settings.site_title || 'LOCO Clothings';
  const logo = mediaUrl(base, settings.logo_key);
  const subject = fill(tpl.subject, vars, { html: false }).replace(/\s+/g, ' ').trim();
  const heading = fill(tpl.heading, vars, { html: true });
  // un bloc seul dans son paragraphe ({{items}}) sort du paragraphe
  let body = String(tpl.body || '').replace(/<p>\s*\{\{\s*items\s*\}\}\s*<\/p>/g, '{{items}}');
  body = fill(body, vars, { html: true })
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/<p>/g, '<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#222">')
    .replace(/<a /g, '<a style="color:#111;text-decoration:underline" ')
    .replace(/<(ul|ol)>/g, '<$1 style="margin:0 0 14px;padding-left:20px;font-size:15px;line-height:1.6;color:#222">')
    .replace(/<h([234])>/g, '<h$1 style="margin:18px 0 8px;font-size:16px;color:#111">');
  const label = fill(tpl.button_label, vars, { html: true });
  const btn = label && buttonUrl ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 8px"><tr><td style="background:#111;border-radius:2px">
    <a href="${esc(buttonUrl)}" style="display:inline-block;padding:13px 26px;font-size:14px;font-weight:600;letter-spacing:.04em;text-transform:uppercase;color:#fff;text-decoration:none">${label}</a></td></tr></table>` : '';
  const preheader = esc(fill(tpl.heading, vars, { html: false }));
  const html = `<!doctype html><html lang="${tpl.group === 'admin' ? 'fr' : 'en'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f2f2f2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2f2"><tr><td align="center" style="padding:24px 12px">
${test ? '<div style="max-width:560px;margin:0 auto 10px;padding:8px 12px;background:#fff3cd;color:#664d03;font-size:13px;border-radius:4px;text-align:left">E-mail de test : les informations sont des exemples.</div>' : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff">
  <tr><td align="center" style="background:#000;padding:22px 24px"><a href="${esc(base)}" style="color:#fff;text-decoration:none;font-size:18px;font-weight:700;letter-spacing:.12em">${logo ? `<img src="${esc(logo)}" alt="${esc(shop)}" height="44" style="display:block;height:44px;width:auto;border:0">` : esc(shop.toUpperCase())}</a></td></tr>
  <tr><td style="padding:30px 28px 18px">
    <h1 style="margin:0 0 18px;font-size:22px;line-height:1.3;color:#111;font-weight:700">${heading}</h1>
    ${body}
    ${btn}
  </td></tr>
  <tr><td style="padding:18px 28px 26px;border-top:1px solid #eee;font-size:12px;line-height:1.6;color:#888">
    ${es.footer ? `${esc(es.footer).replace(/\n/g, '<br>')}<br>` : ''}${help}<a href="${esc(base)}" style="color:#888">${esc(shop)}</a>
  </td></tr>
</table></td></tr></table></body></html>`;
  // Version texte (lue par certains logiciels et filtres anti-spam)
  const text = [fill(tpl.heading, vars, { html: false }), fill(String(tpl.body || '').replace(/<\/p>|<br>/g, '\n').replace(/<[^>]+>/g, ''), { ...vars, items: '' }, { html: false }).replace(/&amp;/g, '&').replace(/&nbsp;/g, ' '),
    vars.items_text || '', label && buttonUrl ? `${fill(tpl.button_label, vars, { html: false })} : ${buttonUrl}` : '', es.footer, help ? `Need help? Contact us: ${base}/contact` : '', base].filter(Boolean).join('\n\n');
  return { subject: (test ? '[TEST] ' : '') + subject, html, text };
}

// ---------- Données d'une commande / d'un retour → informations du modèle ----------
export function orderVars(settings, order, fr = false) {
  const base = siteUrl(settings);
  const items = (order.items || []).map((i) => ({ name: i.name, label: [i.variant_label, i.is_gift ? (fr ? 'Cadeau' : 'Gift') : ''].filter(Boolean).join(' · '), qty: i.quantity, price: i.unit_price_cents, image_key: i.image_key }));
  const money = fr ? eurFr : eurEn;
  const pp = pickupOf(order);
  const addr = pp
    ? [`${order.first_name} ${order.last_name}`, `${fr ? 'Point relais : ' : 'Pickup point: '}${pp.name}`, pp.address, `${pp.postalCode} ${pp.city}`, COUNTRIES[pp.country] || pp.country].filter(Boolean).join('\n')
    : order.address1 ? [`${order.first_name} ${order.last_name}`, order.address1, order.address2, `${order.postal_code} ${order.city}`, COUNTRIES[order.country] || order.country].filter(Boolean).join('\n') : '';
  const d = new Date(String(order.paid_at || order.created_at || '').replace(' ', 'T') + 'Z');
  return {
    shop_name: settings.site_title || 'LOCO Clothings', shop_url: base,
    first_name: order.first_name, last_name: order.last_name, customer_email: order.email,
    order_number: order.number || orderNumber(order.id), order_total: money(order.total_cents),
    order_date: Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(fr ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }),
    shipping_address: addr || (fr ? 'Remise en main propre' : 'Hand delivery'), shipping_method: order.shipping_method || '',
    tracking_number: order.tracking_number || '', payment: order.source === 'manual' ? order.payment_method : 'card',
    items_html: itemsTable(items, base, fr, [
      [fr ? 'Sous-total' : 'Subtotal', money(order.subtotal_cents ?? order.total_cents)],
      ...(order.discount_cents ? [[fr ? 'Remise' : 'Discount', `−${money(order.discount_cents)}`]] : []),
      ...(order.address1 || order.shipping_cents ? [[fr ? 'Livraison' : 'Shipping', order.shipping_cents ? money(order.shipping_cents) : (fr ? 'Offerte' : 'Free')]] : []),
      ['Total', money(order.total_cents), true],
      ...(order.gift_cents ? [[fr ? 'Payé avec la carte cadeau' : 'Paid with gift card', `−${money(order.gift_cents)}`], [fr ? 'Payé par carte bancaire' : 'Paid by card', money(order.total_cents - order.gift_cents)]] : []),
    ]), items_text: items.map((i) => `${i.qty} × ${i.name}${i.label ? ` (${i.label})` : ''}`).join('\n'),
    _order_url: order.token ? `${base}/order/${order.token}` : '', _tracking_url: order.tracking_url || '', _admin_order: `${base}/admin/orders/${order.id}`,
  };
}

export const buttonUrlFor = (tpl, vars, base) => ({
  order: vars._order_url, tracking: vars._tracking_url || vars._order_url, admin_order: vars._admin_order,
  admin_returns: `${base}/admin/returns`, return_conditions: `${base}/returns#conditions`, admin_messages: vars._admin_message || `${base}/admin/messages`, conversation: vars._conversation_url, admin_stock: `${base}/admin/stock`, admin_home: `${base}/admin`, drop: vars._drop_url, shop: vars._shop_url, welcome_confirm: vars._confirm_url, gift: vars._gift_url, gift_order: vars._gift_order_url, admin_gift: vars._admin_gift,
}[tpl.button] || '');

// Exemple pour l'aperçu et l'e-mail de test : dernière vraie commande si possible
export async function sampleVars(db, settings, key) {
  const tpl = TEMPLATES[key];
  const fr = tpl.group === 'admin';
  let order = await db.prepare("SELECT * FROM orders WHERE status != 'pending' ORDER BY id DESC LIMIT 1").first();
  if (order) order.items = (await db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(order.id).all()).results;
  else {
    order = { id: 1, number: '#100', token: '', first_name: 'Emma', last_name: 'Martin', email: 'emma@example.com', total_cents: 4900, address1: '12 rue des Lilas', address2: '',
      postal_code: '75011', city: 'Paris', country: 'FR', shipping_method: 'Mondial Relay pickup point', created_at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      items: [{ name: 'SILVER BASIC NECKLACE', variant_label: '', quantity: 1, unit_price_cents: 1400 }, { name: 'LOCO TEE', variant_label: 'M / Black', quantity: 1, unit_price_cents: 3500 }] };
  }
  const v = orderVars(settings, order, fr);
  if (!v.tracking_number) { v.tracking_number = '12345678'; v._tracking_url = 'https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=12345678&codePostal=75011'; }
  const es = emailSettings(settings);
  const money = fr ? eurFr : eurEn;
  Object.assign(v, {
    refund_amount: money(Math.min(order.total_cents, 1400)), return_number: 'RET-1001', return_type: fr ? 'remboursement' : 'refund',
    return_address: es.return_address || 'LOCO Clothings\n(ton adresse de retour, à saisir dans Réglages)',
    reject_reason: REJECT_REASONS.video[1], reject_note: 'The clasp of the necklace shows marks of wear, visible at 0:12 in your video.',
    message_name: 'Emma Martin', message_email: 'emma@example.com', message_subject: 'Question about sizes', message_body: 'Hello, does the tee run small or true to size? Thank you!',
    reply_body: 'Hi! The tee is true to size. If you are between two sizes, take the larger one for a relaxed fit.', _conversation_url: `${siteUrl(settings)}/contact`,
  });
  if (key === 'admin_weekly') Object.assign(v, await weeklyVars(db, settings));
  if (key === 'drop_live') {
    const p = await db.prepare(`SELECT id, name, slug, price_cents, (SELECT image_key FROM product_images i WHERE i.product_id = products.id ORDER BY i.position, i.id LIMIT 1) image_key
      FROM products WHERE active = 1 ORDER BY (sales_at IS NOT NULL) DESC, id DESC LIMIT 1`).first();
    const { dropVars } = await import('./waitlist.js');
    Object.assign(v, dropVars(settings, p ? { name: p.name, path: `/product/${p.slug}`, image_key: p.image_key } : { name: 'NEW DROP', path: '/products' }));
  }
  if (key === 'welcome_code' || key === 'welcome_confirm') {
    const { getWelcome, welcomeVars } = await import('./welcome.js');
    const w = getWelcome(settings);
    Object.assign(v, welcomeVars(settings, w, key === 'welcome_code'
      ? { code: `${w.prefix}-7K2M9Q`, ends: w.valid_days ? new Date(Date.now() + w.valid_days * 864e5).toISOString().slice(0, 19).replace('T', ' ') : null }
      : { confirmUrl: `${siteUrl(settings)}/welcome/0123456789abcdef0123456789abcdef` }));
  }
  if (key.startsWith('gift_') || key === 'admin_gift_sold') {
    const { giftVars } = await import('./giftcards.js');
    const card = await db.prepare("SELECT * FROM gift_cards WHERE status != 'pending' ORDER BY id DESC LIMIT 1").first()
      || { id: 1, token: '0'.repeat(32), reveal_token: '0'.repeat(32), amount_cents: 5000, buyer_name: 'Thomas', buyer_email: 'thomas@example.com', to_name: 'Léa', to_email: 'lea@example.com',
        send_on: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10), expires_at: new Date(Date.now() + 365 * 864e5).toISOString().slice(0, 19).replace('T', ' '), last4: '9QXP' };
    Object.assign(v, giftVars(settings, card, fr));
  }
  if (key === 'shop_reopened') {
    const { dropVars } = await import('./waitlist.js');
    Object.assign(v, dropVars(settings, { name: settings.site_title || 'LOCO Clothings', path: '/' }));
  }
  if (key === 'admin_low_stock') {
    v.items_html = itemsTable([{ name: 'SILVER BASIC NECKLACE', label: '', right: 'reste 2' }, { name: 'LOCO TEE', label: 'M / Black', right: 'reste 0' }], siteUrl(settings), true);
    v.items_text = 'SILVER BASIC NECKLACE : reste 2\nLOCO TEE (M / Black) : reste 0';
  }
  return v;
}

// ---------- Envoi ----------
export async function sendEmail(env, { to, toName, subject, html, text, tag, replyTo }, settings) {
  const es = emailSettings(settings);
  if (!isEmailConfigured(env)) return { status: 'not_configured', error: 'Brevo pas encore connecté' };
  if (!es.sender_email) return { status: 'failed', error: "Adresse d'expédition pas encore saisie (Notifications, Réglages)" };
  try {
    const res = await fetch(env.BREVO_API_BASE || BREVO, {
      method: 'POST',
      headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: es.sender_name || 'LOCO Clothings', email: es.sender_email },
        to: [{ email: to, ...(toName ? { name: toName } : {}) }],
        ...(replyTo || es.reply_to ? { replyTo: { email: replyTo || es.reply_to } } : {}),
        subject, htmlContent: html, textContent: text, tags: tag ? [tag] : undefined,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (res.ok) return { status: 'sent' };
    const body = await res.text();
    let msg = body; try { msg = JSON.parse(body).message || body; } catch { /* texte brut */ }
    return { status: 'failed', error: `Brevo ${res.status} : ${String(msg).slice(0, 200)}` };
  } catch (e) {
    return { status: 'failed', error: `Brevo injoignable : ${String(e.message || e).slice(0, 200)}` };
  }
}

async function log(db, { template, recipient, subject, status, error = '', orderId = null }) {
  try {
    await db.prepare('INSERT INTO email_log (template, recipient, subject, status, error, order_id) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(template, recipient, subject.slice(0, 200), status, error.slice(0, 300), orderId).run();
    // on garde les 500 derniers
    await db.prepare('DELETE FROM email_log WHERE id <= (SELECT id FROM email_log ORDER BY id DESC LIMIT 1 OFFSET 500)').run();
  } catch (e) { console.error('email log', e); }
}

// Envoie un modèle (s'il est activé) ; ne lève jamais d'erreur : un e-mail raté ne doit pas casser une commande
export async function notify(env, key, vars, { to, toName, orderId = null, settings } = {}) {
  try {
    const s = settings || await getSettings(env.DB);
    // Alerte de la propriétaire : aussi en notification sur ses appareils (même si l'e-mail est désactivé)
    const push = pushFromEmail(key, vars);
    if (push) await pushAll(env, push[0], push[1], s);
    const tpl = getTemplate(s, key);
    if (!tpl.enabled) return 'disabled';
    const es = emailSettings(s);
    const recipient = tpl.group === 'admin' ? es.admin_email : to;
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      if (tpl.group === 'admin') await log(env.DB, { template: key, recipient: '—', subject: tpl.label, status: 'failed', error: 'Ton adresse de réception n\'est pas encore saisie (Notifications, Réglages)', orderId });
      return 'failed';
    }
    const mail = renderEmail({ settings: s, tpl, vars, buttonUrl: buttonUrlFor(tpl, vars, siteUrl(s)) });
    const r = await sendEmail(env, { to: recipient, toName: tpl.group === 'admin' ? '' : toName, subject: mail.subject, html: mail.html, text: mail.text, tag: key,
      replyTo: '' }, s);
    await log(env.DB, { template: key, recipient, subject: mail.subject, status: r.status, error: r.error || '', orderId });
    return r.status;
  } catch (e) { console.error('notify', key, e); return 'failed'; }
}

// ---------- Déclencheurs ----------
async function loadOrder(db, id) {
  const o = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  if (o) o.items = (await db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(id).all()).results;
  return o;
}

// E-mail client lié à une commande (confirmation, préparation, expédition, livraison, annulation, remboursement)
export async function notifyOrder(env, key, orderId, extra = {}) {
  try {
    const s = await getSettings(env.DB);
    const o = await loadOrder(env.DB, orderId);
    if (!o) return;
    const fr = TEMPLATES[key].group === 'admin';
    const vars = { ...orderVars(s, o, fr), ...extra };
    if (extra.refund_cents != null) vars.refund_amount = (fr ? eurFr : eurEn)(extra.refund_cents);
    await notify(env, key, vars, { to: o.email, toName: `${o.first_name} ${o.last_name}`.trim(), orderId: o.id, settings: s });
  } catch (e) { console.error('notifyOrder', key, e); }
}

// Commande payée : confirmation au client, prévenir la propriétaire, alerte de stock bas
export async function onOrderPaid(env, orderId, { customer = true, admin = true } = {}) {
  await syncInvoices(env, orderId).catch((e) => console.error('invoice', e)); // facture créée au paiement
  if (customer) await notifyOrder(env, 'order_confirmed', orderId);
  if (admin) await notifyOrder(env, 'admin_new_order', orderId);
  await checkLowStock(env, orderId);
}

// Articles de la commande passés sous le seuil (et qui ne l'étaient pas avant la vente)
export async function checkLowStock(env, orderId) {
  try {
    const s = await getSettings(env.DB);
    const threshold = parseInt(s.low_stock_threshold || '3', 10) || 0;
    const { results } = await env.DB.prepare(`SELECT v.stock, i.quantity, i.name, i.variant_label, i.image_key FROM order_items i JOIN variants v ON v.id = i.variant_id
      WHERE i.order_id = ? AND v.stock <= ? AND v.stock + i.quantity > ?`).bind(orderId, threshold, threshold).all();
    if (!results.length) return;
    const o = await env.DB.prepare('SELECT number FROM orders WHERE id = ?').bind(orderId).first();
    const list = results.map((r) => ({ name: r.name, label: r.variant_label, right: `reste ${Math.max(0, r.stock)}`, image_key: r.image_key }));
    await notify(env, 'admin_low_stock', {
      shop_name: s.site_title || 'LOCO Clothings', order_number: o?.number || '',
      items_html: itemsTable(list, siteUrl(s), true), items_text: list.map((l) => `${l.name}${l.label ? ` (${l.label})` : ''} : ${l.right}`).join('\n'),
    }, { orderId, settings: s });
  } catch (e) { console.error('low stock', e); }
}

// Retours : e-mail client selon le nouveau statut, et alerte à la propriétaire pour une nouvelle demande
export async function notifyReturn(env, key, returnId) {
  try {
    const s = await getSettings(env.DB);
    const r = await env.DB.prepare('SELECT * FROM return_requests WHERE id = ?').bind(returnId).first();
    if (!r) return;
    const o = await loadOrder(env.DB, r.order_id);
    const fr = TEMPLATES[key].group === 'admin';
    let items = []; try { items = JSON.parse(r.items || '[]'); } catch { /* ignoré */ }
    const vars = {
      ...orderVars(s, o, fr),
      return_number: `RET-${1000 + Number(r.id)}`,
      return_type: r.type === 'refund' ? (fr ? 'remboursement' : 'refund') : (fr ? 'échange' : 'exchange'),
      return_address: emailSettings(s).return_address,
      items_html: itemsTable(items.map((i) => ({ name: i.name, label: i.variant_label, right: `× ${i.qty}`, image_key: i.image_key })), siteUrl(s), fr),
      items_text: items.map((i) => `${i.qty} × ${i.name}${i.variant_label ? ` (${i.variant_label})` : ''}`).join('\n'),
    };
    if (key === 'return_completed' && r.status === 'exchanged') vars.return_type = 'exchange';
    if (key === 'return_rejected') { vars.reject_reason = REJECT_REASONS[r.reject_reason]?.[1] || ''; vars.reject_note = r.reject_note || ''; }
    await notify(env, key, vars, { to: r.email, toName: r.name, orderId: r.order_id, settings: s });
  } catch (e) { console.error('notifyReturn', key, e); }
}

export async function notifyMessage(env, m) {
  const s = await getSettings(env.DB);
  await notify(env, 'admin_new_message', {
    shop_name: s.site_title || 'LOCO Clothings', message_name: m.name, message_email: m.email, message_subject: m.subject || '(sans sujet)', message_body: m.message,
    _admin_message: m.id ? `${siteUrl(s)}/admin/messages/${m.id}` : '',
  }, { settings: s });
}

// Ta réponse à un message : e-mail au client avec un bouton vers la conversation sur le site
export async function notifyReply(env, m, body) {
  const s = await getSettings(env.DB);
  await notify(env, 'message_reply', {
    shop_name: s.site_title || 'LOCO Clothings', message_name: m.name, message_subject: m.subject || 'your message', reply_body: body,
    _conversation_url: `${siteUrl(s)}/messages/${m.token}`,
  }, { to: m.email, toName: m.name, settings: s });
}

// E-mail de test : exemple rempli, envoyé à l'adresse choisie (même si le modèle est désactivé)
export async function sendTest(env, key, draft, to) {
  const s = await getSettings(env.DB);
  const tpl = { ...getTemplate(s, key), ...draft };
  const vars = await sampleVars(env.DB, s, key);
  const mail = renderEmail({ settings: s, tpl, vars, buttonUrl: buttonUrlFor(tpl, vars, siteUrl(s)), test: true });
  const r = await sendEmail(env, { to, subject: mail.subject, html: mail.html, text: mail.text, tag: `test_${key}` }, s);
  await log(env.DB, { template: key, recipient: to, subject: mail.subject, status: r.status === 'sent' ? 'test' : r.status, error: r.error || '' });
  return r;
}
