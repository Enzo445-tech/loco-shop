// LOCO Clothings — petites interactions du site
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const money = (c) => '€' + (c / 100).toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // ---------- Easter egg pour les curieux : message dans la console du navigateur (F12) ----------
  // Écrit à chaque page (la console est vidée à chaque changement de page) ; pas dans l'aperçu de l'éditeur.
  if (!location.search.includes('_preview') && window.top === window) {
    try {
      const logo = [
        '██╗      ██████╗  ██████╗ ██████╗ ',
        '██║     ██╔═══██╗██╔════╝██╔═══██╗',
        '██║     ██║   ██║██║     ██║   ██║',
        '██║     ██║   ██║██║     ██║   ██║',
        '███████╗╚██████╔╝╚██████╗╚██████╔╝',
        '╚══════╝ ╚═════╝  ╚═════╝ ╚═════╝ ',
      ].join('\n');
      const box = 'background:#000;color:#fff;font-family:ui-monospace,Menlo,Consolas,monospace;';
      console.log('%c\n' + logo + '\n', box + 'font-size:12px;line-height:1.1;padding:8px 16px;');
      console.log(
        '%cYou found the developer console.\nCongratulations. You have too much free time.\n\nNothing to hack here.\nAnd no, the discount code doesn\'t exist.\n\n%cGo catch a drop instead.',
        box + 'font-size:13px;line-height:1.5;padding:4px 16px;',
        box + 'font-size:13px;line-height:1.5;padding:4px 16px 10px;font-weight:700;'
      );
    } catch { /* console indisponible */ }
  }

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
    // Attention : « onChange?.(clamp()) » n'appelle PAS clamp() quand onChange est absent (fiche produit) :
    // on calcule toujours la valeur d'abord.
    const update = () => { const v = clamp(); if (onChange) onChange(v); };
    dec.addEventListener('click', () => { input.value = +input.value - 1; update(); });
    inc.addEventListener('click', () => { input.value = +input.value + 1; update(); });
    input.addEventListener('change', update);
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

  // ---------- Liste d'attente (sous un compte à rebours) ----------
  $$('[data-waitlist]').forEach((form) => {
    const msg = $('[data-wl-msg]', form);
    const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('is-bad', Boolean(bad)); };
    const key = `loco_wl_${form.elements.drop.value}`;
    const done = () => { form.classList.add('is-done'); say("You're on the list. We'll email you the moment it's available."); };
    try { if (localStorage.getItem(key)) done(); } catch { /* navigation privée */ }
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = form.elements.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say('Please enter a valid email address.', true); form.elements.email.focus(); return; }
      const btn = $('button', form); btn.disabled = true; say('');
      try {
        const r = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ drop: form.elements.drop.value, email, website: form.elements.website.value }) });
        const j = await r.json().catch(() => ({}));
        if (r.ok && j.ok) { try { localStorage.setItem(key, '1'); } catch { /* rien */ } done(); }
        else if (r.status === 429) say('Too many attempts. Please try again in a minute.', true);
        else { say(j.error || 'Something went wrong. Please try again.', true); if (j.live) setTimeout(() => location.reload(), 1500); }
      } catch { say('Connection problem. Please try again.', true); }
      btn.disabled = false;
    });
  });

  // ---------- Easter egg : 3 clics rapides sur le copyright du pied de page = terminal ----------
  const egg = $('[data-egg]');
  if (egg) {
    let clicks = [];
    let loading = null;
    const load = () => loading || (loading = new Promise((ok, ko) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = '/css/terminal.css?v=3'; document.head.append(css);
      const js = document.createElement('script'); js.src = '/js/terminal.js?v=3'; js.onload = ok; js.onerror = () => { loading = null; ko(); }; document.head.append(js);
    }));
    egg.addEventListener('click', () => {
      const now = Date.now();
      clicks = clicks.filter((t) => now - t < 900).concat(now);
      if (clicks.length >= 3) { clicks = []; load().then(() => window.LocoTerminal && window.LocoTerminal.open()).catch(() => {}); }
    });
  }

  // ---------- Sections vidéo : lecture seulement quand elles sont à l'écran ----------
  const vids = $$('[data-vid]');
  if (vids.length) {
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) { v.muted = true; v.play().catch(() => {}); } else v.pause();
    }), { threshold: 0.15 }) : null;
    vids.forEach((v) => { v.muted = true; if (io) io.observe(v); else v.play().catch(() => {}); });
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
        cd.parentElement?.querySelector('[data-waitlist]')?.setAttribute('hidden', ''); // sorti : plus d'inscription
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
    const preview = location.search.includes('_preview=1');
    // Dans l'aperçu de l'éditeur, le bandeau ne s'affiche que quand on règle les cookies (editor-frame.js)
    if (!preview && !choice && !cookieChoice) cb.hidden = false;
    $$('[data-cookie]', cb).forEach((b) => b.addEventListener('click', () => {
      if (preview) return;
      try { localStorage.setItem('loco_consent', JSON.stringify({ v: b.dataset.cookie, at: new Date().toISOString() })); } catch { /* ignoré */ }
      remember(b.dataset.cookie === 'all' ? 'all' : 'essential');
      cb.hidden = true;
    }));
    // Lien « Change my cookie settings » (Cookie Policy) : rouvre le bandeau
    const openBar = () => { cb.hidden = false; cb.querySelector('button')?.focus({ preventScroll: true }); };
    const isSettingsLink = (a) => {
      if (!a) return false;
      if (a.hasAttribute('data-cookie-settings')) return true;
      try {
        const u = new URL(a.getAttribute('href') || '', location.href);
        return u.origin === location.origin && u.hash === '#settings' && /^\/(page\/)?cookie-policy\/?$/.test(u.pathname);
      } catch { return false; }
    };
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a, [data-cookie-settings]');
      if (preview || !isSettingsLink(a)) return;
      e.preventDefault();
      openBar();
    });
    if (!preview && location.hash === '#settings') openBar();
    addEventListener('hashchange', () => { if (!preview && location.hash === '#settings') openBar(); });
  }

  // ---------- Pop-up de bienvenue (code promo unique contre un e-mail) ----------
  const wc = $('[data-welcome]');
  if (wc) {
    const preview = location.search.includes('_preview=1');
    const KEY = 'loco_welcome';
    let st = null;
    try { st = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* stockage indisponible */ }
    const remember = (s) => { if (preview) return; st = { s, at: Date.now() }; try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* ignoré */ } };
    const form = $('[data-wc-form]', wc);
    const done = $('[data-wc-done]', wc);
    const err = $('[data-wc-err]', wc);
    const siteKey = wc.dataset.key || '';
    let widget = null; let lastFocus = null; let busy = false;
    const showErr = (t) => { err.textContent = t; err.hidden = !t; };
    // Anti-robots (Turnstile) chargé seulement à l'ouverture de la pop-up, invisible sauf en cas de doute
    const loadCaptcha = () => {
      if (!siteKey || preview || widget !== null) return;
      widget = false;
      const render = () => { try { widget = window.turnstile.render($('[data-wc-captcha]', wc), { sitekey: siteKey, appearance: 'interaction-only' }); } catch { widget = null; } };
      if (window.turnstile) { render(); return; }
      const sc = document.createElement('script');
      sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      sc.async = true; sc.onload = render; sc.onerror = () => { widget = 'failed'; };
      document.head.append(sc);
    };
    const captchaToken = async () => {
      if (!siteKey) return '';
      for (let i = 0; i < 40; i++) { // jusqu'à 8 secondes
        if (widget === 'failed') return '';
        const t = widget && widget !== 'failed' && window.turnstile ? window.turnstile.getResponse(widget) : '';
        if (t) return t;
        await new Promise((r) => setTimeout(r, 200));
      }
      return '';
    };
    const open = () => {
      lastFocus = document.activeElement;
      wc.hidden = false;
      loadCaptcha();
      if (matchMedia('(pointer: fine)').matches) setTimeout(() => form.elements.email?.focus({ preventScroll: true }), 60);
    };
    const close = () => {
      if (wc.hidden) return;
      wc.hidden = true;
      if (!st || st.s !== 'done') remember('closed');
      lastFocus?.focus?.({ preventScroll: true });
    };
    $$('[data-wc-close]', wc).forEach((b) => b.addEventListener('click', close));
    $('[data-wc-shop]', wc)?.addEventListener('click', () => { if (!st || st.s !== 'done') remember('closed'); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !wc.hidden && !preview) close(); });
    const showDone = (mode, { code = '', email = '', emailed = false } = {}) => {
      wc.classList.add('is-done');
      form.hidden = true; done.hidden = false;
      $$('[data-wc-t]', done).forEach((h) => h.classList.toggle('on', h.dataset.wcT === (mode === 'screen' ? 'screen' : 'email')));
      $$('[data-wc-p]', done).forEach((p) => p.classList.toggle('on', p.dataset.wcP === mode));
      $$('[data-wc-email]', done).forEach((b) => { b.textContent = email; });
      const box = $('[data-wc-code]', done);
      box.hidden = mode !== 'screen';
      if (code) $('[data-wc-codev]', box).textContent = code;
      $('[data-wc-ok]', done).hidden = !(mode === 'screen' && emailed);
    };
    const showForm = () => { wc.classList.remove('is-done'); form.hidden = false; done.hidden = true; };
    $('[data-wc-copy]', wc)?.addEventListener('click', async (e) => {
      const b = e.currentTarget;
      const code = $('[data-wc-codev]', wc).textContent.trim();
      try { await navigator.clipboard.writeText(code); } catch {
        const r = document.createRange(); r.selectNodeContents($('[data-wc-codev]', wc)); getSelection().removeAllRanges(); getSelection().addRange(r);
      }
      $('span', b).textContent = 'Copied';
      setTimeout(() => { $('span', b).textContent = 'Copy'; }, 1800);
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy || preview) return;
      const email = form.elements.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { showErr('Please enter a valid email address.'); form.elements.email.focus(); return; }
      showErr('');
      busy = true;
      const btn = $('button[type=submit]', form); btn.disabled = true;
      try {
        const captcha = await captchaToken();
        const r = await fetch('/api/welcome', { method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ email, consent: Boolean(form.elements.consent?.checked), website: form.elements.website.value, captcha }) });
        const d = await r.json().catch(() => ({}));
        if (!d.ok) {
          showErr(d.error || (r.status === 429 ? 'Too many requests. Please wait a minute and try again.' : 'Something went wrong. Please try again.'));
          if (widget && widget !== 'failed' && window.turnstile) window.turnstile.reset(widget);
          return;
        }
        remember('done');
        showDone(d.mode, { code: d.code, email, emailed: d.emailed });
      } catch { showErr('Connection problem. Please try again.'); } finally { busy = false; btn.disabled = false; }
    });
    // Aperçu de l'éditeur : affichée seulement quand son panneau est ouvert, à l'étape choisie
    if (preview) {
      window.locoWelcomePreview = (step) => {
        if (!step) { wc.hidden = true; return; }
        wc.hidden = false;
        if (step === 'form') showForm();
        else showDone(step, { email: 'you@email.com', emailed: true });
      };
    } else {
      const again = (+wc.dataset.again || 14) * 864e5;
      const skip = wc.dataset.on !== '1' || (st && (st.s === 'done' || (st.s === 'closed' && Date.now() - st.at < again)));
      if (!skip) {
        // Attend que le bandeau cookies soit fermé et que le panier coulissant ne soit pas ouvert
        const ready = () => (!cb || cb.hidden) && !$('[data-drawer]:not([hidden])') && !$('dialog[open]');
        const start = () => setTimeout(function tryOpen() { if (ready()) open(); else setTimeout(tryOpen, 1500); }, (+wc.dataset.delay || 0) * 1000);
        if (cb && !cb.hidden) {
          const mo = new MutationObserver(() => { if (cb.hidden) { mo.disconnect(); start(); } });
          mo.observe(cb, { attributes: true, attributeFilter: ['hidden'] });
        } else start();
      }
    }
  }


  // Page du lien de confirmation : bouton « Copy » du code ; plus de pop-up sur ce navigateur
  $$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1800); } catch { /* ignoré */ }
  }));
  if ($('[data-wp-code]')) { try { localStorage.setItem('loco_welcome', JSON.stringify({ s: 'done', at: Date.now() })); } catch { /* ignoré */ } }

  // ---------- Commande confirmée : vider le panier ----------
  if ($('[data-clear-cart]')) writeCart([]);

  // ---------- Page de paiement ----------
  const co = $('[data-checkout]');
  if (co) initCheckout(co);

  // ---------- Choix du point relais (liste + carte OpenStreetMap / Leaflet) ----------
  let leaflet = null;
  // Les tuiles de la carte : connexion ouverte à l'avance
  let preconnected = false;
  const preconnectTiles = () => {
    if (preconnected) return;
    preconnected = true;
    const l = document.createElement('link'); l.rel = 'preconnect'; l.href = 'https://tile.openstreetmap.org'; l.crossOrigin = '';
    document.head.append(l);
  };
  // Points relais : une seule demande par adresse, lancée dès que possible
  const pointRequests = new Map();
  const fetchPoints = (q) => {
    const key = `${q.method}|${q.country}|${q.postal}|${q.city}`.toLowerCase();
    if (!pointRequests.has(key)) {
      const req = fetch(`/api/pickup-points?${new URLSearchParams(q)}`).then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || 'We could not load pickup points.');
        return j.points || [];
      });
      req.catch(() => pointRequests.delete(key));
      pointRequests.set(key, req);
    }
    return pointRequests.get(key);
  };
  const loadLeaflet = () => leaflet || (leaflet = new Promise((resolve, reject) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet'; css.href = '/vendor/leaflet.css?v=1';
    document.head.append(css);
    const js = document.createElement('script');
    js.src = '/vendor/leaflet.js?v=1';
    js.onload = () => resolve(window.L);
    js.onerror = () => { leaflet = null; reject(new Error('map')); };
    document.head.append(js);
  }));
  const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const dist = (m) => (m == null ? '' : m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

  // Sur téléphone : carte plein cadre + fiches qui défilent en bas (choisi par la propriétaire)
  const isPhone = () => matchMedia('(max-width: 767px)').matches;

  function relayPicker(onPick) {
    const dlg = document.createElement('dialog');
    dlg.className = 'relay-dlg';
    dlg.setAttribute('aria-labelledby', 'relay-title');
    dlg.innerHTML = `<div class="relay-panel">
      <header class="relay-head"><h2 id="relay-title">Choose a pickup point</h2><button type="button" class="relay-x" data-close aria-label="Close">${'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 6l12 12M18 6 6 18"/></svg>'}</button></header>
      <form class="relay-search" data-search>
        <label class="sr-only" for="relay-pc">Postal code</label><input id="relay-pc" name="postal" placeholder="Postal code" autocomplete="postal-code" maxlength="12" required>
        <label class="sr-only" for="relay-city">City</label><input id="relay-city" name="city" placeholder="City (optional)" autocomplete="address-level2" maxlength="60">
        <button type="submit" class="btn btn-light">Search</button>
      </form>
      <div class="relay-body">
        <div class="relay-map" data-map></div>
        <div class="relay-listwrap"><p class="relay-msg" data-msg role="status"></p><ul class="relay-list" data-list></ul></div>
      </div>
      <footer class="relay-foot"><button type="button" class="btn btn-light" data-use disabled>Use this pickup point</button></footer>
    </div>`;
    document.body.append(dlg);
    const list = $('[data-list]', dlg); const msg = $('[data-msg]', dlg); const body = $('.relay-body', dlg);
    const sheet = $('.relay-listwrap', dlg);
    const use = $('[data-use]', dlg); const search = $('[data-search]', dlg);
    let ctx = {}; let points = []; let sel = -1; let map = null; let layer = null; let markers = [];

    const close = () => dlg.close();
    $('[data-close]', dlg).addEventListener('click', close);
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    // Partie de la carte cachée par les fiches (téléphone) : on centre le point dans la partie visible
    const hiddenBottom = () => (isPhone() ? body.getBoundingClientRect().bottom - list.getBoundingClientRect().top + 8 : 0);

    // Téléphone : la fiche au centre du ruban devient le point choisi
    let carouselTimer = 0; let carouselLock = false;
    list.addEventListener('scroll', () => {
      if (!isPhone() || carouselLock) return;
      clearTimeout(carouselTimer);
      carouselTimer = setTimeout(() => {
        const mid = list.getBoundingClientRect().left + list.clientWidth / 2;
        let best = -1; let bd = Infinity;
        [...list.children].forEach((li, k) => { const r = li.getBoundingClientRect(); const d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = k; } });
        if (best >= 0 && best !== sel) select(best, 'carousel');
      }, 90);
    }, { passive: true });

    const hoursHtml = (p) => {
      const today = (new Date().getDay() + 6) % 7;
      return `<table class="relay-hours">${p.hours.map((h, i) => `<tr${i === today ? ' class="today"' : ''}><th>${DAYS[i]}</th><td>${h.length ? esc(h.join(', ')) : 'Closed'}</td></tr>`).join('')}</table>`;
    };
    const todayText = (p) => {
      const h = p.hours?.[(new Date().getDay() + 6) % 7] || [];
      return h.length ? `Today ${h.join(', ')}` : 'Closed today';
    };
    const pin = (i, on) => window.L.divIcon({ className: '', html: `<span class="relay-pin${on ? ' on' : ''}">${i + 1}</span>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    const focusSel = () => {
      if (!map || sel < 0 || !points[sel]?.lat) return;
      const zoom = Math.max(map.getZoom(), 13);
      const off = hiddenBottom() / 2;
      const pt = map.project([points[sel].lat, points[sel].lng], zoom).add([0, off]);
      map.setView(map.unproject(pt, zoom), zoom, { animate: true });
    };
    // Fait défiler la liste (ou le ruban) jusqu'au point, sans faire défiler la page
    const reveal = (i) => {
      const li = list.children[i];
      if (!li) return;
      if (isPhone()) {
        carouselLock = true;
        list.scrollTo({ left: li.offsetLeft - (list.clientWidth - li.offsetWidth) / 2, behavior: 'smooth' });
        setTimeout(() => { carouselLock = false; }, 500);
        return;
      }
      const box = sheet; const r = li.getBoundingClientRect(); const b = box.getBoundingClientRect();
      if (r.top < b.top + 40 || r.bottom > b.bottom) box.scrollTo({ top: box.scrollTop + r.top - b.top - 40, behavior: 'smooth' });
    };
    const select = (i, from) => {
      sel = i;
      list.querySelectorAll('.relay-item').forEach((el, k) => {
        el.classList.toggle('on', k === i);
        el.setAttribute('aria-pressed', String(k === i));
        const h = el.querySelector('.relay-more');
        if (h) h.hidden = k !== i;
      });
      markers.forEach((m, k) => { m.setIcon(pin(k, k === i)); m.setZIndexOffset(k === i ? 1000 : 0); });
      use.disabled = i < 0;
      if (from === 'map') { reveal(i); if (isPhone()) focusSel(); } else if (from !== 'init') { if (from === 'list' && isPhone()) reveal(i); focusSel(); }
    };
    const drawMap = async () => {
      const withPos = points.filter((p) => p.lat && p.lng);
      if (!withPos.length) return;
      let L;
      try { L = await loadLeaflet(); } catch { return; }
      if (!map) {
        map = L.map($('[data-map]', dlg), { zoomControl: false, attributionControl: false, scrollWheelZoom: true });
        L.control.zoom({ position: isPhone() ? 'topright' : 'topleft' }).addTo(map);
        L.control.attribution({ position: 'topleft', prefix: false }).addTo(map);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, updateWhenIdle: false, keepBuffer: 3, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(map);
        layer = L.layerGroup().addTo(map);
      }
      layer.clearLayers();
      markers = points.map((p, i) => (p.lat && p.lng ? L.marker([p.lat, p.lng], { icon: pin(i, i === sel), title: p.name, keyboard: false }).on('click', () => select(i, 'map')).addTo(layer) : null)).filter(Boolean);
      map.invalidateSize();
      map.fitBounds(L.latLngBounds(withPos.map((p) => [p.lat, p.lng])), { paddingTopLeft: [30, 40], paddingBottomRight: [30, 30 + hiddenBottom()], maxZoom: 15 });
    };
    const run = async (postal, city) => {
      points = []; sel = -1; use.disabled = true; list.innerHTML = '';
      layer?.clearLayers(); markers = [];
      msg.textContent = 'Searching…';
      loadLeaflet().catch(() => {}); // en même temps que la recherche
      try {
        points = await fetchPoints({ method: ctx.method, country: ctx.country, postal, city });
      } catch (e) { msg.textContent = e.message || 'We could not load pickup points.'; return; }
      if (!points.length) { msg.textContent = 'No pickup point found near this address. Try another postal code.'; return; }
      msg.textContent = `${points.length} pickup point${points.length > 1 ? 's' : ''} near ${postal}${city ? ` ${city}` : ''}`;
      list.innerHTML = points.map((p, i) => `<li><button type="button" class="relay-item" aria-pressed="false" data-i="${i}">
        <span class="relay-n">${i + 1}</span>
        <span class="relay-txt"><b>${esc(p.name)}</b><small>${esc(p.address)}, ${esc(p.postalCode)} ${esc(p.city)}</small>
        <small class="relay-meta">${[p.locker ? 'Locker' : '', dist(p.distance), esc(todayText(p))].filter(Boolean).join(' · ')}</small>
        <span class="relay-more" hidden>${hoursHtml(p)}</span></span></button></li>`).join('');
      const cur = ctx.current ? points.findIndex((p) => p.code === ctx.current.code) : -1;
      await drawMap();
      select(cur >= 0 ? cur : 0, 'init');
      sheet.scrollTop = 0;
      if (cur > 0) reveal(cur);
    };
    list.addEventListener('click', (e) => { const b = e.target.closest('.relay-item'); if (b) select(Number(b.dataset.i), 'list'); });
    search.addEventListener('submit', (e) => {
      e.preventDefault();
      const postal = search.elements.postal.value.trim();
      if (!postal) { search.elements.postal.focus(); return; }
      run(postal, search.elements.city.value.trim());
    });
    use.addEventListener('click', () => {
      const p = points[sel];
      if (!p) return;
      onPick({ code: p.code, id: p.id, locker: !!p.locker, name: p.name, address: p.address, postalCode: p.postalCode, city: p.city, country: p.country || ctx.country });
      close();
    });
    return {
      open(c) {
        ctx = c;
        search.elements.postal.value = c.current?.postalCode || c.postal || '';
        search.elements.city.value = c.current ? c.current.city : c.city || '';
        dlg.showModal();
        setTimeout(() => map?.invalidateSize(), 50);
        document.documentElement.classList.add('relay-open');
        dlg.addEventListener('close', () => document.documentElement.classList.remove('relay-open'), { once: true });
        if (search.elements.postal.value) run(search.elements.postal.value, search.elements.city.value);
        else { list.innerHTML = ''; msg.textContent = 'Enter your postal code to see pickup points near you.'; search.elements.postal.focus(); }
      },
    };
  }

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
    let methods = [];
    // Point relais choisi : { method, country, point }
    let pickup = null;
    try { pickup = JSON.parse(sessionStorage.getItem('loco_pickup') || 'null'); } catch { /* ignoré */ }
    const countryNow = () => $('[data-co-form]', root)?.elements.country?.value || '';
    const needsPoint = () => Boolean(methods.find((m) => m.id === method)?.pickup);
    const pointNow = () => (pickup && pickup.method === method && pickup.country === countryNow() ? pickup.point : null);
    const savePickup = () => { try { sessionStorage.setItem('loco_pickup', JSON.stringify(pickup)); } catch { /* ignoré */ } };
    const renderRelay = () => {
      const box = $('[data-co-methods]', root);
      $('[data-relay]', box)?.remove();
      if (!needsPoint()) return;
      const p = pointNow();
      const div = document.createElement('div');
      div.className = 'relay';
      div.dataset.relay = '';
      div.innerHTML = p
        ? `<div class="relay-chosen"><div><p class="relay-k">Pickup point</p><p class="relay-name">${esc(p.name)}</p><p class="relay-addr">${esc(p.address)}, ${esc(p.postalCode)} ${esc(p.city)}</p></div><button type="button" class="link" data-relay-open>Change</button></div>`
        : '<button type="button" class="btn btn-outline relay-btn" data-relay-open>Choose a pickup point</button>';
      const lab = box.querySelector('input[name=method]:checked')?.closest('.co-method');
      if (lab) lab.after(div); else box.append(div);
      warmRelay();
    };
    // Mondial Relay choisi : on charge la carte et on cherche déjà les points, pour une ouverture instantanée
    const warmRelay = () => {
      const f = $('[data-co-form]', root)?.elements;
      const postal = (p0 => (p0 ? p0.postalCode : f?.postal_code?.value.trim()))(pointNow()) || '';
      const city = pointNow()?.city ?? f?.city?.value.trim() ?? '';
      const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
      idle(() => {
        preconnectTiles();
        loadLeaflet().catch(() => {});
        if (/\w{3,}/.test(postal)) fetchPoints({ method, country: countryNow(), postal, city }).catch(() => {});
      });
    };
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
      methods = t.methods || [];
      box.innerHTML = (t.methods || []).length ? t.methods.map((m) => `<label class="co-method"><input type="radio" name="method" value="${esc(m.id)}" ${m.id === t.method ? 'checked' : ''}>
        <span><b>${esc(m.name)}</b><em>${m.price_cents ? money(m.price_cents) : 'Free'}</em>${m.description ? `<small>${esc(m.description)}</small>` : ''}${m.days ? `<small>${esc(m.days)}</small>` : ''}</span></label>`).join('')
        : '<p class="notice err">We cannot ship this order to the selected country. Please contact us and we will find a solution.</p>';
      renderRelay();
      $('[data-sum-shipping]', root).textContent = t.method ? (t.shipping ? money(t.shipping) : 'Free') : '—';
      const note = $('[data-sum-delivery]', root);
      if (note) {
        const d = t.delivery;
        const txt = d ? [d.days ? `Delivery: ${d.days}.` : '', d.customs ? 'Import duties and taxes may apply on delivery.' : ''].filter(Boolean).join(' ') : '';
        note.hidden = !txt;
        note.textContent = txt;
      }
      $('[data-sum-total]', root).textContent = money(t.total);
      // Carte cadeau : déduite du total, le reste se paie par carte bancaire
      const g = t.giftCard;
      $('[data-sum-gift-row]', root).hidden = !g;
      $('[data-sum-due-row]', root).hidden = !g;
      if (g) {
        $('[data-sum-gift-code]', root).textContent = `(•••• ${g.last4})`;
        $('[data-sum-gift]', root).textContent = `−${money(g.applied)}`;
        $('[data-sum-due]', root).textContent = money(t.due);
      }
      due = g ? t.due : t.total;
      if (!btn.disabled) btn.textContent = due === 0 ? 'Place order' : 'Continue to payment';
    };

    // Code promo et carte cadeau (même champ : la forme du code dit ce que c'est)
    let promo = '';
    let gift = '';
    let due = null;
    try { promo = sessionStorage.getItem('loco_promo') || ''; gift = sessionStorage.getItem('loco_gift') || ''; } catch { /* ignoré */ }
    const isGift = (c) => { const x = String(c).toUpperCase().replace(/[^A-Z0-9]/g, ''); return /^LOCO[A-HJKMNP-Z2-9]{12}$/.test(x); };
    const promoForm = $('[data-promo]', root);
    const promoMsg = $('[data-promo-msg]', root);
    const applyPromo = async (code, quiet) => {
      const giftNow = !quiet && isGift(code);
      const sentGift = giftNow ? code : gift;
      const sentPromo = giftNow ? promo : code;
      const r = await fetch('/api/quote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ items: readCart(), promo: sentPromo, gift: sentGift, method, country: $('[data-co-form]', root)?.elements.country?.value || '', email: $('[data-co-form]', root)?.elements.email?.value || '' }) });
      const t = await r.json();
      if (!r.ok) { promoMsg.hidden = false; promoMsg.textContent = t.error || 'Something went wrong.'; promoMsg.classList.add('err'); return; }
      showTotals(t);
      promo = t.code || '';
      gift = t.giftCard ? sentGift : '';
      try {
        if (promo) sessionStorage.setItem('loco_promo', promo); else sessionStorage.removeItem('loco_promo');
        if (gift) sessionStorage.setItem('loco_gift', gift); else sessionStorage.removeItem('loco_gift');
      } catch { /* ignoré */ }
      const err = giftNow ? t.giftError : t.error;
      if (!quiet || err || (sentGift && t.giftError)) {
        promoMsg.hidden = !(code || t.giftError);
        promoMsg.textContent = err || (sentGift && t.giftError) || (giftNow ? `Gift card applied. Balance left after this order: ${money(t.giftCard.after)}.` : `Code ${t.code} applied.`);
        promoMsg.classList.toggle('err', Boolean(err || (sentGift && t.giftError)));
      }
      promoForm.elements.code.value = giftNow ? '' : promo;
    };
    promoForm.addEventListener('submit', (e) => { e.preventDefault(); applyPromo(promoForm.elements.code.value.trim(), false); });
    $('[data-gift-remove]', root).addEventListener('click', () => { gift = ''; try { sessionStorage.removeItem('loco_gift'); } catch { /* ignoré */ } applyPromo(promo, true); });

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
    const picker = relayPicker((point) => { pickup = { method, country: countryNow(), point }; savePickup(); renderRelay(); err.hidden = true; });
    // Code postal ou ville saisis : on cherche déjà les points relais (ouverture instantanée)
    form.addEventListener('change', (e) => { if (['postal_code', 'city'].includes(e.target.name) && needsPoint()) warmRelay(); });
    root.addEventListener('click', (e) => {
      if (!e.target.closest('[data-relay-open]')) return;
      const f = form.elements;
      picker.open({ method, country: countryNow(), postal: f.postal_code.value.trim(), city: f.city.value.trim(), current: pointNow() });
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.hidden = true;
      if (!form.reportValidity()) return;
      const f = form.elements;
      if (needsPoint() && !pointNow()) {
        err.textContent = 'Please choose a pickup point for your delivery.';
        err.hidden = false;
        $('[data-relay]', root)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      const customer = {};
      for (const k of ['email', 'first_name', 'last_name', 'phone', 'address1', 'address2', 'postal_code', 'city', 'country']) customer[k] = f[k].value;
      try { sessionStorage.setItem(SAVE, JSON.stringify(customer)); } catch { /* ignoré */ }
      btn.disabled = true;
      btn.textContent = 'Please wait…';
      try {
        const r = await fetch('/api/checkout', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ items: readCart(), customer, terms: f.terms.checked, promo, gift, method, pickup: needsPoint() ? pointNow() : null }),
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.error || 'Something went wrong.');
        current = data;
        if (data.paid) { // tout payé avec la carte cadeau
          writeCart([]);
          try { sessionStorage.removeItem(SAVE); sessionStorage.removeItem('loco_promo'); sessionStorage.removeItem('loco_gift'); } catch { /* ignoré */ }
          location.href = `/order/${encodeURIComponent(data.token)}`;
          return;
        }
        form.hidden = true;
        pay.hidden = false;
        promoForm.setAttribute('aria-disabled', 'true');
        const pt = needsPoint() ? pointNow() : null;
        $('[data-co-ship-to]', root).textContent = pt
          ? `${customer.first_name} ${customer.last_name} · Pickup point: ${pt.name}, ${pt.postalCode} ${pt.city} · ${customer.email}`
          : `${customer.first_name} ${customer.last_name}, ${customer.address1}, ${customer.postal_code} ${customer.city} · ${customer.email}`;
        mountCard(data, customer);
        pay.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (ex) {
        err.textContent = ex.message;
        err.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = due === 0 ? 'Place order' : 'Continue to payment';
      }
    });

    $('[data-co-edit]', root).addEventListener('click', () => {
      card?.unmount();
      card = null;
      pay.hidden = true;
      payErr.hidden = true;
      form.hidden = false;
      promoForm.removeAttribute('aria-disabled');
    });

    function mountCard(data, customer) {
      payErr.hidden = true;
      card = window.LocoPay ? window.LocoPay.mount($('[data-pay-box]', root), $('[data-pay-btn]', root), {
        publishableKey: data.publishableKey,
        clientSecret: data.clientSecret,
        totalCents: data.totalCents,
        returnUrl: `${location.origin}/order/${encodeURIComponent(data.token)}`,
        billing: {
          name: `${customer.first_name} ${customer.last_name}`.trim(), email: customer.email, phone: customer.phone,
          address: { line1: customer.address1, line2: customer.address2, postal_code: customer.postal_code, city: customer.city, country: customer.country },
        },
        onPaid: () => confirmPaid(data.token),
        onError: (msg) => { payErr.textContent = msg; payErr.hidden = false; },
      }) : null;
      if (!card) { payErr.textContent = 'The payment form could not be loaded. Please check your connection and reload the page.'; payErr.hidden = false; }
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
      try { sessionStorage.removeItem(SAVE); sessionStorage.removeItem('loco_promo'); sessionStorage.removeItem('loco_gift'); } catch { /* ignoré */ }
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
  // La visite n'est comptée qu'au premier vrai geste (toucher, souris, molette, clavier) :
  // les robots qui ouvrent la page sans rien faire (vérifications de Google, Stripe, Meta…) ne sont pas comptés
  const EVENTS = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown'];
  const start = (e) => {
    if (!e.isTrusted) return;
    // Chrome envoie un faux « mouvement » quand la page défile sous la souris : il ne bouge pas (movementX/Y = 0)
    if (e.type === 'pointermove' && !e.movementX && !e.movementY) return;
    EVENTS.forEach((n) => window.removeEventListener(n, start, true));
    send('view');
    // Tant que la page reste ouverte et visible : signal discret toutes les 60 s (visiteurs « en ce moment »)
    setInterval(() => { if (document.visibilityState === 'visible') send('ping'); }, 60000);
  };
  EVENTS.forEach((n) => window.addEventListener(n, start, { capture: true, passive: true }));
})();

// ---------- Fiche produit : Size & details (cm / in) + Compare with yours ----------
(() => {
  const box = document.querySelector('[data-sz]');
  if (!box) return;
  let unit = 'cm';
  try { if (localStorage.getItem('loco_unit') === 'in') unit = 'in'; } catch { /* stockage bloqué */ }
  const round = (n, rough) => { const r = n < 1 && !rough ? Math.round(n * 100) / 100 : Math.round(n * 10) / 10; return String(r).replace(/\.0$/, ''); };
  const show = (cm, rough) => (unit === 'in' ? `${round(cm / 2.54, rough)} in` : `${round(cm, rough)} cm`);
  const isIn = (t) => /(in|inch|inches|")\s*$/i.test(t);

  const cmp = box.querySelector('[data-cmp]');
  const input = cmp?.querySelector('[data-cmp-in]');
  function compare() {
    if (!cmp) return;
    const it = parseFloat(cmp.dataset.cmp);
    const v = parseFloat(String(input.value).replace(',', '.'));
    const mine = unit === 'in' ? v * 2.54 : v;
    const bars = cmp.querySelector('[data-cmp-bars]');
    const msg = cmp.querySelector('[data-cmp-msg]');
    if (!(mine > 0) || mine > 300) { bars.hidden = true; msg.textContent = 'Measure yours from end to end, clasp included.'; return; }
    const max = Math.max(it, mine);
    bars.hidden = false;
    cmp.querySelector('[data-cmp-me]').style.width = `${(mine / max) * 100}%`;
    cmp.querySelector('[data-cmp-it]').style.width = `${(it / max) * 100}%`;
    cmp.querySelector('[data-cmp-me-v]').textContent = show(mine);
    cmp.querySelector('[data-cmp-it-v]').textContent = show(it);
    const d = it - mine; const a = Math.abs(d); const kind = cmp.dataset.kind;
    const b = document.createElement('b');
    let rest = '';
    if (a < 0.5) {
      b.textContent = 'Same length as yours.';
      rest = kind === 'necklace' ? ' It will sit right where yours does.' : kind === 'bracelet' ? ' Same fit on your wrist.' : '';
    } else {
      b.textContent = `${show(a, true)} ${d > 0 ? 'longer' : 'shorter'} than yours.`;
      if (kind === 'necklace') rest = d > 0 ? ` It will hang about ${show(a / 2, true)} lower on your chest.` : ` It will sit about ${show(a / 2, true)} higher on your chest.`;
      else if (kind === 'bracelet') rest = d > 0 ? ' It will feel looser on your wrist.' : ' It will fit tighter on your wrist.';
    }
    msg.replaceChildren(b, rest);
  }

  function apply() {
    box.querySelectorAll('[data-unit]').forEach((bt) => bt.setAttribute('aria-pressed', String(bt.dataset.unit === unit)));
    box.querySelectorAll('dd[data-cm]').forEach((dd) => {
      const orig = dd.dataset.orig;
      const keep = unit === 'in' ? isIn(orig) : !isIn(orig);
      dd.textContent = keep ? orig : show(parseFloat(dd.dataset.cm));
    });
    if (cmp) {
      cmp.querySelector('[data-cmp-u]').textContent = unit;
      input.step = unit === 'in' ? '0.25' : '0.5';
      input.placeholder = unit === 'in' ? (cmp.dataset.kind === 'bracelet' ? '7' : '18') : (cmp.dataset.kind === 'bracelet' ? '18' : '45');
      compare();
    }
  }
  box.addEventListener('click', (e) => {
    const bt = e.target.closest('[data-unit]');
    if (!bt || bt.dataset.unit === unit) return;
    // Convertit aussi la valeur déjà tapée dans le comparateur
    const v = parseFloat(String(input?.value || '').replace(',', '.'));
    if (input && v > 0) input.value = round(bt.dataset.unit === 'in' ? v / 2.54 : v * 2.54);
    unit = bt.dataset.unit;
    try { localStorage.setItem('loco_unit', unit); } catch { /* stockage bloqué */ }
    apply();
  });
  input?.addEventListener('input', compare);
  apply();
})();
