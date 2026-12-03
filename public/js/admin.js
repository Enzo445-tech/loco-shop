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
if (flash) setTimeout(() => flash.classList.add('hide'), 3500);
if (/[?&](ok|err)=/.test(location.search)) {
  const u = new URL(location.href); u.searchParams.delete('ok'); u.searchParams.delete('err');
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
  const check = () => { const v = parse(); submit.disabled = !(v > 0 && v <= max); const manual = f.hasAttribute('data-manual'); submit.textContent = manual ? (v > 0 ? `Enregistrer le remboursement de ${fmt(Math.min(v, max))} €` : 'Enregistrer le remboursement') : v > 0 ? `Rembourser ${fmt(Math.min(v, max))} € via SumUp` : 'Rembourser via SumUp'; };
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

// ---------- Choix d'une image (logo, icône, diaporama) ----------
document.querySelectorAll('[data-imgpick]').forEach((box) => {
  const input = box.querySelector('input[type=hidden]');
  const preview = box.querySelector('[data-preview]');
  const clear = box.querySelector('[data-imgpick-clear]');
  box.querySelector('input[type=file]').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    preview.classList.add('loading');
    try {
      const blob = await shrink(file, Number(box.dataset.max) || 1600);
      const res = await fetch(`/admin/upload?dir=${box.dataset.dir}`, { method: 'POST', body: blob, headers: { 'content-type': blob.type } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Envoi impossible');
      input.value = data.key;
      preview.innerHTML = `<img src="${data.url}" alt="">`;
      clear.hidden = false;
    } catch (err) { alert(`L'image n'a pas pu être envoyée : ${err.message || err}`); }
    preview.classList.remove('loading');
  });
  clear.addEventListener('click', () => { input.value = ''; preview.innerHTML = '<span>Aucune image</span>'; clear.hidden = true; });
});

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

  // Photos
  const box = pform.querySelector('[data-photos]');
  const drop = box.querySelector('.drop');
  const imagesInput = pform.querySelector('[data-images]');
  const sync = () => {
    imagesInput.value = JSON.stringify([...box.querySelectorAll('figure[data-key]')].map((f) => f.dataset.key));
    box.querySelectorAll('figure').forEach((f, i) => f.classList.toggle('main', i === 0));
  };
  sync();
  const fig = (key, url) => {
    const f = document.createElement('figure');
    f.draggable = true;
    if (key) f.dataset.key = key;
    f.innerHTML = '<img alt=""><button type="button" class="x" data-del-photo aria-label="Retirer la photo">' + svgIcon('x') + '</button>';
    if (url) f.querySelector('img').src = url;
    return f;
  };
  box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-del-photo]')) return;
    e.target.closest('figure').remove(); sync(); dirty = true;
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
  // Glisser-déposer : fichiers depuis le Finder, ou réordonner les photos
  let dragged = null;
  box.addEventListener('dragstart', (e) => { dragged = e.target.closest('figure'); dragged?.classList.add('dragging'); });
  box.addEventListener('dragend', () => { dragged?.classList.remove('dragging'); dragged = null; sync(); });
  box.addEventListener('dragover', (e) => {
    e.preventDefault();
    if (!dragged) { drop.classList.add('over'); return; }
    const over = e.target.closest('figure');
    if (over && over !== dragged) {
      const r = over.getBoundingClientRect();
      box.insertBefore(dragged, e.clientX < r.left + r.width / 2 ? over : over.nextSibling);
      dirty = true;
    }
  });
  box.addEventListener('dragleave', () => drop.classList.remove('over'));
  box.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (!dragged && e.dataTransfer.files.length) upload(e.dataTransfer.files); });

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

