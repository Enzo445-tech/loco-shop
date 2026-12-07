import { footerMenu, headerMenu, isCurrent } from '../menus.js';
import { themeCss } from '../theme.js';
import { html, raw } from 'hono/html';
import { icons } from './icons.js';
import { bannerInterval, bannerMessages, cookieBanner } from '../banner.js';
import { fillHolidayDates, holidayActive, isHolidayLink } from '../legal.js';
import { getWelcome, offerText, termsLine, WELCOME_SKIP } from '../welcome.js';
import { activeEffects, birthdayPreview, FX_SKIP, getSeasons, parisToday } from '../seasons.js';
import { turnstileKey } from '../turnstile.js';

export const media = (key) => (key ? `/media/${key.split('/').map(encodeURIComponent).join('/')}` : '');
export const money = (cents) => `€${(cents / 100).toFixed(2)}`;
// Prix barré : affiché seulement s'il est plus élevé que le prix de vente
export const wasPrice = (compare, price) => (compare && compare > price ? compare : 0);
export const salePercent = (compare, price) => (wasPrice(compare, price) ? Math.round((1 - price / compare) * 100) : 0);
// Étiquette sur la photo : texte choisi par la propriétaire, sinon « -X% » s'il y a un prix barré
export const productBadge = (p) => {
  if (p.badge_on === 0) return '';
  if (p.badge_text) return p.badge_text;
  const pc = salePercent(p.compare_at_cents, p.price_cents);
  return pc ? `-${pc}%` : '';
};

