// Petits comportements de l'admin
// Icônes (les mêmes que côté serveur, fournies par la page)
window.svgIcon = (n, cls = 'ic') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(window.ADMIN_ICONS || {})[n] || ''}</svg>`;
window.iconEl = (n, cls) => { const t = document.createElement('template'); t.innerHTML = svgIcon(n, cls); return t.content.firstChild; };
document.addEventListener('click', (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    navigator.clipboard?.writeText(copy.dataset.copy).then(() => {
      const t = copy.innerHTML; copy.innerHTML = `${svgIcon('check')}Copié`; setTimeout(() => { copy.innerHTML = t; }, 1500);
    });
    return;
  }
  // Clic sur une ligne de tableau = ouvrir la commande
  const row = e.target.closest('tr[data-href]');
  if (row && !e.target.closest('a, button, input, select, label')) {
    if (e.metaKey || e.ctrlKey) window.open(row.dataset.href, '_blank'); else location.href = row.dataset.href;
  }
});

document.addEventListener('submit', (e) => {
  const f = e.target;
  const ask = e.submitter?.dataset.confirm || f.dataset.confirm;
  if (ask && !confirm(ask)) { e.preventDefault(); return; }
  if (f.getAttribute('method') === 'dialog') return; // fenêtres : leur propre code décide
  // Évite les doubles clics (ex. double remboursement)
  if (f.dataset.sent) { e.preventDefault(); return; }
  f.dataset.sent = '1';
  f.querySelectorAll('button[type=submit]').forEach((b) => b.classList.add('busy'));
});

// Le message de confirmation disparaît tout seul et l'URL est nettoyée
const flash = document.querySelector('.flash.ok[role=status]');
if (flash && !flash.classList.contains('has-undo')) setTimeout(() => flash.classList.add('hide'), 3500);
// « Annuler » : compte à rebours, puis le message disparaît
if (flash?.classList.contains('has-undo')) {
  const end = Date.now() + (Number(flash.dataset.undoLeft) || 8000);
  const count = flash.querySelector('[data-undo-count]');
  const tick = () => {
    const s = Math.ceil((end - Date.now()) / 1000);
    if (s <= 0) { flash.classList.add('hide'); return; }
    if (count) count.textContent = ` (${s})`;
    setTimeout(tick, 250);
  };
  tick();
}
if (/[?&](ok|err|okt|undo)=/.test(location.search)) {
  const u = new URL(location.href); ['ok', 'err', 'okt', 'undo'].forEach((k) => u.searchParams.delete(k));
  history.replaceState(null, '', u.pathname + u.search);
}

// ---------- Fenêtres (dialog) ----------
document.addEventListener('click', (e) => {
  const open = e.target.closest('[data-open]');
  if (open) document.getElementById(open.dataset.open)?.showModal();
  const close = e.target.closest('[data-close]');
  if (close) close.closest('dialog')?.close();
});

// Remboursement : calcul automatique du montant selon les articles cochés
document.querySelectorAll('form[data-refund]').forEach((f) => {
  const amount = f.querySelector('[data-amount]');
  const submit = f.querySelector('[data-submit]');
  const ratio = Number(f.dataset.ratio) || 1;
  const max = Number(f.dataset.max);
  const fmt = (c) => (c / 100).toFixed(2).replace('.', ',');
  const parse = () => Math.round(parseFloat(amount.value.replace(/\s|€/g, '').replace(',', '.')) * 100);
  const check = () => { const v = parse(); submit.disabled = !(v > 0 && v <= max); const manual = f.hasAttribute('data-manual'); submit.textContent = manual ? (v > 0 ? `Enregistrer le remboursement de ${fmt(Math.min(v, max))} €` : 'Enregistrer le remboursement') : v > 0 ? `Rembourser ${fmt(Math.min(v, max))} € via Stripe` : 'Rembourser via Stripe'; };
  const recalc = () => {
    let c = 0;
    f.querySelectorAll('select[data-price]').forEach((s) => { c += Number(s.value) * Number(s.dataset.price) * ratio; });
    const ship = f.querySelector('input[name=shipping][data-price]');
    if (ship?.checked) c += Number(ship.dataset.price);
    amount.value = fmt(Math.min(Math.round(c), max));
    check();
  };
  f.addEventListener('change', (e) => { if (e.target.matches('[data-price]')) recalc(); });
  amount.addEventListener('input', check);
});

// ---------- Filtres qui s'appliquent tout seuls ----------
document.querySelectorAll('form[data-autosubmit]').forEach((f) => {
  let t;
  f.addEventListener('change', () => f.submit());
  f.querySelector('input[type=search]')?.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => f.submit(), 600); });
});

// Case qui enregistre son formulaire dès qu'on clique dessus
document.querySelectorAll('[data-submit-on-change]').forEach((el) => {
  el.addEventListener('change', () => (el.form.requestSubmit ? el.form.requestSubmit() : el.form.submit()));
});

// Réduction de la photo dans le navigateur (1600 px max, WebP) avant l'envoi
async function shrink(file, max = 1600) {
  if (file.type === 'image/gif') return file;
  const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const cv = document.createElement('canvas');
  cv.width = Math.round(img.naturalWidth * scale); cv.height = Math.round(img.naturalHeight * scale);
  cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
  URL.revokeObjectURL(img.src);
  let blob = await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.86));
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.88));
  return blob;
}

// ---------- Éditeur de texte (descriptions, pages) ----------
try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* ancien navigateur */ }
document.querySelectorAll('.rte').forEach((box) => {
  const body = box.querySelector('[data-rte]');
  box.querySelectorAll('.rte-bar [data-cmd]').forEach((b) => b.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const cmd = b.dataset.cmd;
    if (cmd === 'createLink') {
      const url = prompt('Adresse du lien (https://… ou /page/…)');
      if (url) document.execCommand('createLink', false, url);
    } else document.execCommand(cmd, false, b.dataset.val ? `<${b.dataset.val}>` : null);
    body.dispatchEvent(new Event('input', { bubbles: true }));
  }));
  // Coller sans la mise en forme d'origine (Word, sites…)
  body.addEventListener('paste', (e) => { e.preventDefault(); document.execCommand('insertText', false, e.clipboardData.getData('text/plain')); });
});
// Au moment d'enregistrer, le texte mis en forme est recopié dans le formulaire
document.addEventListener('submit', (e) => {
  e.target.querySelectorAll?.('[data-rte]').forEach((el) => {
    const input = e.target.querySelector(`input[name="${el.dataset.rte}"]`);
    if (input) input.value = el.innerHTML;
  });
}, true);

// ---------- Divers ----------
document.addEventListener('click', (e) => {
  const all = e.target.closest('[data-check-all], [data-check-none]');
  if (!all) return;
  const on = all.hasAttribute('data-check-all');
  document.getElementById(all.dataset.checkAll || all.dataset.checkNone).querySelectorAll('input[type=checkbox]').forEach((c) => { c.checked = on; });
});
document.querySelectorAll('[data-promo-type]').forEach((sel) => {
  const box = sel.form.querySelector('[data-promo-value]');
  const sync = () => {
    box.hidden = sel.value === 'shipping';
    box.querySelector('span').textContent = sel.value === 'percent' ? 'Pourcentage (ex. 10 pour −10 %)' : 'Montant en € (ex. 5,00)';
  };
  sel.addEventListener('change', sync); sync();
});

// ---------- Fiche produit ----------
const pform = document.querySelector('form[data-product-form]');
if (pform) {
  let dirty = false;
  let uploading = 0;
  pform.addEventListener('input', () => { dirty = true; });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  const rte = pform.querySelector('[data-rte]');

  // Variantes
  const tbody = pform.querySelector('[data-variants]');
  const tpl = pform.querySelector('[data-variant-tpl]');
  pform.querySelector('[data-add-row]').addEventListener('click', () => {
    tbody.append(tpl.content.cloneNode(true));
    tbody.lastElementChild.querySelector('input[name=v_size]').focus();
    dirty = true;
  });
  tbody.addEventListener('click', (e) => {
    if (!e.target.closest('[data-del-row]')) return;
    if (tbody.rows.length === 1) { alert('Il faut garder au moins une ligne (pour le stock).'); return; }
    e.target.closest('tr').remove();
    dirty = true;
  });

  // Dimensions (bloc « Size & details ») : ajouter, supprimer, glisser pour l'ordre
  const dims = pform.querySelector('[data-dims]');
  if (dims) {
    const dtpl = pform.querySelector('[data-dim-tpl]');
    pform.querySelector('[data-add-dim]').addEventListener('click', () => {
      if (dims.rows.length >= 12) { alert('12 lignes au maximum.'); return; }
      dims.append(dtpl.content.cloneNode(true));
      dims.lastElementChild.querySelector('input').focus();
      dirty = true;
    });
    dims.addEventListener('click', (e) => {
      if (!e.target.closest('[data-del-dim]')) return;
      const tr = e.target.closest('tr');
      if (dims.rows.length === 1) tr.querySelectorAll('input').forEach((i) => { i.value = ''; });
      else tr.remove();
      dirty = true;
    });
    let dragged = null;
    dims.addEventListener('pointerdown', (e) => { const g = e.target.closest('.dgrip'); if (g) g.parentElement.draggable = true; });
    dims.addEventListener('dragstart', (e) => { dragged = e.target.closest('tr'); dragged.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
    dims.addEventListener('dragover', (e) => {
      if (!dragged) return;
      e.preventDefault();
      const over = e.target.closest('tr');
      if (!over || over === dragged) return;
      const r = over.getBoundingClientRect();
      over[e.clientY > r.top + r.height / 2 ? 'after' : 'before'](dragged);
    });
    dims.addEventListener('dragend', () => { if (!dragged) return; dragged.classList.remove('dragging'); dragged.draggable = false; dragged = null; dirty = true; });
  }

  // Photos
  const box = pform.querySelector('[data-photos]');
  const drop = box.querySelector('.drop');
  const imagesInput = pform.querySelector('[data-images]');
  // Numéro + petite barre (← → étoile) sur chaque photo : l'ordre se change aussi sans glisser (tablette, téléphone)
  const decorate = (f) => {
    if (f.querySelector('.ptools')) return;
    f.insertAdjacentHTML('beforeend', '<span class="pnum"></span><div class="ptools">'
      + '<button type="button" data-pmove="-1" title="Avancer d\'une place" aria-label="Avancer d\'une place">' + svgIcon('left') + '</button>'
      + '<button type="button" data-pmain title="Mettre en photo principale" aria-label="Mettre en photo principale">' + svgIcon('star') + '</button>'
      + '<button type="button" data-pmove="1" title="Reculer d\'une place" aria-label="Reculer d\'une place">' + svgIcon('right') + '</button></div>');
  };
  const figs = () => [...box.querySelectorAll('figure')];
  const sync = () => {
    imagesInput.value = JSON.stringify([...box.querySelectorAll('figure[data-key]')].map((f) => f.dataset.key));
    const all = figs();
    all.forEach((f, i) => {
      decorate(f);
      f.classList.toggle('main', i === 0);
      f.querySelector('.pnum').textContent = i === 0 ? '1 · Photo principale' : String(i + 1);
      f.querySelector('[data-pmove="-1"]').disabled = i === 0;
      f.querySelector('[data-pmove="1"]').disabled = i === all.length - 1;
      f.querySelector('[data-pmain]').hidden = i === 0;
    });
    box.classList.toggle('single', all.length < 2);
  };
  sync();
  const fig = (key, url) => {
    const f = document.createElement('figure');
    if (key) f.dataset.key = key;
    f.innerHTML = '<img alt=""><button type="button" class="x" data-del-photo aria-label="Retirer la photo">' + svgIcon('x') + '</button>';
    if (url) f.querySelector('img').src = url;
    return f;
  };
  const flash = (f) => { f.classList.remove('moved'); void f.offsetWidth; f.classList.add('moved'); };
  box.addEventListener('click', (e) => {
    const f = e.target.closest('figure'); if (!f) return;
    if (e.target.closest('[data-del-photo]')) { f.remove(); sync(); dirty = true; return; }
    const mv = e.target.closest('[data-pmove]');
    if (mv) {
      const all = figs(); const i = all.indexOf(f); const j = i + Number(mv.dataset.pmove);
      if (j < 0 || j >= all.length) return;
      if (j < i) box.insertBefore(f, all[j]); else box.insertBefore(f, all[j].nextSibling);
      sync(); flash(f); dirty = true; return;
    }
    if (e.target.closest('[data-pmain]')) { box.insertBefore(f, box.firstChild); sync(); flash(f); dirty = true; }
  });

  async function upload(files) {
    for (const file of [...files].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))) {
      const f = fig(null, null); f.classList.add('loading'); box.insertBefore(f, drop);
      uploading++;
      try {
        const blob = await shrink(file);
        const res = await fetch('/admin/upload?dir=products', { method: 'POST', body: blob, headers: { 'content-type': blob.type } });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Envoi impossible');
        f.dataset.key = data.key; f.querySelector('img').src = data.url; f.classList.remove('loading');
        dirty = true;
      } catch (err) {
        f.remove(); alert(`« ${file.name} » n'a pas pu être envoyée : ${err.message || err}`);
      } finally { uploading--; sync(); }
    }
  }
  box.querySelector('input[type=file]').addEventListener('change', (e) => { upload(e.target.files); e.target.value = ''; });
  // Fichiers glissés depuis le Finder : envoi
  box.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); drop.classList.add('over'); } });
  box.addEventListener('dragleave', () => drop.classList.remove('over'));
  box.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files.length) upload(e.dataTransfer.files); });

  // Réordonner à la souris (glisser une photo) : toutes les vignettes prennent la même taille pendant le glissé,
  // une copie suit la souris, la place libre se déplace sous elle.
  let drag = null;
  box.addEventListener('pointerdown', (e) => {
    const f = e.target.closest('figure[data-key]');
    if (!f || e.button !== 0 || e.pointerType === 'touch' || e.target.closest('button')) return;
    e.preventDefault(); // pas de sélection de texte / d'image pendant le glissé
    drag = { f, x: e.clientX, y: e.clientY, on: false, id: e.pointerId };
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.on) {
      drag.ghost.remove(); drag.f.classList.remove('dragging'); box.classList.remove('sorting');
      document.body.style.cursor = ''; sync(); flash(drag.f); dirty = true;
    }
    drag = null;
  };
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
      drag.on = true;
      const r = drag.f.getBoundingClientRect(); const size = Math.min(r.width, 150);
      drag.ghost = drag.f.querySelector('img').cloneNode();
      drag.ghost.className = 'pghost'; drag.ghost.style.width = drag.ghost.style.height = size + 'px';
      drag.half = size / 2; document.body.append(drag.ghost);
      drag.f.classList.add('dragging'); box.classList.add('sorting'); document.body.style.cursor = 'grabbing';
    }
    e.preventDefault();
    drag.ghost.style.transform = `translate(${e.clientX - drag.half}px, ${e.clientY - drag.half}px) rotate(-2deg)`;
    const over = document.elementFromPoint(e.clientX, e.clientY)?.closest('figure[data-key]');
    if (over && over !== drag.f && box.contains(over)) {
      const r = over.getBoundingClientRect(); const all = figs();
      const before = all.indexOf(drag.f) > all.indexOf(over) ? e.clientX < r.right : e.clientX < r.left;
      box.insertBefore(drag.f, before ? over : over.nextSibling);
    }
  });
  addEventListener('pointerup', endDrag);
  addEventListener('pointercancel', endDrag);
  addEventListener('blur', endDrag);
  box.addEventListener('dragstart', (e) => { if (e.target.closest?.('figure')) e.preventDefault(); }); // pas de glisser natif des images

  pform.addEventListener('submit', (e) => {
    if (uploading) { e.preventDefault(); e.stopImmediatePropagation(); alert('Attends la fin de l\'envoi des photos.'); return; }
    pform.querySelector('input[name=description_html]').value = rte.innerHTML;
    sync();
    dirty = false;
  });
}