// ---------- Éditeur de menus ----------
const menusForm = document.querySelector('form[data-menus]');
if (menusForm) {
  const destinations = JSON.parse(menusForm.querySelector('[data-destinations]').textContent);
  const known = new Set(destinations.flatMap((g) => g.items.map((i) => i[1])));
  const hIn = menusForm.querySelector('[data-header-json]');
  const fIn = menusForm.querySelector('[data-footer-json]');
  let header = JSON.parse(hIn.value);
  let footer = JSON.parse(fIn.value);
  let dirty = false;
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((k) => k != null && n.append(k));
    return n;
  };
  const changed = () => { dirty = true; hIn.value = JSON.stringify(header); fIn.value = JSON.stringify(footer); preview(); };
  const move = (list, i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; changed(); render(); };

  // Une ligne « nom + destination »
  function linkRow(obj, list, i, { labelKey = 'label', placeholder = 'Nom affiché', dropdown = false } = {}) {
    const custom = el('input', { class: 'custom', placeholder: 'https://… ou /page/…', value: obj.href || '', 'aria-label': 'Adresse du lien',
      oninput: (e) => { obj.href = e.target.value.trim(); changed(); } });
    const sel = el('select', { 'aria-label': 'Destination', onchange: (e) => {
      if (e.target.value === '__custom') { custom.hidden = false; custom.focus(); } else { custom.hidden = true; obj.href = e.target.value; custom.value = obj.href; }
      // Nom proposé automatiquement s'il est vide
      if (!obj[labelKey] && e.target.value !== '__custom') { obj[labelKey] = e.target.selectedOptions[0].textContent.toUpperCase(); row.querySelector('input.lbl').value = obj[labelKey]; }
      changed();
    } },
    el('option', { value: '', disabled: true, selected: !obj.href }, 'Choisir où mène le lien…'),
    destinations.filter((g) => g.items.length).map((g) => el('optgroup', { label: g.group }, g.items.map(([t, h]) => el('option', { value: h, selected: obj.href === h }, t)))),
    el('option', { value: '__custom', selected: Boolean(obj.href) && !known.has(obj.href) }, 'Lien personnalisé (Instagram, autre site…)'));
    custom.hidden = !obj.href || known.has(obj.href);
    const row = el('div', { class: 'mrow' },
      el('input', { class: 'lbl', value: obj[labelKey] || '', placeholder, maxlength: 60, 'aria-label': placeholder, oninput: (e) => { obj[labelKey] = e.target.value; changed(); } }),
      dropdown ? el('div', { class: 'dest dd-note' }, 'Ouvre le menu déroulant ci-dessous') : el('div', { class: 'dest' }, sel, custom),
      el('div', { class: 'mbtns' },
        el('button', { type: 'button', class: 'iconbtn', title: 'Monter', disabled: i === 0, onclick: () => move(list, i, -1) }, iconEl('up')),
        el('button', { type: 'button', class: 'iconbtn', title: 'Descendre', disabled: i === list.length - 1, onclick: () => move(list, i, 1) }, iconEl('down')),
        el('button', { type: 'button', class: 'x', title: 'Supprimer', 'aria-label': 'Supprimer', onclick: () => { list.splice(i, 1); changed(); render(); } }, iconEl('trash'))));
    return row;
  }

  function render() {
    const hl = menusForm.querySelector('[data-header-list]');
    hl.replaceChildren(...header.map((it, i) => {
      it.children ||= [];
      const isDd = it.children.length > 0 || it.auto_categories;
      const sub = el('div', { class: 'msub' },
        it.children.map((ch, j) => linkRow(ch, it.children, j)),
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: Boolean(it.auto_categories), onchange: (e) => { it.auto_categories = e.target.checked; changed(); render(); } }),
          ' Ajouter automatiquement toutes les catégories (les nouvelles apparaissent toutes seules)'),
        el('button', { type: 'button', class: 'link', onclick: () => { it.children.push({ label: '', href: '' }); changed(); render(); } }, '+ Ajouter un lien dans ce sous-menu'));
      return el('div', { class: `mitem ${isDd ? 'is-dd' : ''}` },
        linkRow(it, header, i, { dropdown: isDd }),
        isDd ? sub : el('button', { type: 'button', class: 'link', onclick: () => { it.children.push({ label: '', href: '' }); changed(); render(); } }, '+ Ajouter un sous-menu (menu déroulant)'));
    }));
    const fl = menusForm.querySelector('[data-footer-list]');
    fl.replaceChildren(...footer.map((col, i) => el('div', { class: 'fcol' },
      el('div', { class: 'fcol-head' },
        el('input', { class: 'ftitle', value: col.title || '', placeholder: 'Titre de la colonne', maxlength: 60, 'aria-label': 'Titre de la colonne', oninput: (e) => { col.title = e.target.value; changed(); } }),
        el('button', { type: 'button', class: 'iconbtn', title: 'Vers la gauche', disabled: i === 0, onclick: () => move(footer, i, -1) }, iconEl('left')),
        el('button', { type: 'button', class: 'iconbtn', title: 'Vers la droite', disabled: i === footer.length - 1, onclick: () => move(footer, i, 1) }, iconEl('right')),
        el('button', { type: 'button', class: 'x', title: 'Supprimer la colonne', 'aria-label': 'Supprimer la colonne', onclick: () => { if (confirm('Supprimer cette colonne et ses liens ?')) { footer.splice(i, 1); changed(); render(); } } }, iconEl('trash'))),
      col.links.map((l, j) => linkRow(l, col.links, j)),
      el('button', { type: 'button', class: 'link', onclick: () => { col.links.push({ label: '', href: '' }); changed(); render(); } }, '+ Ajouter un lien'))));
    preview();
  }

  // Aperçu du menu du haut, comme sur le site
  function preview() {
    const pv = menusForm.querySelector('[data-header-preview]');
    pv.replaceChildren(el('span', { class: 'pv-logo' }, 'LOGO'), ...header.filter((it) => it.label).map((it) => {
      const isDd = (it.children || []).length || it.auto_categories;
      const subs = [...(it.children || []).map((c) => c.label).filter(Boolean), ...(it.auto_categories ? ['+ catégories'] : [])];
      return el('span', { class: 'pv-item' }, it.label.toUpperCase(), isDd ? ' +' : '', isDd ? el('span', { class: 'pv-dd' }, subs.map((t) => el('span', {}, t.toUpperCase()))) : null);
    }));
  }

  menusForm.querySelector('[data-add-item]').addEventListener('click', () => { header.push({ label: '', href: '', children: [] }); changed(); render(); menusForm.querySelector('[data-header-list] .mitem:last-child input').focus(); });
  menusForm.querySelector('[data-add-col]').addEventListener('click', () => { footer.push({ title: '', links: [{ label: '', href: '' }] }); changed(); render(); });
  menusForm.addEventListener('input', () => { dirty = true; });
  menusForm.addEventListener('submit', (e) => {
    if (e.submitter?.dataset.confirmClick && !confirm(e.submitter.dataset.confirmClick)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    const missing = [...header, ...header.flatMap((h) => h.children || []), ...footer.flatMap((c) => c.links)].find((l) => l.label && !l.href && !(l.children?.length || l.auto_categories));
    if (missing && !e.submitter?.value) { e.preventDefault(); e.stopImmediatePropagation(); alert(`Choisis où mène le lien « ${missing.label} ».`); return; }
    dirty = false;
  }, true);
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  render();
}

