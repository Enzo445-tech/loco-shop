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

// Livraison : tout cocher / décocher par zone, compteur de pays actifs
document.querySelectorAll('[data-zone]').forEach((zone) => {
  const boxes = [...zone.querySelectorAll('input[name=countries]')];
  const badge = zone.querySelector('[data-zone-count]');
  const count = () => {
    const n = boxes.filter((b) => b.checked).length;
    badge.textContent = n ? `${n} pays actif${n > 1 ? 's' : ''}` : 'Aucun pays';
    badge.className = `badge ${n ? 'b-green' : 'b-grey'}`;
  };
  zone.addEventListener('change', count);
  zone.querySelector('[data-zone-all]')?.addEventListener('click', () => { boxes.forEach((b) => { b.checked = true; }); count(); });
  zone.querySelector('[data-zone-none]')?.addEventListener('click', () => { boxes.forEach((b) => { b.checked = false; }); count(); });
});

// ---------- Livraison : transporteurs (nom, description, délai, zones, tranches de poids) ----------
(() => {
  const root = document.querySelector('[data-carriers]');
  if (!root) return;
  const zones = JSON.parse(root.dataset.zones);
  const out = document.querySelector('[name=shipping_methods]');
  let list = JSON.parse(out.value || '[]');
  const ic = (n) => window.iconEl(n);
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === false || v == null) continue;
      if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'value') n.value = v; else n.setAttribute(k, v === true ? '' : v);
    }
    kids.flat(Infinity).forEach((x) => { if (x != null && x !== false) n.append(x); });
    return n;
  };
  const euros = (c) => (c == null || c === '' ? '' : (c / 100).toFixed(2).replace('.', ','));
  const cents = (v) => { const s = String(v).replace(/\s|€/g, '').replace(',', '.'); if (!s) return null; const n = Math.round(parseFloat(s) * 100); return Number.isFinite(n) && n >= 0 ? n : NaN; };
  const sync = () => { out.value = JSON.stringify(list); };
  const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  const PRESETS = {
    'Lettre suivie': { description: 'Tracked letter, delivered to your letterbox.', days: '2–4 business days', zones: ['fr'], rates: [{ max_g: 100, price_cents: null }, { max_g: 250, price_cents: null }, { max_g: 500, price_cents: null }] },
    Colissimo: { description: 'Tracked parcel, delivered to your door or to a pickup point.', days: '2–3 business days', zones: ['fr'], rates: [{ max_g: 250, price_cents: null }, { max_g: 500, price_cents: null }, { max_g: 1000, price_cents: null }, { max_g: 2000, price_cents: null }] },
  };

  function render() {
    root.replaceChildren(
      ...list.map((m, i) => card(m, i)),
      el('div', { class: 'carrier-add' },
        el('button', { type: 'button', class: 'btn', onclick: () => add({}) }, ic('plus'), 'Ajouter un transporteur'),
        el('span', { class: 'muted' }, 'ou modèle :'),
        Object.keys(PRESETS).map((name) => el('button', { type: 'button', class: 'btn small', onclick: () => add({ name, ...PRESETS[name] }) }, name))),
    );
    sync();
  }
  function add(p) {
    list.push({ id: uid(), name: p.name || '', description: p.description || '', days: p.days || '', zones: p.zones || ['fr'], rates: (p.rates || [{ max_g: 500, price_cents: null }]).map((r) => ({ ...r })), free_cents: null, active: true, _open: true });
    render();
  }
  const input = (label, value, set, attrs = {}) => el('label', { class: 'fld' }, el('span', {}, label), el('input', { value: value ?? '', oninput: (e) => { set(e.target.value); sync(); }, ...attrs }));

  function card(m, i) {
    const body = el('div', { class: 'carrier-body' },
      el('div', { class: 'grid2' },
        input('Nom affiché au client', m.name, (v) => { m.name = v; head.querySelector('b').textContent = v || 'Nouveau transporteur'; }, { maxlength: 60, placeholder: 'ex. Colissimo', required: true }),
        input('Délai affiché (anglais)', m.days, (v) => { m.days = v; }, { maxlength: 60, placeholder: 'ex. 2–4 business days' })),
      input('Description (anglais, facultatif)', m.description, (v) => { m.description = v; }, { maxlength: 160, placeholder: 'ex. Tracked parcel, delivered to your door' }),
      el('div', { class: 'fld' }, el('span', {}, 'Zones desservies'), el('div', { class: 'carrier-zones' },
        zones.map((z) => el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: m.zones.includes(z.id), onchange: (e) => { m.zones = e.target.checked ? [...m.zones, z.id] : m.zones.filter((x) => x !== z.id); sync(); } }), z.name)))),
      el('div', { class: 'fld' }, el('span', {}, 'Prix selon le poids du colis'),
        el('table', { class: 'tbl carrier-rates' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Poids jusqu\'à'), el('th', {}, 'Prix'), el('th', {}))),
          el('tbody', {}, m.rates.map((r, j) => el('tr', {},
            el('td', {}, el('span', { class: 'prefix suffix' }, el('input', { value: r.max_g ?? '', inputmode: 'numeric', 'aria-label': 'Poids maximum en grammes', oninput: (e) => { r.max_g = parseInt(e.target.value, 10) || null; sync(); } }), el('em', {}, 'g'))),
            el('td', {}, el('span', { class: 'prefix' }, el('em', {}, '€'), el('input', { value: euros(r.price_cents), inputmode: 'decimal', placeholder: '0,00', 'aria-label': 'Prix', oninput: (e) => { r.price_cents = cents(e.target.value); sync(); } }))),
            el('td', { class: 'r' }, el('button', { type: 'button', class: 'iconbtn del', title: 'Supprimer cette tranche', disabled: m.rates.length <= 1, onclick: () => { m.rates.splice(j, 1); render(); } }, ic('trash'))))))),
        el('button', { type: 'button', class: 'link', onclick: () => { const last = m.rates[m.rates.length - 1]; m.rates.push({ max_g: last?.max_g ? last.max_g * 2 : 500, price_cents: null }); render(); } }, ic('plus'), 'Ajouter une tranche de poids'),
        el('small', { class: 'hint' }, 'Le poids compté = poids des articles (fiches produit) + poids de l\'emballage réglé plus bas. Un colis plus lourd que la dernière tranche ne peut pas partir avec ce transporteur.')),
      el('label', { class: 'fld' }, el('span', {}, 'Livraison offerte à partir de (facultatif)'),
        el('span', { class: 'prefix' }, el('em', {}, '€'), el('input', { value: euros(m.free_cents), inputmode: 'decimal', placeholder: 'jamais', oninput: (e) => { m.free_cents = cents(e.target.value); sync(); } }))),
      el('div', { class: 'carrier-foot' },
        el('label', { class: 'check' }, el('input', { type: 'checkbox', checked: m.active !== false, onchange: (e) => { m.active = e.target.checked; sync(); head.classList.toggle('off', !m.active); } }), 'Proposé aux clients'),
        el('button', { type: 'button', class: 'link danger', onclick: () => { if (confirm(`Supprimer le transporteur « ${m.name || 'sans nom'} » ?`)) { list.splice(i, 1); render(); } } }, ic('trash'), 'Supprimer')));
    const head = el('div', { class: `carrier-head ${m.active === false ? 'off' : ''}`, onclick: () => { m._open = !m._open; body.hidden = !m._open; head.querySelector('.chev').replaceChildren(ic(m._open ? 'up' : 'down')); } },
      ic('shipping'), el('b', {}, m.name || 'Nouveau transporteur'),
      el('small', { class: 'muted' }, `${m.zones.map((z) => zones.find((x) => x.id === z)?.name).filter(Boolean).join(', ') || 'Aucune zone'} · ${m.rates.length} tranche${m.rates.length > 1 ? 's' : ''}`),
      el('span', { class: 'chev' }, ic(m._open ? 'up' : 'down')));
    body.hidden = !m._open;
    return el('div', { class: 'carrier' }, head, body);
  }

  root.closest('form').addEventListener('submit', (e) => {
    for (const m of list) {
      if (!m.name.trim()) { e.preventDefault(); m._open = true; render(); alert('Chaque transporteur doit avoir un nom.'); return; }
      if (m.rates.some((r) => !r.max_g || r.price_cents == null || Number.isNaN(r.price_cents))) { e.preventDefault(); m._open = true; render(); alert(`« ${m.name} » : remplis le poids et le prix de chaque tranche (0 pour gratuit).`); return; }
      if (!m.zones.length) { e.preventDefault(); m._open = true; render(); alert(`« ${m.name} » : coche au moins une zone.`); return; }
    }
    list.forEach((m) => { delete m._open; });
    sync();
  });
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
