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
  // Sous-menus du téléphone : un panneau par menu déroulant
  $$('[data-mnav-sub]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-sub]', mnav).forEach((p) => { p.hidden = p.dataset.sub !== b.dataset.mnavSub; });
    mnav.classList.add('is-sub');
  }));
  $$('[data-mnav-back]').forEach((b) => b.addEventListener('click', () => mnav.classList.remove('is-sub')));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { setMenu(false); closeDd(); } });
  addEventListener('resize', () => { if (innerWidth >= 1024 && mnav && !mnav.hidden) setMenu(false); });

  // ---------- Menus déroulants (ordinateur) ----------
  const dds = $$('[data-dd]');
  function closeDd(except) {
    dds.forEach((d) => { if (d !== except) { d.classList.remove('is-open'); $('[data-dd-btn]', d).setAttribute('aria-expanded', 'false'); } });
  }
  dds.forEach((dd) => {
    const btn = $('[data-dd-btn]', dd);
    const set = (open) => { closeDd(dd); dd.classList.toggle('is-open', open); btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', (e) => { e.stopPropagation(); set(!dd.classList.contains('is-open')); });
    if (matchMedia('(hover: hover)').matches) {
      dd.addEventListener('mouseenter', () => set(true));
      dd.addEventListener('mouseleave', () => set(false));
    }
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-dd]')) closeDd(); });

  // ---------- Recherche ----------
  // Discrète : une ligne sous l'en-tête, quelques suggestions en direct, rien qui recouvre la page
  const search = $('[data-search]');
  if (search) {
    const input = $('[data-search-input]', search);
    const box = $('[data-search-results]', search);
    const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
    let timer = 0, seq = 0, active = -1;
    const links = () => $$('a', box);
    const setActive = (i) => {
      const l = links(); active = l.length ? (i + l.length) % l.length : -1;
      l.forEach((a, n) => a.classList.toggle('is-active', n === active));
    };
    const show = (on) => { box.hidden = !on; input.setAttribute('aria-expanded', String(on)); };
    const openSearch = () => { search.hidden = false; input.focus(); input.select(); };
    const closeSearch = () => { search.hidden = true; show(false); };
    const run = async () => {
      const q = input.value.trim();
      if (q.length < 2) { show(false); box.innerHTML = ''; return; }
      const mine = ++seq;
      let data;
      try { data = await (await fetch(`/api/search?q=${encodeURIComponent(q)}`)).json(); } catch { return; }
      if (mine !== seq || !data.items) return;
      const all = `/search?q=${encodeURIComponent(q)}`;
      box.innerHTML = '<div class="container sr-in">' + (data.items.length
        ? `<ul>${data.items.map((p) => `<li><a role="option" href="${esc(p.url)}">
            <span class="sr-img">${p.image ? `<img src="${esc(p.image)}" alt="" width="44" height="44" loading="lazy">` : ''}</span>
            <span class="sr-name">${esc(p.name)}</span>
            <span class="sr-price">${p.soldOut ? 'Sold out' : `${p.was ? `<s>${esc(p.was)}</s> ` : ''}${esc(p.price)}`}</span></a></li>`).join('')}</ul>
           <a class="sr-all" href="${all}">${data.total > data.items.length ? `View all ${data.total} results` : 'View results'} &rarr;</a>`
        : `<p class="sr-none">No results for &ldquo;${esc(q)}&rdquo;</p>`) + '</div>';
      active = -1; show(true);
    };
    $('[data-search-open]')?.addEventListener('click', () => (search.hidden ? openSearch() : closeSearch()));
    $('[data-search-close]', search).addEventListener('click', closeSearch);
    box.addEventListener('click', (e) => { if (e.target === box || e.target.classList.contains('sr-in')) closeSearch(); }); // clic sur la zone assombrie
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 180); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' && !box.hidden) { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp' && !box.hidden) { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); links()[active].click(); }
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !search.hidden) closeSearch(); });
    document.addEventListener('click', (e) => { if (!search.hidden && !e.target.closest('[data-search], [data-search-open]')) closeSearch(); });
  }

  // ---------- Filtres (catégorie / tri) ----------
  $$('[data-autosubmit]').forEach((sel) => sel.addEventListener('change', () => {
    const form = sel.form;
    if (sel.name === 'category') {
      const sort = form.querySelector('[name=sort]').value;
      location.href = sel.value ? `/category/${encodeURIComponent(sel.value)}?sort=${sort}` : `/products?sort=${sort}`;
    } else form.submit();
  }));

  // ---------- Diaporamas ----------
  $$('[data-slider]').forEach((slider) => {
    const slides = $$('[data-slide]', slider);
    const dots = $$('[data-dot]', slider);
    const every = (Number(slider.dataset.interval) || 6) * 1000;
    let cur = 0, timer;
    const show = (i) => {
      cur = (i + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('is-on', k === cur));
      dots.forEach((d, k) => d.classList.toggle('is-on', k === cur));
    };
    const play = () => { clearInterval(timer); if (slides.length > 1) timer = setInterval(() => show(cur + 1), every); };
    dots.forEach((d) => d.addEventListener('click', () => { show(+d.dataset.dot); play(); }));
    slider.goTo = (i) => { show(i); play(); };
    let x0 = null;
    slider.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    slider.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) { show(cur + (dx < 0 ? 1 : -1)); play(); }
      x0 = null;
    });
    play();
  });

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
      const upcoming = buy.hasAttribute('data-upcoming');
      const ok = !upcoming && v && v.stock > 0;
      if (v) {
        priceEl.textContent = money(v.price_cents);
        // Prix barré : visible seulement s'il est plus élevé que le prix de la variante choisie
        const box = priceEl.closest('[data-compare]');
        const was = Number(box?.dataset.compare) || 0;
        const wasEl = box?.querySelector('[data-price-was]');
        if (wasEl) { wasEl.hidden = !(was > v.price_cents); wasEl.querySelector('[data-was]').textContent = was ? money(was) : ''; }
      }
      note.hidden = ok || upcoming;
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
      if (!v || v.stock <= 0 || buy.hasAttribute('data-upcoming')) return;
      addToCart(v.id, qty.clamp());
      if (e.submitter?.value === 'buy') { location.href = '/cart'; return; }
      openDrawer(); // l'article ajouté s'affiche dans le panier coulissant
    });
  }

  // ---------- Compte à rebours (ouverture des ventes) ----------
  $$('[data-countdown]').forEach((cd) => {
    const end = new Date(cd.dataset.countdown).getTime();
    const pad = (n) => String(n).padStart(2, '0');
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      const s = Math.floor(left / 1000);
      $('[data-cd=d]', cd).textContent = pad(Math.floor(s / 86400));
      $('[data-cd=h]', cd).textContent = pad(Math.floor((s % 86400) / 3600));
      $('[data-cd=m]', cd).textContent = pad(Math.floor((s % 3600) / 60));
      $('[data-cd=s]', cd).textContent = pad(s % 60);
      if (left <= 0) {
        clearInterval(timer);
        // Section de page : on affiche le message de fin ; sinon (ventes, réouverture) la page se recharge
        if (cd.hasAttribute('data-cd-done')) { $('[data-cd-run]', cd).hidden = true; const e = $('[data-cd-end]', cd); if (e && e.textContent.trim()) e.hidden = false; else cd.closest('.cdsec')?.querySelector('.countdown')?.setAttribute('hidden', ''); }
        else setTimeout(() => location.reload(), 1500);
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
  });

  // ---------- Partage ----------
  $$('[data-share]').forEach((b) => b.addEventListener('click', async () => {
    const url = b.dataset.share;
    try {
      if (navigator.share) await navigator.share({ url, title: document.title });
      else { await navigator.clipboard.writeText(url); b.title = 'Link copied'; alert('Link copied'); }
    } catch { /* partage annulé */ }
  }));

  // Instagram n'a pas de lien de partage : sur téléphone, la feuille de partage propose Instagram ;
  // sur ordinateur, le lien est copié puis Instagram s'ouvre pour le coller (message, story…)
  $$('[data-share-ig]').forEach((b) => b.addEventListener('click', async () => {
    const url = b.dataset.shareIg;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try { await navigator.share({ url, title: document.title }); } catch { /* partage annulé */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); } catch { /* presse-papiers indisponible */ }
    alert('Link copied. Paste it in your Instagram message or story.');
    window.open('https://www.instagram.com/', '_blank', 'noopener');
  }));

  // ---------- Bandeau d'annonce : messages qui défilent ----------
  const bn = $('[data-banner]');
  if (bn) {
    const msgs = $$('.banner-msg', bn);
    const delay = Math.max(3, Number(bn.dataset.banner) || 5) * 1000;
    let cur = 0; let paused = false;
    const show = (n) => {
      const prev = msgs[cur];
      prev.classList.replace('is-on', 'is-out'); prev.setAttribute('aria-hidden', 'true');
      $$('a', prev).forEach((a) => a.setAttribute('tabindex', '-1'));
      setTimeout(() => prev.classList.toggle('is-out', false), 500);
      cur = n;
      const m = msgs[cur];
      m.classList.add('is-on'); m.removeAttribute('aria-hidden');
      $$('a', m).forEach((a) => a.removeAttribute('tabindex'));
    };
    bn.addEventListener('mouseenter', () => { paused = true; });
    bn.addEventListener('mouseleave', () => { paused = false; });
    bn.addEventListener('focusin', () => { paused = true; });
    bn.addEventListener('focusout', () => { paused = false; });
    setInterval(() => { if (!paused && !document.hidden) show((cur + 1) % msgs.length); }, delay);
  }

  // ---------- Bandeau cookies ----------
  const cb = $('[data-cookie-bar]');
  if (cb) {
    // Le choix est gardé dans le navigateur ET dans un petit cookie : le serveur n'affiche plus le bandeau du tout
    const remember = (v) => { document.cookie = `loco_consent=${v}; Max-Age=31536000; Path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; };
    let choice = null;
    try { choice = JSON.parse(localStorage.getItem('loco_consent') || 'null'); } catch { /* stockage indisponible */ }
    const cookieChoice = (document.cookie.match(/(?:^|;\s*)loco_consent=(all|essential)/) || [])[1];
    if (choice?.v && !cookieChoice) remember(choice.v === 'all' ? 'all' : 'essential'); // choix fait avant ce changement
    if ((!choice && !cookieChoice) || location.search.includes('_preview=1')) cb.hidden = false;
    $$('[data-cookie]', cb).forEach((b) => b.addEventListener('click', () => {
      try { localStorage.setItem('loco_consent', JSON.stringify({ v: b.dataset.cookie, at: new Date().toISOString() })); } catch { /* ignoré */ }
      remember(b.dataset.cookie === 'all' ? 'all' : 'essential');
      cb.hidden = true;
    }));
    // Lien « Cookie Settings » de la page Cookie Policy : rouvre le bandeau
    $$('[data-cookie-settings], a[href="/cookie-policy#settings"]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); cb.hidden = false; }));
  }

  // ---------- Commande confirmée : vider le panier ----------
  if ($('[data-clear-cart]')) writeCart([]);

  // ---------- Page de paiement ----------
  const co = $('[data-checkout]');
  if (co) initCheckout(co);

  async function fetchLines(items) {
    if (!items.length) return [];
    try {
      const r = await fetch('/api/cart', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items }) });
      return (await r.json()).lines || [];
    } catch { return []; }
  }

  async function initCheckout(root) {
    const items = readCart();
    const lines = await fetchLines(items);
    const byId = new Map(lines.map((l) => [l.id, l]));
    const kept = items.filter((i) => byId.has(i.v));
    const grid = $('.co-grid', root);
    if (!kept.length) { grid.hidden = true; $('[data-co-empty]', root).hidden = false; return; }

    let subtotal = 0;
    $('[data-sum-lines]', root).innerHTML = kept.map((i) => {
      const l = byId.get(i.v);
      subtotal += l.price_cents * i.q;
      const opts = [l.size, l.color].filter(Boolean).join(' / ');
      const img = l.image_key ? `<img src="/media/${l.image_key.split('/').map(encodeURIComponent).join('/')}" alt="" width="64" height="64">` : '<span></span>';
      return `<li>${img}<div><p class="n">${esc(l.name)}</p>${opts ? `<p class="o">${esc(opts)}</p>` : ''}<p class="o">Qty ${i.q}</p></div><span>${money(l.price_cents * i.q)}</span></li>`;
    }).join('');
    const baseLines = $('[data-sum-lines]', root).innerHTML;
    let method = '';
    const showTotals = (t) => {
      $('[data-sum-lines]', root).innerHTML = baseLines + (t.gifts || []).map((g) => {
        const img = g.image_key ? `<img src="/media/${g.image_key.split('/').map(encodeURIComponent).join('/')}" alt="" width="64" height="64">` : '<span></span>';
        return `<li class="gift">${img}<div><p class="n">${esc(g.name)}</p>${g.label ? `<p class="o">${esc(g.label)}</p>` : ''}<p class="o">Qty ${g.quantity}</p></div><span>${money(0)}</span></li>`;
      }).join('');
      $('[data-sum-subtotal]', root).textContent = money(t.subtotal);
      const showDiscount = Boolean(t.code || t.discount);
      $('[data-sum-discount-row]', root).hidden = !showDiscount;
      if (showDiscount) {
        $('[data-sum-code]', root).textContent = t.code ? `(${t.code})` : (t.discountLabel ? `(${t.discountLabel})` : '');
        $('[data-sum-discount]', root).textContent = t.discount ? `−${money(t.discount)}` : 'Free shipping';
      }
      offerNotes($('[data-sum-offers]', root), t);
      // Transporteurs proposés pour ce pays et ce poids
      const box = $('[data-co-methods]', root);
      method = t.method || '';
      box.innerHTML = (t.methods || []).length ? t.methods.map((m) => `<label class="co-method"><input type="radio" name="method" value="${esc(m.id)}" ${m.id === t.method ? 'checked' : ''}>
        <span><b>${esc(m.name)}</b><em>${m.price_cents ? money(m.price_cents) : 'Free'}</em>${m.description ? `<small>${esc(m.description)}</small>` : ''}${m.days ? `<small>${esc(m.days)}</small>` : ''}</span></label>`).join('')
        : '<p class="notice err">We cannot ship this order to the selected country. Please contact us and we will find a solution.</p>';
      $('[data-sum-shipping]', root).textContent = t.method ? (t.shipping ? money(t.shipping) : 'Free') : '—';
      const note = $('[data-sum-delivery]', root);
      if (note) {
        const d = t.delivery;
        const txt = d ? [d.days ? `Delivery: ${d.days}.` : '', d.customs ? 'Import duties and taxes may apply on delivery.' : ''].filter(Boolean).join(' ') : '';
        note.hidden = !txt;
        note.textContent = txt;
      }
      $('[data-sum-total]', root).textContent = money(t.total);
    };

    // Code promo
    let promo = '';
    try { promo = sessionStorage.getItem('loco_promo') || ''; } catch { /* ignoré */ }
    const promoForm = $('[data-promo]', root);
    const promoMsg = $('[data-promo-msg]', root);
    const applyPromo = async (code, quiet) => {
      const r = await fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: readCart(), promo: code, method, country: $('[data-co-form]', root)?.elements.country?.value || '' }) });
      const t = await r.json();
      showTotals(t);
      promo = t.code || '';
      try { if (promo) sessionStorage.setItem('loco_promo', promo); else sessionStorage.removeItem('loco_promo'); } catch { /* ignoré */ }
      if (!quiet || t.error) {
        promoMsg.hidden = !code;
        promoMsg.textContent = t.error || `Code ${t.code} applied.`;
        promoMsg.classList.toggle('err', Boolean(t.error));
      }
      promoForm.elements.code.value = promo;
    };
    promoForm.addEventListener('submit', (e) => { e.preventDefault(); applyPromo(promoForm.elements.code.value.trim(), false); });

    const form = $('[data-co-form]', root);
    const err = $('[data-co-error]', root);
    const btn = $('[data-co-submit]', root);
    const pay = $('[data-co-pay]', root);
    const payErr = $('[data-pay-error]', root);
    let card = null;
    let current = null;

    // garder les coordonnées si la page est rechargée
    const SAVE = 'loco_checkout';
    try { const saved = JSON.parse(sessionStorage.getItem(SAVE) || '{}'); for (const [k, v] of Object.entries(saved)) if (form.elements[k] && k !== 'terms') form.elements[k].value = v; } catch { /* ignoré */ }
    // Frais de port selon le pays choisi
    applyPromo(promo, true);
    form.elements.country?.addEventListener('change', () => applyPromo(promo, true));
    $('[data-co-methods]', root).addEventListener('change', (e) => { if (e.target.name === 'method') { method = e.target.value; applyPromo(promo, true); } });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      if (!form.reportValidity()) return;
      const f = form.elements;
      const customer = {};
      for (const k of ['email', 'first_name', 'last_name', 'phone', 'address1', 'address2', 'postal_code', 'city', 'country']) customer[k] = f[k].value;
      try { sessionStorage.setItem(SAVE, JSON.stringify(customer)); } catch { /* ignoré */ }
      btn.disabled = true;
      btn.textContent = 'Please wait…';
      try {
        const r = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ items: readCart(), customer, terms: f.terms.checked, promo, method }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Something went wrong.');
        current = data;
        form.hidden = true;
        pay.hidden = false;
        promoForm.setAttribute('aria-disabled', 'true');
        $('[data-co-ship-to]', root).textContent = `${customer.first_name} ${customer.last_name}, ${customer.address1}, ${customer.postal_code} ${customer.city} · ${customer.email}`;
        mountCard(data);
        pay.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Continue to payment';
      }
    });

    $('[data-co-edit]', root).addEventListener('click', () => {
      try { card?.unmount(); } catch { /* ignoré */ }
      card = null;
      pay.hidden = true;
      payErr.hidden = true;
      form.hidden = false;
      promoForm.removeAttribute('aria-disabled');
    });

    function mountCard(data) {
      if (!window.SumUpCard) { payErr.textContent = 'The payment form could not be loaded. Please check your connection and reload the page.'; payErr.hidden = false; return; }
      payErr.hidden = true;
      card = window.SumUpCard.mount({
        id: 'sumup-card',
        checkoutId: data.checkoutId,
        email: data.email,
        amount: (data.totalCents / 100).toFixed(2),
        currency: 'EUR',
        locale: 'en-GB',
        showFooter: false,
        onResponse: async (type, body) => {
          if (type === 'success') {
            payErr.hidden = true;
            await confirmPaid(data.token);
          } else if (type === 'error' || type === 'fail') {
            const msg = body && (body.message || body.error_message);
            payErr.textContent = 'The payment did not go through' + (msg ? `: ${msg}` : '.') + ' Please check your card details or try another card.';
            payErr.hidden = false;
          }
        },
      });
    }

    async function confirmPaid(token) {
      for (let i = 0; i < 6; i++) {
        try {
          const r = await fetch(`/api/orders/${encodeURIComponent(token)}/verify`, { method: 'POST' });
          const d = await r.json();
          if (d.status === 'paid') break;
          if (d.status === 'failed') { payErr.textContent = 'The payment was declined. Please try again.'; payErr.hidden = false; return; }
        } catch { /* nouvel essai */ }
        await new Promise((res) => setTimeout(res, 1500));
      }
      writeCart([]);
      try { sessionStorage.removeItem(SAVE); sessionStorage.removeItem('loco_promo'); } catch { /* ignoré */ }
      location.href = `/order/${encodeURIComponent(token)}`;
    }
  }

  // ---------- Page panier ----------
  const cartPage = $('[data-cart-page]');
  if (cartPage) renderCart(cartPage);

  // ---------- Panier coulissant (icône du panier, ajout d'un article) ----------
  const drawer = $('[data-drawer]');
  const shade = $('[data-drawer-shade]');
  let lastFocus = null;
  function openDrawer() {
    if (!drawer) { location.href = '/cart'; return; }
    lastFocus = document.activeElement;
    setMenu(false); closeDd();
    renderCart(drawer);
    drawer.hidden = false; shade.hidden = false;
    document.body.classList.add('drawer-open');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      drawer.classList.add('is-open'); shade.classList.add('is-open');
      $('[data-drawer-close]', drawer).focus({ preventScroll: true });
    }));
  }
  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.classList.remove('is-open'); shade.classList.remove('is-open');
    document.body.classList.remove('drawer-open');
    const done = () => { if (!drawer.classList.contains('is-open')) { drawer.hidden = true; shade.hidden = true; } };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else setTimeout(done, 320);
    lastFocus?.focus?.({ preventScroll: true });
  }
  $$('[data-cart-open]').forEach((a) => a.addEventListener('click', (e) => {
    if (cartPage || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; // page panier déjà ouverte, ou nouvel onglet
    e.preventDefault();
    openDrawer();
  }));
  $('[data-drawer-close]')?.addEventListener('click', closeDrawer);
  shade?.addEventListener('click', closeDrawer);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer();
    // Tab reste dans le panier tant qu'il est ouvert
    if (e.key === 'Tab' && drawer && !drawer.hidden) {
      const f = $$('a[href], button:not([disabled]), input', drawer).filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  // Le panier a changé dans un autre onglet
  addEventListener('storage', (e) => { if (e.key === CART_KEY) { updateCount(); if (drawer && !drawer.hidden) renderCart(drawer); if (cartPage) renderCart(cartPage); } });

  // Offres : celles qui s'appliquent (cochées) et celles presque atteintes
  function offerNotes(box, t) {
    if (!box) return;
    const on = (t.offers || []).map((o) => `<li class="on">${esc(o)}</li>`);
    const next = (t.hints || []).map((h) => `<li>${esc(h)}</li>`);
    box.innerHTML = [...on, ...next].join('');
    box.hidden = !on.length && !next.length;
  }

  // Remplit le panier (page Panier ou panier coulissant) : root contient les zones data-cart-*
  async function renderCart(root) {
    const q$ = (sel) => $(sel, root);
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
    q$('[data-cart-items]').textContent = root === drawer ? (n ? `(${n})` : '') : `${n} ITEM${n === 1 ? '' : 'S'}`;
    q$('[data-cart-empty]').hidden = kept.length > 0;
    q$('[data-cart-full]').hidden = kept.length === 0;
    q$('[data-cart-lines]').hidden = kept.length === 0;
    let subtotal = 0;
    q$('[data-cart-lines]').innerHTML = kept.map((i) => {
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
    q$('[data-cart-subtotal]').textContent = money(subtotal);
    // Offres en cours (cadeau, remise…) et ce qu'il manque pour en profiter
    if (kept.length) {
      fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: kept }) })
        .then((r) => r.json()).then((t) => offerNotes(q$('[data-cart-offers]'), {
          offers: t.offers,
          hints: t.hints,
        })).catch(() => {});
    } else offerNotes(q$('[data-cart-offers]'), {});

    $$('.cart-line', root).forEach((li) => {
      const v = +li.dataset.v;
      bindQty($('[data-qty]', li), (q) => {
        writeCart(readCart().map((i) => (i.v === v ? { ...i, q } : i)));
        renderCart(root);
      });
      $('[data-remove]', li).addEventListener('click', () => {
        writeCart(readCart().filter((i) => i.v !== v));
        renderCart(root);
      });
    });
  }
})();

// ---------- Statistiques de visites : sans cookie, rien n'est stocké sur l'appareil ----------
(() => {
  if (new URLSearchParams(location.search).has('_preview') || navigator.webdriver) return;
  const send = (t) => {
    const body = JSON.stringify({ t, p: location.pathname, r: t === 'view' ? document.referrer : '' });
    if (!(navigator.sendBeacon && navigator.sendBeacon('/api/hit', body))) fetch('/api/hit', { method: 'POST', body, keepalive: true }).catch(() => {});
  };
  send('view');
  // Tant que la page reste ouverte et visible : signal discret toutes les 60 s (visiteurs « en ce moment »)
  setInterval(() => { if (document.visibilityState === 'visible') send('ping'); }, 60000);
})();
