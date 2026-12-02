// Petits comportements de l'admin
document.addEventListener('click', (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    navigator.clipboard?.writeText(copy.dataset.copy).then(() => {
      const t = copy.textContent; copy.textContent = 'Copié ✓'; setTimeout(() => { copy.textContent = t; }, 1500);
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

// ---------- Fiche produit ----------
const pform = document.querySelector('form[data-product-form]');
if (pform) {
  let dirty = false;
  let uploading = 0;
  pform.addEventListener('input', () => { dirty = true; });
  window.addEventListener('beforeunload', (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  // Texte mis en forme
  const rte = pform.querySelector('[data-rte]');
  try { document.execCommand('defaultParagraphSeparator', false, 'p'); } catch { /* ancien navigateur */ }
  pform.querySelectorAll('.rte-bar [data-cmd]').forEach((b) => b.addEventListener('mousedown', (e) => {
    e.preventDefault();
    const cmd = b.dataset.cmd;
    if (cmd === 'createLink') {
      const url = prompt('Adresse du lien (https://…)');
      if (url) document.execCommand('createLink', false, url);
    } else document.execCommand(cmd, false, b.dataset.val ? `<${b.dataset.val}>` : null);
    dirty = true;
  }));
  rte.addEventListener('paste', (e) => {
    // Coller sans la mise en forme d'origine (Word, sites…)
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });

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
    f.innerHTML = '<img alt=""><button type="button" class="x" data-del-photo aria-label="Retirer la photo">×</button>';
    if (url) f.querySelector('img').src = url;
    return f;
  };
  box.addEventListener('click', (e) => {
    if (!e.target.closest('[data-del-photo]')) return;
    e.target.closest('figure').remove(); sync(); dirty = true;
  });

  // Réduction de la photo dans le navigateur (1600 px max, WebP) avant l'envoi
  async function shrink(file) {
    if (file.type === 'image/gif') return file;
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * scale); cv.height = Math.round(img.naturalHeight * scale);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(img.src);
    let blob = await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.86));
    if (!blob || blob.type !== 'image/webp') blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.88));
    return blob;
  }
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
