// Pages de l'admin (pensées pour l'ordinateur, utilisables sur téléphone)
import { html, raw } from 'hono/html';
import { media } from '../views/layout.js';

export const eur = (cents) => (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const dt = (s) => (s ? new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z')).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');

export const STATUS = {
  pending: ['Non payée', 'grey'],
  paid: ['Payée', 'blue'],
  preparing: ['En préparation', 'orange'],
  shipped: ['Expédiée', 'violet'],
  delivered: ['Livrée', 'green'],
  cancelled: ['Annulée', 'grey'],
  refunded: ['Remboursée', 'red'],
};
export const badge = (status) => { const [l, c] = STATUS[status] || [status, 'grey']; return html`<span class="badge b-${c}">${l}</span>`; };

const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  orders: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  products: '<path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
  shop: '<path d="M4 20h16M5 20V9M19 20V9M3 9l2-5h14l2 5zM9 20v-5h6v5"/>',
  messages: '<path d="M4 5h16v11H8l-4 4z"/>',
  promos: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  look: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1.2-1-1.4-1-2.4 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4-4-7.5-9-7.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  menus: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  slides: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>',
  pages: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  shipping: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  backups: '<path d="M4 7c0-2 3.6-3 8-3s8 1 8 3-3.6 3-8 3-8-1-8-3zM4 7v10c0 2 3.6 3 8 3s8-1 8-3V7M4 12c0 2 3.6 3 8 3s8-1 8-3"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/>',
};
const icon = (n) => raw(`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`);

