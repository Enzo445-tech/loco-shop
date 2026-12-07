// Éditeur visuel : panneau de réglages à gauche, aperçu du site à droite
(() => {
  const state = JSON.parse(document.querySelector('[data-state]').textContent);
  const data = JSON.parse(document.querySelector('[data-data]').textContent);
  const panel = document.querySelector('[data-panel]');
  const frame = document.querySelector('[data-frame]');
  const statusEl = document.querySelector('[data-status]');
  const publishBtn = document.querySelector('[data-publish]');
  const discardBtn = document.querySelector('[data-discard]');
  const pagesDraft = {};
  let path = '/';
  let view = { kind: 'list' };
  let openItem = null;
  let scrollAfterReload = false; // élément de liste déplié (diapositive, lien de menu…)

  // ---------- Petits outils ----------
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v;
      else if (k === 'style') n.style.cssText = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (k === 'value') n.value = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((k) => { if (k != null && k !== false) n.append(k); });
    return n;
  };
  const media = (k) => (k ? '/media/' + k.split('/').map(encodeURIComponent).join('/') : '');
  const toFrame = (msg) => frame.contentWindow?.postMessage({ source: 'loco-editor', ...msg }, location.origin);
  const ic = (n, cls) => window.iconEl(n, cls);
  const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- Enregistrement du brouillon ----------
  let timer = null; let saving = Promise.resolve();
  const setStatus = (t, cls = '') => { statusEl.textContent = t; statusEl.className = `ed-status ${cls}`; };
  const toast = (t, err = false) => {
    const n = el('div', { class: `flash ${err ? 'err toast' : 'ok'}`, role: 'status' }, ic(err ? 'alert' : 'check'), el('span', {}, t));
    document.body.append(n); setTimeout(() => n.classList.add('hide'), 2800); setTimeout(() => n.remove(), 3400);
  };
  function save(delay = 0) {
    clearTimeout(timer);
    setStatus('Enregistrement…', 'saving');
    timer = setTimeout(() => {
      timer = null;
      saving = fetch('/admin/editor/draft', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ settings: state, pages: pagesDraft }),
      }).then((r) => {
        if (!r.ok) throw new Error();
        setStatus('Non publié', 'warn');
        publishBtn.disabled = false; discardBtn.disabled = false;
        frame.contentWindow.location.reload();
      }).catch(() => { setStatus('Erreur', 'err'); toast("Enregistrement impossible : vérifie ta connexion", true); });
    }, delay);
  }
  const typed = () => save(700);  // texte : on attend la fin de la frappe
  const changed = () => save(0);
  const flush = async () => { if (timer) { clearTimeout(timer); timer = null; save(0); await new Promise((r) => setTimeout(r, 50)); } await saving; };

  publishBtn.addEventListener('click', async () => {
    await flush();
    publishBtn.disabled = true;
    const r = await fetch('/admin/editor/publish', { method: 'POST' });
    if (r.ok) { setStatus('Publié', 'ok'); toast('Site publié : tes clients voient la nouvelle version'); discardBtn.disabled = true; frame.contentWindow.location.reload(); } else { publishBtn.disabled = false; setStatus('Non publié', 'warn'); toast('La publication a échoué, réessaie.', true); }
  });
  discardBtn.addEventListener('click', async () => {
    if (!confirm('Annuler toutes les modifications non publiées ? Le site reviendra à la version publiée.')) return;
    clearTimeout(timer);
    await fetch('/admin/editor/discard', { method: 'POST' });
    location.reload();
  });
  document.querySelector('[data-quit]').addEventListener('click', async (e) => {
    if (timer) { e.preventDefault(); await flush(); location.href = '/admin'; }
  });

  // ---------- Aperçu : page affichée, taille d'écran ----------
  const pick = document.querySelector('[data-page-pick]');
  const PRODUCT = '__product';
  const opt = (label, href) => el('option', { value: href }, label);
  pick.append(
    el('optgroup', { label: 'Pages principales' }, opt('Accueil', '/'), opt('Tous les produits', '/products'), opt('Contact', '/contact'), opt('Retours', '/returns'), opt('Carte cadeau', '/gift-card'), opt('Panier', '/cart')),
    data.categories.length ? el('optgroup', { label: 'Catégories' }, data.categories.map((c) => opt(c.name, `/category/${c.slug}`))) : null,
    data.products.length ? el('optgroup', { label: 'Produits' }, opt('Fiche produit', PRODUCT)) : null,
    el('optgroup', { label: 'Pages' }, data.pages.map((p) => opt(p.title, p.href))),
    el('optgroup', { label: 'Pages spéciales' }, opt('Page introuvable (404)', '/404'), opt('Boutique fermée', '/__closed')),
  );
  // Fiches produit : une seule ligne dans le menu des pages, l'article se choisit dans un second menu à côté
  const prodWrap = document.querySelector('[data-product-wrap]');
  const prodPick = document.querySelector('[data-product-pick]');
  prodPick.append(...data.products.map((p) => opt(p.name, `/product/${p.slug}`)));
  const showPage = (href) => { frame.src = `${href}?_preview=1`; view = { kind: 'list' }; render(); };
  pick.addEventListener('change', () => showPage(pick.value === PRODUCT ? (prodPick.value || prodPick.options[0]?.value) : pick.value));
  prodPick.addEventListener('change', () => showPage(prodPick.value));
  // Accorde les deux menus avec la page affichée dans l'aperçu
  function syncPick(p) {
    const isProduct = /^\/product\//.test(p);
    prodWrap.hidden = !isProduct;
    if (isProduct) {
      if (![...prodPick.options].some((o) => o.value === p)) prodPick.append(opt(p.replace('/product/', ''), p));
      prodPick.value = p; pick.value = PRODUCT;
      return;
    }
    if (![...pick.options].some((o) => o.value === p)) pick.append(opt(p, p));
    pick.value = p;
  }
  document.querySelectorAll('[data-device]').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('[data-device]').forEach((x) => x.classList.toggle('on', x === b));
    document.querySelector('[data-frame-wrap]').classList.toggle('mobile', b.dataset.device === 'mobile');
    fitFrame();
  }));
  // Aperçu « ordinateur » : toujours dessiné à la largeur d'un vrai écran d'ordinateur (1280 px), puis réduit
  // pour tenir dans la place (sinon, sur iPad ou petit écran, le site s'afficherait en version tablette)
  const DESK = 1280;
  function fitFrame() {
    const wrap = document.querySelector('[data-frame-wrap]');
    const fr = wrap?.querySelector('iframe');
    if (!fr) return;
    const w = wrap.clientWidth; const h = wrap.clientHeight;
    if (wrap.classList.contains('mobile') || w >= DESK || !w) {
      fr.style.width = ''; fr.style.height = ''; fr.style.transform = ''; return;
    }
    const k = w / DESK;
    fr.style.width = `${DESK}px`; fr.style.height = `${h / k}px`;
    fr.style.transform = `scale(${k})`; fr.style.transformOrigin = '0 0';
  }
  if (window.ResizeObserver) new ResizeObserver(() => fitFrame()).observe(document.querySelector('[data-frame-wrap]'));
  // Le cadre de l'aperçu ne doit jamais défiler lui-même (sinon l'aperçu se décale vers le haut)
  const wrapEl = document.querySelector('[data-frame-wrap]');
  wrapEl.addEventListener('scroll', () => { if (wrapEl.scrollTop || wrapEl.scrollLeft) { wrapEl.scrollTop = 0; wrapEl.scrollLeft = 0; } });
  for (const el of [document.querySelector('[data-stage]'), document.scrollingElement]) el?.addEventListener?.('scroll', () => { if (el.scrollTop) el.scrollTop = 0; });
  addEventListener('resize', fitFrame);
  fitFrame();

  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.data?.source !== 'loco-frame') return;
    if (e.data.type === 'ready') {
      path = e.data.path;
      syncPick(path);
      if (view.kind === 'list') render();
      highlight(scrollAfterReload); scrollAfterReload = false;
    }
    if (e.data.type === 'select') {
      openItem = null;
      const sec = e.data.section === 'home' ? state.home_sections.find((x) => x.id === e.data.id) : null;
      if (sec && sec.type === 'slideshow' && e.data.slide >= 0) openItem = sec.slides[e.data.slide] || null;
      fromFrame = true; // clic dans l'aperçu : la zone est déjà à l'écran, on ne fait pas défiler le site
      try { open(e.data.section, e.data.id); } finally { fromFrame = false; }
      if (e.data.field) focusField(e.data.field);
    }
  });
  // Clic sur un bouton du site dans l'aperçu : on place le curseur dans le champ de son texte
  function focusField(name) {
    const f = document.querySelector(`.ep [data-field="${name}"]`) || document.querySelector(`[data-field="${name}"]`);
    if (!f) return;
    const pn = f.closest('[data-panel]');
    if (pn) { const r = f.getBoundingClientRect(); const pr = pn.getBoundingClientRect(); pn.scrollTo({ top: pn.scrollTop + r.top - pr.top - pr.height / 2 + r.height / 2, behavior: 'smooth' }); }
    f.focus({ preventScroll: true }); f.select();
    const box = f.closest('.ef'); if (box) { box.classList.remove('ef-flash'); void box.offsetWidth; box.classList.add('ef-flash'); }
  }
  let fromFrame = false;
  function highlight(scroll = true) {
    if (fromFrame) scroll = false;
    if (view.kind === 'list') return toFrame({ type: 'highlight', section: '__none__' });
    toFrame({ type: 'highlight', section: view.kind, id: view.id || '', scroll, slide: view.slide,
      step: view.kind === 'welcome' ? (welcomeStep === 'form' ? 'form' : state.welcome_popup.mode) : view.kind === 'fx' ? fxType : '' });
  }

  // ---------- Champs de formulaire ----------
  const field = (label, input, hint) => el('label', { class: 'ef' }, el('span', { class: 'ef-l' }, label), input, hint ? el('small', { class: 'ef-h' }, hint) : null);
  const text = (label, get, set, o = {}) => field(label, el(o.multi ? 'textarea' : 'input', {
    value: get() ?? '', maxlength: o.max || 200, placeholder: o.ph || '', rows: o.multi ? (o.rows || 4) : null,
    'data-field': o.field || null,
    oninput: (e) => { set(e.target.value); typed(); if (o.live) o.live(); },
  }), o.hint);
  const toggle = (label, get, set, o = {}) => el('label', { class: 'et' },
    el('input', { type: 'checkbox', checked: Boolean(get()), onchange: (e) => { set(e.target.checked); changed(); if (o.rerender) render(); } }),
    el('span', { class: 'et-sw' }), el('span', {}, label));
  // Date et heure (heure de Paris, comme l'ordinateur de la propriétaire)
  const dateTime = (label, get, set, o = {}) => field(label, el('input', { type: 'datetime-local', value: get() || '',
    onchange: (e) => { set(e.target.value); changed(); if (o.rerender) render(); } }), o.hint);
  const inDays = (n) => { const d = new Date(Date.now() + n * 864e5); d.setMinutes(0, 0, 0); d.setHours(18); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const select = (label, options, get, set, o = {}) => field(label, el('select', {
    onchange: (e) => { set(e.target.value); changed(); if (o.rerender) render(); },
  }, options.map(([v, t]) => el('option', { value: v, selected: String(get()) === String(v) }, t))), o.hint);

  function image(label, get, set, o = {}) {
    const box = el('div', { class: 'ei' });
    const draw = () => {
      const k = get();
      box.replaceChildren(
        el('div', { class: `ei-prev ${o.wide ? 'wide' : ''}` }, k ? el('img', { src: media(k), alt: '' }) : el('span', {}, 'Aucune image')),
        el('div', { class: 'ei-btns' },
          el('label', { class: 'btn small' }, k ? 'Changer' : 'Choisir une image', el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: upload })),
          k ? el('button', { type: 'button', class: 'link', onclick: () => { set(''); draw(); changed(); } }, 'Retirer') : null));
    };
    async function upload(e) {
      const file = e.target.files[0];
      if (!file) return;
      box.classList.add('loading');
      try {
        const blob = await shrink(file, o.max || 1600);
        const r = await fetch(`/admin/upload?dir=${o.dir || 'site'}`, { method: 'POST', body: blob, headers: { 'content-type': blob.type } });
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || 'Envoi impossible');
        set(d.key); draw(); changed();
      } catch (err) { alert(`L'image n'a pas pu être envoyée : ${err.message || err}`); }
      box.classList.remove('loading');
    }
    draw();
    return el('div', { class: 'ef' }, el('span', { class: 'ef-l' }, label), box, o.hint ? el('small', { class: 'ef-h' }, o.hint) : null);
  }

  // Vidéo : envoyée telle quelle (MP4 / MOV / WebM, 50 Mo max), avec la progression
  function video(label, get, set, o = {}) {
    const box = el('div', { class: 'ei' });
    const draw = (pct) => {
      const k = get();
      box.replaceChildren(
        el('div', { class: 'ei-prev wide' }, pct != null ? el('span', {}, `Envoi… ${pct} %`)
          : k ? el('video', { src: `${media(k)}#t=0.5`, preload: 'metadata', muted: true, playsinline: true }) : el('span', {}, 'Aucune vidéo')),
        el('div', { class: 'ei-btns' },
          el('label', { class: 'btn small' }, k ? 'Changer' : 'Choisir une vidéo', el('input', { type: 'file', accept: 'video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm', hidden: true, onchange: upload })),
          k ? el('button', { type: 'button', class: 'link', onclick: () => { set(''); draw(); changed(); } }, 'Retirer') : null));
    };
    function upload(e) {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 50 * 1024 * 1024) { alert(`Cette vidéo pèse ${Math.round(file.size / 1048576)} Mo : 50 Mo maximum. Raccourcis-la ou exporte-la en plus petit (1080p suffit).`); return; }
      const type = file.type || (/\.mov$/i.test(file.name) ? 'video/quicktime' : /\.webm$/i.test(file.name) ? 'video/webm' : 'video/mp4');
      const x = new XMLHttpRequest();
      x.open('POST', '/admin/upload?dir=video');
      x.setRequestHeader('content-type', type);
      x.upload.onprogress = (ev) => { if (ev.lengthComputable) draw(Math.round((ev.loaded / ev.total) * 100)); };
      x.onload = () => {
        let d = {}; try { d = JSON.parse(x.responseText); } catch { /* vide */ }
        if (x.status >= 200 && x.status < 300 && d.key) { set(d.key); draw(); changed(); } else { draw(); alert(`La vidéo n'a pas pu être envoyée : ${d.error || x.status}`); }
      };
      x.onerror = () => { draw(); alert("La vidéo n'a pas pu être envoyée (connexion)."); };
      draw(0); x.send(file);
    }
    draw();
    return el('div', { class: 'ef' }, el('span', { class: 'ef-l' }, label), box, o.hint ? el('small', { class: 'ef-h' }, o.hint) : null);
  }

  function color(label, get, set) {
    const sw = el('input', { type: 'color', value: get(), oninput: (e) => { set(e.target.value); hex.value = e.target.value; typed(); } });
    const hex = el('input', { class: 'hex', value: get(), maxlength: 7, oninput: (e) => { if (/^#[0-9a-f]{6}$/i.test(e.target.value)) { set(e.target.value.toLowerCase()); sw.value = e.target.value; typed(); } } });
    return el('div', { class: 'ec' }, sw, el('span', {}, label), hex);
  }

  function font(label, get, set) {
    return el('div', { class: 'ef' }, el('span', { class: 'ef-l' }, label), el('div', { class: 'efonts' },
      data.fonts.map((f) => el('button', { type: 'button', class: `efont ${get() === f.id ? 'on' : ''}`, style: `font-family:${f.family}`,
        onclick: () => { set(f.id); changed(); render(); } }, el('b', {}, 'LOCO Aa'), el('small', {}, f.name)))));
  }

  // Choix d'une destination de lien, avec recherche
  function destName(href) {
    if (!href) return null;
    const main = { '/': 'Accueil', '/products': 'Tous les produits', '/contact': 'Contact', '/returns': 'Retours', '/gift-card': 'Carte cadeau', '/cart': 'Panier', '/search': 'Recherche' };
    if (main[href]) return [{ '/': 'home', '/products': 'bag', '/contact': 'mail', '/returns': 'returns', '/gift-card': 'gift', '/cart': 'cart', '/search': 'search' }[href], main[href]];
    let m = href.match(/^\/category\/(.+)$/); if (m) { const c = data.categories.find((x) => x.slug === m[1]); return ['folder', `Catégorie · ${c ? c.name : m[1]}`]; }
    m = href.match(/^\/product\/(.+)$/); if (m) { const p = data.products.find((x) => x.slug === m[1]); return ['products', `Produit · ${p ? p.name : m[1]}`]; }
    const pg = data.pages.find((x) => x.href === href); if (pg) return ['pages', `Page · ${pg.title}`];
    return ['link', href.replace(/^https?:\/\/(www\.)?/, '')];
  }
  function linkPick(label, get, set, o = {}) {
    const wrap = el('div', { class: 'ef' }, el('span', { class: 'ef-l' }, label));
    const draw = (opened = false) => {
      const cur = destName(get());
      const btn = el('button', { type: 'button', class: `elink ${cur ? '' : 'empty'}`, onclick: () => draw(!opened) },
        cur ? [el('span', { class: 'elink-ic' }, ic(cur[0])), el('span', { class: 'elink-t' }, cur[1])] : el('span', { class: 'elink-t' }, o.none || 'Choisir où mène le lien…'),
        el('span', { class: 'elink-chev' }, ic(opened ? 'up' : 'down')));
      const kids = [btn];
      if (opened) {
        const list = el('div', { class: 'epick-list' });
        const search = el('input', { class: 'epick-search', placeholder: 'Rechercher…', oninput: () => fill(search.value) });
        const choose = (href) => { set(href); changed(); draw(false); if (o.rerender) render(); };
        const item = (icn, t, href, img) => el('button', { type: 'button', class: `epick-i ${get() === href ? 'on' : ''}`, onclick: () => choose(href) },
          img ? el('img', { src: img, alt: '' }) : el('span', { class: 'epick-ic' }, ic(icn)), el('span', {}, t));
        const fill = (q = '') => {
          const ok = (t) => t.toLowerCase().includes(q.toLowerCase());
          const groups = [
            ['Pages principales', [['home', 'Accueil', '/'], ['bag', 'Tous les produits', '/products'], ['mail', 'Contact', '/contact'], ['returns', 'Retours', '/returns'], ['gift', 'Carte cadeau', '/gift-card']]],
            ['Catégories', data.categories.map((c) => ['folder', c.name, `/category/${c.slug}`])],
            ['Produits', data.products.map((p) => ['products', p.name, `/product/${p.slug}`, p.img])],
            ['Pages', data.pages.map((p) => ['pages', p.title, p.href])],
          ];
          list.replaceChildren(...groups.map(([g, items]) => {
            const f = items.filter((i) => ok(i[1]));
            return f.length ? el('div', { class: 'epick-g' }, el('p', {}, g), f.map((i) => item(...i))) : null;
          }).filter(Boolean),
          el('div', { class: 'epick-g' }, el('p', {}, 'Autre site (Instagram, TikTok…)'),
            el('div', { class: 'epick-url' }, el('input', { class: 'epick-urlin', placeholder: 'https://…', value: /^https?:/.test(get() || '') ? get() : '' }),
              el('button', { type: 'button', class: 'btn small', onclick: (e) => { const v = e.currentTarget.parentNode.querySelector('input').value.trim(); if (/^https?:\/\/.+/.test(v)) choose(v); else alert('Colle une adresse qui commence par https://'); } }, 'OK'))),
          o.allowNone !== false ? el('button', { type: 'button', class: 'link epick-none', onclick: () => choose('') }, 'Pas de lien') : null);
        };
        fill();
        kids.push(el('div', { class: 'epick' }, search, list));
        setTimeout(() => search.focus(), 0);
      }
      wrap.replaceChildren(el('span', { class: 'ef-l' }, label), ...kids);
    };
    draw();
    return wrap;
  }

  // Liste d'éléments repliables (diapositives, liens…) avec ordre et suppression
  function itemList(items, { title, body, add, addLabel, onOpen, min = 0 }) {
    return el('div', { class: 'elist' },
      items.map((it, i) => {
        const isOpen = openItem === it;
        return el('div', { class: `eitem ${isOpen ? 'open' : ''}` },
          el('div', { class: 'eitem-h', onclick: () => { openItem = isOpen ? null : it; if (!isOpen && onOpen) onOpen(i); render(); } },
            el('span', { class: 'eitem-t' }, title(it, i)),
            el('span', { class: 'eitem-btns', onclick: (e) => e.stopPropagation() },
              el('button', { type: 'button', class: 'iconbtn', title: 'Monter', disabled: i === 0, onclick: () => { [items[i - 1], items[i]] = [items[i], items[i - 1]]; changed(); render(); } }, ic('up')),
              el('button', { type: 'button', class: 'iconbtn', title: 'Descendre', disabled: i === items.length - 1, onclick: () => { [items[i + 1], items[i]] = [items[i], items[i + 1]]; changed(); render(); } }, ic('down')),
              el('button', { type: 'button', class: 'iconbtn del', title: 'Supprimer', disabled: items.length <= min, onclick: () => { if (confirm('Supprimer cet élément ?')) { items.splice(i, 1); changed(); render(); } } }, ic('trash')))),
          isOpen ? el('div', { class: 'eitem-b' }, body(it, i)) : null);
      }),
      add ? el('button', { type: 'button', class: 'eadd', onclick: () => { const n = add(); items.push(n); openItem = n; changed(); render(); } }, ic('plus'), addLabel.replace(/^\+ /, '')) : null);
  }

  // ---------- Contenu du panneau ----------
  const SEC_ICONS = { slideshow: 'slides', products: 'grid', quote: 'quote', image_text: 'imagetext', image: 'image', text: 'text', countdown: 'clock',
    featured_product: 'star', video: 'video', marquee: 'marquee', spacer: 'spacer' };
  const SEC_HELP = {
    slideshow: 'Grandes images défilantes avec titre et bouton.',
    products: 'Une grille de produits (mis en avant, récents ou d\'une catégorie).',
    quote: 'Une phrase mise en valeur.',
    image_text: 'Une image à côté d\'un texte, pour raconter la marque.',
    image: 'Une grande photo sur toute la largeur, avec un lien.',
    text: 'Un titre et un paragraphe.',
    countdown: 'Un compte à rebours jusqu\'à une date (sortie d\'une collection, événement…).',
    featured_product: 'Un seul produit en grand : photo, nom, prix et bouton.',
    video: 'Une vidéo courte en boucle, sans le son, avec un texte et un bouton par-dessus.',
    marquee: 'Un texte qui défile en continu sur toute la largeur.',
    spacer: 'Un espace vide, avec ou sans fine ligne, pour aérer la page.',
  };
  const secSummary = (s) => {
    if (s.type === 'slideshow') return `${s.slides.length} diapositive${s.slides.length > 1 ? 's' : ''}`;
    if (s.type === 'products') return s.title || { featured: 'Produits mis en avant', newest: 'Les plus récents', category: 'Catégorie', all: 'Tous les produits' }[s.source];
    return (s.title || s.text || '').slice(0, 40);
  };
  const head = (title, sub) => el('div', { class: 'ep-head' },
    el('button', { type: 'button', class: 'ep-back', title: 'Retour', 'aria-label': 'Retour', onclick: () => { view = { kind: 'list' }; openItem = null; render(); highlight(); } }, ic('back')),
    el('div', {}, el('h2', {}, title), sub ? el('p', {}, sub) : null));
  const card = (icn, title, sub, onclick, extra, cls = '') => el('div', { class: `ecard ${cls}`, onclick }, el('span', { class: 'ecard-ic' }, ic(icn)),
    el('span', { class: 'ecard-t' }, el('b', {}, title), sub ? el('small', {}, sub) : null), extra || el('span', { class: 'ecard-go' }, ic('right')));

  function open(kind, id) {
    view = { kind, id };
    if (timer) scrollAfterReload = true; // section pas encore dans l'aperçu : on y va après le rechargement
    if (kind === 'page' && !pagesDraft[id]) {
      fetch(`/admin/editor/page/${id}`).then((r) => r.json()).then((p) => { pagesDraft[id] = { title: p.title, body_html: p.body_html, _loaded: true }; render(); });
    }
    render();
    highlight(true);
  }

  // Ouvre une page dans l'aperçu puis son panneau de réglages
  function goTo(href, kind) {
    if (path !== href) { frame.src = `${href}?_preview=1`; path = href; syncPick(href); }
    open(kind);
  }

  function listView() {
    const isHome = path === '/';
    const pageSlug = path === '/cookie-policy' ? 'cookie-policy' : (path.match(/^\/page\/([a-z0-9-]+)$/) || [])[1];
    const secs = state.home_sections;
    return [
      el('div', { class: 'ep-intro' }, el('h2', {}, 'Modifier le site'), el('p', {}, "Clique directement sur une zone de l'aperçu, ou choisis-la ci-dessous. Rien n'est visible par tes clients avant « Publier ».")),
      el('p', { class: 'ep-group' }, 'En haut de toutes les pages'),
      card('banner', "Bandeau d'annonce", state.banner_enabled ? (state.banner_messages.length > 1 ? `${state.banner_messages.length} messages qui défilent` : state.banner_messages[0]?.text || 'Aucun message') : 'Masqué', () => open('banner')),
      card('header', 'En-tête', 'Logo et menu', () => open('header')),
      isHome ? [
        el('p', { class: 'ep-group' }, "Sections de l'accueil"),
        secs.map((s, i) => card(SEC_ICONS[s.type], data.sectionTypes[s.type], secSummary(s), () => open('home', s.id),
          el('span', { class: 'ecard-btns', onclick: (e) => e.stopPropagation() },
            el('button', { type: 'button', title: s.hidden ? 'Afficher la section' : 'Masquer la section', class: `iconbtn ${s.hidden ? 'off' : ''}`, onclick: () => { s.hidden = !s.hidden; changed(); render(); } }, ic(s.hidden ? 'eyeoff' : 'eye')),
            el('button', { type: 'button', class: 'iconbtn', title: 'Monter', disabled: i === 0, onclick: () => { [secs[i - 1], secs[i]] = [secs[i], secs[i - 1]]; changed(); render(); } }, ic('up')),
            el('button', { type: 'button', class: 'iconbtn', title: 'Descendre', disabled: i === secs.length - 1, onclick: () => { [secs[i + 1], secs[i]] = [secs[i], secs[i + 1]]; changed(); render(); } }, ic('down'))), s.hidden ? 'hidden' : '')),
        el('button', { type: 'button', class: 'eadd big', onclick: () => { view = { kind: 'add' }; render(); } }, ic('plus'), 'Ajouter une section'),
      ] : null,
      pageSlug ? [el('p', { class: 'ep-group' }, 'Cette page'), card('pages', 'Contenu de la page', 'Titre et texte', () => open('page', pageSlug))] : null,
      path === '/404' ? [el('p', { class: 'ep-group' }, 'Cette page'), card('alert', 'Page introuvable (404)', 'Titre, texte, image et bouton', () => open('notfound'))] : null,
      path === '/__closed' ? [el('p', { class: 'ep-group' }, 'Cette page'), card('clock', 'Page boutique fermée', state.shop_closed ? 'Boutique fermée en ce moment' : 'Boutique ouverte', () => open('closed'))] : null,
      !isHome && !pageSlug && path !== '/404' && path !== '/__closed' ? el('p', { class: 'ep-note' }, path.startsWith('/product') || path.startsWith('/categ') || path === '/products'
        ? ['Le contenu de cette page vient de tes produits. ', el('a', { href: '/admin/products', target: '_blank', class: 'ext' }, 'Modifier les produits', ic('external', 'ic-s'))]
        : 'Cette page a un contenu fixe. Le bandeau, l\'en-tête, le pied de page et les couleurs se modifient ici.') : null,
      el('p', { class: 'ep-group' }, 'Pages de texte'),
      card('pages', 'Toutes les pages', `${data.pages.length} pages · créer, modifier, supprimer`, () => open('pages')),
      el('p', { class: 'ep-group' }, 'En bas de toutes les pages'),
      card('footer', 'Pied de page', 'Liens, réseaux sociaux, copyright', () => open('footer')),
      el('p', { class: 'ep-group' }, 'Style du site'),
      card('look', 'Couleurs et polices', 'Pour tout le site', () => open('theme')),
      card('globe', 'Référencement Google', 'Nom du site et description', () => open('seo')),
      card('promos', 'Pop-up de bienvenue', state.welcome_popup.on ? `Affichée · ${offerFr(state.welcome_popup)} contre un e-mail` : 'Masquée', () => goTo('/', 'welcome')),
      card('snow', 'Effets saisonniers', (() => { const on = Object.keys(FX_NAMES).filter((t) => state.seasonal_effects[t].on); return on.length ? `Programmés : ${on.map((t) => FX_SHORT[t]).join(', ')}` : 'Aucun'; })(), () => open('fx')),
      card('info', 'Bandeau cookies', state.cookie_banner ? 'Affiché à la première visite' : 'Masqué', () => open('cookies')),
      el('p', { class: 'ep-group' }, 'Pages spéciales'),
      card('alert', 'Page introuvable (404)', 'Quand une adresse n\'existe pas', () => goTo('/404', 'notfound')),
      card('clock', 'Boutique fermée', state.shop_closed ? 'Fermée en ce moment' : 'Ouverte', () => goTo('/__closed', 'closed'), null, state.shop_closed ? 'warn' : ''),
    ];
  }

  function addView() {
    return [head('Ajouter une section', "Elle sera ajoutée en bas de l'accueil. Tu pourras la déplacer ensuite."),
      el('div', { class: 'eadd-grid' }, Object.entries(data.sectionTypes).map(([type, name]) => el('button', { type: 'button', class: 'eadd-card', onclick: () => {
        const s = newSection(type);
        state.home_sections.push(s); changed(); open('home', s.id);
      } }, el('span', { class: 'eadd-ic' }, ic(SEC_ICONS[type])), el('b', {}, name), el('small', {}, SEC_HELP[type]))))];
  }
  function newSection(type) {
    const id = uid();
    const base = {
      slideshow: { slides: [{ image_key: '', title: 'NEW COLLECTION', subtitle: '', button_text: 'SHOP NOW', button_link: '/products' }], interval: 6 },
      products: { title: 'NEW IN', source: 'newest', category: '', limit: 4, button_text: 'Explore Products', button_link: '/products' },
      quote: { text: '"Your quote here."' },
      image_text: { image_key: '', title: 'OUR STORY', text: 'Tell your story here.', button_text: '', button_link: '', image_side: 'left' },
      image: { image_key: '', link: '', title: '' },
      text: { title: 'TITLE', text: 'Your text here.', align: 'center' },
      countdown: { title: 'NEW DROP', label: 'Available in', at: inDays(7), show_date: true, end_text: 'Available now', button_text: 'SHOP NOW', button_link: '/products', waitlist: true, waitlist_text: '' },
      featured_product: { product: data.products.find((p) => !p.hidden)?.slug || '', label: 'FEATURED', text: '', button_text: 'SHOP NOW', image_side: 'left' },
      video: { video_key: '', poster_key: '', title: '', subtitle: '', button_text: '', button_link: '/products', height: 'full', shade: 30 },
      marquee: { text: 'FREE SHIPPING FROM €50', speed: 'normal', size: 'medium', invert: false },
      spacer: { height: 48, line: false },
    }[type];
    return { id, type, hidden: false, ...base };
  }

  function sectionView(s) {
    const t = data.sectionTypes[s.type];
    const body = [];
    if (s.type === 'slideshow') {
      body.push(itemList(s.slides, {
        title: (sl, i) => [el('span', { class: 'eitem-thumb' }, sl.image_key ? el('img', { src: media(sl.image_key), alt: '' }) : ic('image', 'ic-s')), `Diapositive ${i + 1}${sl.title ? ` · ${sl.title}` : ''}`],
        onOpen: (i) => { view.slide = i; highlight(false); },
        body: (sl) => [
          image('Image', () => sl.image_key, (v) => { sl.image_key = v; }, { dir: 'slides', max: 2400, wide: true, hint: 'Format paysage conseillé. Sans image, le texte s\'affiche sur la couleur de fond.' }),
          text('Titre', () => sl.title, (v) => { sl.title = v; }, { max: 120 }),
          text('Sous-titre', () => sl.subtitle, (v) => { sl.subtitle = v; }, { max: 160 }),
          text('Texte du bouton', () => sl.button_text, (v) => { sl.button_text = v; }, { max: 40, field: 'button', ph: 'Vide = pas de bouton' }),
          linkPick('Le bouton mène vers', () => sl.button_link, (v) => { sl.button_link = v; }),
        ],
        add: () => ({ image_key: '', title: '', subtitle: '', button_text: '', button_link: '' }), addLabel: '+ Ajouter une diapositive', min: 1,
      }));
      body.push(select('Changement de diapositive', [[4, 'Toutes les 4 secondes'], [6, 'Toutes les 6 secondes'], [8, 'Toutes les 8 secondes'], [12, 'Toutes les 12 secondes']], () => s.interval, (v) => { s.interval = +v; }));
    }
    if (s.type === 'products') {
      body.push(text('Titre (facultatif)', () => s.title, (v) => { s.title = v; }, { max: 120, ph: 'ex. NEW IN' }));
      body.push(select('Produits affichés', [['featured', 'Produits « mis en avant »'], ['newest', 'Les plus récents'], ['category', "Ceux d'une catégorie"], ['all', 'Tous les produits']], () => s.source, (v) => { s.source = v; }, { rerender: true, hint: s.source === 'featured' ? 'Coche « Mis en avant sur l\'accueil » dans la fiche d\'un produit pour l\'afficher ici.' : null }));
      if (s.source === 'category') body.push(select('Catégorie', [['', '— Choisir —'], ...data.categories.map((c) => [c.slug, c.name])], () => s.category, (v) => { s.category = v; }));
      body.push(select('Nombre maximum', [[2, '2'], [4, '4'], [6, '6'], [8, '8'], [12, '12'], [16, '16'], [24, '24']], () => s.limit, (v) => { s.limit = +v; }));
      body.push(toggle('Ajouter la carte cadeau à la fin (si elle est en vente)', () => s.gift === true, (v) => { s.gift = v; }));
      body.push(toggle('Afficher le lien en dessous (avec la flèche)', () => s.show_button !== false, (v) => { s.show_button = v; }, { rerender: true }));
      if (s.show_button !== false) {
        body.push(text('Texte du lien', () => s.button_text, (v) => { s.button_text = v; }, { max: 40, field: 'button', ph: 'ex. Explore Products' }));
        body.push(linkPick('Le lien mène vers', () => s.button_link, (v) => { s.button_link = v; }));
      }
    }
    if (s.type === 'quote') body.push(text('Citation', () => s.text, (v) => { s.text = v; }, { multi: true, max: 400 }));
    if (s.type === 'image_text') {
      body.push(image('Image', () => s.image_key, (v) => { s.image_key = v; }, { dir: 'slides', max: 1800 }));
      body.push(select("Position de l'image", [['left', 'À gauche du texte'], ['right', 'À droite du texte']], () => s.image_side, (v) => { s.image_side = v; }));
      body.push(text('Titre', () => s.title, (v) => { s.title = v; }, { max: 120 }));
      body.push(text('Texte', () => s.text, (v) => { s.text = v; }, { multi: true, rows: 6, max: 1500, hint: 'Laisse une ligne vide pour faire un nouveau paragraphe.' }));
      body.push(text('Texte du bouton', () => s.button_text, (v) => { s.button_text = v; }, { max: 40, field: 'button', ph: 'Vide = pas de bouton' }));
      body.push(linkPick('Le bouton mène vers', () => s.button_link, (v) => { s.button_link = v; }));
    }
    if (s.type === 'image') {
      body.push(image('Image', () => s.image_key, (v) => { s.image_key = v; }, { dir: 'slides', max: 2400, wide: true }));
      body.push(text("Texte sur l'image (facultatif)", () => s.title, (v) => { s.title = v; }, { max: 120 }));
      body.push(linkPick("Un clic sur l'image mène vers", () => s.link, (v) => { s.link = v; }, { none: 'Pas de lien' }));
    }
    if (s.type === 'countdown') {
      body.push(text('Titre (facultatif)', () => s.title, (v) => { s.title = v; }, { max: 120, ph: 'ex. NEW DROP' }));
      body.push(dateTime('Date et heure de fin (heure de Paris)', () => s.at, (v) => { s.at = v; }));
      body.push(text('Texte au-dessus des chiffres', () => s.label, (v) => { s.label = v; }, { max: 60, ph: 'ex. Available in' }));
      body.push(toggle('Afficher la date en dessous', () => s.show_date, (v) => { s.show_date = v; }));
      body.push(text('Message quand c\'est terminé', () => s.end_text, (v) => { s.end_text = v; }, { max: 160, ph: 'ex. Available now', hint: 'Vide = la section disparaît toute seule à la fin du compte à rebours.' }));
      body.push(text('Texte du bouton', () => s.button_text, (v) => { s.button_text = v; }, { max: 40, field: 'button', ph: 'Vide = pas de bouton' }));
      body.push(linkPick('Le bouton mène vers', () => s.button_link, (v) => { s.button_link = v; }));
      body.push(el('p', { class: 'ef-l' }, 'Liste d\'attente'));
      body.push(toggle('Proposer de laisser son e-mail pour être prévenu à la sortie', () => s.waitlist !== false, (v) => { s.waitlist = v; }, { rerender: true }));
      if (s.waitlist !== false) body.push(text('Texte du bouton de la liste d\'attente', () => s.waitlist_button, (v) => { s.waitlist_button = v; }, { max: 30, field: 'waitlist_button', ph: 'Notify me' }));
      if (s.waitlist !== false) body.push(text('Phrase au-dessus du champ e-mail', () => s.waitlist_text, (v) => { s.waitlist_text = v; }, { max: 120, ph: 'Get an email the moment it drops.', hint: 'À l\'heure de fin, chaque inscrit reçoit un seul e-mail (modèle « Drop disponible » dans Notifications). Inscrits : menu Clients → Listes d\'attente.' }));
    }
    if (s.type === 'featured_product') {
      const cur = data.products.find((p) => p.slug === s.product);
      body.push(select('Produit', [['', '— Choisir —'], ...data.products.map((p) => [p.slug, p.hidden ? `${p.name} (masqué)` : p.name])], () => s.product, (v) => { s.product = v; }, { rerender: true,
        hint: cur && cur.hidden ? 'Ce produit est masqué : la section n\'apparaît pas sur le site tant qu\'il n\'est pas en ligne.' : 'Photo, nom et prix viennent de la fiche du produit.' }));
      body.push(select('Position de la photo', [['left', 'À gauche du texte'], ['right', 'À droite du texte']], () => s.image_side, (v) => { s.image_side = v; }));
      body.push(text('Petit texte au-dessus du nom (facultatif)', () => s.label, (v) => { s.label = v; }, { max: 60, ph: 'ex. FEATURED, DROP 03' }));
      body.push(text('Texte (facultatif)', () => s.text, (v) => { s.text = v; }, { multi: true, rows: 4, max: 600, hint: 'Laisse une ligne vide pour faire un nouveau paragraphe.' }));
      body.push(text('Texte du bouton', () => s.button_text, (v) => { s.button_text = v; }, { max: 40, field: 'button', ph: 'Vide = pas de bouton', hint: 'Le bouton mène à la fiche du produit.' }));
    }
    if (s.type === 'video') {
      body.push(video('Vidéo', () => s.video_key, (v) => { s.video_key = v; }, { hint: 'MP4 ou MOV, 50 Mo maximum. Idéal : 10 à 20 secondes, en 1080p. Elle tourne en boucle, sans le son. Sur iPhone, choisis « Le plus compatible » dans Réglages > Appareil photo > Formats, sinon elle peut ne pas s\'afficher sur certains ordinateurs.' }));
      body.push(image('Image de départ (facultatif)', () => s.poster_key, (v) => { s.poster_key = v; }, { dir: 'slides', max: 2000, wide: true, hint: 'Affichée le temps que la vidéo se charge.' }));
      body.push(select('Hauteur', [['full', 'Presque tout l\'écran'], ['large', 'Grande'], ['medium', 'Moyenne']], () => s.height, (v) => { s.height = v; }));
      body.push(select('Assombrir la vidéo (pour lire le texte)', [[0, 'Non'], [15, 'Un peu'], [30, 'Moyennement'], [50, 'Beaucoup']], () => s.shade, (v) => { s.shade = +v; }));
      body.push(text('Titre (facultatif)', () => s.title, (v) => { s.title = v; }, { max: 120 }));
      body.push(text('Sous-titre (facultatif)', () => s.subtitle, (v) => { s.subtitle = v; }, { max: 160 }));
      body.push(text('Texte du bouton', () => s.button_text, (v) => { s.button_text = v; }, { max: 40, field: 'button', ph: 'Vide = pas de bouton' }));
      body.push(linkPick('Le bouton mène vers', () => s.button_link, (v) => { s.button_link = v; }));
    }
    if (s.type === 'marquee') {
      body.push(text('Texte qui défile', () => s.text, (v) => { s.text = v; }, { max: 200, ph: 'ex. NEW DROP — FREE SHIPPING FROM €50' }));
      body.push(select('Vitesse', [['slow', 'Lente'], ['normal', 'Normale'], ['fast', 'Rapide']], () => s.speed, (v) => { s.speed = v; }));
      body.push(select('Taille du texte', [['small', 'Petite'], ['medium', 'Moyenne'], ['large', 'Très grande']], () => s.size, (v) => { s.size = v; }));
      body.push(toggle('Couleurs inversées (fond plein)', () => s.invert, (v) => { s.invert = v; }));
    }
    if (s.type === 'spacer') {
      body.push(select('Hauteur de l\'espace', [[0, 'Aucune (juste la ligne)'], [16, 'Très petite'], [32, 'Petite'], [48, 'Moyenne'], [80, 'Grande'], [120, 'Très grande']], () => s.height, (v) => { s.height = +v; }));
      body.push(toggle('Afficher une fine ligne au milieu', () => s.line, (v) => { s.line = v; }));
    }
    if (s.type === 'text') {
      body.push(text('Titre', () => s.title, (v) => { s.title = v; }, { max: 120 }));
      body.push(text('Texte', () => s.text, (v) => { s.text = v; }, { multi: true, rows: 8, max: 3000, hint: 'Laisse une ligne vide pour faire un nouveau paragraphe.' }));
      body.push(select('Alignement', [['center', 'Centré'], ['left', 'À gauche']], () => s.align, (v) => { s.align = v; }));
    }
    return [head(t, SEC_HELP[s.type]), el('div', { class: 'ep-body' }, body,
      el('div', { class: 'ep-foot' },
        toggle('Masquer', () => s.hidden, (v) => { s.hidden = v; }),
        el('button', { type: 'button', class: 'link danger', onclick: () => {
          if (!confirm('Supprimer cette section ?')) return;
          state.home_sections = state.home_sections.filter((x) => x !== s); changed(); view = { kind: 'list' }; render();
        } }, ic('trash', 'ic-s'), 'Supprimer la section')))];
  }

  function bannerView() {
    const msgs = state.banner_messages;
    return [head("Bandeau d'annonce", 'La petite bande tout en haut du site. Avec plusieurs messages, ils défilent l\'un après l\'autre.'), el('div', { class: 'ep-body' },
      toggle('Afficher le bandeau', () => state.banner_enabled, (v) => { state.banner_enabled = v; }),
      el('p', { class: 'ef-l' }, 'Messages'),
      itemList(msgs, {
        title: (m, i) => [el('b', {}, m.text || '(message vide)'), el('small', {}, `Message ${i + 1}${m.link ? ` · lien vers ${destName(m.link)?.[1] || m.link}` : ''}`)],
        body: (m) => [
          text('Message', () => m.text, (v) => { m.text = v; }, { max: 200, ph: 'ex. Free shipping in the EU' }),
          text('Texte du lien', () => m.link_text, (v) => { m.link_text = v; }, { max: 40, ph: 'ex. Learn more' }),
          linkPick('Le lien mène vers', () => m.link, (v) => { m.link = v; }, { none: 'Pas de lien' }),
        ],
        add: () => ({ text: '', link_text: '', link: '' }), addLabel: '+ Ajouter un message',
      }),
      select('Temps d\'affichage de chaque message', [[3, '3 secondes'], [4, '4 secondes'], [5, '5 secondes (conseillé)'], [6, '6 secondes'], [8, '8 secondes'], [10, '10 secondes']],
        () => state.banner_interval, (v) => { state.banner_interval = +v; }, { hint: msgs.length > 1 ? 'Le défilement s\'arrête quand le client passe la souris sur le bandeau, pour lui laisser le temps de lire.' : 'Ajoute un deuxième message pour qu\'ils défilent.' }),
      el('p', { class: 'ef-h' }, 'Les couleurs du bandeau se règlent dans « Couleurs et polices ».'))];
  }

  function cookiesView() {
    return [head('Bandeau cookies', 'Le petit encadré en bas de l\'écran à la première visite.'), el('div', { class: 'ep-body' },
      toggle('Afficher le bandeau cookies', () => state.cookie_banner, (v) => { state.cookie_banner = v; }),
      text('Message', () => state.cookie_text, (v) => { state.cookie_text = v; }, { multi: true, max: 400, hint: 'Un lien vers la page Cookie Policy est ajouté à la fin. Le client choisit « Accept » ou « Essential only » ; son choix est gardé et le bandeau ne revient plus.' }),
      el('p', { class: 'ef-h' }, 'Dans l\'aperçu, le bandeau n\'apparaît que lorsque ce panneau est ouvert.'))];
  }


  // ---------- Effets saisonniers (neige, Halloween, nouvel an, 14 juillet, anniversaire) ----------
  let fxType = 'snow';
  const FX_NAMES = { snow: 'Neige (Noël)', halloween: 'Halloween', newyear: 'Nouvel an', bastille: '14 juillet', birthday: 'Anniversaire LOCO Clothings' };
  const FX_SHORT = { snow: 'Neige', halloween: 'Halloween', newyear: 'Nouvel an', bastille: '14 juillet', birthday: 'Anniversaire' };
  const FX_HELP = {
    snow: 'Des flocons tombent sur tout le site et la neige s\'accumule petit à petit sur le haut des boutons et des icônes recherche et panier (jamais sur le logo ni les photos). Un clic sur un élément enneigé fait tomber sa neige ; la souris (ou le doigt) écarte les flocons. Sur certains téléphones, secouer le téléphone fait tout tomber.',
    halloween: 'De la brume en bas de l\'écran, des chauves-souris qui traversent de temps en temps, des toiles d\'araignée dans les coins des photos produit, et une araignée qui descend de l\'en-tête une fois par visite (elle remonte si on la touche).',
    newyear: 'Toute la période : des feux d\'artifice dorés, tirés depuis le bas de la page, qui éclatent en haut (bandeau, diaporama), et des paillettes dorées à chaque clic. Le 31 décembre : compte à rebours jusqu\'à minuit (heure de Paris) en bas de l\'écran, les 10 dernières secondes en grand au milieu, puis à minuit « HAPPY » suivi de l\'année, confettis et grand final pendant une minute. Le 1er janvier : un court grand final à la première visite.',
    bastille: 'Des feux d\'artifice bleus, blancs et rouges, tirés depuis le bas de la page, qui éclatent en haut (bandeau, diaporama), avec régulièrement un bouquet de plusieurs fusées. Tout en bas de la page, on voit seulement les fusées monter.',
    birthday: 'Toute la journée, des confettis noirs et blancs tombent doucement sur le site, comme la neige (sans s\'accumuler). À la première visite de la journée, en plus : un grand titre au milieu de l\'écran qui apparaît puis s\'efface, une salve de confettis, puis ta petite phrase en bas de l\'écran. Rien ne bloque la visite.',
  };
  const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
  const parisMd = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value])); return { md: `${p.month}-${p.day}`, y: +p.year }; };
  const fxNow = (t, e) => { const d = parisMd().md; return e.on && (t === 'birthday' ? d === e.from : e.from <= e.until ? d >= e.from && d <= e.until : d >= e.from || d <= e.until); };
  const mdText = (v) => { const [m, d] = v.split('-').map(Number); return `${d === 1 ? '1er' : d} ${MONTHS[m - 1]}`; };
  function mdPick(label, get, set) {
    const [m0, d0] = get().split('-').map(Number);
    const pad = (n) => String(n).padStart(2, '0');
    const day = el('select', { 'aria-label': `${label} : jour` }, Array.from({ length: 31 }, (_, i) => el('option', { value: i + 1, selected: i + 1 === d0 }, String(i + 1))));
    const mon = el('select', { 'aria-label': `${label} : mois` }, MONTHS.map((n, i) => el('option', { value: i + 1, selected: i + 1 === m0 }, n)));
    const upd = () => { const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mon.value - 1]; if (+day.value > max) day.value = max; set(`${pad(mon.value)}-${pad(day.value)}`); changed(); render(); };
    day.onchange = upd; mon.onchange = upd;
    return el('div', { class: 'ef' }, el('span', { class: 'ef-l' }, label), el('div', { class: 'efx-date' }, day, mon));
  }
  function fxView() {
    const all = state.seasonal_effects; const e = all[fxType];
    const live = fxNow(fxType, e);
    const level = (lbl) => select(lbl, [[1, 'Léger'], [2, 'Moyen'], [3, 'Fort']], () => e.level, (v) => { e.level = +v; });
    return [head('Effets saisonniers', 'Des animations sur tout le site, aux dates que tu choisis. Elles reviennent toutes seules chaque année.'), el('div', { class: 'ep-body' },
      el('div', { class: 'eseg wrap', role: 'group', 'aria-label': 'Effet' }, Object.keys(FX_NAMES).map((t) => el('button', { type: 'button', class: `${t === fxType ? 'on' : ''} ${all[t].on ? 'act' : ''}`,
        onclick: () => { fxType = t; render(); highlight(false); } }, FX_SHORT[t]))),
      el('div', { class: `ep-switch ${e.on ? 'on' : ''}` },
        toggle(`Activer « ${FX_NAMES[fxType]} »`, () => e.on, (v) => { e.on = v; }, { rerender: true }),
        el('p', { class: 'ef-h' }, !e.on ? 'Désactivé : rien ne s\'affiche sur le site, même aux bonnes dates.'
          : live ? 'Visible en ce moment sur le site (après « Publier »).'
            : fxType === 'birthday' ? `S'affichera le ${mdText(e.from)}, chaque année (après « Publier »).` : `S'affichera du ${mdText(e.from)} au ${mdText(e.until)}, chaque année (après « Publier »).`)),
      el('p', { class: 'ef-h' }, FX_HELP[fxType]),
      el('p', { class: 'ef-h' }, 'Tu vois l\'effet dans l\'aperçu tant que ce panneau est ouvert, quelle que soit la date.'),
      fxType === 'birthday'
        ? [mdPick('Date de l\'anniversaire', () => e.from, (v) => { e.from = v; }),
          field('Année de création de LOCO Clothings', el('input', { type: 'number', min: 1950, max: 2100, value: e.year || '', placeholder: 'ex. 2023', inputmode: 'numeric',
            oninput: (ev) => { e.year = +ev.target.value || 0; typed(); } }), 'Sert à calculer l\'âge, pour {{age}} dans la phrase.'),
          level('Quantité de confettis'),
          text('Grand titre (anglais)', () => e.title, (v) => { e.title = v; }, { max: 30, hint: 'Au milieu de l\'écran, environ 4 secondes. {{age}} = l\'âge (ex. « 3 YEARS »). Vide = pas de titre.' }),
          text('Phrase affichée (anglais)', () => e.text, (v) => { e.text = v; }, { multi: true, rows: 2, max: 140, hint: '{{age}} = l\'âge de LOCO Clothings (ex. « LOCO Clothings turns 3 today »). Vide = seulement les confettis.' })]
        : [mdPick('Du', () => e.from, (v) => { e.from = v; }), mdPick('Au (compris)', () => e.until, (v) => { e.until = v; }),
          el('p', { class: 'ef-h' }, 'Une période à cheval sur deux années marche aussi (ex. du 1er décembre au 2 janvier).')],
      fxType === 'snow' ? [level('Quantité de neige'), toggle('La neige s\'accumule sur les boutons', () => e.pile, (v) => { e.pile = v; })] : null,
      fxType === 'halloween' ? level('Intensité (brume et chauves-souris)') : null,
      fxType === 'newyear' ? (() => {
        const auto = parisMd().md >= '06-01' ? parisMd().y + 1 : parisMd().y;
        const opts = [[0, `Automatique (${auto})`]];
        for (let y = auto; y <= auto + 5; y++) opts.push([y, String(y)]);
        if (e.year && !opts.some((o) => o[0] === e.year)) opts.push([e.year, String(e.year)]);
        return select('Année à célébrer', opts, () => e.year || 0, (v) => { e.year = +v; },
          { hint: 'Utilisée dans le compte à rebours et dans « HAPPY … ». En automatique, rien à changer chaque année. Si tu choisis une année précise, pense à la changer l\'année suivante.' });
      })() : null,
      fxType === 'bastille' ? select('Quand', [['1', 'Le soir, à partir de 22 h (heure de Paris)'], ['0', 'Toute la journée']], () => (e.evening ? '1' : '0'), (v) => { e.evening = v === '1'; }) : null,
      el('p', { class: 'ef-h' }, 'Jamais sur le panier, le paiement et les pages de commande. Coupé pour les visiteurs qui ont réglé leur téléphone sur « réduire les animations ». Les effets ne bloquent jamais les clics.'))];
  }

  // ---------- Pop-up de bienvenue (code promo unique contre un e-mail) ----------
  let welcomeStep = 'form';
  const offerFr = (w) => (w.discount_type === 'percent' ? `${w.discount_value} %` : w.discount_type === 'amount' ? `${(w.discount_value / 100).toLocaleString('fr-FR')} €` : 'livraison offerte');
  const euros = (label, get, set, o = {}) => field(label, el('input', { type: 'number', min: o.min ?? 0, max: o.max ?? 1000, step: o.step ?? 1, value: get(), inputmode: 'decimal',
    oninput: (e) => { set(e.target.value); typed(); } }), o.hint);
  const MODE_HELP = {
    screen: 'Le code s\'affiche tout de suite dans la pop-up, et part aussi par e-mail. Le plus simple pour le client, mais une fausse adresse suffit pour voir un code (il restera réservé à cette adresse si la protection ci-dessous est activée).',
    email: 'Le code part seulement par e-mail : il faut une vraie boîte mail pour le recevoir. Bon équilibre entre simplicité et protection (conseillé).',
    confirm: 'Un e-mail avec un bouton « Unlock my code » : le code n\'est créé qu\'au clic, et s\'affiche sur une page du site (il part aussi par e-mail). Le plus sûr : l\'adresse est prouvée avant tout.',
  };
  function welcomeView() {
    const w = state.welcome_popup;
    const afterLabel = { screen: 'Après : code à l\'écran', email: 'Après : « Check your inbox »', confirm: 'Après : lien à cliquer' }[w.mode];
    const step = welcomeStep === 'form' ? 'form' : 'after';
    return [head('Pop-up de bienvenue', 'Une fenêtre à l\'arrivée sur le site : le visiteur laisse son e-mail et reçoit un code promo unique.'), el('div', { class: 'ep-body' },
      el('div', { class: `ep-switch ${w.on ? 'on' : ''}` },
        toggle('Afficher la pop-up sur le site', () => w.on, (v) => { w.on = v; }, { rerender: true }),
        el('p', { class: 'ef-h' }, w.on ? 'Après « Publier », elle s\'ouvre pour tes visiteurs (une fois, puis plus pendant le temps choisi plus bas s\'ils la ferment ; plus jamais une fois inscrits).' : 'Elle n\'apparaît pas sur le site. Tu peux tout préparer ici, puis l\'activer.')),
      el('div', { class: 'eseg', role: 'group', 'aria-label': 'Étape affichée dans l\'aperçu' },
        el('button', { type: 'button', class: step === 'form' ? 'on' : '', onclick: () => { welcomeStep = 'form'; render(); highlight(false); } }, 'Avant'),
        el('button', { type: 'button', class: step === 'after' ? 'on' : '', onclick: () => { welcomeStep = 'after'; render(); highlight(false); } }, afterLabel)),

      el('p', { class: 'ep-group' }, 'La réduction'),
      select('Type de réduction', [['percent', 'Pourcentage (%)'], ['amount', 'Montant fixe (€)'], ['shipping', 'Livraison offerte']], () => w.discount_type,
        (v) => { w.discount_type = v; w.discount_value = v === 'percent' ? 10 : v === 'amount' ? 500 : 0; }, { rerender: true }),
      w.discount_type === 'percent' ? euros('Réduction en %', () => w.discount_value, (v) => { w.discount_value = Math.round(+v || 0); }, { min: 1, max: 90 }) : null,
      w.discount_type === 'amount' ? euros('Réduction en €', () => w.discount_value / 100, (v) => { w.discount_value = Math.round((+String(v).replace(',', '.') || 0) * 100); }, { min: 1, max: 200, step: 0.5 }) : null,
      euros('Commande minimum (€, 0 = aucune)', () => w.min_cents / 100, (v) => { w.min_cents = Math.round((+String(v).replace(',', '.') || 0) * 100); }, { max: 1000, step: 1 }),
      select('Le code est valable', [[7, '7 jours'], [14, '14 jours'], [30, '30 jours'], [60, '60 jours'], [90, '90 jours'], [0, 'Sans limite de temps']], () => w.valid_days, (v) => { w.valid_days = +v; }),
      text('Début des codes', () => w.prefix, (v) => { w.prefix = v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10); }, { max: 10, ph: 'WELCOME', hint: `Ex. ${(w.prefix || 'WELCOME')}-7K2M9Q. La fin est tirée au hasard pour chaque personne : chaque code est unique et ne sert qu'une fois.` }),

      el('p', { class: 'ep-group' }, 'Comment le client reçoit son code'),
      select('Envoi du code', [['email', 'Par e-mail (conseillé)'], ['confirm', 'Lien à cliquer dans un e-mail (le plus sûr)'], ['screen', 'Affiché à l\'écran tout de suite']], () => w.mode,
        (v) => { w.mode = v; }, { rerender: true, hint: MODE_HELP[w.mode] }),
      el('p', { class: 'ef-h' }, 'Les e-mails envoyés se modifient dans ', el('a', { href: '/admin/notifications', target: '_blank', class: 'ext' }, 'Notifications', ic('external', 'ic-s')), ' (« Code de bienvenue » et « Confirmer l\'e-mail »).'),

      el('p', { class: 'ep-group' }, 'Protection contre la triche'),
      toggle('Code réservé à l\'adresse e-mail d\'inscription', () => w.lock_email, (v) => { w.lock_email = v; }),
      toggle('Seulement pour une première commande', () => w.first_order, (v) => { w.first_order = v; }),
      el('p', { class: 'ef-h' }, 'Toujours actif, sans rien régler : une seule inscription par boîte mail (les variantes du style « emma+1@… » ou « e.mma@gmail.com » sont reconnues), adresses jetables refusées (Yopmail…), vérification anti-robots, nombre d\'essais limité, code à usage unique. Tout est revérifié au moment du paiement.'),

      el('p', { class: 'ep-group' }, 'Textes de la pop-up'),
      text('Titre', () => w.title, (v) => { w.title = v; }, { multi: true, rows: 2, max: 80, hint: 'Un retour à la ligne dans le titre = un retour à la ligne sur le site.' }),
      text('Texte', () => w.text, (v) => { w.text = v; }, { multi: true, rows: 3, max: 400, hint: '{{offer}} est remplacé tout seul par la réduction, en gras (ex. « 10% off »).' }),
      text('Texte dans le champ e-mail', () => w.placeholder, (v) => { w.placeholder = v; }, { max: 60 }),
      toggle('Case « recevoir les e-mails de la boutique »', () => w.show_consent, (v) => { w.show_consent = v; }, { rerender: true }),
      w.show_consent ? text('Texte de la case', () => w.consent_text, (v) => { w.consent_text = v; }, { multi: true, rows: 2, max: 200, hint: 'Facultative pour le client : le code est donné même sans la cocher. Tu vois qui l\'a cochée dans Clients.' }) : null,
      text('Bouton contour (fermer)', () => w.btn_no, (v) => { w.btn_no = v; }, { max: 30 }),
      text('Bouton blanc', () => w.btn_shop, (v) => { w.btn_shop = v; }, { max: 30 }),
      linkPick('Le bouton blanc mène vers', () => w.shop_link, (v) => { w.shop_link = v; }, { allowNone: false }),

      el('p', { class: 'ep-group' }, 'Après l\'inscription'),
      w.mode === 'screen' ? [
        text('Titre', () => w.done_title, (v) => { w.done_title = v; }, { max: 60 }),
        text('Texte', () => w.done_screen, (v) => { w.done_screen = v; }, { multi: true, rows: 2, max: 300, hint: '{{offer}} = la réduction. Le code s\'affiche en dessous avec un bouton « Copy ».' }),
      ] : [
        text('Titre', () => w.done_title_email, (v) => { w.done_title_email = v; }, { multi: true, rows: 2, max: 60 }),
        w.mode === 'email'
          ? text('Texte', () => w.done_email, (v) => { w.done_email = v; }, { multi: true, rows: 3, max: 300, hint: '{{offer}} = la réduction, {{email}} = l\'adresse saisie.' })
          : text('Texte', () => w.done_confirm, (v) => { w.done_confirm = v; }, { multi: true, rows: 3, max: 300, hint: '{{offer}} = la réduction, {{email}} = l\'adresse saisie.' }),
      ],

      el('p', { class: 'ep-group' }, 'Quand l\'afficher'),
      select('Apparaît après', [[0, 'Tout de suite'], [3, '3 secondes'], [5, '5 secondes'], [8, '8 secondes'], [10, '10 secondes'], [15, '15 secondes'], [30, '30 secondes'], [60, '1 minute']], () => w.delay, (v) => { w.delay = +v; },
        { hint: 'Compté une fois le bandeau cookies fermé. Jamais sur le panier, le paiement, les commandes, les retours, le contact ni les pages légales.' }),
      select('Si le visiteur la ferme, elle revient après', [[1, '1 jour'], [3, '3 jours'], [7, '7 jours'], [14, '14 jours'], [30, '30 jours'], [90, '90 jours']], () => w.again_days, (v) => { w.again_days = +v; }),
      el('p', { class: 'ef-h' }, 'Les personnes inscrites et leurs codes sont dans ', el('a', { href: '/admin/customers/welcome', target: '_blank', class: 'ext' }, 'Clients → Pop-up de bienvenue', ic('external', 'ic-s')), '.'))];
  }

  function menuItemBody(it) {
    it.children ||= [];
    const isDd = it.children.length > 0 || it.auto_categories;
    return [
      text('Nom affiché', () => it.label, (v) => { it.label = v; }, { max: 60 }),
      isDd ? el('p', { class: 'ep-note' }, 'Cet élément ouvre un menu déroulant avec les liens ci-dessous.')
        : linkPick('Mène vers', () => it.href, (v) => { it.href = v; if (!it.label) it.label = (destName(v)?.[1] || '').replace(/^.*· /, '').toUpperCase(); }, { allowNone: false, rerender: true }),
      el('div', { class: 'esub' },
        el('p', { class: 'ef-l' }, 'Menu déroulant'),
        it.children.map((ch, j) => el('div', { class: 'esub-i' },
          el('input', { value: ch.label, placeholder: 'Nom', maxlength: 60, oninput: (e) => { ch.label = e.target.value; typed(); } }),
          linkPick('', () => ch.href, (v) => { ch.href = v; if (!ch.label) { ch.label = (destName(v)?.[1] || '').replace(/^.*· /, '').toUpperCase(); render(); } }, { allowNone: false }),
          el('div', { class: 'esub-btns' },
            el('button', { type: 'button', class: 'iconbtn', title: 'Monter', disabled: j === 0, onclick: () => { [it.children[j - 1], it.children[j]] = [it.children[j], it.children[j - 1]]; changed(); render(); } }, ic('up')),
            el('button', { type: 'button', class: 'iconbtn', title: 'Descendre', disabled: j === it.children.length - 1, onclick: () => { [it.children[j + 1], it.children[j]] = [it.children[j], it.children[j + 1]]; changed(); render(); } }, ic('down')),
            el('button', { type: 'button', class: 'iconbtn del', title: 'Supprimer', onclick: () => { it.children.splice(j, 1); changed(); render(); } }, ic('trash'))))),
        toggle('Ajouter toutes les catégories automatiquement', () => it.auto_categories, (v) => { it.auto_categories = v; }, { rerender: true }),
        el('button', { type: 'button', class: 'eadd', onclick: () => { it.children.push({ label: '', href: '' }); render(); } }, ic(isDd ? 'plus' : 'dropdown'), isDd ? 'Ajouter un lien' : 'Transformer en menu déroulant')),
    ];
  }

  function headerView() {
    return [head('En-tête', 'Logo et menu, en haut de toutes les pages.'), el('div', { class: 'ep-body' },
      image('Logo', () => state.logo_key, (v) => { state.logo_key = v; }, { max: 800, hint: 'GIF animé accepté. Fond transparent conseillé.' }),
      el('p', { class: 'ef-l' }, 'Menu'),
      itemList(state.menu_header, {
        title: (it) => [el('b', {}, it.label || '(sans nom)'), el('small', {}, (it.children?.length || it.auto_categories) ? 'Menu déroulant' : (destName(it.href)?.[1] || 'Aucun lien'))],
        body: menuItemBody,
        add: () => ({ label: '', href: '', children: [], auto_categories: false }), addLabel: '+ Ajouter un élément au menu',
      }),
      image("Icône d'onglet (favicon)", () => state.favicon_key, (v) => { state.favicon_key = v; }, { max: 256, hint: 'Petite image carrée affichée dans l\'onglet du navigateur.' }))];
  }

  function footerView() {
    return [head('Pied de page', 'En bas de toutes les pages.'), el('div', { class: 'ep-body' },
      el('p', { class: 'ef-l' }, 'Colonnes de liens'),
      itemList(state.menu_footer, {
        title: (col) => [el('b', {}, col.title || '(sans titre)'), el('small', {}, `${col.links.length} lien${col.links.length > 1 ? 's' : ''}`)],
        body: (col) => [
          text('Titre de la colonne', () => col.title, (v) => { col.title = v; }, { max: 60 }),
          itemList(col.links, {
            title: (l) => [el('b', {}, l.label || '(sans nom)'), el('small', {}, destName(l.href)?.[1] || 'Aucun lien')],
            body: (l) => [text('Nom affiché', () => l.label, (v) => { l.label = v; }, { max: 60 }),
              linkPick('Mène vers', () => l.href, (v) => { l.href = v; if (!l.label) l.label = (destName(v)?.[1] || '').replace(/^.*· /, ''); }, { allowNone: false, rerender: true })],
            add: () => ({ label: '', href: '' }), addLabel: '+ Ajouter un lien',
          }),
        ],
        add: () => ({ title: 'New column', links: [] }), addLabel: '+ Ajouter une colonne',
      }),
      el('p', { class: 'ef-l' }, 'Réseaux sociaux'),
      text('Lien Instagram', () => state.instagram_url, (v) => { state.instagram_url = v; }, { max: 300, ph: 'https://instagram.com/…', hint: 'Vide = icône cachée' }),
      text('Lien TikTok', () => state.tiktok_url, (v) => { state.tiktok_url = v; }, { max: 300, ph: 'https://tiktok.com/@…' }),
      text(`Copyright (après « © ${new Date().getFullYear()} »)`, () => state.footer_copyright, (v) => { state.footer_copyright = v; }, { max: 80 }),
      text('Petite phrase à côté du copyright', () => state.footer_note, (v) => { state.footer_note = v; }, { max: 160, ph: 'Vide = pas de phrase' }))];
  }

  const PRESETS = {
    'Noir (actuel)': { bg: '#000000', fg: '#ffffff', muted: '#8a8a8a', line: '#333333', footer: '#0e0e0e', banner_bg: '#ffffff', banner_fg: '#000000', btn_bg: '#ffffff', btn_fg: '#000000' },
    Blanc: { bg: '#ffffff', fg: '#000000', muted: '#6b6b6b', line: '#dddddd', footer: '#f4f4f4', banner_bg: '#000000', banner_fg: '#ffffff', btn_bg: '#000000', btn_fg: '#ffffff' },
    Crème: { bg: '#f3efe6', fg: '#1c1b19', muted: '#7a756b', line: '#d9d2c3', footer: '#e9e3d6', banner_bg: '#1c1b19', banner_fg: '#f3efe6', btn_bg: '#1c1b19', btn_fg: '#f3efe6' },
    Béton: { bg: '#1d1f21', fg: '#e8e8e6', muted: '#8f9295', line: '#3a3d40', footer: '#161819', banner_bg: '#e8e8e6', banner_fg: '#1d1f21', btn_bg: '#e8e8e6', btn_fg: '#1d1f21' },
  };
  function themeView() {
    const t = state.theme;
    const sw = (name, p) => el('button', { type: 'button', class: 'epreset', onclick: () => { Object.assign(t, p); changed(); render(); } },
      el('span', { class: 'epreset-c', style: `background:${p.bg};color:${p.fg};border-color:${p.line}` }, 'Aa', el('i', { style: `background:${p.btn_bg}` })), el('small', {}, name));
    return [head('Couleurs et polices', "S'applique à tout le site."), el('div', { class: 'ep-body' },
      el('p', { class: 'ef-l' }, 'Ambiances toutes prêtes'), el('div', { class: 'epresets' }, Object.entries(PRESETS).map(([n, p]) => sw(n, p))),
      el('p', { class: 'ef-l' }, 'Couleurs'),
      color('Fond du site', () => t.bg, (v) => { t.bg = v; }),
      color('Texte', () => t.fg, (v) => { t.fg = v; }),
      color('Texte secondaire', () => t.muted, (v) => { t.muted = v; }),
      color('Lignes et bordures', () => t.line, (v) => { t.line = v; }),
      color('Boutons (fond)', () => t.btn_bg, (v) => { t.btn_bg = v; }),
      color('Boutons (texte)', () => t.btn_fg, (v) => { t.btn_fg = v; }),
      color('Bandeau (fond)', () => t.banner_bg, (v) => { t.banner_bg = v; }),
      color('Bandeau (texte)', () => t.banner_fg, (v) => { t.banner_fg = v; }),
      color('Fond du pied de page', () => t.footer, (v) => { t.footer = v; }),
      font('Police principale (titres, menu, prix)', () => t.font_main, (v) => { t.font_main = v; }),
      font('Police secondaire (petits textes, descriptions)', () => t.font_alt, (v) => { t.font_alt = v; }),
      toggle('Titres en MAJUSCULES', () => t.uppercase_titles, (v) => { t.uppercase_titles = v; }))];
  }

  function notFoundPanel() {
    const p = state.page_404;
    return [head('Page introuvable (404)', "S'affiche quand un client arrive sur une adresse qui n'existe pas."), el('div', { class: 'ep-body' },
      image('Image (facultatif)', () => p.image_key, (v) => { p.image_key = v; }, { dir: 'site', max: 1600, wide: true }),
      text('Titre', () => p.title, (v) => { p.title = v; }, { max: 120 }),
      text('Texte', () => p.text, (v) => { p.text = v; }, { multi: true, max: 1000, hint: 'Laisse une ligne vide pour faire un nouveau paragraphe.' }),
      text('Texte du bouton', () => p.button_text, (v) => { p.button_text = v; }, { max: 40, ph: 'Vide = pas de bouton' }),
      linkPick('Le bouton mène vers', () => p.button_link, (v) => { p.button_link = v; }))];
  }

  function closedPanel() {
    const p = state.closed_page;
    return [head('Boutique fermée', 'Une page unique à la place du site, pour une pause ou les vacances.'), el('div', { class: 'ep-body' },
      el('div', { class: `ep-switch ${state.shop_closed ? 'on' : ''}` },
        toggle('Fermer la boutique', () => state.shop_closed, (v) => { state.shop_closed = v; }, { rerender: true }),
        el('p', { class: 'ef-h' }, state.shop_closed
          ? 'Après « Publier », tes clients verront uniquement cette page et ne pourront plus commander. Toi, connectée à l\'admin, tu vois toujours le site normal.'
          : 'La boutique est ouverte. Active ce bouton puis « Publier » pour la fermer.')),
      image('Image (facultatif)', () => p.image_key, (v) => { p.image_key = v; }, { dir: 'site', max: 1600, wide: true }),
      text('Titre', () => p.title, (v) => { p.title = v; }, { max: 120 }),
      text('Message', () => p.text, (v) => { p.text = v; }, { multi: true, rows: 5, max: 1500, hint: 'Ex. dates de fermeture, date de retour. Laisse une ligne vide pour un nouveau paragraphe.' }),
      el('p', { class: 'ef-l' }, 'Réouverture'),
      toggle('Rouvrir automatiquement à une date', () => p.reopen_on, (v) => { p.reopen_on = v; if (v && !p.reopen_at) p.reopen_at = inDays(7); }, { rerender: true }),
      p.reopen_on ? [
        dateTime('Date et heure de réouverture (heure de Paris)', () => p.reopen_at, (v) => { p.reopen_at = v; }, { hint: 'À cette heure-là, la boutique rouvre toute seule, sans rien faire.' }),
        toggle('Afficher un compte à rebours jusqu\'à la réouverture', () => p.show_countdown, (v) => { p.show_countdown = v; }, { rerender: true }),
        p.show_countdown ? text('Texte au-dessus des chiffres', () => p.countdown_label, (v) => { p.countdown_label = v; }, { max: 60, ph: 'ex. Back in' }) : null,
        toggle('Proposer de laisser son e-mail pour être prévenu à la réouverture', () => p.waitlist !== false, (v) => { p.waitlist = v; }),
      ] : null,
      toggle('Afficher les liens Instagram et TikTok', () => p.show_socials, (v) => { p.show_socials = v; }),
      el('p', { class: 'ef-h' }, 'Le logo du site s\'affiche en haut de la page. Les liens des réseaux se règlent dans « Pied de page ».'))];
  }

  function seoView() {
    return [head('Référencement Google', 'Ce que Google affiche dans ses résultats.'), el('div', { class: 'ep-body' },
      text('Nom du site', () => state.site_title, (v) => { state.site_title = v; }, { max: 80, hint: 'Affiché dans l\'onglet du navigateur et sur Google.' }),
      text('Description du site', () => state.seo_description, (v) => { state.seo_description = v; }, { multi: true, max: 300, hint: 'Une ou deux phrases. Idéalement moins de 160 caractères.' }),
      el('div', { class: 'eserp' }, el('b', {}, state.site_title || 'LOCO Clothings'), el('small', {}, location.host), el('p', {}, state.seo_description)))];
  }

  // Liste des pages de texte (FAQ, CGV…) + création
  const pageGroup = () => pick.querySelector('optgroup[label="Pages"]');
  function openPage(p) {
    if (path !== p.href) { frame.src = `${p.href}?_preview=1`; path = p.href; syncPick(p.href); }
    open('page', p.slug);
  }
  async function newPage() {
    const title = (prompt('Titre de la nouvelle page (en anglais, ex. « Size guide »)') || '').trim();
    if (!title) return;
    await flush();
    const r = await fetch('/admin/editor/pages', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title }) });
    const p = await r.json().catch(() => ({}));
    if (!r.ok) { toast(p.error || 'La page n\'a pas pu être créée.', true); return; }
    data.pages.push(p);
    data.pages.sort((a, b) => a.title.localeCompare(b.title));
    pageGroup()?.append(opt(p.title, p.href));
    toast(`Page « ${p.title} » créée. Écris son texte, puis ajoute un lien vers elle dans l'en-tête ou le pied de page.`);
    openPage(p);
  }
  async function deletePage(slug) {
    const p = data.pages.find((x) => x.slug === slug);
    if (!p || p.core) return;
    if (!confirm(`Supprimer définitivement la page « ${p.title} » ?\n\nLes liens vers elle (menu, pied de page, bandeau) seront retirés automatiquement.`)) return;
    await flush();
    const r = await fetch(`/admin/editor/page/${slug}/delete`, { method: 'POST' });
    if (!r.ok) { toast('La page n\'a pas pu être supprimée.', true); return; }
    data.pages.splice(data.pages.indexOf(p), 1);
    // Mêmes liens retirés dans l'éditeur ouvert (sinon ils reviendraient au prochain enregistrement)
    state.menu_header = state.menu_header.filter((i) => !(i.href === p.href && !(i.children || []).length && !i.auto_categories))
      .map((i) => ({ ...i, href: i.href === p.href ? '' : i.href, children: (i.children || []).filter((ch) => ch.href !== p.href) }));
    state.menu_footer = state.menu_footer.map((col) => ({ ...col, links: col.links.filter((l) => l.href !== p.href) }));
    state.banner_messages = state.banner_messages.map((m) => (m.link === p.href ? { ...m, link: '', link_text: '' } : m));
    delete pagesDraft[slug];
    pageGroup()?.querySelector(`option[value="${p.href}"]`)?.replaceWith();
    toast(`Page « ${p.title} » supprimée.`);
    frame.src = '/?_preview=1'; path = '/'; syncPick('/');
    view = { kind: 'pages' }; render();
  }
  function pagesListView() {
    return [head('Pages de texte', 'FAQ, conditions, guide des tailles… Clique sur une page pour modifier son texte.'), el('div', { class: 'ep-body' },
      el('button', { type: 'button', class: 'eadd big', onclick: newPage }, ic('plus'), 'Nouvelle page')),
      data.pages.map((p) => card('pages', (pagesDraft[p.slug]?.title) || p.title, p.core ? 'Page indispensable' : p.href, () => openPage(p)))];
  }

  // Modèle « en parties » (même rendu que AI Disclosure / Cookie Policy) : accroche en gras + intro + parties à « Titre »
  const PAGE_TEMPLATE = '<p><strong>A short opening line.</strong></p><p>A few sentences to introduce this page.</p>'
    + '<h3>First section</h3><p>Write the text of this section here.</p>'
    + '<h3>Second section</h3><p>Write the text of this section here.</p><ul><li>A point</li><li>Another point</li></ul>'
    + '<h3>Third section</h3><p>Write the text of this section here.</p>';
  function pageView(slug) {
    const p = pagesDraft[slug];
    if (!p) return [head('Contenu de la page'), el('p', { class: 'ep-note' }, 'Chargement…')];
    const body = el('div', { class: 'rte-body rich ed-rte', contenteditable: 'true', oninput: () => { p.body_html = body.innerHTML; typed(); } });
    body.innerHTML = p.body_html || '<p></p>';
    body.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
    const cmd = (c, v, label, title) => el('button', { type: 'button', title, onmousedown: (e) => {
      e.preventDefault();
      if (c === 'createLink') { const u = prompt('Adresse du lien (https://… ou /page/…)'); if (u) document.execCommand(c, false, u); } else document.execCommand(c, false, v);
      p.body_html = body.innerHTML; typed();
    } }, label);
    return [head('Contenu de la page', 'Titre et texte de cette page.'), el('div', { class: 'ep-body' },
      text('Titre', () => p.title, (v) => { p.title = v; }, { max: 120 }),
      slug === 'faq' ? el('p', { class: 'ep-note' }, 'Chaque question s\'écrit en « Titre » (bouton Titre de la barre) : sur le site, elle devient une ligne qui se déplie. Le texte en dessous est sa réponse.')
        : el('p', { class: 'ep-note' }, 'Mise en page en parties : chaque « Titre » (bouton Titre de la barre) commence une nouvelle partie. Sur le site, les parties sont espacées et séparées par un trait fin, comme les pages AI Disclosure ou Cookie Policy. Une ligne en gras en tout début de page sert d\'accroche.'),
      el('div', { class: 'ef' }, el('span', { class: 'ef-l' }, 'Texte'), el('div', { class: 'rte' },
        el('div', { class: 'rte-bar' }, cmd('bold', null, el('b', {}, 'G'), 'Gras'), cmd('italic', null, el('i', {}, 'I'), 'Italique'), cmd('formatBlock', '<h3>', 'Titre', 'Petit titre'),
          cmd('formatBlock', '<p>', 'Texte', 'Texte normal'), cmd('insertUnorderedList', null, ic('list'), 'Liste à puces'), cmd('createLink', null, ic('link'), 'Lien')),
        body)),
      slug === 'faq' ? null : el('div', { class: 'ep-row' },
        el('button', { type: 'button', class: 'eadd', onclick: () => {
          const empty = !body.textContent.trim();
          if (!empty && !confirm('Remplacer tout le texte de la page par le modèle en parties ?')) return;
          body.innerHTML = PAGE_TEMPLATE; p.body_html = body.innerHTML; typed();
        } }, ic('pages'), 'Partir du modèle en parties'),
        el('button', { type: 'button', class: 'eadd', onclick: () => {
          body.insertAdjacentHTML('beforeend', '<h3>New section</h3><p>Write the text of this section here.</p>');
          p.body_html = body.innerHTML; typed(); body.lastElementChild?.scrollIntoView({ block: 'nearest' });
        } }, ic('plus'), 'Ajouter une partie')),
      data.pages.find((x) => x.slug === slug && !x.core)
        ? el('div', { class: 'ep-danger' }, el('button', { type: 'button', class: 'link danger', onclick: () => deletePage(slug) }, ic('trash'), 'Supprimer cette page'))
        : el('p', { class: 'ep-note' }, 'Cette page est indispensable (lien en pied de page ou obligation légale) : elle ne peut pas être supprimée.'))];
  }

  let renderedKind = null;
  function render() {
    const scroll = panel.scrollTop;
    // Nouveau panneau : on repart du haut (sinon il garde la position de la liste)
    const keep = view.kind === 'list' || view.kind !== renderedKind ? 0 : scroll;
    renderedKind = view.kind;
    let content;
    if (view.kind === 'list') content = listView();
    else if (view.kind === 'add') content = addView();
    else if (view.kind === 'home') { const s = state.home_sections.find((x) => x.id === view.id); content = s ? sectionView(s) : listView(); }
    else if (view.kind === 'banner') content = bannerView();
    else if (view.kind === 'header') content = headerView();
    else if (view.kind === 'footer') content = footerView();
    else if (view.kind === 'theme') content = themeView();
    else if (view.kind === 'seo') content = seoView();
    else if (view.kind === 'page') content = pageView(view.id);
    else if (view.kind === 'pages') content = pagesListView();
    else if (view.kind === 'notfound') content = notFoundPanel();
    else if (view.kind === 'closed') content = closedPanel();
    else if (view.kind === 'cookies') content = cookiesView();
    else if (view.kind === 'welcome') content = welcomeView();
    else if (view.kind === 'fx') content = fxView();
    else content = listView();
    panel.replaceChildren(...[content].flat(Infinity).filter(Boolean));
    panel.scrollTop = keep;
  }

  addEventListener('beforeunload', (e) => { if (timer) { e.preventDefault(); e.returnValue = ''; } });
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* ancien navigateur */ }
  render();
})();
