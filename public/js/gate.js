// Écran d'entrée (admin + Postmark) : demande d'accès d'un appareil, choix du profil, code à 4 chiffres
(() => {
  const body = document.body;
  const app = body.dataset.app || 'admin';
  const next = body.dataset.next || '';
  const $ = (s, r = document) => r.querySelector(s);
  const post = async (url, data) => {
    const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data || {}) });
    let j = {}; try { j = await r.json(); } catch (_) { /* vide */ }
    if (!r.ok && !j.error) j.error = r.status === 429 ? 'Trop d\'essais d\'un coup. Patiente une minute.' : 'Connexion impossible. Réessaie.';
    return j;
  };

  // ---------- Nouvel appareil ----------
  const reqBtn = $('[data-request]');
  if (reqBtn) {
    reqBtn.addEventListener('click', async () => {
      reqBtn.disabled = true;
      const j = await post('/admin/gate/request', { app });
      if (j.error) { $('[data-new] [data-err]').textContent = j.error; reqBtn.disabled = false; return; }
      location.reload();
    });
  }
  if ($('[data-wait]')) {
    const poll = async () => {
      try {
        const r = await fetch('/admin/gate/status', { credentials: 'same-origin', cache: 'no-store' });
        const j = await r.json();
        if (j.status !== 'pending') { location.reload(); return; }
      } catch (_) { /* réseau : on réessaie */ }
      setTimeout(poll, 3000);
    };
    setTimeout(poll, 3000);
  }

  // ---------- Code ----------
  const pinBox = $('[data-pin]');
  if (!pinBox) return;
  const remind = pinBox.hasAttribute('data-remind');
  const dots = [...pinBox.querySelectorAll('[data-dots] i')];
  const err = pinBox.querySelector('[data-err]');
  let who = remind ? Number(pinBox.dataset.personId) : null;
  let code = '';
  let busy = false;
  const draw = () => dots.forEach((d, i) => d.classList.toggle('on', i < code.length));
  const shake = () => { const el = pinBox.querySelector('[data-dots]'); el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); if (navigator.vibrate) navigator.vibrate(120); };

  const pick = $('[data-pick]');
  function open(btn) {
    who = Number(btn.dataset.person);
    $('[data-pin-av]').innerHTML = btn.dataset.av;
    $('[data-pin-name]').textContent = btn.dataset.name;
    $('[data-pin-role]').textContent = btn.dataset.role;
    code = ''; draw(); err.textContent = '';
    pick.hidden = true; pinBox.hidden = false;
  }
  function close() {
    if (remind) { later(); return; }
    who = null; code = ''; draw();
    pinBox.hidden = true; pick.hidden = false;
  }
  async function later() {
    const j = await post('/admin/gate/later', { next });
    location.href = j.go || '/admin';
  }
  if (pick) {
    pick.querySelectorAll('[data-person]').forEach((b) => b.addEventListener('click', () => open(b)));
    const all = pick.querySelectorAll('[data-person]');
    if (all.length === 1) open(all[0]);
  }

  async function submit() {
    busy = true; body.classList.add('g-busy');
    const j = await post('/admin/gate/pin', { id: who, pin: code, app, next, remind: remind ? 1 : 0 });
    if (j.go) { try { sessionStorage.removeItem('loco_admin_boot'); } catch (_) { /* rien */ } location.href = j.go; return; }
    busy = false; body.classList.remove('g-busy');
    code = ''; draw(); shake();
    err.textContent = j.error || 'Code incorrect.';
    if (j.reload) setTimeout(() => location.reload(), 1500);
  }
  function press(k) {
    if (busy || who == null) return;
    if (k === 'del') { code = code.slice(0, -1); draw(); return; }
    if (k === 'left') { close(); return; }
    if (!/^\d$/.test(k) || code.length >= 4) return;
    err.textContent = '';
    code += k; draw();
    if (code.length === 4) setTimeout(submit, 120);
  }
  pinBox.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  document.addEventListener('keydown', (e) => {
    if (pinBox.hidden || e.metaKey || e.ctrlKey || e.altKey) return;
    let k = null;
    if (/^\d$/.test(e.key)) k = e.key; else if (e.key === 'Backspace') k = 'del'; else if (e.key === 'Escape') k = 'left';
    if (!k) return;
    e.preventDefault();
    const b = pinBox.querySelector(`[data-k="${k}"]`);
    if (b) { b.classList.add('press'); setTimeout(() => b.classList.remove('press'), 120); }
    press(k);
  });
})();