// Cases qui affichent/masquent un bloc (programmation)
document.querySelectorAll('[data-reveal]').forEach((cb) => {
  const box = document.getElementById(cb.dataset.reveal);
  const sync = () => { box.hidden = !cb.checked; if (cb.checked) box.querySelector('input')?.focus(); };
  cb.addEventListener('change', sync);
});

// ---------- Livraison : liste de transporteurs → fenêtre (nom, description, zone, règles poids → prix) ----------
(() => {
  const root = document.querySelector('[data-ship]');
  if (!root) return;
  const form = root.closest('form');
  const out = form.querySelector('[name=shipping_profile]');
  const regions = JSON.parse(root.dataset.countries); // [{ id, name, list: [[code, nom]] }]
  const names = Object.fromEntries(regions.flatMap((r) => r.list));
  const api = root.dataset.api === '1'; // Sendcloud relié
  const REF = Object.keys(names); // tous les pays : Sendcloud donne un prix par pays
  const PREF = ['FR', 'BE', 'DE', 'NL', 'ES', 'IT', 'LU', 'PT', 'GB', 'CH', 'US']; // pays montré en premier
  const profile = JSON.parse(out.value || '{}');
  const ic = (n) => window.iconEl(n);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value') n.value = v; else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((x) => { if (x != null && x !== false && x !== '') n.append(x); });
    return n;
  };
  const euros = (c) => (c == null || c === '' ? '' : (c / 100).toFixed(2).replace('.', ','));
  const eur = (c) => (c ? `${euros(c)} €` : 'Gratuit');
  const cents = (v) => { const s = String(v).replace(/\s|€/g, '').replace(',', '.'); if (!s) return null; const n = Math.round(parseFloat(s) * 100); return Number.isFinite(n) && n >= 0 ? n : NaN; };
  const grams = (v) => { const n = parseInt(String(v).replace(/\s/g, ''), 10); return Number.isFinite(n) && n >= 0 ? n : null; };
  const kg = (g) => (g >= 1000 ? `${String(g / 1000).replace('.', ',')} kg` : `${g} g`);
  const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  const flag = (code) => el('img', { class: 'flag', src: `/media/flags/${code.toLowerCase()}.svg`, alt: '', width: 20, height: 15, loading: 'lazy' });

  // Transporteurs proposés (services Sendcloud, voir SERVICES dans src/sendcloud.js) ; code vide = tarif perso
  const CATALOG = [
    { code: 'MR-relay', op: 'MR', brand: 'Mondial Relay', kind: 'Point relais', pickup: true, name: 'Mondial Relay pickup point', description: 'Delivered to a Mondial Relay pickup point near you.' },
    { code: 'MR-locker', op: 'MR', brand: 'Mondial Relay', kind: 'Locker', pickup: true, name: 'Mondial Relay locker', description: 'Delivered to a Mondial Relay locker near you, open long hours.' },
    { code: 'MR-home', op: 'MR', brand: 'Mondial Relay', kind: 'Domicile', pickup: false, name: 'Mondial Relay home delivery', description: 'Delivered to your door.' },
    { code: 'COL-home', op: 'COL', brand: 'Colissimo', kind: 'Domicile', pickup: false, name: 'Colissimo', description: 'Tracked parcel, delivered to your letterbox.' },
    { code: 'COL-sign', op: 'COL', brand: 'Colissimo', kind: 'Domicile avec signature', pickup: false, name: 'Colissimo signature', description: 'Tracked parcel, delivered against signature.' },
    { code: '', op: '', brand: 'Autre', kind: 'Tarif personnalisé', pickup: false, name: '', description: '' },
  ];
  const LEGACY = { 'MONR-CpourToi': 'MR-relay', 'MONR-DomicileFrance': 'MR-home', 'POFR-ColissimoAccess': 'COL-home', 'POFR-ColissimoExpert': 'COL-sign' }; // anciens codes Boxtal
  const catOf = (code) => CATALOG.find((x) => x.code === (LEGACY[code] || code || ''));
  const COLORS = { MR: '#c8102e', COL: '#ffcc00', '': '#6b6b6b' };
  const SLUG = { MR: 'mondial_relay', COL: 'colissimo' };
  const logo = (op, brand) => {
    const box = el('span', { class: 'clogo', style: `--c:${COLORS[op] || '#6b6b6b'}` }, op ? el('span', {}, brand.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()) : ic('shipping'));
    if (SLUG[op]) {
      const img = el('img', { src: `https://cdn.sendcloud.com/global-media/${SLUG[op]}/img/logo.svg`, alt: '', loading: 'lazy' });
      img.onload = () => box.classList.add('has-img'); img.onerror = () => img.remove();
      box.prepend(img);
    }
    return box;
  };

  // Un « transporteur » de la liste = les lignes d'un même nom dans une zone
  let carriers = [];
  const zones = (profile.zones || []).map((z) => ({ id: z.id, name: z.name, countries: z.countries, free_over_cents: z.free_over_cents }));
  for (const z of profile.zones || []) {
    for (const r of z.rates || []) {
      let c = carriers.find((x) => x.zone === z.id && x.name.trim().toLowerCase() === (r.name || '').trim().toLowerCase());
      if (!c) carriers.push(c = { id: uid('c'), zone: z.id, name: r.name, description: r.description || '', days: r.days || '', carrier: LEGACY[r.carrier] || r.carrier || '', carrier_label: r.carrier_label || '', pickup: !!r.pickup, countries: r.countries || [], auto: !!r.auto, auto_minus_cents: r.auto_minus_cents || 0, auto_round: !!r.auto_round, rows: [] });
      c.rows.push({ id: r.id, min_g: r.min_g, max_g: r.max_g, price_cents: r.price_cents });
    }
  }
  const save = () => {
    out.value = JSON.stringify({ ...profile, packaging_g: 0, zones: zones.map((z) => ({
      ...z,
      rates: carriers.filter((c) => c.zone === z.id).flatMap((c) => c.rows.map((r) => ({ id: r.id, name: c.name, description: c.description, days: c.days, carrier: c.carrier, carrier_label: c.carrier_label, pickup: c.pickup, countries: c.countries || [], auto: !!c.auto, auto_minus_cents: c.auto_minus_cents || 0, auto_round: !!c.auto_round, min_g: r.min_g, max_g: r.max_g, price_cents: r.price_cents }))),
    })) });
    form.submit();
  };

  // ---------- Liste ----------
  const priceText = (c) => {
    if (c.auto) return `Prix automatique${c.auto_minus_cents ? ` − ${euros(c.auto_minus_cents)} €` : ''}`;
    const rows = [...c.rows].sort((a, b) => (a.min_g || 0) - (b.min_g || 0));
    if (rows.length === 1 && !rows[0].min_g && rows[0].max_g == null) return eur(rows[0].price_cents);
    return rows.map((r) => `${r.max_g != null ? `jusqu'à ${kg(r.max_g)}` : `dès ${kg(r.min_g || 0)}`} : ${eur(r.price_cents)}`).join(' · ');
  };
  function render() {
    const zoneName = (id) => zones.find((z) => z.id === id)?.name || '—';
    root.replaceChildren(carriers.length
      ? el('section', { class: 'card flush' }, el('ul', { class: 'clist' }, carriers.map((c) => {
        const cat = catOf(c.carrier) || CATALOG[CATALOG.length - 1];
        return el('li', {}, el('button', { type: 'button', class: 'crow', onclick: () => edit(c) },
          logo(cat.op, cat.brand),
          el('span', { class: 'crow-main' }, el('b', {}, c.name), el('small', { class: 'muted' }, c.description || cat.kind)),
          el('span', { class: 'crow-zone' }, el('span', { class: 'badge b-grey' }, zoneName(c.zone)), c.countries?.length && zones.find((z) => z.id === c.zone)?.countries.length > 1 ? el('small', { class: 'muted' }, `${c.countries.filter((x) => zones.find((z) => z.id === c.zone)?.countries.includes(x)).length} pays`) : ''),
          el('span', { class: 'crow-price' }, priceText(c)),
          ic('right')));
      })))
      : el('section', { class: 'card ship-empty' },
        el('span', { class: 'ship-empty-ic' }, ic('shipping')),
        el('p', {}, el('b', {}, 'Aucun transporteur')),
        el('p', { class: 'muted' }, 'Ajoute un transporteur pour que tes clients puissent choisir leur livraison.'),
        el('button', { type: 'button', class: 'btn primary', onclick: pickCarrier }, ic('plus'), 'Ajouter un transporteur')));
  }

  // ---------- 1. Choix du transporteur (logos) ----------
  function pickCarrier() {
    const dlg = el('dialog', { class: 'dlg pick-dlg' }, el('form', { method: 'dialog' },
      el('header', {}, el('h2', {}, 'Choisis un transporteur'), el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Fermer', onclick: () => dlg.close() }, ic('x'))),
      el('div', { class: 'tiles' }, CATALOG.map((cat) => el('button', { type: 'button', class: 'tile', onclick: () => { dlg.close(); edit(null, cat); } },
        logo(cat.op, cat.brand), el('b', {}, cat.brand), el('small', { class: 'muted' }, cat.kind)))),
      el('footer', {}, el('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Annuler'))));
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
  }
  form.closest('main, body').querySelector('[data-ship-add]')?.addEventListener('click', pickCarrier);

  // ---------- 2. Fenêtre des règles ----------
  const grids = new Map();
  const grid = (to) => {
    if (!grids.has(to)) grids.set(to, fetch(`/admin/shop/shipping/grid?to=${to}`, { headers: { Accept: 'application/json' } }).then((r) => r.json()).catch(() => ({ ok: false, message: 'Sendcloud ne répond pas.' })));
    return grids.get(to);
  };
  // Offres Sendcloud vers chaque pays (colis de 250 g) : quels pays un transporteur dessert
  const offersCache = new Map();
  let running = 0; const queue = [];
  const pump = () => { while (running < 4 && queue.length) { const job = queue.shift(); running += 1; job().finally(() => { running -= 1; pump(); }); } };
  const offersTo = (to) => {
    if (!offersCache.has(to)) {
      offersCache.set(to, new Promise((resolve) => {
        queue.push(() => fetch(`/admin/shop/shipping/offers?to=${to}`, { headers: { Accept: 'application/json' } }).then((r) => r.json()).catch(() => ({ ok: false })).then((j) => { if (!j.ok && !j.unknown) offersCache.delete(to); resolve(j); }));
        pump();
      }));
    }
    return offersCache.get(to);
  };
  const opOf = (code) => String(code || '').split('-')[0];
  const matchOffer = (offers, code, pickup) => offers.find((o) => o.code === code) || offers.find((o) => opOf(o.code) === opOf(code) && o.pickup === !!pickup) || null;
  const autoPrice = (ttc, minus, round) => { let p = Math.max(0, ttc - (minus || 0)); if (round && p > 0) { const e = Math.floor(p / 100) * 100 + 90; p = e >= p ? e : e + 100; } return p; };

  function edit(c, cat) {
    const isNew = !c;
    cat = cat || catOf(c.carrier) || CATALOG[CATALOG.length - 1];
    const d = c ? { ...c, countries: [...(c.countries || [])], rows: c.rows.map((r) => ({ ...r })) } : { id: uid('c'), zone: zones[0]?.id || '', name: cat.name, description: cat.description, days: '', carrier: cat.code, carrier_label: cat.code ? `${cat.brand} — ${cat.kind}` : '', pickup: cat.pickup, countries: [], auto: false, auto_minus_cents: 0, auto_round: false, rows: [{ id: uid('r'), min_g: null, max_g: null, price_cents: null }] };
    const canCheck = !!d.carrier && api; // on peut demander à Sendcloud quels pays sont desservis
    const brand = cat.brand === 'Autre' ? 'Ce transporteur' : cat.brand;
    const nameIn = el('input', { value: d.name, maxlength: 60, required: true, placeholder: 'ex. Mondial Relay pickup point' });
    const descIn = el('input', { value: d.description, maxlength: 160, placeholder: 'ex. Delivered to a pickup point near you.' });
    const zoneSel = el('select', {});
    const fillZones = () => zoneSel.replaceChildren(
      ...zones.map((z) => el('option', { value: z.id, selected: z.id === d.zone }, `${z.name} (${z.countries.length} pays)`)),
      el('option', { value: '__new' }, '+ Nouvelle zone…'));
    fillZones();
    const zoneNow = () => zones.find((x) => x.id === zoneSel.value);

    // ---- Pays desservis ----
    // sel = pays cochés ; status[pays] = 'yes' | 'no' | 'unknown' (pas vérifiable)
    let sel = new Set(d.countries);
    let autoPick = !d.countries.length; // cocher tout seul les pays desservis une fois la vérification finie
    const status = {};
    const cov = el('div', { class: 'cov' });
    let covToken = 0;
    const renderCov = () => {
      const z = zoneNow();
      if (!z) { cov.replaceChildren(); return; }
      const list = z.countries;
      const done = list.filter((x) => status[x]).length;
      const checking = canCheck && done < list.length;
      const yes = list.filter((x) => status[x] === 'yes');
      const no = list.filter((x) => status[x] === 'no');
      const chosen = list.filter((x) => sel.has(x));
      let summary;
      if (checking) summary = el('p', { class: 'muted cov-sum' }, el('span', { class: 'spin' }), `Vérification des pays desservis… ${done}/${list.length}`);
      else if (!canCheck) summary = el('p', { class: 'cov-sum' }, list.length === 1 ? `Livre : ${names[list[0]] || list[0]}.` : `${chosen.length} pays sur ${list.length} cochés.`);
      else if (!yes.length && no.length === list.length) summary = el('p', { class: 'cov-sum cost-err' }, `${brand} ne livre aucun pays de cette zone avec Sendcloud.`);
      else summary = el('p', { class: 'cov-sum' }, el('b', {}, list.length === 1 ? (no.length ? `${brand} ne livre pas ${names[list[0]]} avec Sendcloud.` : `Livre : ${names[list[0]] || list[0]}.`) : `${chosen.length} pays sur ${list.length}`), list.length > 1 && no.length ? el('span', { class: 'muted' }, ` · ${no.length} non desservi${no.length > 1 ? 's' : ''} par ${brand}`) : '');
      const items = [...list].sort((a, b) => (names[a] || a).localeCompare(names[b] || b, 'fr')).map((code) => {
        const off = status[code] === 'no';
        return el('label', { class: `check country${off ? ' off' : ''}`, title: off ? `${brand} ne livre pas ce pays` : status[code] === 'unknown' ? 'Pas vérifiable avec Sendcloud' : null },
          el('input', { type: 'checkbox', checked: sel.has(code) && !off, disabled: off || checking, onchange: (e) => { if (e.target.checked) sel.add(code); else sel.delete(code); autoPick = false; renderCov(); showCost(); } }),
          flag(code), el('span', {}, names[code] || code), off ? el('small', { class: 'muted' }, 'non desservi') : '');
      });
      const open = cov.querySelector('details')?.open || false;
      cov.replaceChildren(summary, list.length > 1 ? el('details', { open }, el('summary', { class: 'link' }, 'Choisir les pays'), el('div', { class: 'countries cov-list' }, items)) : '');
    };
    const checkZone = () => {
      const z = zoneNow();
      if (!z) { renderCov(); return; }
      const token = ++covToken;
      if (!canCheck) {
        if (autoPick) sel = new Set(z.countries);
        renderCov(); return;
      }
      z.countries.forEach((x) => { delete status[x]; });
      renderCov();
      z.countries.forEach((to) => offersTo(to).then((j) => {
        if (token !== covToken) return;
        status[to] = j.unknown || !j.ok ? 'unknown' : matchOffer(j.offers, d.carrier, d.pickup) ? 'yes' : 'no';
        if (status[to] === 'no') sel.delete(to);
        if (z.countries.every((x) => status[x]) && autoPick) sel = new Set(z.countries.filter((x) => status[x] !== 'no'));
        renderCov();
        if (z.countries.every((x) => status[x])) showCost();
      }));
    };

    // ---- Prix : mes règles de poids, ou automatique (Sendcloud) ----
    const tbody = el('tbody', {});
    const rowsBox = () => tbody.replaceChildren(...d.rows.map((r, k) => el('tr', {},
      el('td', {}, el('div', { class: 'ship-w' },
        el('input', { value: r.min_g ?? '', inputmode: 'numeric', placeholder: '0', 'aria-label': 'De (g)', oninput: (e) => { r.min_g = grams(e.target.value) || null; } }),
        el('span', { class: 'muted' }, 'à'),
        el('input', { value: r.max_g ?? '', inputmode: 'numeric', placeholder: '∞', 'aria-label': 'À (g)', oninput: (e) => { r.max_g = grams(e.target.value); } }),
        el('span', { class: 'muted' }, 'g'))),
      el('td', {}, el('span', { class: 'prefix' }, el('em', {}, '€'), el('input', { value: euros(r.price_cents), inputmode: 'decimal', placeholder: '0,00', 'aria-label': 'Prix', oninput: (e) => { r.price_cents = cents(e.target.value); } }))),
      el('td', { class: 'r' }, d.rows.length > 1 ? el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Supprimer cette règle', title: 'Supprimer cette règle', onclick: () => { d.rows.splice(k, 1); rowsBox(); } }, ic('x')) : ''))));
    rowsBox();
    const rulesBox = el('div', {},
      el('table', { class: 'tbl rules' }, tbody),
      el('button', { type: 'button', class: 'link', onclick: () => { const last = d.rows[d.rows.length - 1]; d.rows.push({ id: uid('r'), min_g: last?.max_g != null ? last.max_g + 1 : null, max_g: null, price_cents: null }); rowsBox(); } }, ic('plus'), 'Ajouter une règle de poids'));
    const minusIn = el('input', { value: euros(d.auto_minus_cents || null), inputmode: 'decimal', placeholder: '0,00', 'aria-label': 'Je prends à ma charge', oninput: () => showCost() });
    const roundIn = el('input', { type: 'checkbox', checked: !!d.auto_round, onchange: () => showCost() });
    const autoBox = el('div', { class: 'auto-box' },
      el('p', { class: 'muted' }, 'Le client paie le prix Sendcloud (TTC) de son pays et du poids de son colis.'),
      el('div', { class: 'auto-grid' },
        el('label', { class: 'fld' }, el('span', {}, 'Je prends à ma charge'), el('span', { class: 'prefix' }, el('em', {}, '€'), minusIn))),
      el('label', { class: 'check' }, roundIn, el('span', {}, 'Arrondir au 0,90 € au-dessus (ex. 4,61 € → 4,90 €)')));
    const modeName = `pm${d.id}`;
    const modeIn = (v, label) => el('label', { class: 'check' }, el('input', { type: 'radio', name: modeName, value: v, checked: (v === 'auto') === !!d.auto, onchange: () => { d.auto = v === 'auto'; showMode(); showCost(); } }), el('span', {}, label));
    const modeBox = d.carrier && api ? el('div', { class: 'seg-choice' }, modeIn('rules', 'Mes prix par poids'), modeIn('auto', 'Prix automatique (Sendcloud)')) : '';
    const showMode = () => { rulesBox.hidden = !!d.auto; autoBox.hidden = !d.auto; };
    showMode();

    // ---- Encadré : ce que coûte l'envoi chez Sendcloud ----
    const cost = el('aside', { class: 'cost' });
    let costTo = '';
    const showCost = () => {
      if (!d.carrier) { cost.hidden = true; return; }
      cost.hidden = false;
      const z = zoneNow();
      const list = z ? z.countries.filter((x) => REF.includes(x) && (sel.has(x) || !sel.size) && status[x] !== 'no') : [];
      if (!list.includes(costTo)) costTo = PREF.find((x) => list.includes(x)) || list[0] || '';
      const to = costTo;
      cost.replaceChildren(el('p', { class: 'cost-h' }, 'Ce que ça te coûte'), el('p', { class: 'muted cost-sub' }, 'Prix Sendcloud TTC'));
      if (!api) { cost.append(el('p', { class: 'muted' }, 'Sendcloud n\'est pas relié.')); return; }
      if (!to) { cost.append(el('p', { class: 'muted' }, 'Pas de grille pour cette zone.')); return; }
      if (list.length > 1) {
        cost.append(el('label', { class: 'cost-to' }, el('span', { class: 'muted' }, 'Vers'),
          el('select', { 'aria-label': 'Pays de destination', onchange: (e) => { costTo = e.target.value; showCost(); } },
            [...list].sort((a, b) => (names[a] || a).localeCompare(names[b] || b, 'fr')).map((x) => el('option', { value: x, selected: x === to }, names[x] || x)))));
      }
      const wait = el('p', { class: 'muted' }, 'Chargement…');
      cost.append(wait);
      grid(to).then((g) => {
        if (to !== costTo) return;
        if (!g.ok) { wait.replaceWith(el('p', { class: 'cost-err' }, g.message)); return; }
        const o = matchOffer(g.offers, d.carrier, d.pickup);
        if (!o) { wait.replaceWith(el('p', { class: 'cost-err' }, `${brand} ne livre pas ${d.pickup ? 'en point relais' : 'à domicile'} vers ${names[to] || g.dest} avec Sendcloud.`)); return; }
        const minus = cents(minusIn.value) || 0;
        wait.replaceWith(el('table', { class: 'cost-tbl' },
          d.auto ? el('thead', {}, el('tr', {}, el('th', {}, ''), el('th', { class: 'r' }, 'Te coûte'), el('th', { class: 'r' }, 'Client'))) : '',
          el('tbody', {}, g.weights.map((w, i) => el('tr', {}, el('td', {}, `jusqu'à ${kg(w)}`),
            el('td', { class: 'r' }, o.prices[i] ? el('b', {}, eur(o.prices[i].ttc)) : '—'),
            d.auto ? el('td', { class: 'r' }, o.prices[i] ? eur(autoPrice(o.prices[i].ttc, minus, roundIn.checked)) : '—') : '')))),
        el('p', { class: 'muted cost-foot' }, `Vers ${g.dest}${o.code !== d.carrier ? ` (${o.service})` : ''}.`));
        showAvg();
      });
    };
    // Moyenne pour un colis jusqu'à 250 g sur les pays cochés de la zone (devis déjà demandés pour les pays desservis)
    const showAvg = () => {
      cost.querySelector('.cost-avg')?.remove();
      const z = zoneNow();
      if (!z || !canCheck) return;
      const list = z.countries.filter((x) => REF.includes(x) && (sel.has(x) || !sel.size) && status[x] === 'yes');
      if (list.length < 2) return;
      const box = el('div', { class: 'cost-avg' });
      cost.append(box);
      Promise.all(list.map((x) => offersTo(x).then((j) => (j.ok ? matchOffer(j.offers, d.carrier, d.pickup)?.ttc : null)))).then((prices) => {
        if (!box.isConnected) return;
        const ok = prices.filter((x) => x);
        if (!ok.length) { box.remove(); return; }
        const avg = Math.round(ok.reduce((a, b) => a + b, 0) / ok.length);
        const min = Math.min(...ok); const max = Math.max(...ok);
        const minus = cents(minusIn.value) || 0;
        box.replaceChildren(
          el('p', { class: 'cost-h' }, `Moyenne sur ${ok.length} pays`),
          el('p', { class: 'muted cost-sub' }, 'Colis jusqu\'à 250 g'),
          el('table', { class: 'cost-tbl' }, el('tbody', {},
            el('tr', {}, el('td', {}, 'Te coûte en moyenne'), el('td', { class: 'r' }, el('b', {}, eur(avg)))),
            d.auto ? el('tr', {}, el('td', {}, 'Le client paie en moyenne'), el('td', { class: 'r' }, eur(Math.round(ok.map((x) => autoPrice(x, minus, roundIn.checked)).reduce((a, b) => a + b, 0) / ok.length)))) : '',
            el('tr', {}, el('td', {}, 'Du moins cher au plus cher'), el('td', { class: 'r' }, `${eur(min)} – ${eur(max)}`)))));
      });
    };
    zoneSel.addEventListener('change', () => {
      if (zoneSel.value === '__new') { editZone(null, (z) => { d.zone = z ? z.id : d.zone; fillZones(); autoPick = true; sel = new Set(); checkZone(); showCost(); }); return; }
      d.zone = zoneSel.value; autoPick = true; sel = new Set(); checkZone(); showCost();
    });

    const dlg = el('dialog', { class: 'dlg carrier-dlg' }, el('form', { method: 'dialog' },
      el('header', {}, el('h2', { class: 'dlg-brand' }, logo(cat.op, cat.brand), `${cat.brand} — ${cat.kind}`), el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Fermer', onclick: () => dlg.close() }, ic('x'))),
      el('div', { class: 'carrier-body' },
        el('div', {},
          el('label', { class: 'fld' }, el('span', {}, 'Nom vu par le client (anglais)'), nameIn),
          el('label', { class: 'fld' }, el('span', {}, 'Description (anglais)'), descIn),
          el('div', { class: 'fld' }, el('span', {}, 'Zone'), el('div', { class: 'zone-pick' }, zoneSel,
            el('button', { type: 'button', class: 'link', onclick: () => { const z = zoneNow(); if (z) editZone(z, () => { fillZones(); checkZone(); showCost(); }); } }, ic('edit'), 'Pays')), cov),
          el('div', { class: 'fld' }, el('span', {}, 'Prix pour le client'), modeBox, rulesBox, autoBox)),
        cost),
      el('footer', {},
        isNew ? '' : el('button', { type: 'button', class: 'btn link-danger', onclick: () => { if (confirm(`Supprimer « ${c.name} » ?`)) { carriers = carriers.filter((x) => x !== c); dlg.close(); save(); } } }, ic('trash'), 'Supprimer'),
        el('span', { class: 'grow' }),
        el('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Annuler'),
        el('button', { type: 'submit', class: 'btn primary', value: 'ok' }, 'Enregistrer'))));
    dlg.querySelector('form').addEventListener('submit', (e) => {
      d.name = nameIn.value.trim(); d.description = descIn.value.trim(); d.zone = zoneSel.value;
      const stop = (msg) => { e.preventDefault(); alert(msg); };
      const z = zoneNow();
      if (!d.name) return stop('Donne un nom à ce transporteur.');
      if (!z) return stop('Choisis une zone.');
      if (canCheck && z.countries.some((x) => !status[x])) return stop('Attends la fin de la vérification des pays.');
      const chosen = z.countries.filter((x) => sel.has(x) && status[x] !== 'no');
      if (!chosen.length) return stop('Coche au moins un pays que ce transporteur dessert.');
      // Tous les pays d'un tarif perso cochés = toute la zone (les pays ajoutés plus tard suivront)
      d.countries = !d.carrier && chosen.length === z.countries.length ? [] : chosen;
      if (d.auto) {
        const minus = cents(minusIn.value);
        if (Number.isNaN(minus)) return stop('Montant à ta charge illisible.');
        d.auto_minus_cents = minus || 0; d.auto_round = roundIn.checked;
        d.rows = [{ id: d.rows[0]?.id || uid('r'), min_g: null, max_g: null, price_cents: 0 }];
      } else if (d.rows.some((r) => r.price_cents == null || Number.isNaN(r.price_cents))) return stop('Mets un prix sur chaque règle (0 pour gratuit).');
      if (carriers.some((x) => x !== c && x.zone === d.zone && x.name.trim().toLowerCase() === d.name.toLowerCase())) return stop('Il y a déjà un transporteur avec ce nom dans cette zone.');
      if (isNew) carriers.push(d); else Object.assign(c, d);
      save();
    });
    dlg.addEventListener('close', () => dlg.remove());
    document.body.append(dlg);
    dlg.showModal();
    checkZone();
    showCost();
  }

  function editZone(z, done) {
    const taken = {};
    zones.forEach((o) => { if (o !== z) o.countries.forEach((c) => { taken[c] = o.name; }); });
    const sel = new Set(z ? z.countries : []);
    const nameIn = el('input', { value: z ? z.name : '', maxlength: 60, placeholder: 'ex. Europe' });
    const search = el('input', { type: 'search', placeholder: 'Rechercher un pays', 'aria-label': 'Rechercher un pays' });
    const count = el('span', { class: 'muted' });
    const upd = () => { count.textContent = `${sel.size} pays`; };
    const groups = regions.map((r) => {
      const boxes = [];
      const items = r.list.map(([code, n]) => {
        const box = el('input', { type: 'checkbox', 'data-code': code, checked: sel.has(code), disabled: !!taken[code], onchange: (e) => { if (e.target.checked) sel.add(code); else sel.delete(code); upd(); } });
        boxes.push(box);
        return el('label', { class: `check country${taken[code] ? ' off' : ''}`, 'data-name': n.toLowerCase(), title: taken[code] ? `Déjà dans « ${taken[code]} »` : null }, box, flag(code), el('span', {}, n));
      });
      const all = (on) => () => { boxes.forEach((b) => { if (b.disabled) return; b.checked = on; if (on) sel.add(b.dataset.code); else sel.delete(b.dataset.code); }); upd(); };
      return el('div', { class: 'cgroup' },
        el('div', { class: 'zone-tools' }, el('b', {}, r.name), el('button', { type: 'button', class: 'link', onclick: all(true) }, 'Tout cocher'), el('button', { type: 'button', class: 'link', onclick: all(false) }, 'Tout décocher')),
        el('div', { class: 'countries' }, items));
    });
    search.addEventListener('input', () => {
      const q = search.value.trim().toLowerCase();
      dlg.querySelectorAll('.country').forEach((l) => { l.hidden = q && !l.dataset.name.includes(q); });
      dlg.querySelectorAll('.cgroup').forEach((g) => { g.hidden = q && !g.querySelector('.country:not([hidden])'); });
    });
    let result = null;
    const dlg = el('dialog', { class: 'dlg ship-dlg' }, el('form', { method: 'dialog' },
      el('header', {}, el('h2', {}, z ? 'Pays de la zone' : 'Nouvelle zone'), el('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Fermer', onclick: () => dlg.close() }, ic('x'))),
      el('label', { class: 'fld' }, el('span', {}, 'Nom de la zone (pour toi seulement)'), nameIn),
      el('div', { class: 'ship-dlg-search' }, search, count),
      Object.keys(taken).length ? el('p', { class: 'hint' }, 'Les pays grisés sont déjà dans une autre zone.') : '',
      el('div', { class: 'ship-dlg-list' }, groups),
      el('footer', {}, el('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Annuler'), el('button', { type: 'submit', class: 'btn primary', value: 'ok' }, z ? 'Valider' : 'Créer la zone'))));
    dlg.querySelector('form').addEventListener('submit', (e) => {
      if (!nameIn.value.trim()) { e.preventDefault(); nameIn.focus(); return; }
      if (!sel.size) { e.preventDefault(); alert('Coche au moins un pays.'); return; }
      const list = regions.flatMap((r) => r.list.map(([c]) => c)).filter((c) => sel.has(c));
      if (z) { z.countries = list; z.name = nameIn.value.trim(); result = z; } else { result = { id: uid('z'), name: nameIn.value.trim(), countries: list, free_over_cents: null }; zones.push(result); }
      grids.clear();
    });
    dlg.addEventListener('close', () => { dlg.remove(); done(result); });
    document.body.append(dlg);
    upd();
    dlg.showModal();
    (z ? search : nameIn).focus();
  }

  render();
})();

// ---------- Fiche produit : part de TVA dans le prix (prix TTC), mise à jour pendant la frappe ----------
(() => {
  const box = document.querySelector('[data-vat]');
  const input = document.querySelector('[name=price]');
  if (!box || !input) return;
  const rate = Number(box.dataset.vat) || 20;
  const fmt = (c) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
  const update = () => {
    const n = Math.round(parseFloat(String(input.value).replace(/\s|€/g, '').replace(',', '.')) * 100);
    const ok = Number.isFinite(n) && n > 0;
    const tax = ok ? Math.round(n - n / (1 + rate / 100)) : 0;
    box.querySelector('[data-vat-tax]').textContent = ok ? fmt(tax) : '—';
    box.querySelector('[data-vat-ht]').textContent = ok ? fmt(n - tax) : '—';
  };
  input.addEventListener('input', update);
})();

// ---------- Stock rapide : filtre, boutons + / −, lignes modifiées, compteur, et mode scanette ----------
(() => {
  const form = document.querySelector('[data-stock-form]');
  if (!form) return;
  const rows = [...form.querySelectorAll('[data-stock-row]')];
  const byId = new Map(rows.map((r) => [r.dataset.id, r]));
  const search = document.querySelector('[data-stock-search]');
  const low = document.querySelector('[data-stock-low]');
  const count = form.querySelector('[data-stock-count]');
  const save = form.querySelector('[data-stock-save]');
  const threshold = Number(document.querySelector('[data-threshold]')?.dataset.threshold || 3);
  let dirty = false;
  const refresh = () => {
    let n = 0;
    rows.forEach((r) => {
      const i = r.querySelector('input[type=number]');
      const changed = i.value !== '' && Number(i.value) !== Number(i.dataset.orig);
      r.classList.toggle('changed', changed);
      if (changed) n++;
    });
    dirty = n > 0;
    count.textContent = n ? `${n} modification${n > 1 ? 's' : ''} non enregistrée${n > 1 ? 's' : ''}` : '';
    save.disabled = !n;
  };
  const filter = () => {
    const q = search.value.trim().toLowerCase();
    let shown = 0;
    rows.forEach((r) => {
      const ok = (!q || r.dataset.text.includes(q)) && (!low.checked || r.dataset.low === '1');
      r.hidden = !ok; if (ok) shown++;
    });
    const empty = form.querySelector('[data-stock-empty]');
    if (empty) empty.hidden = shown > 0;
  };
  form.addEventListener('input', refresh);
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const i = b.parentNode.querySelector('input[type=number]');
    i.value = Math.max(0, (parseInt(i.value, 10) || 0) + Number(b.dataset.step));
    refresh();
  });
  // Entrée = ligne suivante (pratique pour taper tout un inventaire au clavier)
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.target.type !== 'number') return;
    e.preventDefault();
    const inputs = rows.filter((r) => !r.hidden).map((r) => r.querySelector('input[type=number]'));
    const next = inputs[inputs.indexOf(e.target) + 1];
    if (next) { next.focus(); next.select(); } else save.focus();
  });
  search.addEventListener('input', filter);
  low.addEventListener('change', filter);
  form.addEventListener('submit', () => { dirty = false; });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // ----- Mode scanette : chaque scan change le stock tout de suite sur le serveur -----
  const panel = document.querySelector('[data-sk-panel]');
  const hero = document.querySelector('[data-sk-hero]');
  if (!panel) return;
  const input = panel.querySelector('[data-sk-input]');
  const feed = panel.querySelector('[data-sk-feed]');
  const sum = panel.querySelector('[data-sk-sum]');
  const status = panel.querySelector('[data-sk-status]');
  const nEl = panel.querySelector('[data-sk-n]');
  const sndBtn = panel.querySelector('[data-sk-sound]');
  const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  let on = false; let sign = 1; let per = 1; let scans = 0; let pieces = 0; const touched = new Set();
  let queue = Promise.resolve();

  // Mêmes sons que Postmark (Sound.ok / Sound.error de public/postmark/index.html) : à garder identiques
  let ac = null; let acOut = null;
  const soundOn = () => localStorage.getItem('loco_scan_sound') !== '0';
  const audio = () => {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    if (!ac || ac.state === 'closed') {
      try { ac = new C({ latencyHint: 'interactive' }); } catch { ac = new C(); }
      try {
        const lim = ac.createDynamicsCompressor();
        lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.05;
        lim.connect(ac.destination); acOut = lim;
      } catch { acOut = ac.destination; }
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  };
  ['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, () => { if (on) audio(); }, { capture: true, passive: true }));
  const tone = (c, freq, at, dur, type, gain) => {
    const t = c.currentTime + 0.01 + at; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(acOut || c.destination); o.start(t); o.stop(t + dur + 0.03);
  };
  const beep = (ok) => {
    if (!soundOn()) return;
    try {
      const c = audio(); if (!c) return;
      const notes = ok
        ? [[1760, 0, 0.07, 'triangle', 0.55], [2349, 0.05, 0.1, 'triangle', 0.55]] // scan validé : « blip » court et clair
        : [[440, 0, 0.22, 'triangle', 0.6], [330, 0.15, 0.3, 'triangle', 0.6]]; // deux notes descendantes, graves et rondes
      notes.forEach((n) => tone(c, ...n));
    } catch { /* pas de son, tant pis */ }
  };
  const paintSound = () => { sndBtn.innerHTML = svgIcon(soundOn() ? 'volume' : 'mute'); sndBtn.classList.toggle('off', !soundOn()); };
  sndBtn.addEventListener('click', () => { localStorage.setItem('loco_scan_sound', soundOn() ? '0' : '1'); paintSound(); input.focus(); });
  paintSound();

  const setStatus = (kind, title, text) => {
    status.className = `sk-status ${kind || ''}`;
    status.innerHTML = `<span class="sk-dot"></span><b>${esc(title)}</b><small>${esc(text)}</small>`;
  };
  const idle = () => setStatus('', 'Prêt à scanner', sign > 0 ? `Chaque scan ajoute ${per} pièce${per > 1 ? 's' : ''}` : `Chaque scan retire ${per} pièce${per > 1 ? 's' : ''}`);
  const summary = () => {
    sum.hidden = !scans;
    sum.textContent = `${scans} scan${scans > 1 ? 's' : ''} · ${touched.size} article${touched.size > 1 ? 's' : ''} différent${touched.size > 1 ? 's' : ''} · ${pieces >= 0 ? '+' : '−'}${Math.abs(pieces)} pièce${Math.abs(pieces) > 1 ? 's' : ''} au total`;
  };

  // Met la ligne du tableau à jour (valeur, valeur d'origine, badge) sans toucher aux modifications à la main
  const applyRow = (id, stock) => {
    const r = byId.get(String(id)); if (!r) return null;
    const i = r.querySelector('input[type=number]'); const o = r.querySelector('input[type=hidden]');
    const manual = Number(i.value) - Number(i.dataset.orig);
    i.dataset.orig = stock; o.value = stock; i.value = Math.max(0, stock + manual);
    const lowNow = stock <= threshold; r.dataset.low = lowNow ? 1 : 0;
    r.querySelector('[data-sk-badge]').innerHTML = stock <= 0 ? '<span class="badge b-red">Épuisé</span>' : lowNow ? '<span class="badge b-orange">Bas</span>' : '';
    r.classList.remove('scanned'); void r.offsetWidth; r.classList.add('scanned');
    refresh(); kpis();
    return r;
  };

  // Chiffres du haut, recalculés à chaque scan
  const kpis = () => {
    let total = 0; let lowN = 0; let out = 0;
    rows.forEach((r) => { const v = Number(r.querySelector('input[type=number]').dataset.orig); total += Math.max(0, v); if (v <= 0) out++; else if (v <= threshold) lowN++; });
    const set = (k, v) => { const el = document.querySelector(`[data-k="${k}"]`); if (el) el.textContent = v; };
    set('total', total); set('low', lowN); set('out', out);
    document.querySelector('[data-kw="low"]')?.classList.toggle('warn', lowN > 0);
    document.querySelector('[data-kw="out"]')?.classList.toggle('bad', out > 0);
  };
  const addItem = (html, cls) => {
    const li = document.createElement('li'); li.className = cls; li.innerHTML = html;
    feed.prepend(li);
    while (feed.children.length > 40) feed.lastChild.remove();
    return li;
  };

  const send = (body) => fetch('/admin/stock/scan', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) })
    .then(async (res) => ({ res, d: await res.json().catch(() => ({})) }));

  const scan = (code) => {
    code = code.trim(); if (!code) return;
    const delta = sign * per;
    queue = queue.then(async () => {
      try {
        const { res, d } = await send({ code, delta });
        if (d.unknown) {
          beep(false);
          setStatus('bad', 'Code inconnu', code);
          addItem(`<span class="sk-fi bad">${svgIcon('alert')}</span><div><b>Code inconnu</b><small>${esc(code)} · aucun article n'a ce code-barres ou cette référence</small></div>`, 'bad');
          return;
        }
        if (!res.ok) throw new Error(d.error || 'Erreur');
        beep(true);
        scans += 1; pieces += d.applied; touched.add(d.id); summary();
        const r = applyRow(d.id, d.stock);
        const img = r?.querySelector('.thumb')?.innerHTML || '<span class="noimg"></span>';
        const capped = d.applied !== delta;
        const label = `${esc(d.name)}${d.variant ? ` · ${esc(d.variant)}` : ''}`;
        setStatus('ok', `${d.applied >= 0 ? '+' : '−'}${Math.abs(d.applied)} · ${d.name}`, `${d.variant ? `${d.variant} · ` : ''}${d.stock} en stock`);
        const li = addItem(`<span class="sk-thumb">${img}</span>
          <div><b>${label}</b><small>${d.before} → <strong>${d.stock}</strong> en stock${capped ? ' · déjà à 0' : ''}</small></div>
          <span class="sk-delta ${d.applied < 0 ? 'neg' : ''}">${d.applied >= 0 ? '+' : '−'}${Math.abs(d.applied)}</span>
          <button type="button" class="iconbtn" title="Annuler ce scan" aria-label="Annuler ce scan">${svgIcon('undo')}</button>`, 'ok');
        li.querySelector('button').addEventListener('click', () => {
          if (!d.applied) { li.remove(); return; }
          li.classList.add('busy');
          queue = queue.then(async () => {
            const back = await send({ id: d.id, delta: -d.applied });
            if (!back.res.ok) { li.classList.remove('busy'); return; }
            applyRow(d.id, back.d.stock);
            scans -= 1; pieces -= d.applied; summary();
            li.classList.remove('busy'); li.classList.add('undone');
            li.querySelector('small').textContent = `Scan annulé · ${back.d.stock} en stock`;
            li.querySelector('button').remove();
          });
          input.focus();
        });
      } catch (err) {
        beep(false);
        setStatus('bad', 'Pas enregistré', err.message === 'Failed to fetch' ? 'Pas de connexion, rescanne cet article' : err.message);
        addItem(`<span class="sk-fi bad">${svgIcon('alert')}</span><div><b>Pas enregistré</b><small>${esc(code)} · rescanne-le</small></div>`, 'bad');
      }
    });
  };

  const start = () => {
    on = true; panel.hidden = false; hero.hidden = true; document.body.classList.add('sk-on');
    idle(); input.value = ''; input.focus();
    panel.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  const stop = () => { on = false; panel.hidden = true; hero.hidden = false; document.body.classList.remove('sk-on'); };
  document.querySelector('[data-sk-start]').addEventListener('click', start);
  panel.querySelector('[data-sk-stop]').addEventListener('click', stop);
  panel.querySelector('[data-sk-form]').addEventListener('submit', (e) => { e.preventDefault(); const v = input.value; input.value = ''; scan(v); input.focus(); });
  panel.querySelectorAll('[data-sk-mode]').forEach((b) => b.addEventListener('click', () => {
    sign = Number(b.dataset.skMode);
    panel.querySelectorAll('[data-sk-mode]').forEach((x) => x.classList.toggle('on', x === b));
    panel.classList.toggle('minus', sign < 0); idle(); input.focus();
  }));
  panel.querySelectorAll('[data-sk-qty]').forEach((b) => b.addEventListener('click', () => {
    per = Math.max(1, Math.min(99, per + Number(b.dataset.skQty))); nEl.textContent = per; idle(); input.focus();
  }));
  // La scanette « tape » au clavier : si le curseur est ailleurs, on renvoie ce qu'elle écrit dans le champ de scan
  document.addEventListener('keydown', (e) => {
    if (!on || e.target === input || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') { stop(); return; }
    if (e.key.length === 1) { e.preventDefault(); input.focus(); input.value += e.key; }
    else if (e.key === 'Enter' && input.value) { e.preventDefault(); input.focus(); panel.querySelector('[data-sk-form]').requestSubmit(); }
  }, true);
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') stop(); });
  if (new URLSearchParams(location.search).has('scan')) start();
})();

// ---------- Commande manuelle : recherche d'articles, lignes, totaux, client existant ----------
(() => {
  const form = document.querySelector('[data-manual-order]');
  if (!form) return;
  const $ = (s) => form.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const eur = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  const toCents = (v) => { const n = Math.round(parseFloat(String(v || '').replace(/\s|€/g, '').replace(',', '.')) * 100); return Number.isFinite(n) && n > 0 ? n : 0; };
  const fmtInput = (c) => (c / 100).toFixed(2).replace('.', ',');
  const img = (k) => (k ? `/media/${k.split('/').map(encodeURIComponent).join('/')}` : '');
  const errBox = document.querySelector('[data-mo-error]');
  const search = $('[data-mo-search]');
  const results = $('[data-mo-results]');
  const table = $('[data-mo-lines]');
  const tbody = table.querySelector('tbody');
  let variants = []; let customers = []; const lines = []; let hl = -1;

  fetch('/admin/orders/new/data', { headers: { accept: 'application/json' } }).then((r) => r.json()).then((d) => {
    variants = d.variants.map((v) => ({ ...v, label: [v.size, v.color].filter(Boolean).join(' / '), text: `${v.name} ${v.size} ${v.color} ${v.sku}`.toLowerCase() }));
    customers = d.customers;
    const list = $('[data-mo-customer-list]');
    list.innerHTML = customers.map((c, i) => `<option value="${esc(`${c.first_name} ${c.last_name} — ${c.email}`)}" data-i="${i}"></option>`).join('');
  }).catch(() => showError('Impossible de charger les produits. Recharge la page.'));

  function showError(msg) {
    errBox.textContent = msg; errBox.hidden = !msg;
    if (msg) errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ----- Recherche d'un article -----
  function showResults() {
    const q = search.value.trim().toLowerCase();
    if (!q) { results.hidden = true; return; }
    const words = q.split(/\s+/);
    const found = variants.filter((v) => words.every((w) => v.text.includes(w))).slice(0, 8);
    hl = found.length ? 0 : -1;
    results.innerHTML = found.length ? found.map((v, i) => `<li data-v="${v.id}" class="${i === 0 ? 'hl' : ''}">
      ${v.image_key ? `<img src="${img(v.image_key)}" alt="" width="36" height="36">` : '<span class="noimg"></span>'}
      <span class="mo-r-name"><b>${esc(v.name)}</b>${v.label ? `<small>${esc(v.label)}</small>` : ''}</span>
      <span class="mo-r-stock ${v.stock <= 0 ? 'neg' : ''}">${v.stock <= 0 ? 'Épuisé' : `${v.stock} en stock`}</span>
      <span class="mo-r-price">${eur(v.price)}</span></li>`).join('') : '<li class="none">Aucun produit trouvé.</li>';
    results.hidden = false;
  }
  function pick(id) {
    const v = variants.find((x) => x.id === Number(id));
    if (!v) return;
    const line = lines.find((l) => l.v === v.id);
    if (line) line.q = Math.min(999, line.q + 1); else lines.push({ v: v.id, q: 1, p: v.price });
    search.value = ''; results.hidden = true;
    render();
    search.focus();
  }
  search.addEventListener('input', showResults);
  search.addEventListener('focus', showResults);
  search.addEventListener('keydown', (e) => {
    const items = [...results.querySelectorAll('li[data-v]')];
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!items.length) return;
      hl = (hl + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
      items.forEach((li, i) => li.classList.toggle('hl', i === hl));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (items[hl]) pick(items[hl].dataset.v);
    } else if (e.key === 'Escape') results.hidden = true;
  });
  results.addEventListener('mousedown', (e) => { const li = e.target.closest('li[data-v]'); if (li) { e.preventDefault(); pick(li.dataset.v); } });
  document.addEventListener('click', (e) => { if (!e.target.closest('.mo-pick')) results.hidden = true; });

  // ----- Lignes de la commande -----
  function render() {
    table.hidden = !lines.length;
    $('[data-mo-empty]').hidden = lines.length > 0;
    tbody.innerHTML = lines.map((l, i) => {
      const v = variants.find((x) => x.id === l.v);
      const over = l.q > v.stock;
      return `<tr data-i="${i}">
        <td class="thumb">${v.image_key ? `<img src="${img(v.image_key)}" alt="" width="40" height="40">` : '<span class="noimg"></span>'}</td>
        <td><b>${esc(v.name)}</b>${v.label ? `<br><small class="muted">${esc(v.label)}</small>` : ''}
          <br><small class="${over ? 'neg' : 'muted'}">${over ? `Stock insuffisant : il en reste ${Math.max(0, v.stock)}` : `${v.stock} en stock`}</small></td>
        <td class="r"><input type="number" class="num" min="1" max="999" value="${l.q}" data-q aria-label="Quantité"></td>
        <td class="r"><input class="num mo-price" inputmode="decimal" value="${fmtInput(l.p)}" data-p aria-label="Prix unitaire en euros"> €</td>
        <td class="r"><b data-lt>${eur(l.p * l.q)}</b></td>
        <td class="r"><button type="button" class="iconbtn del" data-del aria-label="Retirer" title="Retirer">${svgIcon('trash')}</button></td>
      </tr>`;
    }).join('');
    totals();
  }
  tbody.addEventListener('input', (e) => {
    const tr = e.target.closest('tr'); const l = lines[Number(tr.dataset.i)];
    if (e.target.matches('[data-q]')) l.q = Math.max(1, Math.min(999, parseInt(e.target.value, 10) || 1));
    if (e.target.matches('[data-p]')) l.p = toCents(e.target.value);
    tr.querySelector('[data-lt]').textContent = eur(l.p * l.q);
    totals();
  });
  tbody.addEventListener('change', (e) => { if (e.target.matches('[data-q], [data-p]')) render(); });
  tbody.addEventListener('click', (e) => {
    if (!e.target.closest('[data-del]')) return;
    lines.splice(Number(e.target.closest('tr').dataset.i), 1);
    render();
  });

  // ----- Livraison : colis ou main propre -----
  const hand = () => form.querySelector('[name=delivery]:checked').value === 'hand';
  function deliveryUi() {
    $('[data-mo-ship]').hidden = hand();
    $('[data-mo-hand]').hidden = !hand();
    $('[data-mo-address]').hidden = hand();
    totals();
  }
  form.querySelectorAll('[name=delivery]').forEach((r) => r.addEventListener('change', deliveryUi));
  form.querySelectorAll('[data-mo-money]').forEach((i) => i.addEventListener('input', totals));

  function totals() {
    const sub = lines.reduce((s, l) => s + l.p * l.q, 0);
    const disc = Math.min(sub, toCents(form.discount.value));
    const ship = hand() ? 0 : toCents(form.shipping.value);
    $('[data-mo-subtotal]').textContent = eur(sub);
    $('[data-mo-discount]').textContent = disc ? `−${eur(disc)}` : '—';
    $('[data-mo-shipping]').textContent = hand() ? 'Main propre' : ship ? eur(ship) : 'Gratuite';
    $('[data-mo-total]').textContent = eur(sub - disc + ship);
  }

  // ----- Client existant : remplit les champs -----
  $('[data-mo-customer]').addEventListener('input', (e) => {
    const opt = [...$('[data-mo-customer-list]').options].find((o) => o.value === e.target.value);
    if (!opt) return;
    const c = customers[Number(opt.dataset.i)];
    for (const k of ['first_name', 'last_name', 'email', 'phone', 'address1', 'address2', 'postal_code', 'city']) form[k].value = c[k] || '';
    if (c.country) form.country.value = c.country;
  });

  // ----- Envoi -----
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); e.stopPropagation();
    const btn = $('[data-mo-submit]');
    if (btn.disabled) return;
    if (!lines.length) return showError('Ajoute au moins un article.');
    const data = Object.fromEntries(new FormData(form));
    data.items = lines.map((l) => ({ v: l.v, q: l.q, p: l.p }));
    data.test = Boolean(form.test?.checked);
    btn.disabled = true; btn.classList.add('busy');
    try {
      const r = await fetch('/admin/orders/new', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.url) { location.href = d.url; return; }
      showError(d.error || "La commande n'a pas pu être créée. Réessaie.");
    } catch { showError('Connexion perdue. Vérifie Internet et réessaie.'); }
    btn.disabled = false; btn.classList.remove('busy');
  }, true);
  deliveryUi();
  render();
})();

