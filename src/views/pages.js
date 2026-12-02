import { html, raw } from 'hono/html';
import { icons } from './icons.js';
import { breadcrumb, media, money, productGrid } from './layout.js';
import { SORTS } from '../db.js';

// ---------- Accueil ----------
export const homeView = ({ slides, featured, settings }) => html`
  <section class="hero" data-slider>
    <div class="hero-track">
      ${slides.map((sl, i) => html`
        <div class="slide${sl.image_key ? ' has-img' : ''}${i === 0 ? ' is-on' : ''}" data-slide>
          ${sl.image_key ? html`<img class="slide-img" src="${media(sl.image_key)}" alt="" ${i === 0 ? '' : raw('loading="lazy"')}>` : ''}
          <div class="container slide-text">
            ${sl.title ? (i === 0 ? html`<h1 class="hero-title">${sl.title}</h1>` : html`<h2 class="hero-title">${sl.title}</h2>`) : ''}
            ${sl.subtitle ? html`<p class="hero-sub">${sl.subtitle}</p>` : ''}
            ${sl.button_text && sl.button_link ? html`<a class="btn btn-light hero-btn" href="${sl.button_link}">${sl.button_text}</a>` : ''}
          </div>
        </div>`)}
    </div>
    ${slides.length > 1 ? html`<div class="hero-dots">${slides.map((_, i) => html`<button type="button" aria-label="Slide ${i + 1}" data-dot="${i}" class="${i === 0 ? 'is-on' : ''}"></button>`)}</div>` : ''}
  </section>

  <section class="section container">
    ${productGrid(featured)}
    <a class="explore" href="/products">Explore Products ${icons.arrowRight()}</a>
  </section>

  ${settings.quote ? html`<section class="section container quote"><p>${settings.quote}</p></section>` : ''}
`;

// ---------- Sélecteur de tri / catégorie ----------
const select = (name, label, options, value) => html`
  <label class="field">
    <span class="label">${label}</span>
    <span class="select">
      <select name="${name}" data-autosubmit>
        ${options.map(([v, l]) => html`<option value="${v}" ${v === value ? raw('selected') : ''}>${l}</option>`)}
      </select>${icons.chevronDown()}
    </span>
  </label>`;

const sortOptions = Object.entries(SORTS).map(([k, v]) => [k, v.label]);

// ---------- Tous les produits ----------
export const productsView = ({ products, categories, sort }) => html`
  <div class="container page">
    ${breadcrumb([{ href: '/', label: 'Home' }, { label: 'Products' }])}
    <div class="list-head">
      <h1 class="h1">Explore Products</h1>
      <form class="filters" method="get" action="/products" data-filter-form>
        ${select('category', 'Categories', [['', 'All'], ...categories.map((c) => [c.slug, c.name])], '')}
        ${select('sort', 'Sort by', sortOptions, sort)}
      </form>
    </div>
    ${productGrid(products)}
  </div>`;

// ---------- Catégorie ----------
export const categoryView = ({ category, products, sort }) => html`
  <div class="container page">
    ${breadcrumb([{ href: '/', label: 'Home' }, { href: '/products', label: 'Products' }, { label: category.name }])}
    <div class="list-head">
      <h1 class="h1">${category.name}</h1>
      <form class="filters one" method="get" data-filter-form>
        ${select('sort', 'Sort by', sortOptions, sort)}
      </form>
    </div>
    ${productGrid(products)}
  </div>`;

// ---------- Recherche ----------
export const searchView = ({ q, products }) => html`
  <div class="container page">
    ${breadcrumb([{ href: '/', label: 'Home' }, { label: 'Search' }])}
    <h1 class="h1">Search</h1>
    <form class="search-page" action="/search" method="get" role="search">
      <input type="search" name="q" value="${q}" placeholder="Search products" aria-label="Search products">
      <button class="btn btn-light" type="submit">Search</button>
    </form>
    ${q ? html`<p class="count">${products.length} result${products.length === 1 ? '' : 's'} for “${q}”</p>${productGrid(products)}` : ''}
  </div>`;

