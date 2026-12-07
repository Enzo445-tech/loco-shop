import { html, raw } from 'hono/html';
import { icons } from './icons.js';
import { breadcrumb, media, money, productGrid, wasPrice } from './layout.js';
import { giftTile } from './gift.js';
import { SORTS } from '../db.js';
import { SECTION_TYPES } from '../theme.js';
import { parisToDate, reopenAt } from '../special.js';
import { returnConditionsHtml, VIDEO_RULES } from '../legal.js';
import { pickupOf } from '../shipping.js';
import { COMPARE_KINDS, lengthCm, parseDims, toCm } from '../dimensions.js';

// Compte à rebours (fiche produit, section de page, boutique fermée) ; même présentation partout
// done : texte affiché à la fin (sinon la page se recharge)
export const countdownBlock = ({ at, label, showDate = true, done = '', cls = '' }) => html`
  <div class="countdown ${cls}" data-countdown="${at.toISOString()}" ${done ? raw('data-cd-done') : ''} role="timer" aria-live="off">
    <div data-cd-run>
      ${label ? html`<p class="cd-label">${label}</p>` : ''}
      <div class="cd-time">
        <span><b data-cd="d">--</b><small>days</small></span><span><b data-cd="h">--</b><small>hours</small></span>
        <span><b data-cd="m">--</b><small>min</small></span><span><b data-cd="s">--</b><small>sec</small></span>
      </div>
      ${showDate ? html`<p class="cd-date">${at.toLocaleString('en-GB', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' })} (Paris time)</p>` : ''}
    </div>
    ${done ? html`<p class="cd-label cd-end" data-cd-end hidden>${done}</p>` : ''}
  </div>`;

// Liste d'attente : « préviens-moi à la sortie » (un seul e-mail, à l'heure exacte)
export const waitlistForm = (drop, { label = 'Get an email the moment it drops.', button = 'Notify me' } = {}) => html`
  <form class="waitlist" data-waitlist novalidate>
    <input type="hidden" name="drop" value="${drop}">
    <p class="wl-label">${label}</p>
    <div class="wl-row">
      <input type="email" name="email" required maxlength="254" placeholder="Your email" autocomplete="email" inputmode="email" aria-label="Your email">
      <button type="submit" class="btn">${button}</button>
    </div>
    <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
    <p class="wl-msg" data-wl-msg role="status" aria-live="polite"></p>
    <p class="wl-legal">One email when it is available, nothing else. <a href="/page/privacy-policy">Privacy Policy</a></p>
  </form>`;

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
    ${productGrid(d.products[sec.id] || [], sec.gift && d.gift ? giftTile() : '')}
    ${sec.show_button !== false && sec.button_text && sec.button_link ? html`<a class="explore" href="${sec.button_link}"${linkAttrs(sec.button_link)}>${sec.button_text} ${icons.arrowRight()}</a>` : ''}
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
  countdown: (sec) => {
    const at = parisToDate(sec.at);
    if (!at) return html`<section class="section container cdsec"><p class="muted-note">Countdown: choose a date</p></section>`;
    const over = at <= new Date();
    if (over && !sec.end_text) return '';
    return html`
  <section class="section container cdsec">
    ${sec.title ? html`<h2 class="h2">${sec.title}</h2>` : ''}
    ${over ? html`<div class="countdown"><p class="cd-label cd-end">${sec.end_text}</p></div>`
      : countdownBlock({ at, label: sec.label, showDate: sec.show_date, done: sec.end_text || ' ' })}
    ${!over && sec.waitlist ? waitlistForm(`s:${sec.id}`, { label: sec.waitlist_text || undefined, button: sec.waitlist_button || undefined }) : ''}
    ${sec.button_text && sec.button_link ? html`<a class="btn btn-outline cdsec-btn" href="${sec.button_link}"${linkAttrs(sec.button_link)}>${sec.button_text}</a>` : ''}
  </section>`;
  },
  featured_product: (sec, d) => {
    const p = d.featured?.[sec.id];
    if (!p) return sec.product ? '' : html`<section class="section container"><p class="muted-note">Featured product: choose a product</p></section>`;
    const was = wasPrice(p.compare_at_cents, p.price_cents);
    const stock = p.variants.reduce((n, v) => n + Math.max(0, v.stock || 0), 0);
    const img = p.images[0];
    return html`
  <section class="section container featp ${sec.image_side === 'right' ? 'is-right' : ''}">
    <a class="featp-img" href="/product/${p.slug}">${img ? html`<img src="${media(img)}" alt="${p.name}" loading="lazy">` : html`<div class="img-ph"></div>`}</a>
    <div class="featp-body">
      ${sec.label ? html`<p class="featp-label">${sec.label}</p>` : ''}
      <h2 class="h2 featp-name"><a href="/product/${p.slug}">${p.name}</a></h2>
      <p class="featp-price">${was ? html`<s class="was"><span class="sr">Regular price </span>${money(was)}</s> ` : ''}<span>${money(p.price_cents)}</span></p>
      ${p.sales_at ? html`<p class="featp-note">Available ${new Date(p.sales_at.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: 'Europe/Paris', dateStyle: 'long', timeStyle: 'short' })}</p>`
        : stock <= 0 ? html`<p class="featp-note">Sold out</p>` : ''}
      ${sec.text ? html`<div class="featp-text">${paragraphs(sec.text)}</div>` : ''}
      ${sec.button_text ? html`<a class="btn featp-btn" href="/product/${p.slug}">${sec.button_text}</a>` : ''}
    </div>
  </section>`;
  },
  video: (sec, _d, first) => {
    if (!sec.video_key) return html`<section class="vidsec h-${sec.height}">${sec.poster_key ? html`<img class="vid-media" src="${media(sec.poster_key)}" alt="">` : ''}<div class="container vid-text"><p class="muted-note">Video: choose a video</p></div></section>`;
    const type = sec.video_key.endsWith('.webm') ? 'video/webm' : 'video/mp4';
    return html`
  <section class="vidsec h-${sec.height}" style="--shade:${sec.shade / 100}">
    <video class="vid-media" data-vid autoplay muted loop playsinline ${raw(first ? 'preload="auto"' : 'preload="metadata"')} ${sec.poster_key ? raw(`poster="${media(sec.poster_key)}"`) : ''} aria-hidden="true">
      <source src="${media(sec.video_key)}" type="${type}">
    </video>
    ${sec.title || sec.subtitle || sec.button_text ? html`<div class="container vid-text">
      ${sec.title ? html`<h2 class="hero-title">${sec.title}</h2>` : ''}
      ${sec.subtitle ? html`<p class="hero-sub">${sec.subtitle}</p>` : ''}
      ${sec.button_text && sec.button_link ? html`<a class="btn btn-light hero-btn" href="${sec.button_link}"${linkAttrs(sec.button_link)}>${sec.button_text}</a>` : ''}
    </div>` : ''}
  </section>`;
  },
  marquee: (sec) => {
    if (!sec.text.trim()) return '';
    const run = Array.from({ length: 6 }, () => html`<span>${sec.text}</span><i aria-hidden="true"></i>`);
    // Durée selon la longueur du texte : même vitesse à l'écran, quel que soit le message
    const dur = Math.max(8, Math.round(sec.text.length * 6 * { slow: 0.3, normal: 0.2, fast: 0.12 }[sec.speed] * { small: 0.75, medium: 1, large: 2.2 }[sec.size] + 6));
    return html`
  <section class="marq m-${sec.size} ${sec.invert ? 'is-inv' : ''}" style="--dur:${dur}s" aria-label="${sec.text}">
    <div class="marq-track" aria-hidden="true"><div class="marq-run">${run}</div><div class="marq-run">${run}</div></div>
  </section>`;
  },
  spacer: (sec) => html`<div class="spacer" style="height:${sec.height}px">${sec.line ? html`<div class="container"><hr class="spacer-line"></div>` : ''}</div>`,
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
    if (sec.type === 'slideshow' || sec.type === 'video') first = false;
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
export const productsView = ({ products, categories, sort, extra = '' }) => html`
  <div class="container page">
    ${breadcrumb([{ href: '/', label: 'Home' }, { label: 'Products' }])}
    <div class="list-head">
      <h1 class="h1">Explore Products</h1>
      <form class="filters" method="get" action="/products" data-filter-form>
        ${select('category', 'Categories', [['', 'All'], ...categories.map((c) => [c.slug, c.name])], '')}
        ${select('sort', 'Sort by', sortOptions, sort)}
      </form>
    </div>
    ${productGrid(products, extra)}
  </div>`;

// ---------- Catégorie ----------
export const categoryView = ({ category, products, sort, extra = '' }) => html`
  <div class="container page">
    ${breadcrumb([{ href: '/', label: 'Home' }, { href: '/products', label: 'Products' }, { label: category.name }])}
    <div class="list-head">
      <h1 class="h1">${category.name}</h1>
      <form class="filters one" method="get" data-filter-form>
        ${select('sort', 'Sort by', sortOptions, sort)}
      </form>
    </div>
    ${productGrid(products, extra)}
  </div>`;

// ---------- Recherche ----------
export const searchView = ({ q, products, extra = '' }) => html`
  <div class="container page">
    ${breadcrumb([{ href: '/', label: 'Home' }, { label: 'Search' }])}
    <h1 class="h1">Search</h1>
    <form class="search-page" action="/search" method="get" role="search">
      <input type="search" name="q" value="${q}" placeholder="Search products" aria-label="Search products">
      <button class="btn btn-light" type="submit">Search</button>
    </form>
    ${q ? html`<p class="count">${products.length + (extra ? 1 : 0)} result${products.length + (extra ? 1 : 0) === 1 ? '' : 's'} for “${q}”</p>${productGrid(products, extra)}` : ''}
  </div>`;

// ---------- Fiche produit ----------
// ---------- Bloc « Size & details » + « Compare with yours » ----------
function sizeBlock(p) {
  const dims = parseDims(p.dimensions);
  if (!dims.length) return '';
  const convertible = dims.some(([, v]) => toCm(v) != null);
  const len = p.compare_on ? lengthCm(dims) : null;
  const kind = COMPARE_KINDS.find(([k]) => k === p.compare_kind) || COMPARE_KINDS[2];
  return html`<section class="sz" data-sz aria-labelledby="sz-h">
    <div class="sz-h"><h2 id="sz-h">Size &amp; details</h2>
      ${convertible ? html`<div class="sz-unit" role="group" aria-label="Units"><button type="button" data-unit="cm" aria-pressed="true">cm</button><button type="button" data-unit="in" aria-pressed="false">in</button></div>` : ''}</div>
    <dl>${dims.map(([n, v]) => html`<div><dt>${n}</dt><dd ${toCm(v) != null ? raw(`data-cm="${toCm(v)}"`) : ''} data-orig="${v}">${v}</dd></div>`)}</dl>
    ${len ? html`<div class="cmp" data-cmp="${len}" data-kind="${kind[0]}">
      <div class="cmp-t">Compare with yours</div>
      <label class="cmp-in"><span>${kind[2]}:</span><span class="cmp-f"><input type="number" inputmode="decimal" min="1" max="300" step="0.5" placeholder="${kind[0] === 'bracelet' ? '18' : '45'}" aria-label="Length of yours" data-cmp-in><i data-cmp-u>cm</i></span></label>
      <div class="cmp-bars" data-cmp-bars hidden>
        <div class="cmp-bar"><span>Yours</span><div><i data-cmp-me></i></div><span data-cmp-me-v></span></div>
        <div class="cmp-bar is-this"><span>This one</span><div><i data-cmp-it></i></div><span data-cmp-it-v></span></div>
      </div>
      <p class="cmp-msg" data-cmp-msg aria-live="polite">Measure yours from end to end, clasp included.</p>
    </div>` : ''}
  </section>`;
}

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
          ${p.images.map((k, i) => html`<img src="${media(k)}" alt="${i === 0 ? `${p.name}${p.category_name ? ` – ${p.category_name.toLowerCase().replace(/s$/, '')}` : ''} by LOCO Clothings` : `${p.name} – photo ${i + 1}`}" width="640" height="640" ${i === 0 ? '' : raw('loading="lazy"')}>`)}
        </div>
        ${p.images.length > 1 ? html`<div class="thumbs">${p.images.map((k, i) => html`
          <button type="button" class="${i === 0 ? 'is-on' : ''}" data-thumb="${i}" aria-label="Show image ${i + 1}"><img src="${media(k)}" alt="" loading="lazy" width="85" height="85"></button>`)}</div>` : ''}
      </div>

      <div class="pdp-info">
        <h1 class="pdp-name">${p.name}</h1>
        ${(() => {
          const now = firstAvail ? firstAvail.price_cents : p.price_cents;
          const was = wasPrice(p.compare_at_cents, now);
          return html`<p class="pdp-price" data-compare="${p.compare_at_cents || ''}"><s class="was" data-price-was ${was ? '' : raw('hidden')}><span class="sr">Regular price </span><span data-was>${was ? money(was) : ''}</span></s> <span data-price>${money(now)}</span></p>`;
        })()}

        ${upcoming ? html`
        ${countdownBlock({ at: upcoming, label: 'Available in' })}
        ${waitlistForm(`p:${p.id}`)}` : ''}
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

        ${sizeBlock(p)}

        <div class="label">Share</div>
        <div class="share">
          <button type="button" data-share-ig="${url}" aria-label="Share on Instagram">${icons.instagramSmall()}</button>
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
// FAQ : chaque « Titre » (h3) de l'éditeur devient une question qui se déplie, la suite est sa réponse
const isEmptyP = /<p>\s*(<br>|<br\/>|&nbsp;)?\s*<\/p>/gi;
export function faqHtml(body) {
  const parts = String(body || '').split(/<h3>/i);
  if (parts.length < 2) return body;
  const intro = parts.shift().replace(isEmptyP, '').trim();
  const items = parts.map((p) => {
    const i = p.search(/<\/h3>/i);
    return { q: i < 0 ? p : p.slice(0, i), a: (i < 0 ? '' : p.slice(i + 5)).replace(isEmptyP, '').trim() };
  }).filter((x) => x.q.replace(/<[^>]*>|&nbsp;/g, '').trim());
  return `${intro ? `<div class="faq-intro">${intro}</div>` : ''}<div class="faq">${items.map(({ q, a }) => `<details class="faq-item">
    <summary><span>${q}</span><i class="faq-ic" aria-hidden="true"></i></summary><div class="faq-a">${a}</div></details>`).join('')}</div>`;
}

// Pages légales (CGV, confidentialité, cookies…) : sommaire automatique tiré des titres (h2), une section par titre,
// numéro à part, « Last updated » en petit sous le titre. Le texte enregistré n'est pas modifié (mise en page seulement).
const stripTags = (x) => String(x).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();
export function legalHtml(body) {
  let src = String(body || '').replace(isEmptyP, ''), plain = false;
  // Pages écrites avec des paragraphes en gras comme titres (AI Disclosure, Holiday…) :
  // un paragraphe entièrement en gras, court et sans point final = un titre.
  if (!/<h2[\s>]/i.test(src)) {
    // Titres faits avec le bouton « Titre » de l'éditeur (<h3>) : même rôle.
    src = src.replace(/<h3>/gi, '<h2>').replace(/<\/h3>/gi, '</h2>');
    src = src.replace(/<p>\s*<strong>([^<]{1,70})<\/strong>\s*<\/p>/gi, (all, t) => { if (/[.!?:]\s*$/.test(t)) return all; plain = true; return `<h2>${t.trim()}</h2>`; });
  }
  const parts = src.split(/<h2>/i);
  if (parts.length < 2) return null;
  let intro = parts.shift().trim(), updated = '';
  intro = intro.replace(/^<p>\s*<em>(Last updated[^<]*)<\/em>\s*<\/p>/i, (_, t) => { updated = t; return ''; }).trim();
  const used = new Set();
  const secs = parts.map((p, i) => {
    const j = p.search(/<\/h2>/i);
    const title = stripTags(j < 0 ? p : p.slice(0, j)), rest = j < 0 ? '' : p.slice(j + 5).trim();
    const m = title.match(/^(\d+)[.)]\s*(.*)$/);
    const num = m ? m[1] : String(i + 1), name = m ? m[2] : title;
    let id = name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `section-${i + 1}`;
    if (id === 'settings') id = 'cookie-settings-info';
    while (used.has(id)) id += '-2';
    used.add(id);
    return { num: num.padStart(2, '0'), name, id, rest };
  });
  const esc = (x) => x.replace(/&(?!(?:[a-z]+|#\d+);)/gi, '&amp;').replace(/</g, '&lt;');
  // Pages aux titres en gras (AI Disclosure, Holiday) : sections aérées, sans numéros ni sommaire (à sa demande).
  // Numéros seulement si le texte numérote lui-même ses titres (CGV « 1. Orders »…) ;
  // sommaire sans numéros pour une longue page (6 parties ou plus) ; sinon sections simples.
  const numbered = parts.every((p) => /^\s*\d+[.)]\s/.test(stripTags(p.slice(0, Math.max(0, p.search(/<\/h2>/i))))));
  if ((!numbered && secs.length < 6) || secs.length < 3) plain = true;
  if (plain) return `${updated ? `<p class="lg-updated">${updated}</p>` : ''}<div class="lg-wrap lg-plain"><div class="lg-body">${intro ? `<div class="lg-intro">${intro}</div>` : ''}${secs.map((x) => `<section class="lg-sec" id="${x.id}"><h2>${esc(x.name)}</h2>${x.rest}</section>`).join('')}</div></div>`;
  const toc = `<nav class="lg-toc" aria-label="Contents"><details open><summary>Contents</summary><ol>${secs.map((x) => `<li><a href="#${x.id}">${numbered ? `<span>${x.num}</span>` : ''}${esc(x.name)}</a></li>`).join('')}</ol></details></nav>`;
  return `${updated ? `<p class="lg-updated">${updated}</p>` : ''}<div class="lg-wrap">${toc}<div class="lg-body">${intro ? `<div class="lg-intro">${intro}</div>` : ''}${secs.map((x) => `<section class="lg-sec" id="${x.id}"><h2>${numbered ? `<span class="lg-num">${x.num}</span>` : ''}<span>${esc(x.name)}</span></h2>${x.rest}</section>`).join('')}</div></div>`;
}

export const textPageView = (page) => html`
  ${(() => {
    const legal = page.slug === 'faq' ? null : legalHtml(page.body_html);
    return html`<div class="container page text-page${page.slug === 'faq' ? ' faq-page' : ''}${legal ? ' legal-page' : ''}" data-section="page" data-id="${page.slug}">
    <h1 class="h1">${page.title}</h1>
    <div class="rich">${raw(legal || (page.slug === 'faq' ? faqHtml(page.body_html) : page.body_html))}</div>
  </div>`;
  })()}`;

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
        <ul class="offer-notes" data-cart-offers hidden></ul>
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
  <div class="container page checkout" data-checkout>
    <h1 class="h1-sm">Checkout</h1>
    ${test ? html`<p class="notice test" role="note"><strong>TEST MODE</strong> — no real payment. Use the test card 4242 4242 4242 4242, any future date and any CVC.</p>` : ''}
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
            ${field('phone', 'Phone (for delivery updates)', 'type="tel" required autocomplete="tel" maxlength="40" inputmode="tel"')}
          </fieldset>
          <fieldset><legend class="co-legend">Delivery method</legend>
            <div class="co-methods" data-co-methods><p class="muted">Loading delivery options…</p></div>
          </fieldset>
          <label class="consent"><input type="checkbox" name="terms" required>
            <span>I have read and accept the <a href="/page/terms-and-conditions" target="_blank">Terms and Conditions</a> and the <a href="/page/privacy-policy" target="_blank">Privacy Policy</a>.</span></label>
          <p class="notice err" data-co-error role="alert" hidden></p>
          <button class="btn btn-light" type="submit" data-co-submit ${configured ? '' : raw('disabled')}>Continue to payment</button>
        </form>

        <section class="co-pay" data-co-pay hidden>
          <div class="co-pay-head"><h2 class="co-legend">Payment</h2><button type="button" class="link" data-co-edit>Edit details</button></div>
          <p class="co-ship-to" data-co-ship-to></p>
          <div class="pay-box" data-pay-box></div>
          <p class="notice err" data-pay-error role="alert" hidden></p>
          <button type="button" class="btn btn-light pay-btn" data-pay-btn hidden>Pay</button>
          <p class="muted secure">Secure payment by Stripe. Card details never pass through our website.</p>
        </section>
      </div>

      <aside class="co-summary">
        <h2 class="co-legend">Order summary</h2>
        <ul class="sum-lines" data-sum-lines></ul>
        <div class="row"><span>Subtotal</span><span data-sum-subtotal>€0.00</span></div>
        <div class="row" data-sum-discount-row hidden><span>Discount <span data-sum-code></span></span><span data-sum-discount></span></div>
        <ul class="offer-notes" data-sum-offers hidden></ul>
        <div class="row"><span>Shipping</span><span data-sum-shipping>—</span></div>
        <p class="sum-note" data-sum-delivery hidden></p>
        <div class="row total"><span>Total</span><strong data-sum-total>€0.00</strong></div>
        <div class="row sum-gift" data-sum-gift-row hidden><span>Gift card <span data-sum-gift-code></span> <button type="button" class="link" data-gift-remove>Remove</button></span><span data-sum-gift></span></div>
        <div class="row total" data-sum-due-row hidden><span>To pay</span><strong data-sum-due>€0.00</strong></div>
        <form class="promo" data-promo>
          <label class="sr-only" for="promo-code">Discount code or gift card</label>
          <input id="promo-code" name="code" placeholder="Discount code or gift card" autocomplete="off" autocapitalize="characters" maxlength="40">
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
export const orderView = ({ order, docs = [], countryName, vatFree }) => {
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
        ${order.items.map((i) => html`<li class="${i.is_gift ? 'gift' : ''}">
          ${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="64" height="64">` : html`<span></span>`}
          <div><p class="n">${i.name}</p>${i.variant_label ? html`<p class="o">${i.variant_label}</p>` : ''}<p class="o">Qty ${i.quantity}</p></div>
          <span>${money(i.unit_price_cents * i.quantity)}</span></li>`)}
      </ul>
      <div class="order-side">
        <div class="row"><span>Subtotal</span><span>${money(order.subtotal_cents)}</span></div>
        ${order.discount_cents ? html`<div class="row"><span>Discount${order.promo_code ? ` (${order.promo_code})` : ''}</span><span>−${money(order.discount_cents)}</span></div>` : ''}
        <div class="row"><span>Shipping${order.shipping_method ? ` (${order.shipping_method})` : ''}</span><span>${order.shipping_cents ? money(order.shipping_cents) : 'Free'}</span></div>
        <div class="row total"><span>Total</span><strong>${money(order.total_cents)}</strong></div>
        ${order.gift_cents ? html`<div class="row"><span>Paid with gift card</span><span>−${money(order.gift_cents)}</span></div>
        <div class="row"><span>Paid by card</span><span>${money(order.total_cents - order.gift_cents)}</span></div>` : ''}
        <p class="vat-note">${vatFree ? 'VAT not applicable, article 293 B of the French General Tax Code.' : 'Prices include VAT.'}</p>
        ${docs.length ? html`<ul class="order-docs">${docs.map((d) => html`<li><a href="/order/${order.token}/invoice/${d.number}" target="_blank" rel="noopener">${d.kind === 'credit' ? 'Credit note' : 'Invoice'} ${d.number} (PDF)</a></li>`)}</ul>` : ''}
        ${pickupOf(order) ? html`<h2 class="co-legend">Pickup point</h2>
        <p class="addr">${pickupOf(order).name}<br>${pickupOf(order).address}<br>${pickupOf(order).postalCode} ${pickupOf(order).city}</p>
        <p class="muted small">You will be notified when your parcel is ready to collect. Bring an ID.</p>` : ''}
        <h2 class="co-legend">${pickupOf(order) ? 'Your details' : 'Shipping to'}</h2>
        <p class="addr">${order.first_name} ${order.last_name}<br>${order.address1}${order.address2 ? html`<br>${order.address2}` : ''}<br>${order.postal_code} ${order.city}<br>${countryName}</p>
        ${order.tracking_url ? html`<p><a class="btn btn-outline" href="${order.tracking_url}" target="_blank" rel="noopener">Track my package</a></p>` : ''}
      </div>
    </div>
    <p><a class="explore" href="/products">Continue shopping ${icons.arrowRight()}</a></p>
  </div>`;
};

// ---------- Contact ----------
// Page Contact : une conversation (public/js/contact.js remplace le formulaire simple par les bulles)
export const contactView = ({ sent, error, values = {}, siteKey, settings: st = {} }) => {
  const avatar = media(st.favicon_key || st.logo_key);
  const links = [
    ['/returns', 'Start a return', 'Request a return or an exchange', false],
    ['/page/faq', 'FAQ', 'Shipping, sizes, care, payment', false],
    st.instagram_url ? [st.instagram_url, 'Instagram', 'New drops and behind the scenes', true] : null,
    st.tiktok_url ? [st.tiktok_url, 'TikTok', 'LOCO Clothings on video', true] : null,
  ].filter(Boolean);
  return html`
  <div class="container page contact">
   <div class="ct-grid">
    <div class="ct-side">
      <h1 class="h1">Contact us</h1>
      <p class="ct-lead">A question about an order, a piece or a collab? We answer within 24 to 48 hours.</p>
      <nav class="ct-links" aria-label="Quick links">
        ${links.map(([href, name, desc, ext]) => html`<a href="${href}"${ext ? raw(' target="_blank" rel="noopener"') : ''}><span>${name}<small>${desc}</small></span><i aria-hidden="true">${icons.arrowRight()}</i></a>`)}
      </nav>
    </div>
    <div class="ct-main">
    <div class="ct-chat" data-chat data-key="${siteKey || ''}" data-sent="${sent ? '1' : ''}" hidden>
      <div class="ct-head">
        <span class="ct-av">${avatar ? html`<img src="${avatar}" alt="">` : ''}</span>
        <span><b>LOCO Clothings</b><small><i class="ct-dot"></i>Usually replies within 24 h</small></span>
      </div>
      <div class="ct-thread" data-thread aria-live="polite"></div>
      <div class="ct-bar" data-bar>
        <div class="ct-chips" data-chips hidden></div>
        <form class="ct-input" data-input>
          <textarea rows="1" data-field aria-label="Your answer" autocomplete="off"></textarea>
          <button type="submit" aria-label="Send">${icons.arrowRight()}</button>
        </form>
      </div>
    </div>
    <div class="ct-plain" data-plain>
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
    </div>
    </div>
   </div>
  </div>`;
};

// Conversation privée avec la boutique (lien reçu par e-mail)
const when = (v) => { const d = new Date(String(v || '').replace(' ', 'T') + 'Z'); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }); };
export const conversationView = ({ m, sent, error }) => html`
  <div class="container page conversation">
    <h1 class="h1">${m.subject || 'Your message'}</h1>
    <p class="conv-intro">Your conversation with LOCO Clothings. Keep this link private: anyone who has it can read the conversation.</p>
    ${sent ? html`<p class="notice ok" role="status">Thank you! Your message has been sent. We'll get back to you shortly.</p>` : ''}
    ${error ? html`<p class="notice err" role="alert">${error}</p>` : ''}
    <div class="conv-thread">
      ${m.thread.map((x) => html`<div class="conv-msg ${x.author === 'shop' ? 'shop' : 'you'}">
        <p class="conv-who">${x.author === 'shop' ? 'LOCO Clothings' : 'You'} · ${when(x.created_at)}</p>
        <p class="conv-body">${x.body}</p></div>`)}
    </div>
    <form method="post" action="/messages/${m.token}" class="form conv-form">
      <label class="field"><span class="label">Your reply</span><textarea name="message" required rows="5" maxlength="5000"></textarea></label>
      <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      <button class="btn btn-light" type="submit">Send</button>
    </form>
  </div>`;

export const notFoundView = (p) => html`
  <div class="container page text-page special-page" data-section="notfound">
    ${p.image_key ? html`<img class="special-img" src="${media(p.image_key)}" alt="">` : ''}
    <h1 class="h1">${p.title}</h1>
    ${String(p.text || '').split(/\n\s*\n/).filter(Boolean).map((t) => html`<p>${t}</p>`)}
    ${p.button_text && p.button_link ? html`<p><a class="explore" href="${p.button_link}">${p.button_text} ${icons.arrowRight()}</a></p>` : ''}
  </div>`;

// Boutique fermée : page seule (logo, message, réseaux sociaux)
export const closedView = (p, settings) => html`
  <div class="closed-page" data-section="closed">
    ${settings.logo_key ? html`<img class="closed-logo" src="${media(settings.logo_key)}" alt="${settings.site_title || 'LOCO Clothings'}">` : html`<p class="closed-name">${settings.site_title || 'LOCO Clothings'}</p>`}
    ${p.image_key ? html`<img class="special-img" src="${media(p.image_key)}" alt="">` : ''}
    <h1 class="h1">${p.title}</h1>
    ${String(p.text || '').split(/\n\s*\n/).filter(Boolean).map((t) => html`<p>${t}</p>`)}
    ${reopenAt(p) && p.show_countdown && reopenAt(p) > new Date() ? countdownBlock({ at: reopenAt(p), label: p.countdown_label, cls: 'closed-cd' }) : ''}
    ${reopenAt(p) && p.waitlist && reopenAt(p) > new Date() ? waitlistForm('reopen', { label: 'Get an email the moment we reopen.' }) : ''}
    ${p.show_socials && (settings.instagram_url || settings.tiktok_url) ? html`<div class="closed-social">
      ${settings.instagram_url ? html`<a href="${settings.instagram_url}" target="_blank" rel="noopener" aria-label="Instagram">${icons.instagram()}</a>` : ''}
      ${settings.tiktok_url ? html`<a href="${settings.tiktok_url}" target="_blank" rel="noopener" aria-label="TikTok">${icons.tiktok()}</a>` : ''}
    </div>` : ''}
  </div>`;

// Demande de retour : 1) retrouver la commande  2) articles, choix, motif, photos / vidéo  3) confirmation
export const returnsView = ({ reasons, maxPhotos, siteKey }) => html`
  <div class="container page returns" data-returns data-max-photos="${maxPhotos}">
    <h1 class="h1">Returns</h1>
    <p class="ret-intro">Request a refund or an exchange in a few steps. Have your order number ready: you will find it in your order confirmation.</p>
    <details class="ret-conditions" id="conditions" open>
      <summary>Return conditions</summary>
      <div class="rich">${raw(returnConditionsHtml())}</div>
      <p class="muted">These are the same conditions as in our <a href="/page/terms-and-conditions">Terms and Conditions</a>.</p>
    </details>

    <form class="form ret-find" data-ret-find novalidate>
      <label class="field"><span class="label">Order number</span><input name="number" required maxlength="30" placeholder="#100" inputmode="text" autocomplete="off"></label>
      <label class="field"><span class="label">Email used for the order</span><input name="email" type="email" required maxlength="200" autocomplete="email"></label>
      <label class="hp" aria-hidden="true">Website<input name="website" tabindex="-1" autocomplete="off"></label>
      ${siteKey ? html`<div class="cf-turnstile captcha" data-sitekey="${siteKey}" data-appearance="interaction-only" data-theme="auto" data-language="en"></div>` : ''}
      <p class="notice err" role="alert" data-ret-error hidden></p>
      <button class="btn btn-light" type="submit">Find my order</button>
    </form>
    <div class="ret-expired" role="alert" data-ret-expired hidden></div>

    <form class="form co-form ret-form" data-ret-form novalidate hidden>
      <p class="ret-order" data-ret-order></p>

      <fieldset><legend class="co-legend">1. Items to return</legend>
        <div class="ret-items" data-ret-items></div>
      </fieldset>

      <fieldset><legend class="co-legend">2. What would you like?</legend>
        <div class="ret-choice">
          <label class="ret-opt"><input type="radio" name="type" value="refund" required><span><strong>Refund</strong><small>Get your money back on your original payment method.</small></span></label>
          <label class="ret-opt"><input type="radio" name="type" value="exchange"><span><strong>Exchange</strong><small>Swap for another size or colour.</small></span></label>
        </div>
        <label class="field" data-ret-exchange hidden><span class="label">What would you like instead?</span><input name="exchange_note" maxlength="500" placeholder="e.g. Same hoodie in size L"></label>
      </fieldset>

      <fieldset><legend class="co-legend">3. Reason</legend>
        <label class="field"><span class="label">Reason for the return</span>
          <span class="select"><select name="reason" class="plain" required>
            <option value="">Choose a reason</option>
            ${reasons.map((r) => html`<option>${r}</option>`)}
          </select>${icons.chevronDown()}</span></label>
        <label class="field"><span class="label">Tell us more</span><textarea name="description" required rows="5" maxlength="3000" placeholder="Describe the problem: fit, defect, what you expected…"></textarea></label>
      </fieldset>

      <fieldset><legend class="co-legend">4. Video and photos</legend>
        <div class="ret-video-rules">
          <p><strong>A video is required.</strong> Without a clear video, your request may be refused.</p>
          <ul>${VIDEO_RULES.map((r) => html`<li>${r}</li>`)}</ul>
        </div>
        <p class="muted ret-hint">1 video (50 MB max) and up to ${maxPhotos} photos (optional).</p>
        <div class="ret-files" data-ret-files></div>
        <div class="ret-add">
          <label class="btn btn-outline ret-pick">Add photos<input type="file" accept="image/*" multiple data-ret-photos hidden></label>
          <label class="btn btn-outline ret-pick">Add a video<input type="file" accept="video/mp4,video/quicktime,video/webm,video/*" data-ret-video hidden></label>
        </div>
      </fieldset>

      <label class="consent"><input type="checkbox" name="consent" required>
        <span>I have read the return conditions above. I confirm the items are returned with their tags and in their original condition, unless they arrived damaged, and that my video shows the item from every side. I accept the <a href="/page/terms-and-conditions">Terms and Conditions</a> and the <a href="/page/privacy-policy">Privacy Policy</a>.</span></label>
      <p class="notice err" role="alert" data-ret-error hidden></p>
      <button class="btn btn-light" type="submit" data-ret-submit>Send my return request</button>
    </form>

    <div class="ret-done" data-ret-done hidden>
      <p class="notice ok" role="status">Thank you! Your return request <strong data-ret-number></strong> for order <strong data-ret-ordernum></strong> has been received.</p>
      <p>We will review it and reply by email with the next steps and the return address. Please do not send anything before you hear from us.</p>
      <p><a class="explore" href="/products">Continue shopping ${icons.arrowRight()}</a></p>
    </div>
  </div>`;

// Lien de confirmation de la pop-up de bienvenue : le code apparaît (ou un message si le lien a expiré)
export const welcomeView = (r) => html`
  <div class="container page text-page special-page welcome-page">
    ${r.ok ? html`
      <h1 class="h1">${r.w.done_title}</h1>
      <p>Your code for <strong>${r.offer}</strong>:</p>
      <div class="wp-code" data-wp-code><span>${r.code}</span><button type="button" class="wp-copy" data-copy="${r.code}">Copy</button></div>
      <p class="muted small">${[r.ends ? `Valid until ${r.ends}` : '', r.w.min_cents ? `minimum order €${(r.w.min_cents / 100).toFixed(r.w.min_cents % 100 ? 2 : 0)}` : '', 'one use', r.w.first_order ? 'first order only' : ''].filter(Boolean).join(' · ')}${r.w.lock_email ? '. Use the email address you signed up with at checkout.' : '.'}</p>
      ${r.used ? html`<p><strong>This code has already been used.</strong></p>` : ''}
      <p class="muted small">We also sent it to your inbox.</p>
      <p><a class="btn btn-light" href="${r.w.shop_link}">${r.w.btn_shop}</a></p>`
    : html`
      <h1 class="h1">${r.expired ? 'This link has expired.' : 'One moment…'}</h1>
      <p>${r.expired ? 'Confirmation links are valid for 7 days. Sign up again from our home page to receive a new one.' : 'Your code is being created. Refresh this page in a few seconds.'}</p>
      <p><a class="explore" href="/">Back to the shop ${icons.arrowRight()}</a></p>`}
  </div>`;
