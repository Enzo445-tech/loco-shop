// Page /returns : retrouver la commande, choisir les articles, envoyer photos / vidéo, valider
(() => {
  const root = document.querySelector('[data-returns]');
  if (!root) return;
  const $ = (s, el = root) => el.querySelector(s);
  const findForm = $('[data-ret-find]');
  const form = $('[data-ret-form]');
  const maxPhotos = Number(root.dataset.maxPhotos) || 6;
  let token = '';
  let files = []; // { id, type, name, url, key, status: 'up'|'ok'|'err', progress }
  let seq = 0;

  const showError = (f, msg) => {
    const box = f.querySelector('[data-ret-error]');
    box.textContent = msg || '';
    box.hidden = !msg;
    if (msg) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const mediaUrl = (k) => `/media/${k.split('/').map(encodeURIComponent).join('/')}`;

  async function post(url, body) {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
    return data;
  }

  // Délai de retour dépassé : encadré explicatif, pas de formulaire
  const expiredBox = $('[data-ret-expired]');
  function showExpired(x) {
    const when = x.basis === 'delivered'
      ? `Your order was delivered on <strong>${esc(x.since)}</strong>.`
      : `Your order was shipped on <strong>${esc(x.since)}</strong>; we count the usual delivery time before the ${x.days} days start.`;
    expiredBox.innerHTML = `
      <h2>The return period for order ${esc(x.number)} is over</h2>
      <p>Returns and exchanges can be requested within <strong>${x.days} days of receiving your order</strong>. ${when}</p>
      <p>The last day to request a return ${x.extended ? '(extended holiday returns) ' : ''}was <strong>${esc(x.deadline)}</strong>, so we can no longer accept a return request for this order.</p>
      ${x.holiday ? `<p>Our <a href="${esc(x.holiday.page)}">extended holiday returns</a> (until ${esc(x.holiday.until)}) apply to orders placed between ${esc(x.holiday.from)} and ${esc(x.holiday.ordersUntil)}. This order was placed outside that period.</p>` : ''}
      <p class="muted">If your item is defective, damaged or not the one you ordered, please <a href="/contact">contact us</a>: this does not affect your legal rights.</p>
      <button type="button" class="link" data-ret-again>Check another order</button>`;
    findForm.hidden = true;
    expiredBox.hidden = false;
    expiredBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
    $('[data-ret-again]', expiredBox).addEventListener('click', () => {
      expiredBox.hidden = true; findForm.hidden = false; findForm.number.value = ''; findForm.number.focus();
      if (window.turnstile && findForm.querySelector('.cf-turnstile')) window.turnstile.reset(findForm.querySelector('.cf-turnstile'));
    });
  }

  // ---------- 1. Retrouver la commande ----------
  findForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = findForm.querySelector('button');
    showError(findForm, '');
    if (!findForm.number.value.trim() || !findForm.email.checkValidity() || !findForm.email.value) {
      showError(findForm, 'Please enter your order number and email address.');
      return;
    }
    btn.disabled = true;
    try {
      const captcha = findForm.querySelector('[name="cf-turnstile-response"]');
      const data = await post('/api/returns/lookup', {
        number: findForm.number.value, email: findForm.email.value, website: findForm.website.value, captcha: captcha ? captcha.value : '',
      });
      if (data.expired) { showExpired(data.expired); btn.disabled = false; return; }
      token = data.token;
      $('[data-ret-order]').innerHTML = `Order <strong>${esc(data.order.number)}</strong>. Hi ${esc(data.order.name)}, choose what you want to return.`
        + (data.order.deadline ? `<br><span class="muted">You can request a return until <strong>${esc(data.order.deadline)}</strong>${data.order.extended ? ' (extended holiday returns)' : ''}.</span>` : '');
      $('[data-ret-items]').innerHTML = data.items.map((it) => `
        <div class="ret-item${it.max ? '' : ' is-off'}">
          <div class="ret-img">${it.image_key ? `<img src="${mediaUrl(it.image_key)}" alt="">` : ''}</div>
          <div class="ret-name"><strong>${esc(it.name)}</strong>${it.variant_label ? `<span>${esc(it.variant_label)}</span>` : ''}
            ${it.max ? '' : '<span>Already requested</span>'}</div>
          ${it.max ? `<label class="ret-qty"><span class="sr">Quantity to return</span><span class="select"><select data-item="${it.id}" class="plain">
            ${Array.from({ length: it.max + 1 }, (_, n) => `<option value="${n}" ${it.max === 1 && n === 1 ? 'selected' : ''}>${n}</option>`).join('')}
          </select></span></label>` : ''}
        </div>`).join('');
      findForm.hidden = true;
      form.hidden = false;
      form.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      showError(findForm, err.message);
      // Chaque vérification anti-robot ne sert qu'une fois : on en relance une pour le prochain essai
      if (window.turnstile && findForm.querySelector('.cf-turnstile')) window.turnstile.reset(findForm.querySelector('.cf-turnstile'));
    }
    btn.disabled = false;
  });

  // ---------- 2. Échange : champ « à la place » ----------
  form.addEventListener('change', (e) => {
    if (e.target.name === 'type') {
      const ex = $('[data-ret-exchange]');
      ex.hidden = e.target.value !== 'exchange';
      if (!ex.hidden) ex.querySelector('input').focus();
    }
  });

  // ---------- Photos et vidéo ----------
  async function shrink(file, max = 1600) {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(file); });
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(img.naturalWidth * scale); cv.height = Math.round(img.naturalHeight * scale);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(img.src);
    let blob = await new Promise((ok) => cv.toBlob(ok, 'image/webp', 0.85));
    if (!blob || blob.type !== 'image/webp') blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.86));
    return blob;
  }

  const upload = (blob, f) => new Promise((ok, ko) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/returns/upload?token=${encodeURIComponent(token)}`);
    xhr.setRequestHeader('content-type', blob.type);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) { f.progress = e.loaded / e.total; draw(); } };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText); } catch { /* vide */ }
      if (xhr.status >= 200 && xhr.status < 300) ok(data); else ko(new Error(data.error || 'Upload failed.'));
    };
    xhr.onerror = () => ko(new Error('Upload failed. Check your connection and try again.'));
    xhr.send(blob);
  });

  function draw() {
    const box = $('[data-ret-files]');
    box.innerHTML = files.map((f) => `
      <div class="ret-file ${f.status}" data-id="${f.id}">
        ${f.type === 'video' ? `<video src="${f.url}" muted playsinline preload="metadata"></video><span class="ret-tag">Video</span>` : `<img src="${f.url}" alt="">`}
        ${f.status === 'up' ? `<span class="ret-bar"><i style="width:${Math.round((f.progress || 0) * 100)}%"></i></span>` : ''}
        ${f.status === 'err' ? '<span class="ret-tag err">Failed</span>' : ''}
        <button type="button" class="ret-del" aria-label="Remove" data-del="${f.id}">×</button>
      </div>`).join('');
    const photos = files.filter((f) => f.type === 'photo').length;
    root.querySelector('[data-ret-photos]').closest('label').classList.toggle('is-off', photos >= maxPhotos);
    root.querySelector('[data-ret-video]').closest('label').classList.toggle('is-off', files.some((f) => f.type === 'video'));
  }

  root.addEventListener('click', (e) => {
    const id = e.target.closest('[data-del]')?.dataset.del;
    if (!id) return;
    const f = files.find((x) => String(x.id) === id);
    if (f) URL.revokeObjectURL(f.url);
    files = files.filter((x) => String(x.id) !== id);
    draw();
  });

  async function addFile(file, type) {
    const f = { id: ++seq, type, url: URL.createObjectURL(file), status: 'up', progress: 0 };
    files.push(f);
    draw();
    try {
      const blob = type === 'photo' && file.type !== 'image/gif' ? await shrink(file) : file;
      const data = await upload(blob, f);
      f.key = data.key;
      f.status = 'ok';
    } catch (err) {
      f.status = 'err';
      showError(form, err.message);
    }
    draw();
  }

  $('[data-ret-photos]').addEventListener('change', (e) => {
    showError(form, '');
    const room = maxPhotos - files.filter((f) => f.type === 'photo').length;
    const list = [...e.target.files].filter((x) => x.type.startsWith('image/'));
    if (list.length > room) showError(form, `You can add up to ${maxPhotos} photos.`);
    list.slice(0, Math.max(0, room)).forEach((x) => addFile(x, 'photo'));
    e.target.value = '';
  });
  $('[data-ret-video]').addEventListener('change', (e) => {
    showError(form, '');
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (files.some((f) => f.type === 'video')) return showError(form, 'You can add only 1 video.');
    if (file.size > 50 * 1024 * 1024) return showError(form, 'The video is too large (50 MB maximum). Try a shorter clip.');
    addFile(file, 'video');
  });

  // ---------- 3. Envoi ----------
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError(form, '');
    const items = [...form.querySelectorAll('[data-item]')].map((s) => ({ id: Number(s.dataset.item), qty: Number(s.value) })).filter((i) => i.qty > 0);
    const type = form.querySelector('[name=type]:checked')?.value;
    if (!items.length) return showError(form, 'Please select at least one item to return.');
    if (!type) return showError(form, 'Please choose a refund or an exchange.');
    if (type === 'exchange' && !form.exchange_note.value.trim()) return showError(form, 'Please tell us what you would like instead (size, colour…).');
    if (!form.reason.value) return showError(form, 'Please choose a reason.');
    if (form.description.value.trim().length < 5) return showError(form, 'Please describe the problem in a few words.');
    if (files.some((f) => f.status === 'up')) return showError(form, 'Please wait until your files are uploaded.');
    if (!files.some((f) => f.type === 'video' && f.status === 'ok')) return showError(form, 'Please add a video of the item: turn it slowly all the way around and show the problem clearly.');
    if (!form.consent.checked) return showError(form, 'Please accept the conditions to continue.');
    const btn = $('[data-ret-submit]');
    btn.disabled = true;
    try {
      const data = await post('/api/returns', {
        token, items, type, reason: form.reason.value,
        exchange_note: form.exchange_note.value, description: form.description.value,
        files: files.filter((f) => f.status === 'ok').map((f) => ({ key: f.key })),
      });
      $('[data-ret-number]').textContent = data.number;
      $('[data-ret-ordernum]').textContent = data.order;
      form.hidden = true;
      root.querySelector('.ret-intro').hidden = true;
      $('[data-ret-done]').hidden = false;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) { showError(form, err.message); }
    btn.disabled = false;
  });
})();