// ---------- Fiche produit ----------
export function productView({ product: p, others, url }) {
  const sizes = [...new Set(p.variants.map((v) => v.size).filter(Boolean))];
  const colors = [...new Set(p.variants.map((v) => v.color).filter(Boolean))];
  const firstAvail = p.variants.find((v) => v.stock > 0) || p.variants[0];
  const totalStock = p.variants.reduce((n, v) => n + Math.max(0, v.stock), 0);
  const variantsJson = JSON.stringify(p.variants.map(({ id, size, color, price_cents, stock }) => ({ id, size, color, price_cents, stock })));
  const share = encodeURIComponent(url);
  const shareText = encodeURIComponent(p.name);
  const optionGroup = (label, key, values) => html`
    <fieldset class="opt" data-opt="${key}">
      <legend class="label">${label}</legend>
      <div class="opt-list">
        ${values.map((v) => html`<label class="chip"><input type="radio" name="${key}" value="${v}" ${firstAvail && firstAvail[key] === v ? raw('checked') : ''}><span>${v}</span></label>`)}
      </div>
    </fieldset>`;

  return html`
  <div class="container page">
    ${breadcrumb([
      { href: '/', label: 'Home' },
      { href: '/products', label: 'Products' },
      ...(p.category_slug ? [{ href: `/category/${p.category_slug}`, label: p.category_name }] : []),
      { label: p.name },
    ])}
    <div class="pdp">
      <div class="gallery" data-gallery>
        <div class="gallery-main" data-gallery-main>
          ${p.images.map((k, i) => html`<img src="${media(k)}" alt="${p.name} – image ${i + 1}" width="640" height="640" ${i === 0 ? '' : raw('loading="lazy"')}>`)}
        </div>
        ${p.images.length > 1 ? html`<div class="thumbs">${p.images.map((k, i) => html`
          <button type="button" class="${i === 0 ? 'is-on' : ''}" data-thumb="${i}" aria-label="Show image ${i + 1}"><img src="${media(k)}" alt="" loading="lazy" width="85" height="85"></button>`)}</div>` : ''}
      </div>

      <div class="pdp-info">
        <h1 class="pdp-name">${p.name}</h1>
        <p class="pdp-price" data-price>${money(firstAvail ? firstAvail.price_cents : p.price_cents)}</p>

        <form class="buy" data-buy data-variants="${variantsJson}">
          ${sizes.length ? optionGroup('Size', 'size', sizes) : ''}
          ${colors.length ? optionGroup('Color', 'color', colors) : ''}
          <div class="label">Quantity</div>
          <div class="qty" data-qty>
            <button type="button" aria-label="Decrease quantity" data-qty-dec>${icons.minus()}</button>
            <input type="number" name="qty" value="1" min="1" max="99" inputmode="numeric" aria-label="Quantity">
            <button type="button" aria-label="Increase quantity" data-qty-inc>${icons.plus()}</button>
          </div>
          <p class="stock-note" data-stock-note ${totalStock > 0 ? raw('hidden') : ''}>Sold out</p>
          <button class="btn btn-light" type="submit" name="action" value="buy" data-buy-btn ${totalStock > 0 ? '' : raw('disabled')}>Buy now</button>
          <button class="btn btn-outline" type="submit" name="action" value="add" data-add-btn ${totalStock > 0 ? '' : raw('disabled')}>Add to cart ${icons.cart(18)}</button>
          <p class="added" data-added role="status" hidden>Added to cart. <a href="/cart">View cart →</a></p>
        </form>

        <div class="label">Share</div>
        <div class="share">
          <a href="https://www.facebook.com/sharer/sharer.php?u=${share}" target="_blank" rel="noopener" aria-label="Share on Facebook">${icons.facebook()}</a>
          <a href="https://twitter.com/intent/tweet?url=${share}&text=${shareText}" target="_blank" rel="noopener" aria-label="Share on X">${icons.x()}</a>
          <a href="https://pinterest.com/pin/create/button/?url=${share}&description=${shareText}" target="_blank" rel="noopener" aria-label="Share on Pinterest">${icons.pinterest()}</a>
          <button type="button" data-share="${url}" aria-label="Share link">${icons.share()}</button>
        </div>

        <div class="rich">${raw(p.description_html)}</div>
      </div>
    </div>

    ${others.length ? html`<section class="others"><h2 class="h2">Other products</h2>${productGrid(others)}</section>` : ''}
  </div>`;
}

