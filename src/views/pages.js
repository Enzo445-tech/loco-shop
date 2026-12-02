import { html, raw } from 'hono/html';
import { icons } from './icons.js';
import { breadcrumb, media, money, productGrid } from './layout.js';
import { SORTS } from '../db.js';
import { SECTION_TYPES } from '../theme.js';

// ---------- Accueil ----------
const paragraphs = (t) => String(t || '').split(/\n{2,}/).map((p) => html`<p>${p.split('\n').map((l, i) => (i ? html`<br>${l}` : l))}</p>`);
const linkAttrs = (href) => (/^https?:/i.test(href) ? raw(' target="_blank" rel="noopener"') : '');

const SECTIONS = {
  slideshow: (sec, _d, first) => (sec.slides.length ? html`
  <section class="hero" data-slider data-interval="${sec.interval}">
    <div class="hero-track">
      ${sec.slides.map((sl, i) => html`
        <div class="slide${sl.image_key ? ' has-img' : ''}${i === 0 ? ' is-on' : ''}" data-slide>
          ${sl.image_key ? html`<img class="slide-img" src="${media(sl.image_key)}" alt="" ${i === 0 && first ? '' : raw('loading="lazy"')}>` : ''}
          <div class="container slide-text">
            ${sl.title ? (i === 0 && first ? html`<h1 class="hero-title">${sl.title}</h1>` : html`<h2 class="hero-title">${sl.title}</h2>`) : ''}
            ${sl.subtitle ? html`<p class="hero-sub">${sl.subtitle}</p>` : ''}
            ${sl.button_text && sl.button_link ? html`<a class="btn btn-light hero-btn" href="${sl.button_link}"${linkAttrs(sl.button_link)}>${sl.button_text}</a>` : ''}
          </div>
        </div>`)}
    </div>
    ${sec.slides.length > 1 ? html`<div class="hero-dots">${sec.slides.map((_, i) => html`<button type="button" aria-label="Slide ${i + 1}" data-dot="${i}" class="${i === 0 ? 'is-on' : ''}"></button>`)}</div>` : ''}
  </section>` : html`<section class="hero"><div class="container slide-text"><p class="muted-note">Empty slideshow</p></div></section>`),
  products: (sec, d) => html`
  <section class="section container">
    ${sec.title ? html`<h2 class="h2 sec-title">${sec.title}</h2>` : ''}
    ${productGrid(d.products[sec.id] || [])}
    ${sec.button_text && sec.button_link ? html`<a class="explore" href="${sec.button_link}"${linkAttrs(sec.button_link)}>${sec.button_text} ${icons.arrowRight()}</a>` : ''}
  </section>`,
  quote: (sec) => (sec.text ? html`<section class="section container quote"><p>${sec.text}</p></section>` : ''),
  image_text: (sec) => html`
  <section class="section container imgtext ${sec.image_side === 'right' ? 'is-right' : ''}">
    <div class="imgtext-img">${sec.image_key ? html`<img src="${media(sec.image_key)}" alt="" loading="lazy">` : html`<div class="img-ph"></div>`}</div>
    <div class="imgtext-body">
      ${sec.title ? html`<h2 class="h2">${sec.title}</h2>` : ''}
      <div class="imgtext-text">${paragraphs(sec.text)}</div>
      ${sec.button_text && sec.button_link ? html`<a class="btn btn-outline imgtext-btn" href="${sec.button_link}"${linkAttrs(sec.button_link)}>${sec.button_text}</a>` : ''}
    </div>
  </section>`,
  image: (sec) => {
    const img = sec.image_key ? html`<img src="${media(sec.image_key)}" alt="${sec.title}" loading="lazy">` : html`<div class="img-ph wide"></div>`;
    return html`<section class="bigimg">${sec.link ? html`<a href="${sec.link}"${linkAttrs(sec.link)}>${img}</a>` : img}${sec.title ? html`<p class="bigimg-title">${sec.title}</p>` : ''}</section>`;
  },
  text: (sec) => html`
  <section class="section container textsec ${sec.align === 'left' ? '' : 'is-center'}">
    ${sec.title ? html`<h2 class="h2">${sec.title}</h2>` : ''}
    <div class="textsec-body">${paragraphs(sec.text)}</div>
  </section>`,
};