// ---------- Téléphone : menu « Plus » (panneau qui monte du bas) ----------
(() => {
  const side = document.querySelector('[data-side]');
  const shade = document.querySelector('.side-shade');
  const btn = document.querySelector('[data-side-open]');
  if (!side || !btn) return;
  const set = (open) => {
    if (open) shade.hidden = false;
    requestAnimationFrame(() => document.body.classList.toggle('side-open', open));
    btn.setAttribute('aria-expanded', String(open));
    if (!open) setTimeout(() => { if (!document.body.classList.contains('side-open')) shade.hidden = true; }, 300);
  };
  btn.addEventListener('click', () => set(!document.body.classList.contains('side-open')));
  document.querySelectorAll('[data-side-close]').forEach((el) => el.addEventListener('click', () => set(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  // Glisser le panneau vers le bas pour le fermer
  let y0 = null;
  side.addEventListener('touchstart', (e) => { y0 = side.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  side.addEventListener('touchend', (e) => { if (y0 !== null && e.changedTouches[0].clientY - y0 > 70) set(false); y0 = null; }, { passive: true });
})();

// ---------- Notifications : modèle d'e-mail (aperçu en direct, étiquettes d'informations, e-mail de test) ----------
(() => {
  const form = document.querySelector('[data-notif-edit]');
  if (!form) return;
  const key = form.dataset.notifEdit;
  const frame = form.querySelector('[data-pv]');
  const subj = form.querySelector('[data-pv-subject]');
  const body = form.querySelector('[data-rte="body"]');
  const draft = () => ({
    subject: form.subject.value, heading: form.heading.value, body: body.innerHTML,
    button_label: form.button_label ? form.button_label.value : '',
  });
  let timer = null; let seq = 0;
  async function preview() {
    const n = ++seq;
    try {
      const r = await fetch('/admin/notifications/preview', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, ...draft() }) });
      const d = await r.json();
      if (n !== seq || !r.ok) return;
      subj.textContent = d.subject;
      const y = frame.contentWindow?.scrollY || 0;
      frame.srcdoc = d.html;
      frame.onload = () => { try { frame.contentWindow.scrollTo(0, y); frame.style.height = `${frame.contentDocument.documentElement.scrollHeight}px`; } catch { /* ignoré */ } };
    } catch { /* réseau : prochain essai à la frappe suivante */ }
  }
  const soon = () => { clearTimeout(timer); timer = setTimeout(preview, 350); };
  form.addEventListener('input', soon);
  preview();

  // Ordinateur / téléphone
  form.querySelectorAll('[data-pv-size]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    form.querySelectorAll('[data-pv-size]').forEach((x) => x.classList.toggle('on', x === a));
    form.querySelector('.notif-frame').classList.toggle('is-mobile', a.dataset.pvSize === 'mobile');
    setTimeout(() => { try { frame.style.height = `${frame.contentDocument.documentElement.scrollHeight}px`; } catch { /* ignoré */ } }, 50);
  }));

  // Étiquettes : insèrent {{code}} dans le dernier champ utilisé (objet, titre ou texte)
  let last = body; let range = null;
  form.querySelectorAll('[data-nf]').forEach((el) => el.addEventListener('focus', () => { last = el; }));
  document.addEventListener('selectionchange', () => {
    const sel = getSelection();
    if (sel.rangeCount && body.contains(sel.anchorNode)) range = sel.getRangeAt(0).cloneRange();
  });
  form.querySelectorAll('[data-var]').forEach((b) => b.addEventListener('mousedown', (e) => e.preventDefault()));
  form.querySelectorAll('[data-var]').forEach((b) => b.addEventListener('click', () => {
    const token = `{{${b.dataset.var}}}`;
    if (last === body) {
      body.focus();
      const sel = getSelection();
      if (range) { sel.removeAllRanges(); sel.addRange(range); } else { sel.selectAllChildren(body); sel.collapseToEnd(); }
      document.execCommand('insertText', false, token);
    } else {
      const i = last.selectionStart ?? last.value.length; const j = last.selectionEnd ?? i;
      last.value = last.value.slice(0, i) + token + last.value.slice(j);
      last.focus(); last.setSelectionRange(i + token.length, i + token.length);
    }
    soon();
  }));

  // E-mail de test
  const to = form.querySelector('[data-test-to]');
  const send = form.querySelector('[data-test-send]');
  const msg = form.querySelector('[data-test-msg]');
  send.addEventListener('click', async () => {
    send.disabled = true; send.classList.add('busy');
    try {
      const r = await fetch(`/admin/notifications/${key}/test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ to: to.value, ...draft() }) });
      const d = await r.json();
      msg.textContent = d.message || d.error || 'Réponse inattendue.';
      msg.className = `hint ${d.status === 'sent' ? 'ok-text' : r.ok ? '' : 'neg'}`;
    } catch { msg.textContent = 'Connexion perdue, réessaie.'; msg.className = 'hint neg'; }
    send.disabled = false; send.classList.remove('busy');
  });
})();

// ---------- Refus d'un retour : motif obligatoire, phrase envoyée au client affichée ----------
document.querySelectorAll('form[data-reject]').forEach((f) => {
  const sel = f.querySelector('[data-reason]');
  const en = f.querySelector('[data-reason-en]');
  const note = f.querySelector('[data-note]');
  const submit = f.querySelector('[data-submit]');
  const check = () => {
    const o = sel.selectedOptions[0];
    const txt = o?.dataset.en || '';
    en.hidden = !txt;
    en.textContent = txt ? `Phrase envoyée au client : « ${txt} »` : '';
    note.required = sel.value === 'other';
    note.placeholder = sel.value === 'other' ? 'Explique au client pourquoi (obligatoire pour « Autre »)…' : 'Ex. : The necklace shows marks of wear on the clasp, visible at 0:12 in your video.';
    submit.disabled = !sel.value || (sel.value === 'other' && !note.value.trim());
  };
  sel.addEventListener('change', check);
  note.addEventListener('input', check);
  check();
});


// ---------- Postmark → Codes-barres : tout cocher, cacher les produits masqués ----------
(() => {
  const f = document.querySelector('[data-bc]');
  if (!f) return;
  const rows = () => [...f.querySelectorAll('[data-bc-row]')].filter((r) => !r.hidden);
  const boxes = () => rows().map((r) => r.querySelector('input[type=checkbox]')).filter((b) => b && !b.disabled);
  const all = f.querySelector('[data-bc-all]');
  const sync = () => { const b = boxes(); all.checked = b.length > 0 && b.every((x) => x.checked); };
  all.addEventListener('change', () => { boxes().forEach((b) => { b.checked = all.checked; }); });
  f.querySelector('[data-bc-hide]').addEventListener('change', (e) => {
    f.querySelectorAll('[data-bc-row]').forEach((r) => {
      r.hidden = e.target.checked && r.dataset.hidden === '1';
      if (r.hidden) { const b = r.querySelector('input[type=checkbox]'); if (b) b.checked = false; }
    });
    sync();
  });
  f.addEventListener('change', (e) => { if (e.target.name === 'id') sync(); });
  // Le formulaire s'ouvre dans un nouvel onglet : on le rend de nouveau utilisable juste après (anti double clic global)
  const reset = () => setTimeout(() => { delete f.dataset.sent; f.querySelectorAll('.busy').forEach((x) => x.classList.remove('busy')); }, 500);
  f.addEventListener('submit', (e) => {
    reset();
    if (!f.querySelector('input[name=id]:checked')) { e.preventDefault(); alert('Coche au moins un article à imprimer.'); return; }
    // Seuls les exemplaires des articles cochés partent à l'impression
    f.querySelectorAll('[data-bc-row]').forEach((r) => { const b = r.querySelector('input[name=id]'); const q = r.querySelector('.pm-qty'); if (q) q.disabled = !b?.checked; });
    setTimeout(() => { f.querySelectorAll('[data-bc-row]').forEach((r) => { const b = r.querySelector('input[name=id]'); const q = r.querySelector('.pm-qty'); if (q && b && !b.disabled) q.disabled = false; }); }, 500);
  });
  sync();
})();

// ---------- Son de caisse (synthétisé ici, aucun fichier) ----------
const Sound = (() => {
  let ctx = null;
  const get = () => {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = ctx || new C();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  };
  // Le navigateur n'autorise le son qu'après un premier geste : on prépare le son au premier clic
  const unlock = () => { get(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
  addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  const enabled = () => localStorage.getItem('loco_sound') !== '0';
  function cash() {
    const c = get(); if (!c) return;
    const t0 = c.currentTime + 0.03;
    const out = c.createGain(); out.gain.value = 0.5; out.connect(c.destination);
    // deux tintements métalliques (« ding-ding »)
    const bell = (t, f, vol) => [[1, 1, 0.9], [2.76, 0.35, 0.45], [5.4, 0.15, 0.22]].forEach(([m, v, d]) => {
      const o = c.createOscillator(); const g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * m;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.05);
    });
    bell(t0, 1567.98, 0.55); bell(t0 + 0.12, 2093, 0.5);
    // petites pièces qui tombent
    const len = Math.floor(c.sampleRate * 0.5);
    const buf = c.createBuffer(1, len, c.sampleRate); const d = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) { const x = i / len; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - x, 2.5) * (0.5 + 0.5 * Math.sin(x * 90)); }
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 5200; bp.Q.value = 1.4;
    const ng = c.createGain(); ng.gain.value = 0.22;
    src.connect(bp); bp.connect(ng); ng.connect(out); src.start(t0 + 0.2);
  }
  return { cash, enabled, play: () => { if (enabled()) cash(); } };
})();
document.querySelectorAll('[data-sound-toggle]').forEach((cb) => {
  cb.checked = Sound.enabled();
  cb.addEventListener('change', () => localStorage.setItem('loco_sound', cb.checked ? '1' : '0'));
});
document.querySelectorAll('[data-sound-test]').forEach((b) => b.addEventListener('click', () => Sound.cash()));

// ---------- Petit message en bas d'écran (sans recharger la page) ----------
function toast(text, href) {
  const el = document.createElement(href ? 'a' : 'div');
  el.className = 'flash ok toast-live'; el.setAttribute('role', 'status');
  if (href) el.href = href;
  el.innerHTML = `${svgIcon('orders')}<span></span>`;
  el.querySelector('span').textContent = text;
  document.body.append(el);
  setTimeout(() => el.classList.add('hide'), 6000);
  setTimeout(() => el.remove(), 7000);
}

// ---------- Cloche : alertes, rafraîchies toutes les 30 s ----------
(() => {
  const root = document.querySelector('[data-bell]');
  if (!root) return;
  const btn = root.querySelector('[data-bell-btn]');
  const pop = root.querySelector('[data-bell-pop]');
  const n = root.querySelector('[data-bell-n]');
  const list = root.querySelector('[data-bell-list]');
  const LAST = 'loco_last_order';
  // « Vu » : ouvrir la cloche efface la pastille, sauf pour l'urgent (sécurité, problème) qui reste tant que ce n'est pas réglé.
  // On garde, par type d'alerte, le nombre déjà vu : s'il augmente (une commande de plus), l'alerte redevient nouvelle.
  const SEEN = 'loco_bell_seen';
  const readSeen = () => { try { return JSON.parse(localStorage.getItem(SEEN)) || {}; } catch { return {}; } };
  let items = [];
  const lit = new Set(); // points « nouveau » affichés pendant que la cloche est ouverte
  const isNew = (it, seen) => it.urgent || !it.key || (it.n || 1) > (seen[it.key] || 0);
  const badge = (marks = true) => {
    const seen = readSeen();
    const fresh = items.filter((it) => isNew(it, seen));
    n.hidden = !fresh.length; n.textContent = fresh.length > 9 ? '9+' : fresh.length;
    if (pop.hidden) lit.clear();
    for (const it of fresh) lit.add(it.key);
    if (marks) list.querySelectorAll('[data-k]').forEach((a) => a.classList.toggle('is-new', lit.has(a.dataset.k)));
  };
  const markSeen = () => {
    const seen = {};
    for (const it of items) if (it.key && !it.urgent) seen[it.key] = it.n || 1;
    localStorage.setItem(SEEN, JSON.stringify(seen));
    badge(false); // les points « nouveau » restent visibles tant que la cloche est ouverte
  };
  const render = (d) => {
    items = d.items || [];
    // Une alerte qui a disparu est oubliée : si elle revient, elle comptera de nouveau
    const seen = readSeen(); let changed = false;
    for (const k of Object.keys(seen)) {
      const it = items.find((x) => x.key === k);
      if (!it) { delete seen[k]; changed = true; } else if ((it.n || 1) < seen[k]) { seen[k] = it.n || 1; changed = true; }
    }
    if (changed) localStorage.setItem(SEEN, JSON.stringify(seen));
    list.innerHTML = '';
    if (!items.length) list.innerHTML = `<li class="bell-empty">${svgIcon('check')}Rien à signaler.</li>`;
    for (const it of items) {
      const li = document.createElement('li');
      li.innerHTML = `<a class="bell-it ${it.level || ''}${it.urgent ? ' urgent' : ''}" href="${it.url}">${svgIcon(it.icon)}<span></span>${svgIcon('right')}</a>`;
      if (it.key) li.firstChild.dataset.k = it.key;
      li.querySelector('span').textContent = it.text;
      list.append(li);
    }
    badge();
    if (!pop.hidden) setTimeout(markSeen, 1500); // cloche ouverte : ce qui vient d'arriver est vu
  };
  window.addEventListener('storage', (e) => { if (e.key === SEEN) badge(); }); // autres onglets
  // Un appareil demande l'accès : petit encart en bas à droite, avec Autoriser / Refuser
  const ask = document.createElement('div');
  ask.className = 'dev-toast'; ask.hidden = true;
  document.body.append(ask);
  const dismissed = new Set();
  function deviceAsk(list) {
    if (location.pathname.startsWith('/admin/team/devices')) { ask.hidden = true; return; }
    const d = list.find((x) => !dismissed.has(x.id));
    if (!d) { ask.hidden = true; return; }
    if (ask.dataset.id === String(d.id) && !ask.hidden) return;
    ask.dataset.id = d.id;
    ask.innerHTML = `<div class="dev-toast-in">${svgIcon('desktop')}<div><b>Un appareil demande l'accès</b><span data-l></span><span>Code affiché : <b class="mono" data-c></b></span><small>Vérifie que c'est le même code sur l'appareil.</small></div><button type="button" class="dev-x" aria-label="Plus tard">${svgIcon('x')}</button></div>
      <div class="dev-acts"><form method="post" action="/admin/team/devices/${d.id}/refuse"><button type="submit" class="dev-no">Refuser</button></form><form method="post" action="/admin/team/devices/${d.id}/approve"><button type="submit" class="dev-ok">Autoriser</button></form></div>`;
    ask.querySelector('[data-l]').textContent = `${d.label}${d.place ? ` · ${d.place}` : ''}`;
    ask.querySelector('[data-c]').textContent = `${d.code.slice(0, 2)} · ${d.code.slice(2)}`;
    ask.querySelector('.dev-x').onclick = () => { dismissed.add(d.id); ask.hidden = true; };
    ask.hidden = false;
  }
  let busy = false;
  async function poll() {
    if (busy) return; busy = true;
    try {
      const r = await fetch('/admin/alerts', { headers: { accept: 'application/json' }, cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      render(d);
      deviceAsk(d.devices || []);
      // Nouvelle commande depuis la dernière fois : son de caisse + petit message (une seule fois, même avec plusieurs onglets)
      if (d.last) {
        const seen = Number(localStorage.getItem(LAST) || 0);
        if (!seen) localStorage.setItem(LAST, d.last.id);
        else if (d.last.id > seen) {
          localStorage.setItem(LAST, d.last.id);
          Sound.play();
          toast(`Nouvelle commande ${d.last.number} · ${d.last.total} · ${d.last.name}`, `/admin/orders/${d.last.id}`);
        }
      }
    } catch { /* hors ligne : on réessaiera */ } finally { busy = false; }
  }
  poll();
  setInterval(() => { if (!document.hidden) poll(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) poll(); });
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.type === 'loco-push') poll(); });
  const close = () => { if (!pop.hidden) markSeen(); pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!pop.hidden) { close(); return; }
    badge(); pop.hidden = false; btn.setAttribute('aria-expanded', 'true');
    markSeen(); poll();
  });
  list.addEventListener('click', (e) => { if (e.target.closest('a')) markSeen(); });
  document.addEventListener('click', (e) => { if (!pop.hidden && !root.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  // Proposer d'activer les notifications si cet appareil ne les reçoit pas encore
  (async () => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    const reg = await navigator.serviceWorker.getRegistration('/admin');
    const sub = await reg?.pushManager.getSubscription();
    root.querySelector('[data-bell-push]').hidden = Boolean(sub);
  })().catch(() => {});
})();

// ---------- Notifications sur cet appareil ----------
(() => {
  const box = document.querySelector('[data-push]');
  if (!box) return;
  const state = box.querySelector('[data-push-state]');
  const key = box.dataset.key;
  const toBytes = (b64) => { const s = b64.replace(/-/g, '+').replace(/_/g, '/'); const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4)); return Uint8Array.from(bin, (ch) => ch.charCodeAt(0)); };
  const say = (html) => { state.innerHTML = html; };
  const isIos = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  // Attendre que le petit programme de notifications soit actif (Safari refuse de s'abonner avant)
  const activeReg = async () => {
    const reg = await navigator.serviceWorker.register('/admin-assets/sw.js', { scope: '/admin' });
    if (reg.active) return reg;
    const w = reg.installing || reg.waiting;
    if (w) await new Promise((ok) => { const t = setTimeout(ok, 8000); w.addEventListener('statechange', () => { if (w.state === 'activated') { clearTimeout(t); ok(); } }); });
    return reg.active ? reg : navigator.serviceWorker.ready;
  };
  let created = false;
  // Enregistre l'appareil dans la boutique (sans risque de doublon) ; renvoie un message d'erreur ou ''
  const save = async (sub) => {
    try {
      const r = await fetch('/admin/push/subscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(sub.toJSON()) });
      const j = await r.json().catch(() => ({}));
      if (r.ok && j.ok) { created = Boolean(j.created); return ''; }
      return j.error || `erreur ${r.status}`;
    } catch { return 'pas de connexion'; }
  };
  const testBtn = `<form method="post" action="/admin/push/test" class="push-test"><button class="btn" type="submit">${svgIcon('notifications')}Envoyer une notification de test</button></form>`;
  async function show() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
      say(isIos && !standalone
        ? `<p class="push-warn">${svgIcon('info')}Sur iPhone, ouvre d'abord l'admin <b>depuis l'icône LOCO Admin de ton écran d'accueil</b> (voir l'aide ci-dessous), puis reviens ici.</p>`
        : `<p class="push-warn">${svgIcon('info')}Ce navigateur ne sait pas recevoir de notifications.</p>`);
      return;
    }
    const reg = await activeReg();
    if (Notification.permission === 'denied') {
      say(`<p class="push-warn">${svgIcon('alert')}Les notifications sont bloquées pour l'admin sur cet appareil. Autorise-les dans les réglages du navigateur (ou de l'iPhone : Réglages → Notifications → LOCO Admin).</p>`);
      return;
    }
    const sub = await reg.pushManager.getSubscription();
    let warn = '';
    // Abonné côté appareil : on vérifie que la boutique le connaît bien (sinon on le renvoie)
    if (sub && Notification.permission === 'granted') {
      const err = await save(sub);
      if (!err) {
        say(`<p class="push-on">${svgIcon('check')}<b>Activées sur cet appareil.</b></p><div class="push-acts">${testBtn}<button class="btn small" type="button" data-push-off>Désactiver sur cet appareil</button></div>`);
        state.querySelector('[data-push-off]').onclick = async () => {
          await fetch('/admin/push/unsubscribe', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
          await sub.unsubscribe(); location.reload();
        };
        if (created) location.reload(); // l'appareil vient d'être (ré)ajouté : la liste en dessous n'était pas à jour
        return;
      }
      warn = `<p class="push-warn">${svgIcon('alert')}Cet appareil n'a pas pu être enregistré (${err.replace(/[<>&]/g, '')}). Touche « Activer » pour réessayer.</p>`;
    }
    say(`${warn}<button class="btn primary" type="button" data-push-on>${svgIcon('notifications')}Activer les notifications</button>`);
    state.querySelector('[data-push-on]').onclick = async (e) => {
      const b = e.currentTarget; b.classList.add('busy'); b.disabled = true;
      let step = 'autorisation';
      try {
        if (await Notification.requestPermission() !== 'granted') { show(); return; }
        step = 'abonnement';
        const r2 = await activeReg();
        const s2 = (await r2.pushManager.getSubscription()) || await r2.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) });
        step = 'enregistrement';
        const err = await save(s2);
        if (err) throw new Error(err);
        location.href = '/admin/notifications/devices?okt=' + encodeURIComponent('Notifications activées sur cet appareil. Touche « Envoyer une notification de test » pour vérifier.');
      } catch (err) {
        b.classList.remove('busy'); b.disabled = false;
        say(`<p class="push-warn">${svgIcon('alert')}L'activation n'a pas marché (étape : ${step}${err?.message ? ` — ${String(err.message).slice(0, 120).replace(/[<>&]/g, '')}` : ''}). Ferme complètement l'app LOCO Admin, rouvre-la et réessaie.</p>`);
      }
    };
  }
  show().catch(() => say(`<p class="push-warn">${svgIcon('alert')}Impossible de vérifier cet appareil.</p>`));
})();
// Le petit programme de notifications reste à jour sur les appareils déjà inscrits
if ('serviceWorker' in navigator) navigator.serviceWorker.getRegistration('/admin').then((r) => r?.update()).catch(() => {});

