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
  if (f.dataset.confirm && !confirm(f.dataset.confirm)) { e.preventDefault(); return; }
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
  const check = () => { const v = parse(); submit.disabled = !(v > 0 && v <= max); submit.textContent = v > 0 ? `Rembourser ${fmt(Math.min(v, max))} € via SumUp` : 'Rembourser via SumUp'; };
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