// Carte produit (grilles de l'accueil, de la boutique et des catégories)
export const productCard = (p) => html`
  <a class="card" href="/product/${p.slug}">
    <div class="card-img">
      ${p.image_key ? html`<img src="${media(p.image_key)}" alt="${p.name}" loading="lazy" width="640" height="640">` : ''}
      ${p.sales_at ? html`<span class="badge">Available ${new Date(p.sales_at.replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' }).replace('/', '.')}</span>` : p.stock <= 0 ? html`<span class="badge">Sold out</span>` : productBadge(p) ? html`<span class="badge">${productBadge(p)}</span>` : ''}
    </div>
    <h3 class="card-name">${p.name}</h3>
    <p class="card-price">${wasPrice(p.compare_at_cents, p.price_cents) ? html`<s class="was"><span class="sr">Regular price </span>${money(p.compare_at_cents)}</s> ` : ''}<span>${money(p.price_cents)}</span></p>
  </a>`;

export const productGrid = (products, extra = '') =>
  products.length || extra
    ? html`<div class="grid">${products.map(productCard)}${extra}</div>`
    : html`<p class="empty-note">No products found.</p>`;

export const breadcrumb = (items) => html`
  <nav class="crumbs" aria-label="Breadcrumb">
    ${items.map((it, i) =>
      i < items.length - 1
        ? html`<a href="${it.href}">${it.label}</a><span class="sep"> / </span>`
        : html`<span aria-current="page">${it.label}</span>`)}
  </nav>`;

// Données structurées pour Google (schema.org, JSON-LD) : « < » échappé pour ne jamais fermer la balise <script>
const ldJson = (obj) => raw(`<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`);
const plain = (h) => String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();

// Fiche produit : nom, photos, prix, disponibilité (affichés par Google dans ses résultats)
export function productLd(product, origin, s, { shipping, returns } = {}) {
  const prices = product.variants.map((v) => v.price_cents).filter((n) => n > 0);
  const price = prices.length ? Math.min(...prices) : product.price_cents;
  const inStock = product.variants.some((v) => v.stock > 0);
  const upcoming = Boolean(product.sales_at);
  const url = `${origin}/product/${product.slug}`;
  const sku = product.variants.length === 1 ? product.variants[0].sku : '';
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    url,
    image: product.images.slice(0, 6).map((k) => origin + media(k)),
    description: (product.seo_description || plain(product.description_html)).slice(0, 5000) || undefined,
    sku: sku || undefined,
    category: product.category_name || undefined,
    brand: { '@type': 'Brand', name: s.site_title || 'LOCO Clothings' },
    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: 'EUR',
      price: (price / 100).toFixed(2),
      itemCondition: 'https://schema.org/NewCondition',
      availability: upcoming ? 'https://schema.org/PreSale' : inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      ...(upcoming ? { availabilityStarts: new Date(product.sales_at.replace(' ', 'T') + 'Z').toISOString() } : {}),
      seller: { '@type': 'Organization', name: s.site_title || 'LOCO Clothings' },
      ...(shipping ? { shippingDetails: shipping } : {}),
      ...(returns ? { hasMerchantReturnPolicy: returns } : {}),
    },
  };
}

// Fil d'Ariane (Accueil › Catégorie › Produit)
export const breadcrumbLd = (origin, items) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: origin + path })),
});

export function layout(c, { title, description, body, active = '', image, bodyClass = '', scripts = [], bare = false, ld = [], ogType = 'website', meta = [] }) {
  const s = c.get('settings');
  const cats = c.get('categories');
  const url = new URL(c.req.url);
  const siteTitle = s.site_title || 'LOCO Clothings';
  const fullTitle = title ? `${title} | ${siteTitle}` : `Official Store - ${siteTitle}`;
  const desc = description || s.seo_description || '';
  const logo = media(s.logo_key);
  const favicon = media(s.favicon_key || s.logo_key);
  const ogImage = image ? url.origin + media(image) : logo ? url.origin + logo : '';
  // Prolongation des retours des fêtes désactivée ou terminée : la page Holiday Returns et ses liens disparaissent
  const holidayOff = !holidayActive(s);
  const giftHidden = s.gift_cards_on !== '1';
  const keepLink = (l) => !(holidayOff && isHolidayLink(l.href, s)) && !(giftHidden && /^\/gift-card(?:[?#]|$)/.test(l.href || ''));
  const banner = s.banner_enabled === '1'
    ? bannerMessages(s).filter((m) => m.text && keepLink({ href: m.link })).map((m) => ({ ...m, text: fillHolidayDates(m.text, s) }))
    : [];
  const decided = /(?:^|;\s*)loco_consent=(?:all|essential)(?:;|$)/.test(c.req.header('cookie') || '');
  const cookies = decided && !c.get('preview') && !['/cookie-policy', '/page/cookie-policy'].includes(url.pathname) ? null : cookieBanner(s);
  // Pop-up de bienvenue (code promo) : jamais sur le paiement, les commandes, les pages légales…
  const welcome = !bare && !WELCOME_SKIP.test(url.pathname) ? getWelcome(s) : null;
  const showWelcome = welcome && (welcome.on || c.get('preview'));
  // Effets saisonniers : ceux du jour (aperçu de l'éditeur : tous, pour les montrer à la demande)
  let fx = null;
  if (!bare && !FX_SKIP.test(url.pathname)) {
    if (c.get('preview')) {
      const all = getSeasons(s);
      // live = effets du jour, joués comme chez les clients tant qu'aucun panneau d'effet n'est ouvert
      fx = { preview: 1, ...all, birthday: { ...all.birthday, ...birthdayPreview(all.birthday, parisToday().y) }, live: activeEffects(s) };
    } else {
      const a = activeEffects(s);
      if (Object.keys(a).length) fx = a;
    }
  }
  const menu = headerMenu(s, cats).filter(keepLink).map((i) => ({ ...i, children: i.children.filter(keepLink) }));
  const footer = footerMenu(s).map((col) => ({ ...col, links: col.links.filter(keepLink) }));
  const ext = (href) => (/^https?:/i.test(href) ? raw('target="_blank" rel="noopener"') : '');
  // Un menu déroulant est « actif » si l'une de ses pages est affichée (ou une fiche produit pour le menu boutique)
  const ddActive = (it) => it.children.some((ch) => isCurrent(ch.href, url.pathname)) || (active === 'shop' && (it.auto_categories || it.href === '/products'));

  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${fullTitle}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url.origin}${url.pathname}">
<meta property="og:type" content="${ogType}">
<meta property="og:url" content="${url.origin}${url.pathname}">
${meta.map(([k, v]) => html`<meta property="${k}" content="${v}">`)}
<meta property="og:site_name" content="${siteTitle}">
<meta property="og:title" content="${title || siteTitle}">
<meta property="og:description" content="${desc}">
${ogImage ? html`<meta property="og:image" content="${ogImage}">` : ''}
${ogImage ? html`<meta name="twitter:card" content="summary_large_image">` : ''}
<meta name="theme-color" content="#000000">
${ld.map(ldJson)}
${favicon ? html`<link rel="icon" href="${favicon}" sizes="any"><link rel="shortcut icon" href="/favicon.ico"><link rel="apple-touch-icon" href="/apple-touch-icon.png">` : ''}
<link rel="preload" href="/fonts/roboto-mono-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=46">
<style>${raw(themeCss(s))}</style>
${scripts.map((src) => html`<script src="${src}" defer></script>`)}
<script src="/js/site.js?v=37" defer></script>
${fx ? html`<script src="/js/seasons.js?v=11" defer data-fx="${JSON.stringify(fx)}"></script>` : ''}
${c.get('preview') ? html`<script src="/admin-assets/editor-frame.js?v=10" defer></script>` : ''}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
${c.get('closedNotice') ? html`<div class="closed-notice">Your shop is closed. Only you can see it, because you are logged in as admin.</div>` : ''}
${bare ? '' : html`${banner.length ? html`<div class="banner" data-section="banner" ${banner.length > 1 ? raw(`data-banner="${bannerInterval(s)}"`) : ''} role="region" aria-label="Announcements">
  <div class="banner-track">${banner.map((m, i) => html`<p class="banner-msg${i === 0 ? ' is-on' : ''}" ${i ? raw('aria-hidden="true"') : ''}>${m.text}${m.link ? html` <a href="${m.link}" ${i ? raw('tabindex="-1"') : ''}>${m.link_text || 'Learn more'} →</a>` : ''}</p>`)}</div>
</div>` : ''}
<header class="hdr" id="hdr" data-section="header">
  <div class="container hdr-in">
    <button class="icon-btn burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mnav" data-menu-toggle>
      <span class="when-closed">${icons.menu()}</span><span class="when-open">${icons.close()}</span>
    </button>
    <a class="logo" href="/" aria-label="${siteTitle} – Home">${logo ? html`<img src="${logo}" alt="${siteTitle}">` : siteTitle}</a>
    <nav class="nav" aria-label="Main">
      ${menu.map((it, n) => (it.children.length ? html`
      <div class="dd" data-dd>
        <button type="button" class="dd-btn ${ddActive(it) ? 'is-active' : ''}" aria-expanded="false" data-dd-btn>${it.label} ${icons.chevronDown()}</button>
        <div class="dd-menu" data-dd-menu>
          ${it.children.map((ch) => html`<a href="${ch.href}" ${ext(ch.href)} class="${isCurrent(ch.href, url.pathname) ? 'is-active' : ''}">${ch.label}</a>`)}
        </div>
      </div>` : html`<a href="${it.href}" ${ext(it.href)} class="${isCurrent(it.href, url.pathname) ? 'is-active' : ''}">${it.label}</a>`))}
    </nav>
    <div class="hdr-icons">
      <button class="icon-btn" type="button" aria-label="Search" data-search-open>${icons.search()}</button>
      <a class="icon-btn cart-link" href="/cart" aria-label="Cart" aria-controls="cart-drawer" data-cart-open>${icons.cart()}<span class="cart-count" data-cart-count hidden></span></a>
    </div>
  </div>
  <div class="search-bar" data-search hidden>
    <form class="container search-form" action="/search" method="get" role="search">
      ${icons.search()}
      <input type="search" name="q" placeholder="Search" aria-label="Search products" autocomplete="off" spellcheck="false"
        role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list" data-search-input>
      <button class="search-close" type="button" aria-label="Close search" data-search-close>${icons.close()}</button>
    </form>
    <div class="search-results" id="search-results" role="listbox" data-search-results hidden></div>
  </div>
</header>

<div class="mnav" id="mnav" data-mnav hidden>
  <div class="mnav-track" data-mnav-track>
    <nav class="mnav-panel" aria-label="Mobile">
      ${menu.map((it, n) => (it.children.length
        ? html`<button type="button" class="mnav-next" data-mnav-sub="${n}">${it.label} ${icons.chevronRight()}</button>`
        : html`<a href="${it.href}" ${ext(it.href)} class="${isCurrent(it.href, url.pathname) ? 'is-active' : ''}">${it.label}</a>`))}
    </nav>
    <div class="mnav-panel">
      ${menu.map((it, n) => (it.children.length ? html`
      <nav class="mnav-sub" data-sub="${n}" aria-label="${it.label}" hidden>
        <button type="button" class="mnav-back" data-mnav-back>${icons.chevronLeft()} ${it.label}</button>
        ${it.children.map((ch) => html`<a href="${ch.href}" ${ext(ch.href)}>${ch.label}</a>`)}
      </nav>` : ''))}
    </div>
  </div>
</div>

`}
<main id="main">${body}</main>

${bare ? '' : html`<footer class="ftr" data-section="footer">
  <div class="ftr-top">
    <div class="ftr-cols">
      ${footer.map((col) => html`<div>${col.title ? html`<h2>${col.title}</h2>` : ''}
        ${col.links.map((l) => html`<a href="${l.href}" ${ext(l.href)}>${l.label}</a>`)}</div>`)}
    </div>
    <div class="ftr-social">
      ${s.instagram_url ? html`<a href="${s.instagram_url}" target="_blank" rel="noopener" aria-label="Instagram">${icons.instagram()}</a>` : ''}
      ${s.tiktok_url ? html`<a href="${s.tiktok_url}" target="_blank" rel="noopener" aria-label="TikTok">${icons.tiktok()}</a>` : ''}
    </div>
  </div>
  <div class="ftr-bottom"><div class="container"><span class="egg" data-egg>© ${new Date().getFullYear()} <strong>${s.footer_copyright || 'LOCO Clothings'}</strong></span>${s.footer_note ? html`<span class="ftr-note">${s.footer_note}</span>` : ''}</div></div>
</footer>
${cookies ? html`<div class="cookie-bar" data-cookie-bar data-section="cookies" hidden role="dialog" aria-label="Cookies">
  <p>${cookies.text} <a href="/cookie-policy">Cookie Policy</a></p>
  <div class="cookie-btns"><button type="button" class="btn btn-outline" data-cookie="essential">Essential only</button><button type="button" class="btn btn-light" data-cookie="all">Accept</button></div>
</div>` : ''}
${showWelcome ? welcomePopup(welcome, turnstileKey(c.env || {})) : ''}
<div class="drawer-shade" data-drawer-shade hidden></div>
<aside class="drawer" id="cart-drawer" data-drawer role="dialog" aria-modal="true" aria-label="Cart" hidden>
  <div class="drawer-head">
    <h2>Cart <span class="muted" data-cart-items></span></h2>
    <button class="icon-btn" type="button" aria-label="Close cart" data-drawer-close>${icons.close()}</button>
  </div>
  <div class="drawer-body">
    <div class="cart-empty" data-cart-empty hidden>
      <span class="cart-empty-icon">${icons.cart(20)}</span>
      <p>Your cart is empty</p>
      <a class="btn btn-outline" href="/products">Explore Products</a>
    </div>
    <ul class="cart-lines" data-cart-lines></ul>
  </div>
  <div class="drawer-foot" data-cart-full hidden>
    <div class="row"><span>Subtotal</span><strong data-cart-subtotal>€0.00</strong></div>
    <ul class="offer-notes" data-cart-offers hidden></ul>
    <p class="muted">Shipping calculated at checkout.</p>
    <a class="btn btn-light" href="/checkout">Checkout</a>
    <a class="drawer-view" href="/cart">View cart</a>
  </div>
</aside>
`}
</body>
</html>`;
}

export { raw };

// ---------- Pop-up de bienvenue ----------
const escHtml = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
// {{offer}} en gras, {{email}} rempli par le navigateur, retours à la ligne gardés
const wcText = (t, w) => raw(escHtml(t).replace(/\{\{\s*offer\s*\}\}/g, `<b>${escHtml(offerText(w))}</b>`).replace(/\{\{\s*email\s*\}\}/g, '<b data-wc-email></b>').replace(/\n/g, '<br>'));
const WC_ARROW = raw('<svg viewBox="0 0 18 18" fill="none" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5" stroke="currentColor" stroke-width="1.6"/></svg>');
const WC_X = raw('<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" stroke="currentColor" stroke-width="1.4"/></svg>');
const WC_COPY = raw('<svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="4.5" y="4.5" width="8" height="8" stroke="currentColor"/><path d="M9.5 2.5V1.5h-8v8h1" stroke="currentColor"/></svg>');
const WC_MAIL = raw('<svg viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="1" y="3" width="12" height="8.5" stroke="currentColor"/><path d="M1.5 3.5 7 8l5.5-4.5" stroke="currentColor"/></svg>');
const welcomePopup = (w, siteKey) => html`<div class="wc" data-welcome data-section="welcome" hidden data-delay="${w.delay}" data-again="${w.again_days}" data-on="${w.on ? '1' : '0'}"${siteKey ? html` data-key="${siteKey}"` : ''}>
  <div class="wc-shade" data-wc-close></div>
  <div class="wc-box" role="dialog" aria-modal="true" aria-labelledby="wc-title">
    <button type="button" class="wc-x" data-wc-close aria-label="Close">${WC_X}</button>
    <form class="wc-body" data-wc-form novalidate>
      <h2 id="wc-title">${wcText(w.title, w)}</h2>
      <p>${wcText(w.text, w)}</p>
      <div class="wc-f"><input type="email" name="email" required maxlength="254" autocomplete="email" inputmode="email" placeholder="${w.placeholder}" aria-label="${w.placeholder}"><button type="submit" aria-label="Get my code">${WC_ARROW}</button></div>
      <input class="hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
      ${w.show_consent ? html`<label class="wc-chk"><input type="checkbox" name="consent"><span>${w.consent_text}</span></label>` : ''}
      <div class="wc-captcha" data-wc-captcha></div>
      <p class="wc-err" data-wc-err role="alert" hidden></p>
    </form>
    <div class="wc-body wc-done" data-wc-done hidden>
      <h2 data-wc-t="screen">${wcText(w.done_title, w)}</h2><h2 data-wc-t="email">${wcText(w.done_title_email, w)}</h2>
      <p data-wc-p="screen">${wcText(w.done_screen, w)}</p><p data-wc-p="email">${wcText(w.done_email, w)}</p><p data-wc-p="confirm">${wcText(w.done_confirm, w)}</p>
      <div class="wc-code" data-wc-code hidden><b data-wc-codev>${w.prefix}-7K2M9Q</b><button type="button" data-wc-copy>${WC_COPY}<span>Copy</span></button></div>
      <p class="wc-ok" data-wc-ok hidden>${WC_MAIL}We also sent it to your inbox.</p>
    </div>
    <div class="wc-foot">
      <div class="wc-terms">${termsLine(w)}<br><a href="/page/terms-and-conditions">Terms</a> · <a href="/page/privacy-policy">Privacy</a></div>
      <div class="wc-btns"><button type="button" class="wc-o" data-wc-close data-wc-no>${w.btn_no}</button><a class="wc-w" href="${w.shop_link}" data-wc-shop>${w.btn_shop}</a></div>
    </div>
  </div>
</div>`;