// ---------- Recherche partout (Cmd + K) ----------
(() => {
  const dlg = document.createElement('dialog');
  dlg.className = 'cmdk';
  dlg.innerHTML = `<div class="cmdk-in"><div class="cmdk-q">${svgIcon('search')}<input type="search" placeholder="Commande, client, produit, réglage…" aria-label="Rechercher" autocomplete="off" spellcheck="false"><kbd>Échap</kbd></div>
    <div class="cmdk-res" role="listbox"></div><p class="cmdk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> choisir</span><span><kbd>Entrée</kbd> ouvrir</span></p></div>`;
  document.body.append(dlg);
  const input = dlg.querySelector('input');
  const res = dlg.querySelector('.cmdk-res');
  let items = []; let sel = 0; let timer; let seq = 0;
  const hint = () => { res.innerHTML = '<p class="cmdk-hint">Tape un numéro de commande (ex. 112), un nom, un e-mail, un produit, une référence ou un réglage (ex. TVA, mot de passe).</p>'; items = []; };
  const mark = () => items.forEach((a, i) => a.classList.toggle('on', i === sel));
  function draw(groups) {
    res.innerHTML = '';
    if (!groups.length) { res.innerHTML = '<p class="cmdk-hint">Aucun résultat.</p>'; items = []; return; }
    for (const g of groups) {
      const h = document.createElement('p'); h.className = 'cmdk-g'; h.textContent = g.title; res.append(h);
      for (const it of g.items) {
        const a = document.createElement('a'); a.href = it.url; a.className = 'cmdk-it'; a.setAttribute('role', 'option');
        a.innerHTML = `${svgIcon(it.icon)}<span><b></b><small></small></span>`;
        a.querySelector('b').textContent = it.label; a.querySelector('small').textContent = it.sub || '';
        res.append(a);
      }
    }
    items = [...res.querySelectorAll('.cmdk-it')]; sel = 0; mark();
  }
  async function run() {
    const q = input.value.trim(); const my = ++seq;
    if (q.length < 2) { hint(); return; }
    try {
      const r = await fetch(`/admin/search?q=${encodeURIComponent(q)}`, { headers: { accept: 'application/json' } });
      const d = await r.json();
      if (my === seq) draw(d.groups || []);
    } catch { /* ignoré */ }
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 140); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); sel = (sel + 1) % items.length; mark(); items[sel].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; mark(); items[sel].scrollIntoView({ block: 'nearest' }); }
    if (e.key === 'Enter' && items[sel]) { e.preventDefault(); if (e.metaKey || e.ctrlKey) window.open(items[sel].href, '_blank'); else location.href = items[sel].href; }
  });
  const open = () => { if (dlg.open) return; hint(); input.value = ''; dlg.showModal(); input.focus(); };
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (dlg.open) dlg.close(); else open(); }
  });
  document.querySelectorAll('[data-cmdk-open]').forEach((b) => b.addEventListener('click', open));
})();

