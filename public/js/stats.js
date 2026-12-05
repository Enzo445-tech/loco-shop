// Statistiques : globe 3D des visiteurs (en direct), bulles d'info des graphiques,
// et mode « écran de veille » plein écran pour l'iPad (globe sur fond étoilé, chiffres du jour, dernières commandes).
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

  if (!window.GLOBE_DOTS) return;
  const RAD = Math.PI / 180;
  const raw = window.GLOBE_DOTS;
  const land = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) land[i] = (raw[i] / 10) * RAD;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOME = [48.86, 2.35]; // la boutique (Paris) : les arcs de l'écran de veille y arrivent

  // ---------- Globe (clair dans la page, sombre et lumineux dans l'écran de veille) ----------
  // fit : 'width' (carré sur la largeur du parent) ou 'contain' (le plus grand carré qui tient dans le parent)
  function createGlobe(canvas, { dark = false, fit = 'width', scale = 0.46, arcs = false, touch = true } = {}) {
    const ctx = canvas.getContext('2d');
    const buckets = Array.from({ length: 10 }, () => []);
    let live = []; let today = [];
    let lon0 = 4 * RAD; let lat0 = (dark ? 28 : 36) * RAD; // centré sur l'Europe, un peu incliné
    let size = 0; let dpr = 1; let mouse = null; let hover = null;
    let dragging = null; let lastMove = 0; let running = false; let raf = 0;

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const p = canvas.parentNode;
      size = Math.floor(fit === 'contain' ? Math.min(p.clientWidth, p.clientHeight) : p.clientWidth);
      if (!size) return;
      canvas.style.width = `${size}px`; canvas.style.height = `${size}px`;
      canvas.width = size * dpr; canvas.height = size * dpr;
    };
    // Projection orthographique : (latitude, longitude) → [x, y, profondeur] ; profondeur < 0 = derrière
    const projectAll = (lat, lon) => [
      Math.cos(lat) * Math.sin(lon - lon0),
      Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(lon - lon0),
      Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(lon - lon0),
    ];
    const project = (lat, lon) => { const p = projectAll(lat, lon); return p[2] < 0 ? null : p; };
    const vec = (la, lo) => [Math.cos(la * RAD) * Math.cos(lo * RAD), Math.cos(la * RAD) * Math.sin(lo * RAD), Math.sin(la * RAD)];

    // Arc lumineux d'un visiteur vers la boutique (grand cercle qui s'élève au-dessus du globe)
    function arc(from, R, cx, cy, t) {
      const a = vec(from[0], from[1]); const b = vec(HOME[0], HOME[1]);
      const om = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
      if (om < 0.02) return;
      const lift = Math.min(0.32, om * 0.22);
      ctx.beginPath();
      let on = false;
      for (let i = 0; i <= 48; i++) {
        const f = i / 48;
        const s1 = Math.sin((1 - f) * om) / Math.sin(om); const s2 = Math.sin(f * om) / Math.sin(om);
        const x = s1 * a[0] + s2 * b[0]; const y = s1 * a[1] + s2 * b[1]; const z = s1 * a[2] + s2 * b[2];
        const p = projectAll(Math.asin(z), Math.atan2(y, x));
        const h = 1 + Math.sin(Math.PI * f) * lift;
        const px = p[0] * h; const py = p[1] * h;
        const visible = p[2] > 0 || px * px + py * py > 1;
        if (!visible) { on = false; continue; }
        const X = cx + px * R; const Y = cy - py * R;
        if (on) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
        on = true;
      }
      ctx.strokeStyle = 'rgba(124, 226, 255, 0.18)'; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.stroke();
      ctx.strokeStyle = 'rgba(160, 236, 255, 0.85)'; ctx.lineWidth = 1.4;
      ctx.setLineDash([3, 14]); ctx.lineDashOffset = reduce ? 0 : -t / 45; ctx.stroke();
      ctx.setLineDash([]);
    }

    function draw(t) {
      const R = size * scale; const cx = size / 2; const cy = size / 2;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);
      if (dark) {
        // Atmosphère : halo bleu autour de la planète
        const halo = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.32);
        halo.addColorStop(0, 'rgba(70, 150, 255, 0.42)'); halo.addColorStop(0.35, 'rgba(60, 120, 255, 0.14)'); halo.addColorStop(1, 'rgba(40, 90, 255, 0)');
        ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(cx, cy, R * 1.32, 0, Math.PI * 2); ctx.fill();
        const g = ctx.createRadialGradient(cx - R * 0.4, cy - R * 0.45, R * 0.05, cx, cy, R);
        g.addColorStop(0, '#1f3f73'); g.addColorStop(0.55, '#0c1d3d'); g.addColorStop(1, '#050c1c');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      } else {
        const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.35, R * 0.1, cx, cy, R);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#e9edf2');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#d5dbe3'; ctx.lineWidth = 1; ctx.stroke();
      }
      // Continents en petits points (plus pâles vers les bords)
      // (regroupés en 10 niveaux de transparence : un seul remplissage par niveau, beaucoup plus rapide)
      const dot = Math.max(1.2, size / (dark ? 330 : 300));
      const NB = 10;
      for (let k = 0; k < NB; k++) buckets[k].length = 0;
      for (let i = 0; i < land.length; i += 2) {
        const p = project(land[i], land[i + 1]);
        if (!p) continue;
        buckets[Math.min(NB - 1, Math.floor(p[2] * NB))].push(cx + p[0] * R - dot / 2, cy - p[1] * R - dot / 2);
      }
      for (let k = 0; k < NB; k++) {
        const b = buckets[k]; if (!b.length) continue;
        const z = (k + 0.5) / NB;
        ctx.fillStyle = dark ? `rgba(140, 195, 255, ${0.12 + z * 0.78})` : `rgba(60, 70, 88, ${0.25 + z * 0.6})`;
        ctx.beginPath();
        for (let j = 0; j < b.length; j += 2) ctx.rect(b[j], b[j + 1], dot, dot);
        ctx.fill();
      }
      if (dark) {
        // Bord éclairé et reflet doux
        ctx.strokeStyle = 'rgba(150, 200, 255, 0.35)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
        const sh = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, 0, cx - R * 0.45, cy - R * 0.5, R * 0.9);
        sh.addColorStop(0, 'rgba(255, 255, 255, 0.10)'); sh.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sh; ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
      }
      const liveColor = dark ? '124, 226, 255' : '37, 125, 224';
      const k = dark ? size / 600 : 1; // taille des points proportionnelle au grand globe
      // Visiteurs des dernières 24 h
      for (const [la, lo] of today) {
        const p = project(la * RAD, lo * RAD);
        if (!p) continue;
        ctx.fillStyle = `rgba(${liveColor}, ${0.25 + p[2] * 0.35})`;
        ctx.beginPath(); ctx.arc(cx + p[0] * R, cy - p[1] * R, 3 * k, 0, Math.PI * 2); ctx.fill();
      }
      // Arcs des visiteurs en ligne vers la boutique, et la boutique elle-même
      if (arcs) {
        for (const v of live.slice(0, 14)) if (v.lat != null) arc([v.lat, v.lon], R, cx, cy, t);
        const h = project(HOME[0] * RAD, HOME[1] * RAD);
        if (h) {
          const x = cx + h[0] * R; const y = cy - h[1] * R;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.18)'; ctx.beginPath(); ctx.arc(x, y, 9 * k, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 3.5 * k, 0, Math.PI * 2); ctx.fill();
        }
      }
      // En ligne : point avec une onde
      hover = null;
      const pulse = reduce ? 0.5 : (t / 1600) % 1;
      for (const v of live) {
        if (v.lat == null) continue;
        const p = project(v.lat * RAD, v.lon * RAD);
        if (!p) continue;
        const x = cx + p[0] * R; const y = cy - p[1] * R;
        ctx.strokeStyle = `rgba(${liveColor}, ${0.6 * (1 - pulse)})`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, (5 + pulse * 14) * k, 0, Math.PI * 2); ctx.stroke();
        if (dark) { ctx.fillStyle = `rgba(${liveColor}, 0.25)`; ctx.beginPath(); ctx.arc(x, y, 9 * k, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = dark ? '#c8f6ff' : '#257de0'; ctx.strokeStyle = dark ? 'rgba(124,226,255,.9)' : '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 5 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (mouse && Math.hypot(mouse[0] - x, mouse[1] - y) < 12) hover = { v, x, y };
      }
      if (hover && !dark) {
        const label = `${hover.v.place || 'Lieu inconnu'} · ${hover.v.on}`;
        ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        const w = ctx.measureText(label).width + 16;
        const bx = Math.min(size - w - 4, Math.max(4, hover.x - w / 2)); const by = hover.y - 34;
        ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.roundRect(bx, by, w, 24, 6); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillText(label, bx + 8, by + 16);
      }
    }

    // Physique : le globe suit le doigt ou la souris, garde son élan quand on le lâche, ralentit en douceur,
    // puis la rotation automatique reprend progressivement (sans à-coup).
    const SPIN = dark ? 0.00007 : 0.000095; // rotation automatique, en radians par milliseconde
    const MAXV = 0.012; // élan maximum
    const LAT = 80 * RAD;
    let vLon = 0; let vLat = 0; let spin = reduce ? 0 : SPIN; let prev = 0; let trail = [];
    const clampLat = (v) => Math.max(-LAT, Math.min(LAT, v));
    const step = (t) => {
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
      if (size) draw(t);
    };
    const loop = (t) => {
      if (!running) return;
      step(t);
      raf = requestAnimationFrame(loop);
    };
    if (touch) {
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
      const k = 1 / (size * scale); // un pixel déplacé = un pixel de surface : le globe « colle » au doigt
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
      // élan = vitesse des 100 dernières ms ; rien si le doigt était immobile avant de lâcher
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
    } // écran de veille : globe qu'on ne touche pas, il tourne tout seul

    return {
      resize,
      setData(l, t) { live = l || []; today = t || []; },
      start() { if (running) return; running = true; prev = 0; resize(); raf = requestAnimationFrame(loop); },
      stop() { running = false; cancelAnimationFrame(raf); },
    };
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  // ---------- Globe de la page (données en direct toutes les 15 s) ----------
  const pageCanvas = document.querySelector('[data-globe]');
  const pageGlobe = pageCanvas ? createGlobe(pageCanvas) : null;
  const countEl = document.querySelector('[data-live-count]');
  const labelEl = document.querySelector('[data-live-label]');
  const listEl = document.querySelector('[data-live-list]');
  const sentence = document.querySelector('[data-live-sentence]');
  function showLive(d) {
    pageGlobe?.setData(d.live, d.today);
    if (countEl) countEl.textContent = d.count;
    if (labelEl) labelEl.textContent = d.count > 1 ? 'visiteurs en ligne' : 'visiteur en ligne';
    if (sentence) sentence.innerHTML = d.count ? `<b>${d.count}</b> personne${d.count > 1 ? 's' : ''} sur le site en ce moment.` : '';
    if (listEl) {
      listEl.innerHTML = d.live.slice(0, 6).map((v) => `<li><b>${esc(v.place || 'Lieu inconnu')}</b><span class="muted">regarde ${esc(v.on)}</span></li>`).join('')
        || '<li class="muted">Personne pour le moment. Le globe montre les visiteurs des dernières 24 h.</li>';
    }
  }
  let ssOpen = false;
  async function refresh() {
    if (ssOpen) return; // l'écran de veille a ses propres données
    try {
      const r = await fetch('/admin/stats/live', { headers: { accept: 'application/json' } });
      if (r.ok) showLive(await r.json());
    } catch { /* réseau : on réessaie au prochain tour */ }
  }
  if (pageGlobe) {
    addEventListener('resize', () => { if (!ssOpen) pageGlobe.resize(); });
    pageGlobe.start();
    refresh();
    setInterval(refresh, 15000);
  }

  // ---------- Écran de veille (plein écran, pensé pour l'iPad en paysage) ----------
  const ss = document.querySelector('[data-ss]');
  const ssBtn = document.querySelector('[data-screensaver]');
  if (!ss || !ssBtn) return;
  const icon = (n, c) => (window.svgIcon ? window.svgIcon(n, c) : '');
  const eur = (c, dec = true) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: dec ? 2 : 0, maximumFractionDigits: dec ? 2 : 0 }).format((c || 0) / 100);
  const num = (n) => Math.round(n || 0).toLocaleString('fr-FR');
  const ago = (s) => {
    const d = new Date(String(s).replace(' ', 'T') + (String(s).includes('Z') ? '' : 'Z'));
    const m = Math.max(0, Math.round((Date.now() - d) / 60000));
    if (m < 1) return "à l'instant";
    if (m < 60) return `il y a ${m} min`;
    const h = Math.round(m / 60);
    if (h < 24) return `il y a ${h} h`;
    const j = Math.round(h / 24);
    return j === 1 ? 'hier' : `il y a ${j} jours`;
  };
  const shop = ss.dataset.shop || 'LOCO Clothings';
  ss.innerHTML = `
    <canvas class="ss-stars" aria-hidden="true"></canvas>
    <div class="ss-aurora" aria-hidden="true"><i></i><i></i><i></i></div>
    <header class="ss-top">
      <div class="ss-brand">${ss.dataset.logo ? `<img src="${esc(ss.dataset.logo)}" alt="${esc(shop)}">` : `<b>${esc(shop)}</b>`}<span class="ss-pill"><i></i>En direct</span></div>
      <div class="ss-clock"><b data-ss-time></b><span data-ss-date></span></div>
    </header>
    <div class="ss-main">
      <div class="ss-globe">
        <div class="ss-globe-box"><canvas aria-label="Globe des visiteurs"></canvas></div>
        <div class="ss-online"><b data-ss-online>0</b><span data-ss-online-l>visiteur en ligne</span></div>
      </div>
      <aside class="ss-side">
        <section class="ss-card ss-today">
          <h3>Aujourd'hui</h3>
          <div class="ss-big" data-ss-sales>0 €</div>
          <div class="ss-row">
            <div><b data-ss-orders>0</b><span>commandes</span></div>
            <div><b data-ss-visits>0</b><span>visites</span></div>
            <div><b data-ss-conv>—</b><span>conversion</span></div>
          </div>
          <div class="ss-cmp"><p data-ss-month></p><p data-ss-cmp></p></div>
        </section>
        <section class="ss-card ss-recent"><h3>Dernières commandes</h3><ul data-ss-recent></ul></section>
        <section class="ss-card ss-top3"><h3>Les plus vendus · 7 jours</h3><ul data-ss-top></ul></section>
      </aside>
    </div>
    <div class="ss-toast" data-ss-toast hidden></div>
    <div class="ss-btns">
      <button type="button" class="ss-close" data-ss-close aria-label="Quitter l'écran de veille">${icon('x')}<span>Quitter</span></button>
    </div>`;

  const $ = (s) => ss.querySelector(s);
  const bigGlobe = createGlobe($('.ss-globe-box canvas'), { dark: true, fit: 'contain', scale: 0.4, arcs: true, touch: false });

  // Chiffres qui défilent jusqu'à leur nouvelle valeur
  function tween(el, to, fmt) {
    const from = el._v ?? 0; el._v = to;
    if (reduce || from === to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(); const dur = 1200;
    const step = (t) => {
      const f = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - f, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (f < 1 && el._v === to) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // Horloge
  const timeEl = $('[data-ss-time]'); const dateEl = $('[data-ss-date]');
  const tick = () => {
    const d = new Date();
    timeEl.textContent = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    const date = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
    dateEl.textContent = date.charAt(0).toUpperCase() + date.slice(1);
  };

  // Phrases qui tournent sous le globe : ce que regardent les visiteurs

  // Nouvelle commande pendant que l'écran est allumé : grande carte au centre
  let lastOrder = null;
  const toast = $('[data-ss-toast]');
  function celebrate(o) {
    toast.innerHTML = `<span class="ss-toast-ic">${icon('bag')}</span><div><small>Nouvelle commande</small><b>${eur(o.total)}</b><span>${esc(o.number)}${o.place ? ` · ${esc(o.place)}` : ''}</span></div>`;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('show'));
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(() => { toast.classList.remove('show'); setTimeout(() => { toast.hidden = true; }, 600); }, 9000);
  }

  function render(d) {
    bigGlobe.setData(d.live, d.past);
    $('[data-ss-online]').textContent = num(d.count);
    $('[data-ss-online-l]').textContent = d.count > 1 ? 'visiteurs en ligne' : 'visiteur en ligne';
    const t = d.today; const y = d.yesterday;
    tween($('[data-ss-sales]'), t.sales, (v) => eur(v));
    tween($('[data-ss-orders]'), t.orders, num);
    tween($('[data-ss-visits]'), t.visits, num);
    $('[data-ss-conv]').textContent = t.visits ? `${(Math.round((t.orders / t.visits) * 1000) / 10).toLocaleString('fr-FR')} %` : '—';
    $('[data-ss-cmp]').innerHTML = `Hier : <b>${eur(y.sales)}</b> · ${num(y.orders)} commande${y.orders > 1 ? 's' : ''} · ${num(y.visits)} visite${y.visits > 1 ? 's' : ''}`;
    $('[data-ss-month]').innerHTML = `En ${esc(d.month.label)} : <b>${eur(d.month.sales)}</b> · ${num(d.month.orders)} commande${d.month.orders > 1 ? 's' : ''}`;
    $('[data-ss-recent]').innerHTML = d.recent.slice(0, 3).map((o) => `<li>
        ${o.image ? `<img src="${esc(o.image)}" alt="">` : '<span class="ss-noimg"></span>'}
        <div><b>${esc(o.number)}</b><span>${esc(o.place || '—')} · ${o.qty} article${o.qty > 1 ? 's' : ''}</span></div>
        <div class="r"><b>${eur(o.total)}</b><span>${ago(o.at)}</span></div></li>`).join('')
      || '<li class="ss-empty">Pas encore de commande.</li>';
    $('[data-ss-top]').innerHTML = d.top.map((p, i) => `<li><em>${i + 1}</em>${p.image ? `<img src="${esc(p.image)}" alt="">` : '<span class="ss-noimg"></span>'}<b>${esc(p.name)}</b><span>${num(p.qty)} vendu${p.qty > 1 ? 's' : ''}</span></li>`).join('')
      || '<li class="ss-empty">Rien cette semaine pour le moment.</li>';
    const newest = d.recent[0];
    if (newest) {
      if (lastOrder !== null && newest.id > lastOrder) celebrate(newest);
      lastOrder = Math.max(lastOrder ?? 0, newest.id);
    } else if (lastOrder === null) lastOrder = 0;
  }
  async function load() {
    try {
      const r = await fetch('/admin/stats/screen', { headers: { accept: 'application/json' } });
      if (r.ok) render(await r.json());
    } catch { /* réseau : on réessaie au prochain tour */ }
  }

  // Ciel étoilé (scintillement lent)
  const sky = $('.ss-stars'); const sctx = sky.getContext('2d');
  let stars = []; let skyRaf = 0;
  const sizeSky = () => {
    const dp = Math.min(2, devicePixelRatio || 1);
    sky.width = innerWidth * dp; sky.height = innerHeight * dp;
    sctx.setTransform(dp, 0, 0, dp, 0, 0);
    const n = Math.round((innerWidth * innerHeight) / 4200);
    stars = Array.from({ length: n }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: Math.random() * 1.1 + 0.25, a: Math.random() * 0.6 + 0.15, s: Math.random() * 0.002 + 0.0004, p: Math.random() * 6 }));
  };
  const drawSky = (t) => {
    sctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const s of stars) {
      sctx.globalAlpha = reduce ? s.a : s.a * (0.6 + 0.4 * Math.sin(t * s.s + s.p));
      sctx.fillStyle = '#dfeaff';
      sctx.beginPath(); sctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); sctx.fill();
    }
    sctx.globalAlpha = 1;
    skyRaf = requestAnimationFrame(drawSky);
  };

  // Garder l'écran allumé, cacher le curseur et le bouton Quitter quand on ne touche à rien
  let wake = null; let timers = []; let idle = 0;
  const keepAwake = async () => { try { if ('wakeLock' in navigator && !wake && document.visibilityState === 'visible') { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } } catch { /* refusé : tant pis */ } };
  const onVisible = () => { if (ssOpen && document.visibilityState === 'visible') { keepAwake(); load(); } };
  const awake = () => {
    ss.classList.add('ss-awake');
    clearTimeout(idle);
    idle = setTimeout(() => ss.classList.remove('ss-awake'), 3000);
  };
  const onResize = () => { sizeSky(); bigGlobe.resize(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  let wentFull = false;
  const onFs = () => { if (fsEl()) wentFull = true; else if (wentFull && ssOpen) close(); };

  function open() {
    if (ssOpen) return;
    ssOpen = true;
    ss.hidden = false;
    document.documentElement.classList.add('ss-on');
    pageGlobe?.stop();
    wentFull = false;
    const req = ss.requestFullscreen || ss.webkitRequestFullscreen;
    if (req) { try { const p = req.call(ss); if (p?.catch) p.catch(() => {}); } catch { /* pas de plein écran : la page couvre tout quand même */ } }
    requestAnimationFrame(() => {
      ss.classList.add('ss-in');
      sizeSky(); skyRaf = requestAnimationFrame(drawSky);
      bigGlobe.start();
    });
    tick(); load();
    timers = [setInterval(tick, 1000), setInterval(load, 15000)];
    keepAwake(); awake();
    addEventListener('resize', onResize);
    addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onVisible);
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    ss.addEventListener('pointermove', awake);
    ss.addEventListener('pointerdown', awake);
  }
  function close() {
    if (!ssOpen) return;
    ssOpen = false;
    timers.forEach(clearInterval); timers = [];
    clearTimeout(idle);
    cancelAnimationFrame(skyRaf);
    bigGlobe.stop();
    wake?.release().catch(() => {}); wake = null;
    removeEventListener('resize', onResize);
    removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVisible);
    document.removeEventListener('fullscreenchange', onFs);
    document.removeEventListener('webkitfullscreenchange', onFs);
    ss.removeEventListener('pointermove', awake);
    ss.removeEventListener('pointerdown', awake);
    if (fsEl()) { const ex = document.exitFullscreen || document.webkitExitFullscreen; try { const p = ex?.call(document); if (p?.catch) p.catch(() => {}); } catch { /* déjà sorti */ } }
    ss.classList.remove('ss-in', 'ss-awake');
    ss.hidden = true;
    document.documentElement.classList.remove('ss-on');
    if (pageGlobe) { pageGlobe.start(); refresh(); }
  }

  ssBtn.addEventListener('click', open);
  $('[data-ss-close]').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  // Raccourci : stats?ecran=1 ouvre directement l'écran de veille (pratique en favori sur l'iPad)
  if (new URLSearchParams(location.search).get('ecran') === '1') open();
})();