// ---------- Livraison : liste de transporteurs → fenêtre (nom, description, zone, règles poids → prix) ----------
(() => {
  const root = document.querySelector('[data-ship]');
  if (!root) return;
  const form = root.closest('form');
  const out = form.querySelector('[name=shipping_profile]');
  const regions = JSON.parse(root.dataset.countries); // [{ id, name, list: [[code, nom]] }]
  const names = Object.fromEntries(regions.flatMap((r) => r.list));
  const boxtal = root.dataset.boxtal === '1';
  const hasFrom = root.dataset.from === '1';
  const REF = (root.dataset.ref || 'FR').split(','); // pays avec grille Boxtal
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

  // Transporteurs proposés (codes d'offre Boxtal) ; « custom » = tarif perso sans Boxtal
  const CATALOG = [
    { code: 'MONR-CpourToi', op: 'MONR', brand: 'Mondial Relay', kind: 'Point relais', pickup: true, name: 'Mondial Relay pickup point', description: 'Delivered to a Mondial Relay pickup point near you.' },
    { code: 'MONR-DomicileFrance', op: 'MONR', brand: 'Mondial Relay', kind: 'Domicile', pickup: false, name: 'Mondial Relay home delivery', description: 'Delivered to your door.' },
    { code: 'POFR-ColissimoAccess', op: 'POFR', brand: 'Colissimo', kind: 'Domicile', pickup: false, name: 'Colissimo', description: 'Tracked parcel, delivered to your letterbox.' },
    { code: 'POFR-ColissimoExpert', op: 'POFR', brand: 'Colissimo', kind: 'Domicile avec signature', pickup: false, name: 'Colissimo signature', description: 'Tracked parcel, delivered against signature.' },
    { code: 'POFR-ColissimoPickupStation', op: 'POFR', brand: 'Colissimo', kind: 'Point retrait', pickup: true, name: 'Colissimo pickup point', description: 'Delivered to a post office or pickup point.' },
    { code: 'CHRP-ChronoShoptoShop', op: 'CHRP', brand: 'Chronopost', kind: 'Point relais', pickup: true, name: 'Chronopost Shop2Shop', description: 'Delivered to a Chronopost pickup point.' },
    { code: 'CHRP-Chrono18', op: 'CHRP', brand: 'Chronopost', kind: 'Express domicile', pickup: false, name: 'Chronopost express', description: 'Express delivery to your door.' },
    { code: 'SOGP-RelaisColis', op: 'SOGP', brand: 'Relais Colis', kind: 'Point relais', pickup: true, name: 'Relais Colis', description: 'Delivered to a Relais Colis pickup point.' },
    { code: 'UPSE-Standard', op: 'UPSE', brand: 'UPS', kind: 'Domicile', pickup: false, name: 'UPS Standard', description: 'Tracked delivery to your door.' },
    { code: '', op: '', brand: 'Autre', kind: 'Tarif personnalisé', pickup: false, name: '', description: '' },
  ];
  const catOf = (code) => CATALOG.find((x) => x.code === (code || ''));
  const COLORS = { MONR: '#c8102e', POFR: '#ffcc00', CHRP: '#004b93', SOGP: '#e30613', UPSE: '#351c15', '': '#6b6b6b' };
  const logo = (op, brand) => {
    const box = el('span', { class: 'clogo', style: `--c:${COLORS[op] || '#6b6b6b'}` }, op ? el('span', {}, brand.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase()) : ic('shipping'));
    if (op) {
      const img = el('img', { src: `https://resource.boxtal.com/images/carriers/${op.toLowerCase()}.png`, alt: '', loading: 'lazy' });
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
      if (!c) carriers.push(c = { id: uid('c'), zone: z.id, name: r.name, description: r.description || '', days: r.days || '', carrier: r.carrier || '', carrier_label: r.carrier_label || '', pickup: !!r.pickup, countries: r.countries || [], auto: !!r.auto, auto_minus_cents: r.auto_minus_cents || 0, auto_round: !!r.auto_round, rows: [] });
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
    if (!grids.has(to)) grids.set(to, fetch(`/admin/shop/shipping/grid?to=${to}`, { headers: { Accept: 'application/json' } }).then((r) => r.json()).catch(() => ({ ok: false, message: 'Boxtal ne répond pas.' })));
    return grids.get(to);
  };
  // Offres Boxtal vers chaque pays (colis de 250 g) : quels pays un transporteur dessert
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
    const canCheck = !!d.carrier && boxtal && hasFrom; // on peut demander à Boxtal quels pays sont desservis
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
      else if (!yes.length && no.length === list.length) summary = el('p', { class: 'cov-sum cost-err' }, `${brand} ne livre aucun pays de cette zone avec Boxtal.`);
      else summary = el('p', { class: 'cov-sum' }, el('b', {}, list.length === 1 ? (no.length ? `${brand} ne livre pas ${names[list[0]]} avec Boxtal.` : `Livre : ${names[list[0]] || list[0]}.`) : `${chosen.length} pays sur ${list.length}`), list.length > 1 && no.length ? el('span', { class: 'muted' }, ` · ${no.length} non desservi${no.length > 1 ? 's' : ''} par ${brand}`) : '');
      const items = [...list].sort((a, b) => (names[a] || a).localeCompare(names[b] || b, 'fr')).map((code) => {
        const off = status[code] === 'no';
        return el('label', { class: `check country${off ? ' off' : ''}`, title: off ? `${brand} ne livre pas ce pays` : status[code] === 'unknown' ? 'Pas vérifiable avec Boxtal' : null },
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

    // ---- Prix : mes règles de poids, ou automatique (Boxtal) ----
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
      el('p', { class: 'muted' }, 'Le client paie le prix Boxtal de son pays et du poids de son colis.'),
      el('div', { class: 'auto-grid' },
        el('label', { class: 'fld' }, el('span', {}, 'Je prends à ma charge'), el('span', { class: 'prefix' }, el('em', {}, '€'), minusIn))),
      el('label', { class: 'check' }, roundIn, el('span', {}, 'Arrondir au 0,90 € au-dessus (ex. 4,61 € → 4,90 €)')));
    const modeName = `pm${d.id}`;
    const modeIn = (v, label) => el('label', { class: 'check' }, el('input', { type: 'radio', name: modeName, value: v, checked: (v === 'auto') === !!d.auto, onchange: () => { d.auto = v === 'auto'; showMode(); showCost(); } }), el('span', {}, label));
    const modeBox = d.carrier && boxtal ? el('div', { class: 'seg-choice' }, modeIn('rules', 'Mes prix par poids'), modeIn('auto', 'Prix automatique (Boxtal)')) : '';
    const showMode = () => { rulesBox.hidden = !!d.auto; autoBox.hidden = !d.auto; };
    showMode();

    // ---- Encadré : ce que coûte l'envoi chez Boxtal ----
    const cost = el('aside', { class: 'cost' });
    let costTo = '';
    const showCost = () => {
      if (!d.carrier) { cost.hidden = true; return; }
      cost.hidden = false;
      const z = zoneNow();
      const list = z ? z.countries.filter((x) => REF.includes(x) && (sel.has(x) || !sel.size) && status[x] !== 'no') : [];
      if (!list.includes(costTo)) costTo = PREF.find((x) => list.includes(x)) || list[0] || '';
      const to = costTo;
      cost.replaceChildren(el('p', { class: 'cost-h' }, 'Ce que ça te coûte'), el('p', { class: 'muted cost-sub' }, 'Prix Boxtal TTC'));
      if (!boxtal) { cost.append(el('p', { class: 'muted' }, 'Boxtal n\'est pas relié.')); return; }
      if (!hasFrom) { cost.append(el('p', { class: 'cost-err' }, 'Indique ton adresse d\'expédition dans Paramètres.')); return; }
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
        if (!o) { wait.replaceWith(el('p', { class: 'cost-err' }, `${brand} ne livre pas ${d.pickup ? 'en point relais' : 'à domicile'} vers ${names[to] || g.dest} avec Boxtal.`)); return; }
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

// ---------- Stock rapide : filtre, boutons + / −, lignes modifiées, compteur ----------
(() => {
  const form = document.querySelector('[data-stock-form]');
  if (!form) return;
  const rows = [...form.querySelectorAll('[data-stock-row]')];
  const search = document.querySelector('[data-stock-search]');
  const low = document.querySelector('[data-stock-low]');
  const count = form.querySelector('[data-stock-count]');
  const save = form.querySelector('[data-stock-save]');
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


// ---------- Paramètres : point relais de dépôt Mondial Relay ----------
(() => {
  const box = document.querySelector('[data-dropoff-box]');
  if (!box) return;
  const form = box.closest('form');
  const input = form.querySelector('[data-dropoff]');
  const ic = (n) => window.iconEl(n);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) { if (v == null || v === false) continue; if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v === true ? '' : v); }
    kids.flat().forEach((x) => { if (x != null && x !== '') n.append(x); });
    return n;
  };
  let cur = null;
  try { cur = JSON.parse(input.value || 'null'); } catch { cur = null; }
  const show = () => {
    box.replaceChildren(cur
      ? el('div', { class: 'dropoff-cur' }, ic('pin'), el('span', {}, el('b', {}, cur.name), el('small', { class: 'muted' }, cur.address)), el('button', { type: 'button', class: 'btn small', onclick: search }, 'Changer'))
      : el('button', { type: 'button', class: 'btn small', onclick: search }, ic('search'), 'Choisir mon point relais'));
  };
  async function search() {
    const pc = form.querySelector('[name=ship_from_postal]').value.trim();
    const city = form.querySelector('[name=ship_from_city]').value.trim();
    if (!pc) { alert('Indique d\'abord ton code postal dans cette carte.'); return; }
    box.replaceChildren(el('p', { class: 'muted' }, 'Recherche des points relais…'));
    let j;
    try { j = await (await fetch(`/admin/shop/dropoff-points?postal=${encodeURIComponent(pc)}&city=${encodeURIComponent(city)}`, { headers: { Accept: 'application/json' } })).json(); } catch { j = { ok: false, message: 'Pas de réponse, réessaie.' }; }
    if (!j.ok || !j.points?.length) { box.replaceChildren(el('p', { class: 'cost-err' }, j.message || 'Aucun point relais trouvé.'), el('button', { type: 'button', class: 'btn small', onclick: show }, 'Retour')); return; }
    box.replaceChildren(el('ul', { class: 'dropoff-list' }, j.points.map((p) => el('li', {}, el('label', { class: 'check' },
      el('input', { type: 'radio', name: '_dropoff', onchange: () => { cur = { code: p.code, name: p.name, address: p.address }; input.value = JSON.stringify(cur); show(); box.closest('section').classList.add('changed'); } }),
      el('span', {}, el('b', {}, p.name), el('small', { class: 'muted' }, `${p.address}${p.distance ? ` · ${p.distance < 1000 ? `${Math.round(p.distance)} m` : `${(p.distance / 1000).toFixed(1).replace('.', ',')} km`}` : ''}`)))))),
    el('button', { type: 'button', class: 'link', onclick: show }, 'Annuler'));
  }
  show();
})();