// ---------- Commandes : actions groupées ----------
(() => {
  const form = document.querySelector('form[data-bulk]');
  if (!form) return;
  const bar = form.querySelector('[data-bulkbar]');
  const boxes = [...form.querySelectorAll('input[name=ids]')];
  const all = form.querySelector('[data-bulk-all]');
  const nEl = form.querySelector('[data-bulk-n]');
  const checked = () => boxes.filter((b) => b.checked);
  const update = () => {
    const c = checked();
    bar.hidden = !c.length;
    document.body.classList.toggle('has-bulkbar', c.length > 0);
    nEl.textContent = `${c.length} commande${c.length > 1 ? 's' : ''}`;
    if (all) { all.checked = c.length && c.length === boxes.length; all.indeterminate = c.length > 0 && c.length < boxes.length; }
    const count = {
      paid: c.filter((b) => b.dataset.status === 'paid').length,
      buy: c.filter((b) => ['paid', 'preparing'].includes(b.dataset.status) && !b.dataset.label && b.dataset.carrier).length,
      label: c.filter((b) => b.dataset.label && ['paid', 'preparing'].includes(b.dataset.status)).length,
    };
    form.querySelectorAll('[data-need]').forEach((btn) => {
      const k = btn.dataset.need; const n = k === 'label' && btn.hasAttribute('data-print') ? c.filter((b) => b.dataset.label).length : count[k];
      btn.disabled = !n;
      btn.title = n ? '' : 'Aucune commande cochée ne convient pour cette action';
      const lab = btn.querySelector('.n') || btn.appendChild(Object.assign(document.createElement('span'), { className: 'n' }));
      lab.textContent = n ? ` (${n})` : '';
      if (btn.value === 'labels') btn.dataset.confirm = `Acheter ${n} étiquette${n > 1 ? 's' : ''} chez Sendcloud ? Elles sont payées avec ton compte Sendcloud.`;
      if (btn.value === 'ship') btn.dataset.confirm = `Marquer ${n} commande${n > 1 ? 's' : ''} expédiée${n > 1 ? 's' : ''} ? Le client reçoit l'e-mail « expédiée » avec son suivi.`;
    });
  };
  boxes.forEach((b) => b.addEventListener('change', update));
  all?.addEventListener('change', () => { boxes.forEach((b) => { b.checked = all.checked; }); update(); });
  form.querySelector('[data-bulk-clear]')?.addEventListener('click', () => { boxes.forEach((b) => { b.checked = false; }); update(); });
  // Impression / export : s'ouvrent à côté, le formulaire reste utilisable
  form.addEventListener('submit', (e) => {
    if (e.submitter?.hasAttribute('data-print') || e.submitter?.hasAttribute('data-export')) {
      setTimeout(() => { delete form.dataset.sent; form.querySelectorAll('.busy').forEach((b) => b.classList.remove('busy')); }, 400);
    }
  });
  update();
})();

