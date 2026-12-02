import { html, raw } from 'hono/html';
import { icons } from './icons.js';

export const media = (key) => (key ? `/media/${key.split('/').map(encodeURIComponent).join('/')}` : '');
export const money = (cents) => `€${(cents / 100).toFixed(2)}`;

// Carte produit (grilles de l'accueil, de la boutique et des catégories)
export const productCard = (p) => html`
  <a class="card" href="/product/${p.slug}">
    <div class="card-img${p.image_key_2 ? ' has-alt' : ''}">
      ${p.image_key ? html`<img src="${media(p.image_key)}" alt="${p.name}" loading="lazy" width="640" height="640">` : ''}
      ${p.image_key_2 ? html`<img class="alt" src="${media(p.image_key_2)}" alt="" loading="lazy" width="640" height="640">` : ''}
      ${p.sales_at ? html`<span class="badge">Available ${new Date(p.sales_at.replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit' }).replace('/', '.')}</span>` : p.stock <= 0 ? html`<span class="badge">Sold out</span>` : ''}
    </div>
    <h3 class="card-name">${p.name}</h3>
    <p class="card-price">${money(p.price_cents)}</p>
  </a>`;

export const productGrid = (products) =>
  products.length
    ? html`<div class="grid">${products.map(productCard)}</div>`
    : html`<p class="empty-note">No products found.</p>`;

export const breadcrumb = (items) => html`
  <nav class="crumbs" aria-label="Breadcrumb">
    ${items.map((it, i) =>
      i < items.length - 1
        ? html`<a href="${it.href}">${it.label}</a><span class="sep"> / </span>`
        : html`<span aria-current="page">${it.label}</span>`)}
  </nav>`;

export function layout(c, { title, description, body, active = '', image, bodyClass = '', scripts = [] }) {
  const s = c.get('settings');
  const cats = c.get('categories');
  const url = new URL(c.req.url);
  const siteTitle = s.site_title || 'LOCO Clothings';
  const fullTitle = title ? `${title} | ${siteTitle}` : `Official Store - ${siteTitle}`;
  const desc = description || s.seo_description || '';
  const logo = media(s.logo_key);
  const favicon = media(s.favicon_key || s.logo_key);
  const ogImage = image ? url.origin + media(image) : logo ? url.origin + logo : '';
  const banner = s.banner_enabled === '1' && s.banner_text;
  const navLink = (href, label, key) =>
    html`<a href="${href}" class="${active === key ? 'is-active' : ''}">${label}</a>`;

  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${fullTitle}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${url.origin}${url.pathname}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${siteTitle}">
<meta property="og:title" content="${title || siteTitle}">
<meta property="og:description" content="${desc}">
${ogImage ? html`<meta property="og:image" content="${ogImage}">` : ''}
<meta name="theme-color" content="#000000">
${favicon ? html`<link rel="icon" href="${favicon}">` : ''}
<link rel="preload" href="/fonts/roboto-mono-400.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=5">
${scripts.map((src) => html`<script src="${src}" defer></script>`)}
<script src="/js/site.js?v=6" defer></script>
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Skip to content</a>
${banner ? html`<div class="banner"><p>${s.banner_text}${s.banner_link ? html` <a href="${s.banner_link}">${s.banner_link_text || 'Learn more'} →</a>` : ''}</p></div>` : ''}
<header class="hdr" id="hdr">
  <div class="container hdr-in">
    <button class="icon-btn burger" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mnav" data-menu-toggle>
      <span class="when-closed">${icons.menu()}</span><span class="when-open">${icons.close()}</span>
    </button>
    <a class="logo" href="/" aria-label="${siteTitle} – Home">${logo ? html`<img src="${logo}" alt="${siteTitle}">` : siteTitle}</a>
    <nav class="nav" aria-label="Main">
      ${navLink('/', 'HOME', 'home')}
      <div class="dd" data-dd>
        <button type="button" class="dd-btn ${active === 'shop' ? 'is-active' : ''}" aria-expanded="false" data-dd-btn>SHOP ${icons.chevronDown()}</button>
        <div class="dd-menu" data-dd-menu>
          <a href="/products">ALL PRODUCTS</a>
          ${cats.map((cat) => html`<a href="/category/${cat.slug}">${cat.name}</a>`)}
        </div>
      </div>
      ${navLink('/page/faq', 'FAQ', 'faq')}
    </nav>
    <div class="hdr-icons">
      <button class="icon-btn" type="button" aria-label="Search" data-search-open>${icons.search()}</button>
      <a class="icon-btn cart-link" href="/cart" aria-label="Cart">${icons.cart()}<span class="cart-count" data-cart-count hidden></span></a>
    </div>
  </div>
  <div class="search-bar" data-search hidden>
    <form class="container" action="/search" method="get" role="search">
      <input type="search" name="q" placeholder="Search products" aria-label="Search products" autocomplete="off">
      <button class="icon-btn" type="submit" aria-label="Search">${icons.search()}</button>
    </form>
  </div>
</header>

<div class="mnav" id="mnav" data-mnav hidden>
  <div class="mnav-track" data-mnav-track>
    <nav class="mnav-panel" aria-label="Mobile">
      ${navLink('/', 'HOME', 'home')}
      <button type="button" class="mnav-next" data-mnav-sub>SHOP ${icons.chevronRight()}</button>
      ${navLink('/page/faq', 'FAQ', 'faq')}
    </nav>
    <nav class="mnav-panel" aria-label="Shop">
      <button type="button" class="mnav-back" data-mnav-back>${icons.chevronLeft()} SHOP</button>
      <a href="/products">ALL PRODUCTS</a>
      ${cats.map((cat) => html`<a href="/category/${cat.slug}">${cat.name}</a>`)}
    </nav>
  </div>
</div>

<main id="main">${body}</main>

<footer class="ftr">
  <div class="ftr-top">
    <div class="ftr-cols">
      <div><h2>Legal</h2>
        <a href="/page/terms-and-conditions">Terms and Conditions</a>
        <a href="/page/privacy-policy">Privacy Policy</a>
        <a href="/cookie-policy">Cookie Policy</a></div>
      <div><h2>Customer Care</h2>
        <a href="/contact">Contact</a>
        <a href="/page/faq">FAQ</a>
        ${s.holiday_link_visible === '0' ? '' : html`<a href="/page/holiday-season-2026">Holiday Returns</a>`}</div>
      <div><h2>Transparency</h2>
        <a href="/page/ai-disclosure">AI Disclosure</a></div>
    </div>
    <div class="ftr-social">
      ${s.instagram_url ? html`<a href="${s.instagram_url}" target="_blank" rel="noopener" aria-label="Instagram">${icons.instagram()}</a>` : ''}
      ${s.tiktok_url ? html`<a href="${s.tiktok_url}" target="_blank" rel="noopener" aria-label="TikTok">${icons.tiktok()}</a>` : ''}
    </div>
  </div>
  <div class="ftr-bottom"><div class="container">© ${new Date().getFullYear()} <strong>LOCO Clothings</strong></div></div>
</footer>
</body>
</html>`;
}

export { raw };