export const homeView = ({ sections, data }) => {
  let first = true;
  return html`${sections.filter((x) => !x.hidden).map((sec) => {
    const out = html`<div class="hs" data-section="home" data-id="${sec.id}" data-label="${SECTION_TYPES[sec.type]}">${SECTIONS[sec.type](sec, data, first)}</div>`;
    if (sec.type === 'slideshow') first = false;
    return out;
  })}`;
};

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
  const upcoming = p.sales_at ? new Date(p.sales_at.replace(' ', 'T') + 'Z') : null;
  const canBuy = !upcoming && totalStock > 0;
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

        ${upcoming ? html`
        <div class="countdown" data-countdown="${upcoming.toISOString()}" role="timer" aria-live="off">
          <p class="cd-label">Available in</p>
          <div class="cd-time">
            <span><b data-cd="d">--</b><small>days</small></span><span><b data-cd="h">--</b><small>hours</small></span>
            <span><b data-cd="m">--</b><small>min</small></span><span><b data-cd="s">--</b><small>sec</small></span>
          </div>
          <p class="cd-date">${upcoming.toLocaleString('en-GB', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' })} (Paris time)</p>
        </div>` : ''}
        <form class="buy" data-buy data-variants="${variantsJson}" ${upcoming ? raw('data-upcoming') : ''}>
          ${sizes.length ? optionGroup('Size', 'size', sizes) : ''}
          ${colors.length ? optionGroup('Color', 'color', colors) : ''}
          <div class="label">Quantity</div>
          <div class="qty" data-qty>
            <button type="button" aria-label="Decrease quantity" data-qty-dec>${icons.minus()}</button>
            <input type="number" name="qty" value="1" min="1" max="99" inputmode="numeric" aria-label="Quantity">
            <button type="button" aria-label="Increase quantity" data-qty-inc>${icons.plus()}</button>
          </div>
          <p class="stock-note" data-stock-note ${upcoming || totalStock > 0 ? raw('hidden') : ''}>Sold out</p>
          <button class="btn btn-light" type="submit" name="action" value="buy" data-buy-btn ${canBuy ? '' : raw('disabled')}>Buy now</button>
          <button class="btn btn-outline" type="submit" name="action" value="add" data-add-btn ${canBuy ? '' : raw('disabled')}>Add to cart ${icons.cart(18)}</button>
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
  <div class="container page text-page" data-section="page" data-id="${page.slug}">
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

// ---------- Paiement ----------
const field = (name, label, attrs = '', value = '') => html`
  <label class="field"><span class="label">${label}</span><input name="${name}" value="${value}" ${raw(attrs)}></label>`;

export const checkoutView = ({ countries, settings, configured, test }) => html`
  <div class="container page checkout" data-checkout
       data-ship="${settings.shipping_price_cents || '0'}" data-free="${settings.free_shipping_threshold_cents || ''}">
    <h1 class="h1-sm">Checkout</h1>
    ${test ? html`<p class="notice test" role="note"><strong>TEST MODE</strong> — no real payment. Use a SumUp test card.</p>` : ''}
    ${configured ? '' : html`<p class="notice err" role="alert">Online payment is not available right now. Please try again later.</p>`}
    <div class="co-grid">
      <div class="co-main">
        <form class="form co-form" data-co-form novalidate>
          <fieldset><legend class="co-legend">Contact</legend>
            ${field('email', 'Email', 'type="email" required autocomplete="email" maxlength="200" inputmode="email"')}
          </fieldset>
          <fieldset><legend class="co-legend">Delivery</legend>
            <label class="field"><span class="label">Country</span>
              <span class="select"><select name="country" required autocomplete="country">
                ${countries.map(([code, name]) => html`<option value="${code}" ${code === 'FR' ? raw('selected') : ''}>${name}</option>`)}
              </select>${icons.chevronDown()}</span></label>
            <div class="two">
              ${field('first_name', 'First name', 'required autocomplete="given-name" maxlength="80"')}
              ${field('last_name', 'Last name', 'required autocomplete="family-name" maxlength="80"')}
            </div>
            ${field('address1', 'Address', 'required autocomplete="address-line1" maxlength="150"')}
            ${field('address2', 'Apartment, suite, etc. (optional)', 'autocomplete="address-line2" maxlength="150"')}
            <div class="two">
              ${field('postal_code', 'Postal code', 'required autocomplete="postal-code" maxlength="20"')}
              ${field('city', 'City', 'required autocomplete="address-level2" maxlength="100"')}
            </div>
            ${field('phone', 'Phone (optional, for delivery)', 'type="tel" autocomplete="tel" maxlength="40"')}
          </fieldset>
          <label class="consent"><input type="checkbox" name="terms" required>
            <span>I have read and accept the <a href="/page/terms-and-conditions" target="_blank">Terms and Conditions</a> and the <a href="/page/privacy-policy" target="_blank">Privacy Policy</a>.</span></label>
          <p class="notice err" data-co-error role="alert" hidden></p>
          <button class="btn btn-light" type="submit" data-co-submit ${configured ? '' : raw('disabled')}>Continue to payment</button>
        </form>

        <section class="co-pay" data-co-pay hidden>
          <div class="co-pay-head"><h2 class="co-legend">Payment</h2><button type="button" class="link" data-co-edit>Edit details</button></div>
          <p class="co-ship-to" data-co-ship-to></p>
          <div id="sumup-card" class="sumup-box"></div>
          <p class="notice err" data-pay-error role="alert" hidden></p>
          <p class="muted secure">Secure payment by SumUp. Card details never pass through our website.</p>
        </section>
      </div>

      <aside class="co-summary">
        <h2 class="co-legend">Order summary</h2>
        <ul class="sum-lines" data-sum-lines></ul>
        <div class="row"><span>Subtotal</span><span data-sum-subtotal>€0.00</span></div>
        <div class="row" data-sum-discount-row hidden><span>Discount <span data-sum-code></span></span><span data-sum-discount></span></div>
        <div class="row"><span>Shipping</span><span data-sum-shipping>—</span></div>
        <div class="row total"><span>Total</span><strong data-sum-total>€0.00</strong></div>
        <form class="promo" data-promo>
          <label class="sr-only" for="promo-code">Discount code</label>
          <input id="promo-code" name="code" placeholder="Discount code" autocomplete="off" autocapitalize="characters" maxlength="40">
          <button type="submit" class="btn btn-outline">Apply</button>
        </form>
        <p class="promo-msg" data-promo-msg role="status" hidden></p>
      </aside>
    </div>
    <div class="cart-empty" data-co-empty hidden>
      <p>Your cart is empty</p>
      <a class="btn btn-outline" href="/products">Explore Products</a>
    </div>
  </div>`;