// ---------- Zone de danger : supprimer le mode test (Paramètres) ----------
(() => {
  const dlg = document.querySelector('[data-golive]');
  const open = document.querySelector('[data-golive-open]');
  if (!dlg || !open) return;
  const input = dlg.querySelector('[data-golive-input]');
  const check = dlg.querySelector('[data-golive-check]');
  const go = dlg.querySelector('[data-golive-go]');
  const update = () => { go.disabled = !(check.checked && input.value.trim().toUpperCase() === 'SUPPRIMER'); };
  input.addEventListener('input', update); check.addEventListener('change', update);
  open.addEventListener('click', () => { input.value = ''; check.checked = false; update(); dlg.showModal(); setTimeout(() => input.focus(), 50); });
  dlg.querySelectorAll('[data-golive-close]').forEach((b) => b.addEventListener('click', () => dlg.close()));
  dlg.querySelector('form').addEventListener('submit', (e) => {
    if (go.disabled) { e.preventDefault(); return; }
    go.disabled = true; go.classList.add('busy'); go.lastChild.textContent = 'Suppression en cours…';
  });
})();

// ---------- Cartes cadeaux : création à la main ----------
(() => {
  const f = document.querySelector('[data-gc-new]');
  if (!f) return;
  const amount = f.querySelector('[data-gc-amount]');
  f.addEventListener('change', (e) => { if (e.target.name === 'preset') amount.value = e.target.value; });
  amount.addEventListener('input', () => { f.querySelectorAll('input[name=preset]').forEach((r) => { r.checked = r.value === amount.value.trim(); }); });
  const send = f.querySelector('[data-gc-send]');
  const box = f.querySelector('[data-gc-sendbox]');
  const sync = () => { box.hidden = !send.checked; box.querySelectorAll('input').forEach((i) => { i.required = send.checked; }); };
  send.addEventListener('change', sync);
  sync();
})();