// ---------- Page de texte (FAQ, légal…) ----------
export const textPageView = (page) => html`
  <div class="container page text-page">
    <h1 class="h1">${page.title}</h1>
    <div class="rich">${raw(page.body_html)}</div>
  </div>`;

// ---------- Panier (rempli par le navigateur, prix vérifiés par le serveur) ----------
export const cartView = () => html`
  <div class="container page cart-page" data-cart-page>
    <h1 class="h1-sm">Shopping Cart</h1>
    <p class="count" data-cart-items>0 ITEMS</p>
    <div class="cart-empty" data-cart-empty hidden>
      <span class="cart-empty-icon">${icons.cart(20)}</span>
      <p>Your cart is empty</p>
      <a class="btn btn-outline" href="/products">Explore Products</a>
    </div>
    <div class="cart-full" data-cart-full hidden>
      <ul class="cart-lines" data-cart-lines></ul>
      <div class="cart-summary">
        <div class="row"><span>Subtotal</span><strong data-cart-subtotal>€0.00</strong></div>
        <p class="muted">Shipping calculated at checkout.</p>
        <a class="btn btn-light" href="/checkout">Checkout</a>
      </div>
    </div>
    <noscript><p>Please enable JavaScript to use the cart.</p></noscript>
  </div>`;

export const checkoutSoonView = () => html`
  <div class="container page text-page">
    <h1 class="h1-sm">Checkout</h1>
    <p>Online payment with SumUp is being set up (step 2). Your cart is saved.</p>
    <p><a class="btn btn-outline" href="/cart">Back to cart</a></p>
  </div>`;

// ---------- Contact ----------
export const contactView = ({ sent, error, values = {} }) => html`
  <div class="container page contact">
    <h1 class="h1">Contact Us</h1>
    ${sent ? html`<p class="notice ok" role="status">Thank you! Your message has been sent. We'll get back to you as soon as possible.</p>` : ''}
    ${error ? html`<p class="notice err" role="alert">${error}</p>` : ''}
    <form method="post" action="/contact" class="form">
      <label class="field"><span class="label">Name</span><input name="name" required maxlength="100" autocomplete="name" value="${values.name || ''}"></label>
      <label class="field"><span class="label">Email</span><input name="email" type="email" required maxlength="200" autocomplete="email" value="${values.email || ''}"></label>
      <label class="field"><span class="label">Subject</span><input name="subject" maxlength="200" value="${values.subject || ''}"></label>
      <label class="field"><span class="label">Message</span><textarea name="message" required rows="7" maxlength="5000">${values.message || ''}</textarea></label>
      <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="consent"><input type="checkbox" name="consent" required>
        <span>By sending a message, I accept the <a href="/page/terms-and-conditions">Terms and Conditions</a>, and the <a href="/page/privacy-policy">Privacy Policy</a>, and I authorize LOCO Clothings to process my data in order to respond to my message.</span></label>
      <button class="btn btn-light" type="submit">Send</button>
    </form>
  </div>`;

export const notFoundView = () => html`
  <div class="container page text-page">
    <h1 class="h1">Page not found</h1>
    <p>The page you're looking for doesn't exist.</p>
    <p><a class="explore" href="/products">Explore Products ${icons.arrowRight()}</a></p>
  </div>`;