export function adminLayout({ title, active, body, settings = {}, counts = {}, flash }) {
  const nav = (href, key, label, extra = '') => html`<a href="${href}" class="${active === key ? 'on' : ''}">${icon(key)}<span>${label}</span>${extra}</a>`;
  return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${title} · Admin LOCO</title>
${settings.favicon_key ? html`<link rel="icon" href="${media(settings.favicon_key)}">` : ''}
<link rel="stylesheet" href="/admin-assets/admin.css?v=6">
<script src="/admin-assets/admin.js?v=6" defer></script>
</head>
<body>
<div class="shell">
  <aside class="side">
    <a class="brand" href="/admin">${settings.favicon_key ? html`<img src="${media(settings.favicon_key)}" alt="">` : ''}<span>LOCO <small>Admin</small></span></a>
    <nav>
      ${nav('/admin', 'home', 'Accueil')}
      ${nav('/admin/orders', 'orders', 'Commandes', counts.todo ? html`<b class="count">${counts.todo}</b>` : '')}
      ${nav('/admin/products', 'products', 'Produits')}
      ${nav('/admin/shop/promos', 'promos', 'Codes promo')}
      ${nav('/admin/messages', 'messages', 'Messages', counts.unread ? html`<b class="count">${counts.unread}</b>` : '')}
      <p class="side-title">Site en ligne</p>
      ${nav('/admin/shop', 'look', 'Apparence')}
      ${nav('/admin/menus', 'menus', 'Menus')}
      ${nav('/admin/shop/slides', 'slides', 'Diaporama')}
      ${nav('/admin/shop/pages', 'pages', 'Pages')}
      <p class="side-title">Réglages</p>
      ${nav('/admin/shop/shipping', 'shipping', 'Livraison et stock')}
      ${nav('/admin/shop/backups', 'backups', 'Sauvegardes')}
    </nav>
    <div class="side-foot">
      <a href="/" target="_blank" rel="noopener">${icon('external')}<span>Voir le site</span></a>
      <form method="post" action="/admin/logout"><button type="submit">${icon('logout')}<span>Déconnexion</span></button></form>
    </div>
  </aside>
  <main class="main">
    ${settings.payment_test_mode === '1' ? html`<div class="testbar"><strong>MODE TEST</strong> — les paiements passent par le compte sandbox SumUp, aucun argent réel.</div>` : ''}
    ${flash ? html`<div class="flash ${flash.type || 'ok'}" role="status">${flash.text}</div>` : ''}
    ${body}
  </main>
</div>
</body>
</html>`;
}

export const loginView = ({ error, noPassword, locked }) => html`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Connexion · Admin LOCO</title><link rel="stylesheet" href="/admin-assets/admin.css?v=6"></head>
<body class="login-page">
  <form class="login" method="post" action="/admin/login">
    <h1>LOCO <small>Admin</small></h1>
    ${noPassword ? html`<p class="flash err">Aucun mot de passe n'est configuré. Ajoute le secret <code>ADMIN_PASSWORD</code> dans Cloudflare (Workers et Pages → loco-shop → Paramètres → Variables et secrets).</p>` : ''}
    ${locked ? html`<p class="flash err">Trop d'essais. Réessaie dans 15 minutes.</p>` : ''}
    ${error ? html`<p class="flash err">Mot de passe incorrect.</p>` : ''}
    <label class="fld"><span>Mot de passe</span><input type="password" name="password" autocomplete="current-password" required autofocus></label>
    <button class="btn primary" type="submit" ${noPassword ? raw('disabled') : ''}>Se connecter</button>
  </form>
</body></html>`;

// ---------- Accueil ----------
export const dashboardView = ({ stats, todo, lowStock, threshold, best, unread, chart }) => {
  const max = Math.max(1, ...chart.map((d) => d.cents));
  return html`
  <header class="ph"><h1>Accueil</h1></header>
  <section class="kpis">
    <div class="kpi"><span>Aujourd'hui</span><b>${eur(stats.today)}</b><small>${stats.todayCount} commande${stats.todayCount > 1 ? 's' : ''}</small></div>
    <div class="kpi"><span>Ce mois-ci</span><b>${eur(stats.month)}</b><small>${stats.monthCount} commande${stats.monthCount > 1 ? 's' : ''}</small></div>
    <div class="kpi"><span>Panier moyen (mois)</span><b>${stats.monthCount ? eur(Math.round(stats.month / stats.monthCount)) : '—'}</b><small>par commande</small></div>
    <div class="kpi"><span>Mois dernier</span><b>${eur(stats.lastMonth)}</b><small>${stats.lastMonthCount} commande${stats.lastMonthCount > 1 ? 's' : ''}</small></div>
  </section>

  <section class="card">
    <h2>Ventes des 30 derniers jours</h2>
    <div class="bars" role="img" aria-label="Chiffre d'affaires par jour sur 30 jours">
      ${chart.map((d) => html`<div class="bar" title="${d.label} : ${eur(d.cents)}"><i style="height:${Math.round((d.cents / max) * 100)}%"></i></div>`)}
    </div>
    <div class="bars-axis"><span>${chart[0]?.label}</span><span>${chart[chart.length - 1]?.label}</span></div>
  </section>

  <div class="cols">
    <section class="card">
      <h2>À préparer <span class="muted">(${todo.length})</span></h2>
      ${todo.length ? html`<table class="tbl"><tbody>${todo.map((o) => html`<tr data-href="/admin/orders/${o.id}">
        <td><a href="/admin/orders/${o.id}"><b>${o.number}</b></a></td><td>${o.first_name} ${o.last_name}</td><td>${badge(o.status)}</td><td class="r">${eur(o.total_cents)}</td></tr>`)}</tbody></table>`
        : html`<p class="empty">Rien à préparer. 👌</p>`}
    </section>
    <section class="card">
      <h2>Stock bas <span class="muted">(seuil : ${threshold})</span></h2>
      ${lowStock.length ? html`<table class="tbl"><tbody>${lowStock.map((v) => html`<tr>
        <td><a href="/admin/products/${v.product_id}">${v.name}</a>${v.label ? html` <span class="muted">${v.label}</span>` : ''}</td>
        <td class="r"><span class="badge ${v.stock <= 0 ? 'b-red' : 'b-orange'}">${v.stock <= 0 ? 'Épuisé' : `${v.stock} restant${v.stock > 1 ? 's' : ''}`}</span></td></tr>`)}</tbody></table>`
        : html`<p class="empty">Tous les stocks sont bons.</p>`}
    </section>
  </div>

  <div class="cols">
    <section class="card">
      <h2>Meilleures ventes <span class="muted">(30 jours)</span></h2>
      ${best.length ? html`<table class="tbl"><tbody>${best.map((b) => html`<tr><td>${b.name}</td><td class="r">${b.qty} vendu${b.qty > 1 ? 's' : ''}</td><td class="r">${eur(b.cents)}</td></tr>`)}</tbody></table>`
        : html`<p class="empty">Pas encore de ventes sur la période.</p>`}
    </section>
    <section class="card">
      <h2>Messages</h2>
      <p>${unread ? html`<a href="/admin/messages"><b>${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}</b></a>` : html`<span class="empty">Aucun nouveau message.</span>`}</p>
    </section>
  </div>`;
};

// ---------- Liste des commandes ----------
export const ORDER_TABS = {
  todo: ['À traiter', "status IN ('paid','preparing')"],
  shipped: ['Expédiées', "status = 'shipped'"],
  delivered: ['Livrées', "status = 'delivered'"],
  closed: ['Annulées / remboursées', "status IN ('cancelled','refunded')"],
  all: ['Toutes', "status != 'pending'"],
  pending: ['Non payées', "status = 'pending'"],
};

export const ordersView = ({ orders, tab, q, counts, months }) => html`
  <header class="ph">
    <h1>Commandes</h1>
    <form class="ph-actions" method="get" action="/admin/orders/export.csv">
      <label class="fld inline"><span>Export compta</span>
        <select name="month">${months.map((m) => html`<option value="${m.value}">${m.label}</option>`)}</select></label>
      <button class="btn" type="submit">Télécharger (.csv)</button>
    </form>
  </header>
  <nav class="tabs">
    ${Object.entries(ORDER_TABS).map(([k, [label]]) => html`<a href="/admin/orders?tab=${k}" class="${tab === k ? 'on' : ''}">${label}${counts[k] ? html` <b>${counts[k]}</b>` : ''}</a>`)}
  </nav>
  <form class="search" method="get" action="/admin/orders">
    <input type="hidden" name="tab" value="${tab}">
    <input type="search" name="q" value="${q}" placeholder="Rechercher : numéro, nom, e-mail…" aria-label="Rechercher une commande">
  </form>
  ${tab === 'pending' ? html`<p class="hint">Commandes commencées mais jamais payées (client parti avant de payer). Elles ne comptent pas dans les ventes et le stock n'a pas bougé.</p>` : ''}
  <section class="card flush">
    ${orders.length ? html`<table class="tbl big">
      <thead><tr><th>Commande</th><th>Date</th><th>Client</th><th>Pays</th><th class="r">Articles</th><th class="r">Total</th><th>Statut</th></tr></thead>
      <tbody>${orders.map((o) => html`<tr data-href="/admin/orders/${o.id}">
        <td><a href="/admin/orders/${o.id}"><b>${o.number}</b></a>${o.test_mode ? html` <span class="badge b-yellow">test</span>` : ''}${o.stock_issue ? html` <span class="badge b-red" title="Un article n'était plus en stock au moment du paiement">stock</span>` : ''}</td>
        <td>${dt(o.paid_at || o.created_at)}</td>
        <td>${o.first_name} ${o.last_name}<br><small class="muted">${o.email}</small></td>
        <td>${o.country}</td>
        <td class="r">${o.qty}</td>
        <td class="r">${eur(o.total_cents)}${o.refunded_cents ? html`<br><small class="neg">−${eur(o.refunded_cents)}</small>` : ''}</td>
        <td>${badge(o.status)}</td></tr>`)}</tbody></table>`
      : html`<p class="empty pad">Aucune commande ici.</p>`}
  </section>`;

// ---------- Détail d'une commande ----------
const NEXT = {
  paid: [['preparing', 'Passer en préparation']],
  preparing: [['paid', 'Revenir à « Payée »']],
  shipped: [['delivered', 'Marquer livrée']],
  delivered: [],
};

export const orderDetailView = ({ order: o, events, countryName, canRefund }) => {
  const refundable = o.total_cents - (o.refunded_cents || 0);
  const addr = [`${o.first_name} ${o.last_name}`, o.address1, o.address2, `${o.postal_code} ${o.city}`, countryName].filter(Boolean).join('\n');
  return html`
  <header class="ph">
    <div><a class="back" href="/admin/orders">← Commandes</a>
      <h1>${o.number} ${badge(o.status)} ${o.test_mode ? html`<span class="badge b-yellow">test</span>` : ''}</h1>
      <p class="muted">${o.paid_at ? html`Payée le ${dt(o.paid_at)}` : html`Créée le ${dt(o.created_at)} — jamais payée`}</p></div>
  </header>
  ${o.stock_issue ? html`<div class="flash err">Attention : un article n'était plus en stock au moment du paiement. Vérifie le stock ou contacte le client.</div>` : ''}
  <div class="cols wide">
    <div>
      <section class="card">
        <h2>Articles</h2>
        <table class="tbl"><tbody>${o.items.map((i) => html`<tr>
          <td class="thumb">${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="48" height="48">` : ''}</td>
          <td><b>${i.name}</b>${i.variant_label ? html`<br><small class="muted">${i.variant_label}</small>` : ''}${i.sku ? html`<br><small class="muted">Réf. ${i.sku}</small>` : ''}${i.refunded_qty ? html`<br><span class="badge b-red">${i.refunded_qty} remboursé${i.refunded_qty > 1 ? 's' : ''}</span>` : ''}</td>
          <td class="r">${i.quantity} × ${eur(i.unit_price_cents)}</td><td class="r"><b>${eur(i.unit_price_cents * i.quantity)}</b></td></tr>`)}</tbody></table>
        <dl class="totals">
          <dt>Sous-total</dt><dd>${eur(o.subtotal_cents)}</dd>
          ${o.discount_cents ? html`<dt>Remise ${o.promo_code ? `(${o.promo_code})` : ''}</dt><dd>−${eur(o.discount_cents)}</dd>` : ''}
          <dt>Livraison</dt><dd>${o.shipping_cents ? eur(o.shipping_cents) : 'Gratuite'}</dd>
          <dt class="t">Total</dt><dd class="t">${eur(o.total_cents)}</dd>
          ${o.refunded_cents ? html`<dt class="neg">Remboursé</dt><dd class="neg">−${eur(o.refunded_cents)}</dd>` : ''}
        </dl>
      </section>

      <section class="card">
        <h2>Historique</h2>
        <ul class="timeline">
          ${events.map((e) => html`<li><time>${dt(e.created_at)}</time><span>${e.detail}</span></li>`)}
          ${o.paid_at ? html`<li><time>${dt(o.paid_at)}</time><span>Paiement reçu (SumUp${o.sumup_transaction_code ? ` · ${o.sumup_transaction_code}` : ''})</span></li>` : ''}
          <li><time>${dt(o.created_at)}</time><span>Commande créée sur le site</span></li>
        </ul>
        <form method="post" action="/admin/orders/${o.id}/note" class="row-form">
          <input name="note" maxlength="500" placeholder="Ajouter une note interne (visible seulement ici)…" aria-label="Note interne">
          <button class="btn" type="submit">Ajouter</button>
        </form>
      </section>
    </div>

    <div>
      <section class="card">
        <h2>Client</h2>
        <p><b>${o.first_name} ${o.last_name}</b><br><a href="mailto:${o.email}">${o.email}</a>${o.phone ? html`<br>${o.phone}` : ''}</p>
        <h3>Adresse de livraison</h3>
        <pre class="addr">${addr}</pre>
        <button type="button" class="btn small" data-copy="${addr}">Copier l'adresse</button>
        ${o.weight_g ? html`<p class="muted">Poids des articles : ${o.weight_g} g</p>` : ''}
      </section>

      ${o.status !== 'pending' && o.status !== 'cancelled' && o.status !== 'refunded' ? html`
      <section class="card">
        <h2>Statut</h2>
        <div class="btn-col">
          ${(NEXT[o.status] || []).map(([s, label]) => html`<form method="post" action="/admin/orders/${o.id}/status"><input type="hidden" name="status" value="${s}"><button class="btn ${s === 'paid' ? '' : 'primary'}" type="submit">${label}</button></form>`)}
        </div>
        ${o.status === 'paid' || o.status === 'preparing' ? html`
        <form method="post" action="/admin/orders/${o.id}/ship" class="ship">
          <h3>Expédier</h3>
          <label class="fld"><span>Transporteur</span><select name="carrier">
            <option value="laposte">La Poste — Lettre suivie</option>
            <option value="colissimo">Colissimo</option>
            <option value="other">Autre</option></select></label>
          <label class="fld"><span>Numéro de suivi</span><input name="tracking_number" maxlength="40" placeholder="ex. 1L01234567890" autocomplete="off"></label>
          <button class="btn primary" type="submit">Marquer expédiée</button>
          <p class="hint">À l'étape 4, ce sera fait automatiquement depuis Postmark, avec le mail au client.</p>
        </form>` : ''}
        ${o.tracking_number ? html`<p>Suivi : <a href="${o.tracking_url}" target="_blank" rel="noopener">${o.tracking_number}</a></p>` : ''}
      </section>` : ''}

      ${canRefund && refundable > 0 && o.sumup_transaction_id ? html`
      <section class="card">
        <h2>Remboursement</h2>
        <p class="hint">Tu choisis les articles à rembourser dans la fenêtre qui s'ouvre. Reste remboursable : <b>${eur(refundable)}</b>.</p>
        <button type="button" class="btn danger" data-open="refund-dlg">Rembourser…</button>
      </section>
      ${refundDialog(o, refundable)}` : ''}

      ${o.status === 'paid' || o.status === 'preparing' ? html`
      <form method="post" action="/admin/orders/${o.id}/status" data-confirm="Annuler cette commande sans la rembourser ?">
        <input type="hidden" name="status" value="cancelled"><button class="link danger" type="submit">Annuler la commande (sans remboursement)</button></form>` : ''}
    </div>
  </div>`;
};

// Fenêtre « Rembourser » : choix des articles, montant calculé (modifiable)
function refundDialog(o, refundable) {
  const shipped = ['shipped', 'delivered'].includes(o.status);
  const lines = o.items.map((i) => ({ ...i, left: i.quantity - (i.refunded_qty || 0) }));
  // Une remise éventuelle est répartie sur les articles au prorata
  const ratio = o.subtotal_cents ? (o.subtotal_cents - (o.discount_cents || 0)) / o.subtotal_cents : 1;
  return html`
  <dialog id="refund-dlg" class="dlg">
    <form method="post" action="/admin/orders/${o.id}/refund" data-refund data-ratio="${ratio}" data-max="${refundable}"
      data-confirm="Confirmer le remboursement ? L'argent sera renvoyé sur la carte du client.">
      <header><h2>Rembourser ${o.number}</h2><button type="button" class="x" data-close aria-label="Fermer">×</button></header>
      <table class="tbl">
        <thead><tr><th></th><th>Article</th><th class="r">Prix</th><th class="r">Quantité à rembourser</th></tr></thead>
        <tbody>${lines.map((i) => html`<tr class="${i.left ? '' : 'off'}">
          <td class="thumb">${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="44" height="44">` : ''}</td>
          <td><b>${i.name}</b>${i.variant_label ? html`<br><small class="muted">${i.variant_label}</small>` : ''}
            ${i.refunded_qty ? html`<br><small class="neg">déjà remboursé : ${i.refunded_qty}</small>` : ''}</td>
          <td class="r">${eur(i.unit_price_cents)}</td>
          <td class="r">${i.left ? html`<select name="qty_${i.id}" data-price="${i.unit_price_cents}" aria-label="Quantité à rembourser">
              ${Array.from({ length: i.left + 1 }, (_, n) => html`<option value="${n}">${n} / ${i.left}</option>`)}</select>` : html`<span class="muted">—</span>`}</td>
        </tr>`)}</tbody>
      </table>
      ${o.shipping_cents && !o.shipping_refunded ? html`<label class="check"><input type="checkbox" name="shipping" value="1" data-price="${o.shipping_cents}"> Rembourser aussi la livraison (${eur(o.shipping_cents)})</label>` : ''}
      <label class="check"><input type="checkbox" name="restock" value="1" ${shipped ? '' : raw('checked')}> Remettre ces articles en stock ${shipped ? html`<span class="muted">(coche seulement si le client te les a renvoyés)</span>` : ''}</label>
      <div class="refund-total">
        <label class="fld"><span>Montant remboursé (€) — calculé automatiquement, modifiable</span>
          <input name="amount" inputmode="decimal" value="0,00" required data-amount></label>
        <p class="hint">Maximum : ${eur(refundable)}</p>
      </div>
      <footer><button type="button" class="btn" data-close>Annuler</button><button class="btn danger" type="submit" data-submit disabled>Rembourser via SumUp</button></footer>
    </form>
  </dialog>`;
}

// ---------- Messages ----------
export const messagesView = ({ messages }) => html`
  <header class="ph"><h1>Messages</h1></header>
  <p class="hint">Messages envoyés par le formulaire de contact du site.</p>
  ${messages.length ? messages.map((m) => html`
    <article class="card msg ${m.read ? '' : 'unread'}">
      <header><b>${m.name}</b> · <a href="mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'LOCO Clothings'))}">${m.email}</a><time>${dt(m.created_at)}</time></header>
      ${m.subject ? html`<h3>${m.subject}</h3>` : ''}
      <p class="body">${m.body}</p>
      <div class="row-actions">
        <a class="btn small primary" href="mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject || 'LOCO Clothings'))}">Répondre par e-mail</a>
        <form method="post" action="/admin/messages/${m.id}/${m.read ? 'unread' : 'read'}"><button class="btn small" type="submit">${m.read ? 'Marquer non lu' : 'Marquer lu'}</button></form>
        <form method="post" action="/admin/messages/${m.id}/delete" data-confirm="Supprimer ce message ?"><button class="link danger" type="submit">Supprimer</button></form>
      </div>
    </article>`) : html`<p class="empty">Aucun message.</p>`}`;

export const placeholderView = (title, text) => html`<header class="ph"><h1>${title}</h1></header><section class="card"><p>${text}</p></section>`;
