// Statistiques : globe 3D des visiteurs (en direct), bulles d'info des graphiques
(() => {
  // ---------- Bulle d'info au survol des barres ----------
  const tip = document.querySelector('[data-chart-tip]');
  document.addEventListener('mousemove', (e) => {
    const g = e.target.closest?.('[data-tip]');
    if (!g || !tip) { if (tip) tip.hidden = true; return; }
    tip.textContent = g.dataset.tip;
    tip.hidden = false;
    tip.style.left = `${e.clientX}px`;
    tip.style.top = `${e.clientY - 12}px`;
  });

  // ---------- Globe ----------
  const canvas = document.querySelector('[data-globe]');
  if (!canvas || !window.GLOBE_DOTS) return;
  const ctx = canvas.getContext('2d');
  const RAD = Math.PI / 180;
  const raw = window.GLOBE_DOTS;
  const land = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) land[i] = (raw[i] / 10) * RAD;

  let live = []; let today = [];
  let lon0 = 4 * RAD; let lat0 = 36 * RAD; // centré sur l'Europe, un peu incliné
  let size = 0; let dpr = 1;
  let dragging = null; let lastMove = 0; let hover = null;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const resize = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    size = canvas.parentNode.clientWidth;
    canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
    canvas.width = size * dpr; canvas.height = size * dpr;
  };
  // Projection orthographique : (latitude, longitude) → point à l'écran, ou null si c'est derrière
  const project = (lat, lon) => {
    const cosc = Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(lon - lon0);
    if (cosc < 0) return null;
    const x = Math.cos(lat) * Math.sin(lon - lon0);
    const y = Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(lon - lon0);
    return [x, y, cosc];
  };

  function draw(t) {
    const R = size * 0.46; const cx = size / 2; const cy = size / 2;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    // Sphère
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e9edf2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d5dbe3'; ctx.lineWidth = 1; ctx.stroke();
    // Continents en petits points (plus pâles vers les bords)
    const dot = Math.max(1.2, size / 300);
    for (let i = 0; i < land.length; i += 2) {
      const p = project(land[i], land[i + 1]);
      if (!p) continue;
      ctx.fillStyle = `rgba(60, 70, 88, ${0.25 + p[2] * 0.6})`;
      ctx.fillRect(cx + p[0] * R - dot / 2, cy - p[1] * R - dot / 2, dot, dot);
    }
    // Visiteurs des dernières 24 h
    for (const [la, lo] of today) {
      const p = project(la * RAD, lo * RAD);
      if (!p) continue;
      ctx.fillStyle = `rgba(37, 125, 224, ${0.25 + p[2] * 0.35})`;
      ctx.beginPath(); ctx.arc(cx + p[0] * R, cy - p[1] * R, 3, 0, Math.PI * 2); ctx.fill();
    }
    // En ligne : point bleu avec une onde
    hover = null;
    const pulse = reduce ? 0.5 : (t / 1600) % 1;
    for (const v of live) {
      if (v.lat == null) continue;
      const p = project(v.lat * RAD, v.lon * RAD);
      if (!p) continue;
      const x = cx + p[0] * R; const y = cy - p[1] * R;
      ctx.strokeStyle = `rgba(37, 125, 224, ${0.6 * (1 - pulse)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 5 + pulse * 14, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#257de0'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (mouse && Math.hypot(mouse[0] - x, mouse[1] - y) < 12) hover = { v, x, y };
    }
    if (hover) {
      const label = `${hover.v.place || 'Lieu inconnu'} · ${hover.v.on}`;
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
      const w = ctx.measureText(label).width + 16;
      const bx = Math.min(size - w - 4, Math.max(4, hover.x - w / 2)); const by = hover.y - 34;
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.roundRect(bx, by, w, 24, 6); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillText(label, bx + 8, by + 16);
    }
  }

  let mouse = null;
  // Physique : le globe suit la souris, garde son élan quand on le lâche, ralentit en douceur,
  // puis la rotation automatique reprend progressivement (sans à-coup).
  const SPIN = 0.000095; // rotation automatique, en radians par milliseconde
  const MAXV = 0.012; // élan maximum
  const LAT = 80 * RAD;
  let vLon = 0; let vLat = 0; let spin = reduce ? 0 : SPIN; let prev = 0; let trail = [];
  const clampLat = (v) => Math.max(-LAT, Math.min(LAT, v));
  const loop = (t) => {
    const dt = prev ? Math.min(48, t - prev) : 16; prev = t;
    if (!dragging) {
      if (Math.abs(vLon) > 1e-6 || Math.abs(vLat) > 1e-6) {
        lon0 += vLon * dt;
        const lat = lat0 + vLat * dt;
        lat0 = clampLat(lat);
        if (lat !== lat0) vLat *= -0.3; // petit rebond aux pôles
        const f = Math.pow(0.9965, dt); // frottement : l'élan dure environ une seconde
        vLon *= f; vLat *= f;
        lastMove = t;
      } else { vLon = 0; vLat = 0; }
      // rotation automatique : reprend 1,5 s après le dernier geste, en accélérant doucement
      const target = !reduce && t - lastMove > 1500 ? SPIN : 0;
      spin += (target - spin) * (1 - Math.pow(0.9985, dt));
      lon0 += spin * dt;
    }
    draw(t);
    requestAnimationFrame(loop);
  };
  canvas.style.touchAction = 'none';
  canvas.style.cursor = 'grab';
  canvas.addEventListener('pointerdown', (e) => {
    dragging = [e.clientX, e.clientY, lon0, lat0];
    vLon = 0; vLat = 0; spin = 0;
    trail = [[performance.now(), lon0, lat0]];
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  });
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse = [e.clientX - r.left, e.clientY - r.top];
    if (!dragging) return;
    // bouton relâché sans que le navigateur l'ait signalé (hors de la fenêtre, trackpad…) : on arrête
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { stop(); return; }
    const k = 1 / (size * 0.46); // un pixel déplacé = un pixel de surface : le globe « colle » à la souris
    lon0 = dragging[2] - (e.clientX - dragging[0]) * k;
    const lat = dragging[3] + (e.clientY - dragging[1]) * k;
    lat0 = clampLat(lat);
    if (lat !== lat0) { dragging[3] -= lat - lat0; } // aux pôles, on repart de là sans « coller »
    const now = performance.now();
    trail.push([now, lon0, lat0]);
    while (trail.length > 2 && now - trail[0][0] > 100) trail.shift();
    lastMove = now;
  });
  function stop() {
    if (!dragging) return;
    dragging = null;
    canvas.style.cursor = 'grab';
    const now = performance.now();
    const first = trail[0]; const last = trail[trail.length - 1];
    // élan = vitesse des 100 dernières ms ; rien si la souris était immobile avant de lâcher
    if (!reduce && first && last && now - last[0] < 60 && last[0] - first[0] > 8) {
      const d = last[0] - first[0];
      vLon = Math.max(-MAXV, Math.min(MAXV, (last[1] - first[1]) / d));
      vLat = Math.max(-MAXV, Math.min(MAXV, (last[2] - first[2]) / d));
    }
    lastMove = now;
  }
  // Le globe ne tourne que tant que le bouton reste enfoncé : on écoute aussi la fenêtre entière
  canvas.addEventListener('pointerup', stop);
  canvas.addEventListener('pointercancel', stop);
  canvas.addEventListener('lostpointercapture', stop);
  addEventListener('pointerup', stop);
  addEventListener('blur', stop);
  canvas.addEventListener('dragstart', (e) => e.preventDefault());
  canvas.addEventListener('pointerleave', () => { mouse = null; });
  addEventListener('resize', resize);

  // ---------- Données en direct (toutes les 15 s) ----------
  const countEl = document.querySelector('[data-live-count]');
  const labelEl = document.querySelector('[data-live-label]');
  const listEl = document.querySelector('[data-live-list]');
  const sentence = document.querySelector('[data-live-sentence]');
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  async function refresh() {
    try {
      const r = await fetch('/admin/stats/live', { headers: { accept: 'application/json' } });
      if (!r.ok) return;
      const d = await r.json();
      live = d.live; today = d.today;
      countEl.textContent = d.count;
      labelEl.textContent = d.count > 1 ? 'visiteurs en ligne' : 'visiteur en ligne';
      if (sentence) sentence.innerHTML = d.count ? `<b>${d.count}</b> personne${d.count > 1 ? 's' : ''} sur le site en ce moment.` : '';
      listEl.innerHTML = d.live.slice(0, 6).map((v) => `<li><b>${esc(v.place || 'Lieu inconnu')}</b><span class="muted">regarde ${esc(v.on)}</span></li>`).join('')
        || '<li class="muted">Personne pour le moment. Le globe montre les visiteurs des dernières 24 h.</li>';
    } catch { /* réseau : on réessaie au prochain tour */ }
  }
  resize();
  refresh();
  setInterval(refresh, 15000);
  requestAnimationFrame(loop);
})();