// ---------- Mon profil (rond en haut à droite) ----------
(() => {
  const root = document.querySelector('[data-me]');
  if (!root) return;
  const btn = root.querySelector('[data-me-btn]');
  const pop = root.querySelector('[data-me-pop]');
  const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute('aria-expanded', String(!pop.hidden)); });
  document.addEventListener('click', (e) => { if (!pop.hidden && !root.contains(e.target)) close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();

// ---------- Choix du rond d'un profil (aperçu en direct) ----------
document.querySelectorAll('[data-avatar-form]').forEach((box) => {
  const form = box.closest('form');
  const prev = box.querySelector('[data-av-prev]');
  const nameEl = box.querySelector('[data-av-name]');
  const first = box.querySelector('[data-av-first]');
  const last = box.querySelector('[data-av-last]');
  const ini = box.querySelector('[data-av-initials]');
  const icons = box.querySelector('[data-av-icons]');
  const iniBox = box.querySelector('[data-av-ini]');
  const val = (n) => form.querySelector(`input[name="${n}"]:checked`)?.value || '';
  const draw = () => {
    const mode = val('mode');
    icons.hidden = mode !== 'icon'; iniBox.hidden = mode === 'icon';
    const color = val('color') || 'dark';
    const auto = `${(first.value.trim()[0] || '?')}${(last.value.trim()[0] || '')}`.toUpperCase();
    ini.placeholder = auto;
    const span = document.createElement('span');
    span.className = `av av-xl av-${color}`;
    const ic = mode === 'icon' && form.querySelector('input[name="avatar"]:checked');
    if (ic) span.innerHTML = ic.closest('label').querySelector('svg').outerHTML;
    else { span.classList.add('av-ini'); span.textContent = (ini.value.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 2) || auto).toUpperCase(); }
    prev.replaceChildren(span);
    nameEl.textContent = `${first.value} ${last.value}`.trim() || 'Nouveau profil';
  };
  form.addEventListener('input', draw);
  form.addEventListener('change', draw);
  draw();
});

// ---------- Écran de démarrage (une fois par ouverture de l'admin) : vraies étapes en direct ----------
(() => {
  const el = document.querySelector('[data-boot]');
  if (!el || !document.documentElement.classList.contains('boot-on')) { if (el) el.remove(); return; }
  try { sessionStorage.setItem('loco_admin_boot', '1'); } catch (_) { /* navigation privée */ }
  const fill = el.querySelector('[data-boot-fill]');
  const stepEl = el.querySelector('[data-boot-step]');
  const log = el.querySelector('[data-boot-log]');
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const TOTAL = 4; let n = 0;
  const bar = () => { fill.style.width = `${Math.round((n / TOTAL) * 100)}%`; };
  const line = (html, warn) => { const li = document.createElement('li'); if (warn) li.className = 'warn'; li.innerHTML = `${svgIcon(warn ? 'alert' : 'check')}<span>${html}</span>`; log.appendChild(li); };
  let closed = false;
  const close = () => {
    if (closed) return; closed = true;
    n = TOTAL; bar(); stepEl.textContent = 'Prêt';
    setTimeout(() => {
      el.classList.add('done');
      setTimeout(() => { document.documentElement.classList.remove('boot-on'); el.remove(); }, 480);
    }, 280);
  };
  setTimeout(close, 7000); // jamais bloquée : au pire 7 secondes
  el.addEventListener('click', () => { if (n >= 2) close(); }); // un toucher passe la fin
  const step = async (text, fn, ms = 300) => {
    if (closed) return;
    stepEl.textContent = text;
    try { await Promise.all([fn(), wait(ms)]); } catch (_) { line(`${esc(text.replace(/…$/, ''))} : pas de réponse`, true); }
    n += 1; bar();
  };
  (async () => {
    const first = el.dataset.first || '';
    let data = null;
    await step(`Connexion de ${first}…`, async () => { line(`Profil <b>${esc(first)}</b> connecté`); }, 380);
    await step('Synchronisation des commandes et des messages…', async () => {
      const r = await fetch('/admin/alerts', { headers: { accept: 'application/json' }, cache: 'no-store' });
      if (!r.ok) throw new Error('alerts');
      data = await r.json();
      const items = (data.items || []).filter((it) => it.icon !== 'pulse');
      if (!items.length) line('Rien en attente');
      items.slice(0, 4).forEach((it) => line(esc(it.text), it.level === 'warn' || it.level === 'bad'));
    }, 450);
    if (el.dataset.admin) {
      await step('Vérification de la boutique…', async () => {
        const h = (data?.items || []).find((it) => it.icon === 'pulse');
        line(h ? esc(h.text) : 'Boutique en bonne santé', Boolean(h));
      }, 350);
    } else { n += 1; bar(); }
    await step('Notifications de cet appareil…', async () => {
      let on = false;
      if ('serviceWorker' in navigator && 'Notification' in window && Notification.permission === 'granted') {
        const reg = await navigator.serviceWorker.getRegistration('/admin/');
        on = Boolean(reg && (await reg.pushManager?.getSubscription?.()));
      }
      line(on ? 'Notifications actives sur cet appareil' : 'Notifications non activées sur cet appareil', !on && Boolean(el.dataset.notif));
    }, 320);
    await wait(500);
    close();
  })();
})();