// ---------- Confirmation de commande ----------
export const orderView = ({ order, countryName }) => {
  const paid = order.status !== 'pending' && order.status !== 'cancelled';
  return html`
  <div class="container page order-page" ${paid ? raw('data-clear-cart') : ''}>
    ${order.test_mode ? html`<p class="notice test"><strong>TEST MODE</strong> — this order was paid with a test card.</p>` : ''}
    ${paid
      ? html`<h1 class="h1">Thank you!</h1>
             <p class="lead">Your order <strong>${order.number}</strong> is confirmed. A confirmation will be sent to <strong>${order.email}</strong>.</p>`
      : html`<h1 class="h1">Payment not completed</h1>
             <p class="lead">We haven't received the payment for order <strong>${order.number}</strong> yet. If you were charged, it will be confirmed in a few minutes. Otherwise you can <a href="/checkout">try again</a>.</p>`}
    <div class="order-grid">
      <ul class="sum-lines">
        ${order.items.map((i) => html`<li>
          ${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="64" height="64">` : html`<span></span>`}
          <div><p class="n">${i.name}</p>${i.variant_label ? html`<p class="o">${i.variant_label}</p>` : ''}<p class="o">Qty ${i.quantity}</p></div>
          <span>${money(i.unit_price_cents * i.quantity)}</span></li>`)}
      </ul>
      <div class="order-side">
        <div class="row"><span>Subtotal</span><span>${money(order.subtotal_cents)}</span></div>
        ${order.discount_cents ? html`<div class="row"><span>Discount${order.promo_code ? ` (${order.promo_code})` : ''}</span><span>−${money(order.discount_cents)}</span></div>` : ''}
        <div class="row"><span>Shipping</span><span>${order.shipping_cents ? money(order.shipping_cents) : 'Free'}</span></div>
        <div class="row total"><span>Total</span><strong>${money(order.total_cents)}</strong></div>
        <h2 class="co-legend">Shipping to</h2>
        <p class="addr">${order.first_name} ${order.last_name}<br>${order.address1}${order.address2 ? html`<br>${order.address2}` : ''}<br>${order.postal_code} ${order.city}<br>${countryName}</p>
        ${order.tracking_url ? html`<p><a class="btn btn-outline" href="${order.tracking_url}" target="_blank" rel="noopener">Track my package</a></p>` : ''}
      </div>
    </div>
    <p><a class="explore" href="/products">Continue shopping ${icons.arrowRight()}</a></p>
  </div>`;
};

// ---------- Contact ----------
export const contactView = ({ sent, error, values = {} }) => html`
  <div class="container page contact">
    <h1 class="h1">Contact Us</h1>
    ${sent ? html`<p class="notice ok" role="status">Thank you! Your message has been sent. We'll get back to you shortly.</p>` : ''}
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
