// LOCO Clothings Wrapped : diapositives façon « stories » (toucher à droite = suivant, à gauche = précédent,
// appui long = pause, flèches du clavier, Échap = fermer). Données dans #wr-data (calculées par le serveur).
(() => {
  const root = document.querySelector('[data-wrapped]');
  if (!root) return;
  const D = JSON.parse(document.getElementById('wr-data').textContent);
  const stage = root.querySelector('[data-stage]');
  const barsEl = root.querySelector('[data-bars]');
  const pauseBtn = root.querySelector('[data-pause]');
  const logo = root.querySelector('.wr-brand img')?.getAttribute('src') || '';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const eur = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: c >= 100000 ? 0 : 2 });
  const num = (n) => Math.round(n).toLocaleString('fr-FR');
  const plural = (n, a, b) => `${num(n)} ${n > 1 ? b : a}`;
  const hours = (h) => (h < 24 ? `${Math.max(1, Math.round(h))} h` : `${(Math.round((h / 24) * 10) / 10).toLocaleString('fr-FR')} jours`);
  const d = (s) => `style="--d:${s}s"`;
  const count = (v, fmt = 'num') => `<span data-count="${v}" data-fmt="${fmt}">${fmt === 'eur' ? eur(0) : '0'}</span>`;
  const flag = (code) => (code ? `<img class="flag" src="/media/flags/${esc(code.toLowerCase())}.svg" alt="">` : '<img class="flag" alt="">');
  const svg = { pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>' };

  const BG = {
    blobs: '<div class="bg bg-blobs"><i></i><i></i><i></i></div>',
    rings: '<div class="bg bg-rings"><i></i><i></i><i></i><i></i></div>',
    grid: '<div class="bg bg-grid"></div>',
    rays: '<div class="bg bg-rays"></div>',
    marquee: (t) => `<div class="bg bg-marquee">${[0, 1, 2, 3, 4, 5].map(() => `<div>${(esc(t) + ' · ').repeat(8)}</div>`).join('')}</div>`,
  };
  const yr = String(D.year);
  const sofar = D.current;

  // ---------- Les diapositives ----------
  const S = [];
  const add = (o) => S.push(o);

  add({ bg: BG.marquee('LOCO CLOTHINGS WRAPPED'), cls: 'intro', confetti: true, time: 6000, html: `
    ${logo ? `<div class="logo in blur" ${d(0.1)}><img src="${esc(logo)}" alt=""></div>` : ''}
    <p class="k in" ${d(0.3)}>LOCO Clothings Wrapped</p>
    <h1 class="yr intro-y">${[...yr].map((c, i) => `<span style="animation-delay:${0.45 + i * 0.12}s">${c}</span>`).join('')}</h1>
    <p class="p in" ${d(1.1)}>${sofar ? 'Ton année jusqu\'ici, en chiffres et en souvenirs.' : 'Ton année, en chiffres et en souvenirs.'}</p>`, after: '<div class="tap">Touche pour continuer</div>' });

  if (!D.orders) {
    add({ bg: BG.rings, inv: true, html: `
      <p class="k in" ${d(0.1)}>${yr}</p>
      <h2 class="h in" ${d(0.3)}>Pas encore de commande cette année.</h2>
      <p class="p in" ${d(0.6)}>Chaque grande marque commence par une page blanche. La tienne se remplit maintenant.</p>` });
  } else {
    if (D.first) add({ bg: BG.grid, html: `
      <p class="k in" ${d(0.1)}>Tout a commencé le</p>
      <p class="big mid in pop" ${d(0.35)}>${esc(D.first.label)}</p>
      <p class="p in" ${d(0.9)}>Première commande de l'année : <b>${esc(D.first.number)}</b>${D.first.name ? `, passée par <b>${esc(D.first.name)}</b>` : ''}${D.first.country ? ` (${esc(D.first.country)})` : ''}.</p>
      <p class="p in" ${d(1.3)}>La suite, tu la connais. Ou pas encore. On regarde ?</p>` });

    add({ bg: BG.blobs, inv: true, confetti: true, html: `
      <p class="k in" ${d(0.1)}>${sofar ? 'Cette année, tu as déjà encaissé' : 'En ' + yr + ', tu as encaissé'}</p>
      <p class="big in pop" ${d(0.3)}>${count(D.revenue, 'eur')}</p>
      <p class="p in" ${d(1.4)}><b>${plural(D.orders, 'commande', 'commandes')}</b> · <b>${plural(D.items, 'article vendu', 'articles vendus')}</b></p>
      <p class="p in" ${d(1.8)}>Panier moyen : <b>${eur(D.avg)}</b>.</p>` });

    if (D.bestMonth) {
      const max = Math.max(1, ...D.months.map((m) => m.cents));
      add({ bg: BG.grid, time: 8000, html: `
        <p class="k in" ${d(0.1)}>Ton meilleur mois</p>
        <h2 class="h in" ${d(0.3)}>${esc(D.bestMonth.name)}</h2>
        <p class="p in" ${d(0.5)}><b>${eur(D.bestMonth.cents)}</b> en ${plural(D.bestMonth.n, 'commande', 'commandes')}.</p>
        <div class="months">${D.months.map((m, i) => `<div class="${m.name === D.bestMonth.name ? 'best' : ''}"><i style="--h:${Math.max(2, Math.round((m.cents / max) * 100))}%;--d:${0.6 + i * 0.07}s"></i><span>${esc(m.label)}</span></div>`).join('')}</div>` });
    }

    if (D.record) add({ bg: BG.rays, inv: true, html: `
      <p class="k in" ${d(0.1)}>Ta journée record</p>
      <p class="big mid in pop" ${d(0.3)}>${esc(D.record.label)}</p>
      <p class="p in" ${d(0.9)}><b>${eur(D.record.cents)}</b> en une seule journée, ${plural(D.record.n, 'commande', 'commandes')}.</p>
      <p class="p in" ${d(1.3)}>Ce jour-là, le site a chauffé.</p>` });

    if (D.peakHour !== null) {
      const hrs = Array.from({ length: 24 }, (_, h) => h);
      add({ bg: BG.rings, html: `
        <p class="k in" ${d(0.1)}>Le moment préféré de tes clients</p>
        <div class="clock in" ${d(0.2)}>${hrs.map((h) => `<i class="${h === D.peakHour ? 'peak' : ''}" style="--h:${h === D.peakHour ? 44 : 10 + ((h * 37) % 22)}px;--d:${0.4 + h * 0.03}s;transform:rotate(${h * 15 + 180}deg) translateY(58px)"></i>`).join('')}<b>${String(D.peakHour).padStart(2, '0')} h</b></div>
        <h2 class="h in center" ${d(1)}>Le ${esc(D.peakDay)}, vers ${D.peakHour} h</h2>
        <p class="p in center" ${d(1.3)}>${D.peakHour >= 22 || D.peakHour < 6 ? 'Tes clients font leur shopping au lit. Respect.' : D.peakHour < 12 ? 'Le matin, avant tout le monde. Tes clients sont matinaux.' : D.peakHour < 18 ? 'En pleine journée. Pause déjeuner ou pause travail ? On ne dira rien.' : 'En soirée, une fois la journée terminée.'}</p>` });
    }

    if (D.products.length) {
      const p = D.products[0];
      const ring = `${p.name} · Produit star ${yr} · `.toUpperCase();
      add({ bg: BG.blobs, inv: true, confetti: true, html: `
        <p class="k in center" ${d(0.1)}>Ton produit star</p>
        <div class="hero-wrap in pop" ${d(0.25)}>
          <div class="hero-photo">${p.image ? `<img src="${esc(p.image)}" alt="">` : ''}</div>
          <svg class="spin-text" viewBox="0 0 100 100"><defs><path id="wr-c" d="M50,50 m-46,0 a46,46 0 1,1 92,0 a46,46 0 1,1 -92,0"/></defs><text><textPath href="#wr-c" textLength="287" lengthAdjust="spacing">${esc(ring.length < 30 ? ring + ring : ring.slice(0, 60))}</textPath></text></svg>
        </div>
        <h2 class="h in center" ${d(0.8)}>${esc(p.name)}</h2>
        <p class="p in center" ${d(1.1)}><b>${plural(p.qty, 'exemplaire vendu', 'exemplaires vendus')}</b> · ${eur(p.cents)}</p>` });
    }

    if (D.products.length >= 2) {
      const max = D.products[0].qty || 1;
      add({ bg: BG.grid, time: 8000, html: `
        <p class="k in" ${d(0.1)}>Ton top ${D.products.length}</p>
        <h2 class="h in" ${d(0.25)}>Les plus vendus</h2>
        <ol class="rank">${D.products.map((p, i) => `<li class="in left" ${d(0.5 + (D.products.length - 1 - i) * 0.35)}><span class="n">${i + 1}</span>${p.image ? `<img src="${esc(p.image)}" alt="">` : '<img alt="">'}<span class="t"><b>${esc(p.name)}</b><small>${plural(p.qty, 'vendu', 'vendus')} · ${eur(p.cents)}</small><i class="bar" style="--w:${Math.round((p.qty / max) * 100)}%;--d:${1.2 + i * 0.1}s"></i></span></li>`).join('')}</ol>` });
    }

    if (D.customers) add({ bg: BG.rings, inv: true, html: `
      <p class="k in" ${d(0.1)}>Ta communauté</p>
      <p class="big in pop" ${d(0.3)}>${count(D.customers)}</p>
      <h2 class="h in" ${d(0.8)}>${D.customers > 1 ? 'clients ont craqué' : 'client a craqué'}</h2>
      <div class="grid2">
        <div class="cell in" ${d(1.1)}><b>${num(D.newCustomers)}</b><span>${D.newCustomers > 1 ? 'nouveaux clients' : 'nouveau client'}</span></div>
        <div class="cell in" ${d(1.3)}><b>${num(D.loyal)}</b><span>${D.loyal > 1 ? 'sont revenus commander' : 'est revenu commander'}</span></div>
      </div>
      ${D.topClientOrders >= 3 ? `<p class="p in" ${d(1.6)} style="margin-top:14px">Ton client le plus fidèle a commandé <b>${D.topClientOrders} fois</b>. Un vrai membre de la famille LOCO Clothings.</p>` : ''}` });

    if (D.countries.length) {
      const max = D.countries[0].n || 1;
      add({ bg: BG.marquee(D.countries.map((c) => c.name).join(' · ')), time: 8000, html: `
        <p class="k in" ${d(0.1)}>La marque a voyagé</p>
        <p class="big in pop" ${d(0.3)}>${count(D.countryCount)}</p>
        <h2 class="h in" ${d(0.7)}>${D.countryCount > 1 ? 'pays livrés' : 'pays livré'}</h2>
        <ol class="rank">${D.countries.map((c, i) => `<li class="in left" ${d(1 + i * 0.2)}><span class="n">${i + 1}</span>${flag(c.code)}<span class="t"><b>${esc(c.name)}</b><small>${plural(c.n, 'commande', 'commandes')}</small><i class="bar" style="--w:${Math.round((c.n / max) * 100)}%;--d:${1.4 + i * 0.15}s"></i></span></li>`).join('')}</ol>` });
    }
  }

  if (D.visits) add({ bg: BG.blobs, inv: true, html: `
    <p class="k in" ${d(0.1)}>Ta vitrine en ligne</p>
    <p class="big in pop" ${d(0.3)}>${count(D.visits)}</p>
    <h2 class="h in" ${d(0.8)}>visites sur le site</h2>
    <p class="p in" ${d(1.1)}><b>${num(D.views)}</b> pages vues${D.visitorCountries > 1 ? `, depuis <b>${D.visitorCountries} pays</b>` : ''}.${D.conversion !== null && D.orders ? ` <b>${D.conversion.toLocaleString('fr-FR')} %</b> des visites ont fini en commande.` : ''}</p>
    ${D.sources.length ? `<p class="p in" ${d(1.4)}>Ils venaient surtout de :</p><div class="in" ${d(1.6)}>${D.sources.map((s) => `<span class="chip">${esc(s.name)} · ${num(s.n)}</span>`).join('')}</div>` : ''}
    ${D.mobileShare !== null ? `<div class="split in" ${d(1.9)}><i style="--w:${D.mobileShare}%"><em>${D.mobileShare} %</em></i><i style="--w:${100 - D.mobileShare}%">${100 - D.mobileShare} %</i></div><p class="legend in" ${d(2)}><span>Téléphone</span><span>Ordinateur</span></p>` : ''}
    ${D.viewed?.name ? `<p class="p in" ${d(2.2)}>Produit le plus regardé : <b>${esc(D.viewed.name)}</b>.</p>` : ''}` });

  if (D.shipped) {
    const c = D.carriers; const tot = c.mr + c.col;
    add({ bg: BG.rays, html: `
      <p class="k in" ${d(0.1)}>Côté préparation</p>
      <p class="big in pop" ${d(0.3)}>${count(D.shipped)}</p>
      <h2 class="h in" ${d(0.7)}>${D.shipped > 1 ? 'colis emballés et envoyés' : 'colis emballé et envoyé'}</h2>
      ${D.avgShipH !== null ? `<p class="p in" ${d(1)}>Délai moyen entre le paiement et l'envoi : <b>${hours(D.avgShipH)}</b>. ${D.fast ? `<b>${Math.round((D.fast / Math.max(1, D.shipped)) * 100)} %</b> sont partis en moins de 48 h.` : ''}</p>` : ''}
      ${tot ? `<div class="split in" ${d(1.3)}><i style="--w:${Math.round((c.mr / tot) * 100)}%"><em>${c.mr}</em></i><i style="--w:${Math.round((c.col / tot) * 100)}%">${c.col}</i></div><p class="legend in" ${d(1.4)}><span>Mondial Relay</span><span>Colissimo</span></p>` : ''}` });
  }

  const extras = [];
  if (D.biggest) extras.push([eur(D.biggest.cents), `plus grosse commande (${esc(D.biggest.number)})`]);
  if (D.messages) extras.push([num(D.messages), D.messages > 1 ? 'messages reçus' : 'message reçu']);
  if (D.replies) extras.push([num(D.replies), D.replies > 1 ? 'réponses envoyées' : 'réponse envoyée']);
  if (D.promoOrders) extras.push([num(D.promoOrders), D.promoOrders > 1 ? 'commandes avec un code promo' : 'commande avec un code promo']);
  if (D.topCode) extras.push([esc(D.topCode.code), 'code promo préféré']);
  if (D.orders) extras.push([num(D.returns), D.returns > 1 ? 'demandes de retour' : 'demande de retour']);
  if (extras.length >= 2) add({ bg: BG.grid, inv: true, html: `
    <p class="k in" ${d(0.1)}>Les coulisses</p>
    <h2 class="h in" ${d(0.25)}>Tout ce qu'on ne voit pas</h2>
    <div class="grid2">${extras.slice(0, 6).map(([v, l], i) => `<div class="cell in pop" ${d(0.5 + i * 0.18)}><b>${v}</b><span>${l}</span></div>`).join('')}</div>` });

  add({ bg: BG.rings, cls: 'persona', confetti: true, html: `
    <p class="k in center" ${d(0.1)}>Ton profil ${yr}</p>
    <div class="badge in pop" ${d(0.3)}><b>${esc(yr.slice(2))}</b></div>
    <h2 class="h in center" ${d(0.9)}>${esc(D.persona.name)}</h2>
    <p class="p in center" ${d(1.2)}>${esc(D.persona.text)}</p>` });

  const recap = [
    ['Ventes', D.orders ? eur(D.revenue) : '—'], ['Commandes', num(D.orders)],
    ['Produit star', D.products[0]?.name || '—'], ['Meilleur mois', D.bestMonth?.name || '—'],
    ['Clients', num(D.customers)], ['Pays livrés', num(D.countryCount)],
    ['Visites', num(D.visits)], ['Colis envoyés', num(D.shipped)],
  ];
  add({ bg: BG.marquee('MERCI · THANK YOU · LOCO CLOTHINGS'), time: 0, confetti: true, html: `
    <div class="recap in pop" ${d(0.15)}>
      <div class="rh"><span>Wrapped ${yr}${sofar ? ' · en cours' : ''}</span>${logo ? `<img src="${esc(logo)}" alt="">` : '<b>LOCO Clothings</b>'}</div>
      <p class="rbig">${esc(D.persona.name)}</p>
      <dl>${recap.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    </div>
    <p class="p in" ${d(0.8)} style="margin-top:16px">${sofar ? 'L\'année n\'est pas finie. Le vrai bilan arrive le 1er janvier.' : 'Merci pour cette année. On fait encore mieux en ' + (D.year + 1) + ' ?'}</p>
    <div class="btns in" ${d(1.1)}><button type="button" data-replay>Revoir</button><a class="solid" href="/admin">Retour à l'admin</a></div>` });

  // ---------- Construction ----------
  stage.innerHTML = S.map((s) => `<section class="sl ${s.inv ? 'inv' : ''}">${s.bg || ''}<div class="grain"></div>${s.confetti ? '<canvas class="confetti"></canvas>' : ''}<div class="${s.cls || ''}" style="position:relative;z-index:2">${s.html}</div>${s.after || ''}</section>`).join('');
  barsEl.innerHTML = S.map(() => '<span><i></i></span>').join('');
  const slides = [...stage.children];
  const bars = [...barsEl.children];

  // ---------- Compteurs ----------
  function runCounts(sl) {
    sl.querySelectorAll('[data-count]').forEach((el) => {
      const to = Number(el.dataset.count); const fmt = el.dataset.fmt;
      const t0 = performance.now() + 300; const dur = 1600;
      const step = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / dur));
        const v = to * (1 - Math.pow(1 - k, 4));
        el.textContent = fmt === 'eur' ? eur(Math.round(v)) : num(v);
        if (k < 1 && sl.classList.contains('on')) requestAnimationFrame(step); else el.textContent = fmt === 'eur' ? eur(to) : num(to);
      };
      requestAnimationFrame(step);
    });
  }

  // ---------- Confettis (noir et blanc) ----------
  function confetti(sl) {
    const cv = sl.querySelector('.confetti');
    if (!cv || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const r = cv.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    const ctx = cv.getContext('2d'); ctx.scale(dpr, dpr);
    const dark = sl.classList.contains('inv');
    const P = Array.from({ length: 110 }, () => ({
      x: r.width / 2 + (Math.random() - 0.5) * 60, y: r.height * 0.55,
      vx: (Math.random() - 0.5) * 11, vy: -6 - Math.random() * 11, s: 4 + Math.random() * 6,
      a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, c: Math.random() < 0.5 ? (dark ? '#000' : '#fff') : '#888',
    }));
    const t0 = performance.now();
    const frame = (t) => {
      ctx.clearRect(0, 0, r.width, r.height);
      for (const p of P) { p.vy += 0.28; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
      if (t - t0 < 3500 && sl.classList.contains('on')) requestAnimationFrame(frame); else ctx.clearRect(0, 0, r.width, r.height);
    };
    setTimeout(() => requestAnimationFrame(frame), 250);
  }

  // ---------- Lecture ----------
  let cur = -1; let elapsed = 0; let last = 0; let paused = false; let raf = 0;
  const DEFAULT = 7000;
  const dur = (i) => S[i].time ?? DEFAULT;
  function show(i) {
    if (i < 0) i = 0;
    if (i >= slides.length) return;
    slides.forEach((s, k) => {
      s.classList.toggle('on', k === i);
      if (k !== i) { s.querySelectorAll('.in').forEach((e) => { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }); }
    });
    bars.forEach((b, k) => { b.classList.toggle('done', k < i); b.querySelector('i').style.width = k < i ? '100%' : '0'; });
    root.classList.toggle('light', !!S[i].inv);
    root.classList.toggle('end', i === slides.length - 1);
    cur = i; elapsed = 0; last = performance.now();
    runCounts(slides[i]);
    if (S[i].confetti) confetti(slides[i]);
  }
  function tick(t) {
    if (!paused && cur >= 0) {
      elapsed += t - last;
      const total = dur(cur);
      if (total) {
        bars[cur].querySelector('i').style.width = `${Math.min(100, (elapsed / total) * 100)}%`;
        if (elapsed >= total) { if (cur < slides.length - 1) show(cur + 1); }
      } else bars[cur].querySelector('i').style.width = '100%';
    }
    last = t;
    raf = requestAnimationFrame(tick);
  }
  const setPaused = (p) => { paused = p; pauseBtn.innerHTML = p ? svg.play : svg.pause; pauseBtn.setAttribute('aria-label', p ? 'Lecture' : 'Pause'); };
  setPaused(false);
  pauseBtn.addEventListener('click', () => setPaused(!paused));

  // Appui long = pause le temps de l'appui ; appui court = suivant / précédent
  let downAt = 0; let holdPaused = false;
  const press = (dir) => (e) => {
    if (e.type === 'pointerdown') { downAt = performance.now(); holdPaused = !paused; if (holdPaused) paused = true; return; }
    const long = performance.now() - downAt > 350;
    if (holdPaused) { paused = false; holdPaused = false; }
    if (!long) show(cur + dir);
  };
  for (const [sel, dir] of [['[data-next]', 1], ['[data-prev]', -1]]) {
    const b = root.querySelector(sel);
    b.addEventListener('pointerdown', press(dir));
    b.addEventListener('pointerup', press(dir));
    b.addEventListener('pointercancel', () => { if (holdPaused) { paused = false; holdPaused = false; } });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(cur + 1); }
    else if (e.key === 'ArrowLeft') show(cur - 1);
    else if (e.key === 'Escape') location.href = '/admin';
    else if (e.key === 'p') setPaused(!paused);
  });
  stage.addEventListener('click', (e) => { if (e.target.closest('[data-replay]')) show(0); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  show(0);
  raf = requestAnimationFrame(tick);
})();
