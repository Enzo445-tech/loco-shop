// LOCO Clothings — petites interactions du site
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = (c) => '€' + (c / 100).toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // ---------- Panier (gardé dans le navigateur) ----------
  const CART_KEY = 'loco_cart';
  const readCart = () => {
    try { const c = JSON.parse(localStorage.getItem(CART_KEY)); return Array.isArray(c) ? c : []; } catch { return []; }
  };
  const writeCart = (items) => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(items)); } catch { /* stockage indisponible */ }
    updateCount();
  };
  const addToCart = (v, q) => {
    const items = readCart();
    const line = items.find((i) => i.v === v);
    if (line) line.q = Math.min(99, line.q + q); else items.push({ v, q });
    writeCart(items);
  };
  function updateCount() {
    const n = readCart().reduce((s, i) => s + i.q, 0);
    $$('[data-cart-count]').forEach((el) => { el.textContent = n; el.hidden = n === 0; });
  }
  updateCount();

  // ---------- Menu mobile ----------
  const mnav = $('[data-mnav]');
  const toggle = $('[data-menu-toggle]');
  const hdr = $('#hdr');
  const setMenu = (open) => {
    if (!mnav) return;
    if (open) mnav.style.setProperty('--mnav-top', hdr.getBoundingClientRect().bottom + 'px');
    mnav.hidden = !open;
    mnav.classList.remove('is-sub');
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };
  toggle?.addEventListener('click', () => setMenu(mnav.hidden));
  $('[data-mnav-sub]')?.addEventListener('click', () => mnav.classList.add('is-sub'));
  $('[data-mnav-back]')?.addEventListener('click', () => mnav.classList.remove('is-sub'));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMenu(false); closeDd(); } });
  addEventListener('resize', () => { if (innerWidth >= 1024 && mnav && !mnav.hidden) setMenu(false); });

  // ---------- Sous-menu SHOP (ordinateur) ----------
  const dd = $('[data-dd]');
  const ddBtn = $('[data-dd-btn]');
  function closeDd() { dd?.classList.remove('is-open'); ddBtn?.setAttribute('aria-expanded', 'false'); }
  ddBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !dd.classList.contains('is-open');
    dd.classList.toggle('is-open', open);
    ddBtn.setAttribute('aria-expanded', String(open));
  });
  if (dd && matchMedia('(hover: hover)').matches) {
    dd.addEventListener('mouseenter', () => { dd.classList.add('is-open'); ddBtn.setAttribute('aria-expanded', 'true'); });
    dd.addEventListener('mouseleave', closeDd);
  }
  document.addEventListener('click', (e) => { if (dd && !dd.contains(e.target)) closeDd(); });

  // ---------- Recherche ----------
  const search = $('[data-search]');
  $('[data-search-open]')?.addEventListener('click', () => {
    search.hidden = !search.hidden;
    if (!search.hidden) $('input', search).focus();
  });

  // ---------- Filtres (catégorie / tri) ----------
  $$('[data-autosubmit]').forEach((sel) => sel.addEventListener('change', () => {
    const form = sel.form;
    if (sel.name === 'category') {
      const sort = form.querySelector('[name=sort]').value;
      location.href = sel.value ? `/category/${encodeURIComponent(sel.value)}?sort=${sort}` : `/products?sort=${sort}`;
    } else form.submit();
  }));

  // ---------- Diaporama de l'accueil ----------
  const slider = $('[data-slider]');
  if (slider) {
    const slides = $$('[data-slide]', slider);
    const dots = $$('[data-dot]', slider);
    let cur = 0, timer;
    const show = (i) => {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('is-on', k === cur));
      dots.forEach((d, k) => d.classList.toggle('is-on', k === cur));
    };
    const play = () => { clearInterval(timer); if (slides.length > 1) timer = setInterval(() => show(cur + 1), 6000); };
    dots.forEach((d) => d.addEventListener('click', () => { show(+d.dataset.dot); play(); }));
    let x0 = null;
    slider.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); play(); }
      x0 = null;
    });
    play();
  }

  // ---------- Galerie produit ----------
  const gal = $('[data-gallery]');
  if (gal) {
    const main = $('[data-gallery-main]', gal);
    const thumbs = $$('[data-thumb]', gal);
    thumbs.forEach((t) => t.addEventListener('click', () => {
      main.scrollTo({ left: main.clientWidth * +t.dataset.thumb, behavior: 'smooth' });
    }));
    main.addEventListener('scroll', () => {
      const i = Math.round(main.scrollLeft / main.clientWidth);
      thumbs.forEach((t, k) => t.classList.toggle('is-on', k === i));
    }, { passive: true });
  }

  // ---------- Quantité (+ / −) ----------
  function bindQty(box, onChange) {
    const input = $('input', box);
    const dec = $('[data-qty-dec]', box);
    const inc = $('[data-qty-inc]', box);
    const clamp = () => {
      const max = +input.max || 99;
      let v = parseInt(input.value, 10);
      if (!Number.isFinite(v) || v < 1) v = 1;
      if (v > max) v = max;
      input.value = v;
      dec.disabled = v <= 1;
      inc.disabled = v >= max;
      return v;
    };
    dec.addEventListener('click', () => { input.value = +input.value - 1; onChange?.(clamp()); });
    inc.addEventListener('click', () => { input.value = +input.value + 1; onChange?.(clamp()); });
    input.addEventListener('change', () => onChange?.(clamp()));
    clamp();
    return { clamp, input };
  }

  // ---------- Fiche produit : variantes + ajout au panier ----------
  const buy = $('[data-buy]');
  if (buy) {
    const variants = JSON.parse(buy.dataset.variants);
    const priceEl = $('[data-price]');
    const note = $('[data-stock-note]');
    const btns = [$('[data-buy-btn]'), $('[data-add-btn]')];
    const qty = bindQty($('[data-qty]', buy));
    const current = () => {
      const size = buy.querySelector('[name=size]:checked')?.value ?? '';
      const color = buy.querySelector('[name=color]:checked')?.value ?? '';
      return variants.find((v) => v.size === size && v.color === color);
    };
    const refresh = () => {
      const v = current();
      const ok = v && v.stock > 0;
      if (v) priceEl.textContent = money(v.price_cents);
      note.hidden = ok;
      note.textContent = v ? 'Sold out' : 'Unavailable';
      btns.forEach((b) => { b.disabled = !ok; });
      qty.input.max = ok ? Math.min(99, v.stock) : 1;
      qty.clamp();
      // barrer les options épuisées
      $$('.chip', buy).forEach((chip) => {
        const inp = $('input', chip);
        const other = inp.name === 'size' ? 'color' : 'size';
        const otherVal = buy.querySelector(`[name=${other}]:checked`)?.value ?? '';
        const match = variants.find((x) => x[inp.name] === inp.value && x[other] === otherVal);
        chip.classList.toggle('is-out', !match || match.stock <= 0);
      });
    };
    buy.addEventListener('change', (e) => { if (e.target.type === 'radio') refresh(); });
    refresh();
    buy.addEventListener('submit', (e) => {
      e.preventDefault();
      const v = current();
      if (!v || v.stock <= 0) return;
      addToCart(v.id, qty.clamp());
      if (e.submitter?.value === 'buy') { location.href = '/cart'; return; }
      const msg = $('[data-added]');
      msg.hidden = false;
      clearTimeout(msg._t);
      msg._t = setTimeout(() => { msg.hidden = true; }, 5000);
    });
  }

  // ---------- Partage ----------
  $$('[data-share]').forEach((b) => b.addEventListener('click', async () => {
    const url = b.dataset.share;
    try {
      if (navigator.share) await navigator.share({ url, title: document.title });
      else { await navigator.clipboard.writeText(url); b.title = 'Link copied'; alert('Link copied'); }
    } catch { /* partage annulé */ }
  }));

  // ---------- Page panier ----------
  const cartPage = $('[data-cart-page]');
  if (cartPage) renderCart();

  async function renderCart() {
    const items = readCart();
    let lines = [];
    if (items.length) {
      try {
        const r = await fetch('/api/cart', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items }) });
        lines = (await r.json()).lines || [];
      } catch { lines = []; }
    }
    // retirer les articles qui n'existent plus
    const byId = new Map(lines.map((l) => [l.id, l]));
    const kept = items.filter((i) => byId.has(i.v));
    if (kept.length !== items.length) writeCart(kept);

    const n = kept.reduce((s, i) => s + i.q, 0);
    $('[data-cart-items]').textContent = `${n} ITEM${n === 1 ? '' : 'S'}`;
    $('[data-cart-empty]').hidden = kept.length > 0;
    $('[data-cart-full]').hidden = kept.length === 0;
    let subtotal = 0;
    $('[data-cart-lines]').innerHTML = kept.map((i) => {
      const l = byId.get(i.v);
      subtotal += l.price_cents * i.q;
      const opts = [l.size, l.color].filter(Boolean).join(' / ');
      const warn = l.stock <= 0 ? 'Sold out — please remove' : i.q > l.stock ? `Only ${l.stock} left` : '';
      return `<li class="cart-line" data-v="${l.id}">
        <a href="/product/${esc(l.slug)}">${l.image_key ? `<img src="/media/${l.image_key.split('/').map(encodeURIComponent).join('/')}" alt="" width="88" height="88">` : ''}</a>
        <div>
          <h2><a href="/product/${esc(l.slug)}">${esc(l.name)}</a></h2>
          ${opts ? `<p class="opts">${esc(opts)}</p>` : ''}
          ${warn ? `<p class="warn">${warn}</p>` : ''}
          <div class="qty" data-qty>
            <button type="button" aria-label="Decrease quantity" data-qty-dec><svg class="i" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 12h12"/></svg></button>
            <input type="number" value="${i.q}" min="1" max="${Math.max(1, Math.min(99, l.stock))}" inputmode="numeric" aria-label="Quantity">
            <button type="button" aria-label="Increase quantity" data-qty-inc><svg class="i" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg></button>
          </div>
          <button type="button" class="remove" data-remove>Remove</button>
        </div>
        <div class="line-total">${money(l.price_cents * i.q)}</div>
      </li>`;
    }).join('');
    $('[data-cart-subtotal]').textContent = money(subtotal);

    $$('.cart-line').forEach((li) => {
      const v = +li.dataset.v;
      bindQty($('[data-qty]', li), (q) => {
        writeCart(readCart().map((i) => (i.v === v ? { ...i, q } : i)));
        renderCart();
      });
      $('[data-remove]', li).addEventListener('click', () => {
        writeCart(readCart().filter((i) => i.v !== v));
        renderCart();
      });
    });
  }
})();
