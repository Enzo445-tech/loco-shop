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
  function createGlobe(canvas, { dark = false, fit = 'width', scale = 0.46, arcs = false, fixed = false, touch = true } = {}) {
    const ctx = canvas.getContext('2d');
    const buckets = Array.from({ length: 10 }, () => []);
    let live = []; let today = [];
    let lon0 = 4 * RAD; let lat0 = (dark ? 28 : 36) * RAD; // centré sur l'Europe, un peu incliné
    let size = 0; let dpr = 1; let mouse = null; let hover = null;
    let dragging = null; let lastMove = 0; let running = false; let raf = 0;

    // fixed : globe hors de la page (vidéo de l'écran de veille), taille donnée par setSize()
    const setSize = (px, ratio) => {
      if (px === size && ratio === dpr) return;
      size = px; dpr = ratio; canvas.width = Math.round(size * dpr); canvas.height = Math.round(size * dpr);
    };
    const resize = () => {
      if (fixed) return;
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
      canvas, setSize, step, resize,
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
      <button type="button" class="ss-close" data-ss-full hidden>${icon('expand')}<span>Plein écran</span></button>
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
  let toastOrder = null; let toastAt = 0; // pour la vidéo
  function celebrate(o) {
    toastOrder = o; toastAt = performance.now();
    toast.innerHTML = `<span class="ss-toast-ic">${icon('bag')}</span><div><small>Nouvelle commande</small><b>${eur(o.total)}</b><span>${esc(o.number)}${o.place ? ` · ${esc(o.place)}` : ''}</span></div>`;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add('show'));
    clearTimeout(celebrate.t);
    celebrate.t = setTimeout(() => { toast.classList.remove('show'); setTimeout(() => { toast.hidden = true; }, 600); }, 9000);
  }

  let ssData = null;
  function render(d) {
    ssData = d; cardsDirty = true;
    bigGlobe.setData(d.live, d.past);
    vGlobe?.setData(d.live, d.past);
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

  function open(e, forceVideo = false) {
    if (ssOpen) return;
    ssOpen = true;
    ss.hidden = false;
    document.documentElement.classList.add('ss-on');
    pageGlobe?.stop();
    wentFull = false;
    if ((isIOS || forceVideo) && canVideo) startVideo(); // iPad : vidéo en plein écran natif (cache la barre de l'iPad)
    else {
      const req = ss.requestFullscreen || ss.webkitRequestFullscreen;
      if (req) { try { const p = req.call(ss); if (p?.catch) p.catch(() => {}); } catch { /* pas de plein écran : la page couvre tout quand même */ } }
    }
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
    stopVideo();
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

  // ---------- Écran de veille en vidéo (iPad) ----------
  // Sur iPad, une page web ne peut pas cacher la barre du haut (heure, batterie), surtout depuis l'icône de l'écran
  // d'accueil. Seule une vidéo le peut : toute la scène est donc dessinée image par image dans un canvas, filmée en direct
  // (captureStream) et ouverte dans le lecteur vidéo natif de l'iPad. « OK » dans le lecteur = quitter l'écran de veille.
  const isIOS = /iP(ad|hone|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const canVideo = typeof HTMLCanvasElement !== 'undefined' && 'captureStream' in HTMLCanvasElement.prototype;
  const FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif';
  let vGlobe = null; let vCanvas = null; let vCtx = null; let video = null; let vStream = null; let vTimer = 0;
  let vW = 0; let vH = 0; let vR = 1; let vStars = []; let vT0 = 0;
  const shown = { sales: 0, orders: 0, visits: 0 }; // chiffres qui défilent jusqu'à leur valeur
  // Calques mis de côté (fond, cartes) : redessinés seulement quand il faut, pour tenir 60 images par seconde
  let bgL = null; let bgAt = 0; let cardsL = null; let cardsAt = 0; let cardsDirty = true;
  // Cadence qui s'adapte à l'appareil : 60 images par seconde, ou 30 bien régulières si l'iPad ne suit pas
  // (mieux que 45 irrégulières : micro-saccades). La finesse de l'image ne baisse jamais.
  const LEVELS = [{ R: 2, fps: 60 }, { R: 2, fps: 30 }]; // l'image reste toujours nette (finesse 2)
  let level = 0;
  const starB = Array.from({ length: 6 }, () => []);
  const layer = (l) => { l = l || document.createElement('canvas'); if (l.width !== vCanvas.width || l.height !== vCanvas.height) { l.width = vCanvas.width; l.height = vCanvas.height; } return l; };
  // Petit rapport technique envoyé à l'admin (lu par Claude pour corriger un souci sur l'iPad) : rien de personnel
  const diag = { ua: navigator.userAgent.slice(0, 180), standalone: navigator.standalone === true, gif: '', fps: 0, paintMs: 0, R: 0, fs: false, errors: [] };
  const sendDiag = () => { try { fetch('/admin/stats/diag', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(diag), keepalive: true }).catch(() => {}); } catch { /* rien */ } };
  const imgs = new Map();
  const getImg = (url) => {
    if (!url) return null;
    let im = imgs.get(url);
    if (!im) { im = new Image(); im.src = url; imgs.set(url, im); }
    return im.complete && im.naturalWidth ? im : null;
  };

  // Taille de la vidéo : l'écran entier de l'iPad, dans le sens où il est tenu
  function videoSize() {
    const land = innerWidth >= innerHeight;
    const a = Math.max(screen.width, screen.height); const b = Math.min(screen.width, screen.height);
    const W = land ? a : b; const H = land ? b : a;
    const R = Math.max(1, Math.min(LEVELS[level].R, devicePixelRatio || 1, 2400 / W));
    if (W === vW && H === vH && R === vR) return;
    vW = W; vH = H; vR = R; diag.R = R;
    bgAt = -1e9; cardsDirty = true;
    vCanvas.width = Math.round(W * R); vCanvas.height = Math.round(H * R);
    const n = Math.round((W * H) / 4200);
    vStars = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.1 + 0.25, a: Math.random() * 0.6 + 0.15, s: Math.random() * 0.002 + 0.0004, p: Math.random() * 6 }));
  }

  // Petits outils de dessin
  const font = (w, px) => `${w} ${px}px ${FONT}`;
  const rrect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const spaced = (c, text, x, y, sp, align = 'left') => { // lettres espacées (titres en capitales)
    let w = 0; for (const ch of text) w += c.measureText(ch).width + sp;
    w -= sp;
    let cx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    const a = c.textAlign; c.textAlign = 'left';
    for (const ch of text) { c.fillText(ch, cx, y); cx += c.measureText(ch).width + sp; }
    c.textAlign = a;
    return w;
  };
  const fit = (c, text, max) => { // coupe avec « … » si trop long
    text = String(text ?? '');
    if (c.measureText(text).width <= max) return text;
    while (text.length > 1 && c.measureText(`${text}…`).width > max) text = text.slice(0, -1);
    return `${text}…`;
  };
  const cover = (c, im, x, y, w, h, r) => {
    c.save(); rrect(c, x, y, w, h, r); c.clip();
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x, y, w, h);
    if (im) {
      const k = Math.max(w / im.naturalWidth, h / im.naturalHeight);
      const iw = im.naturalWidth * k; const ih = im.naturalHeight * k;
      c.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    }
    c.restore();
  };
  const MUTED = 'rgba(234, 242, 255, .55)';
  const WHITE = '#eaf2ff';

  // Cartes de droite : chaque fonction dessine sa carte (si draw) et renvoie sa hauteur
  function cardBox(c, x, y, w, h, draw) {
    if (!draw) return;
    const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
    g.addColorStop(0, 'rgba(255,255,255,.085)'); g.addColorStop(1, 'rgba(255,255,255,.025)');
    c.fillStyle = 'rgba(8, 18, 40, .35)'; rrect(c, x, y, w, h, 20); c.fill();
    c.fillStyle = g; rrect(c, x, y, w, h, 20); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.1)'; c.lineWidth = 1; rrect(c, x + 0.5, y + 0.5, w - 1, h - 1, 20); c.stroke();
  }
  function cardTitle(c, text, x, y) {
    c.font = font(600, 11.5); c.fillStyle = MUTED; c.textBaseline = 'top';
    spaced(c, text.toUpperCase(), x, y, 1.8);
  }
  function todayCard(c, d, x, y, w, cp, draw) {
    const p = cp ? 14 : 18; const px = 22;
    const big = cp ? 46 : Math.min(60, Math.max(40, vW * 0.044));
    const h = p + 14 + (cp ? 8 : 10) + big * 1.08 + (cp ? 8 : 14) + 26 + 18 + (cp ? 10 : 14) + 1 + (cp ? 9 : 12) + 18 + 4 + 18 + p;
    if (!draw) return h;
    cardBox(c, x, y, w, h, true);
    let cy = y + p;
    cardTitle(c, "Aujourd'hui", x + px, cy); cy += 14 + (cp ? 8 : 10);
    c.font = font(250, big); c.textBaseline = 'top';
    const g = c.createLinearGradient(x + px, 0, x + px + w * 0.6, 0); g.addColorStop(0.3, '#fff'); g.addColorStop(1, '#a9eeff');
    c.fillStyle = g; c.fillText(eur(shown.sales), x + px, cy); cy += big * 1.08 + (cp ? 8 : 14);
    const t = d.today; const colW = (w - px * 2) / 3;
    const conv = t.visits ? `${(Math.round((t.orders / t.visits) * 1000) / 10).toLocaleString('fr-FR')} %` : '—';
    [[num(shown.orders), 'commandes'], [num(shown.visits), 'visites'], [conv, 'conversion']].forEach(([v, l], i) => {
      c.font = font(300, cp ? 21 : 24); c.fillStyle = WHITE; c.fillText(v, x + px + i * colW, cy);
      c.font = font(400, 12); c.fillStyle = MUTED; c.fillText(l, x + px + i * colW, cy + 28);
    });
    cy += 26 + 18 + (cp ? 10 : 14);
    c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(x + px, cy, w - px * 2, 1); cy += 1 + (cp ? 9 : 12);
    const y2 = d.yesterday;
    const line = (parts, yy) => { // segments [texte, gras]
      let xx = x + px;
      for (const [txt, bold] of parts) { c.font = font(bold ? 500 : 400, 13); c.fillStyle = bold ? WHITE : MUTED; c.fillText(txt, xx, yy); xx += c.measureText(txt).width; }
    };
    line([[`En ${d.month.label} : `], [eur(d.month.sales), 1], [` · ${num(d.month.orders)} commande${d.month.orders > 1 ? 's' : ''}`]], cy); cy += 22;
    line([['Hier : '], [eur(y2.sales), 1], [` · ${num(y2.orders)} commande${y2.orders > 1 ? 's' : ''} · ${num(y2.visits)} visite${y2.visits > 1 ? 's' : ''}`]], cy);
    return h;
  }
  function recentCard(c, d, x, y, w, cp, draw) {
    const p = cp ? 14 : 18; const px = 22; const im = cp ? 34 : 40; const gap = cp ? 8 : 10;
    const list = d.recent.slice(0, 3);
    const rows = list.length || 1;
    const h = p + 14 + (cp ? 8 : 10) + rows * im + (rows - 1) * gap + p;
    if (!draw) return h;
    cardBox(c, x, y, w, h, true);
    let cy = y + p;
    cardTitle(c, 'Dernières commandes', x + px, cy); cy += 14 + (cp ? 8 : 10);
    if (!list.length) { c.font = font(400, 13); c.fillStyle = MUTED; c.fillText('Pas encore de commande.', x + px, cy + 10); return h; }
    for (const o of list) {
      cover(c, getImg(o.image), x + px, cy, im, im, 10);
      const tx = x + px + im + 12; const right = x + w - px;
      c.textBaseline = 'top'; c.textAlign = 'right';
      c.font = font(600, 14); c.fillStyle = WHITE; c.fillText(eur(o.total), right, cy + im / 2 - 17);
      c.font = font(400, 12); c.fillStyle = MUTED; c.fillText(ago(o.at), right, cy + im / 2 + 2);
      const rw = Math.max(c.measureText(ago(o.at)).width, 70) + 16;
      c.textAlign = 'left';
      c.font = font(600, 14); c.fillStyle = WHITE; c.fillText(fit(c, o.number, right - rw - tx), tx, cy + im / 2 - 17);
      c.font = font(400, 12); c.fillStyle = MUTED; c.fillText(fit(c, `${o.place || '—'} · ${o.qty} article${o.qty > 1 ? 's' : ''}`, right - rw - tx), tx, cy + im / 2 + 2);
      cy += im + gap;
    }
    return h;
  }
  function topCard(c, d, x, y, w, cp, draw) {
    const p = cp ? 14 : 18; const px = 22; const im = cp ? 30 : 34; const gap = cp ? 8 : 10;
    const list = d.top.slice(0, 3); const rows = list.length || 1;
    const h = p + 14 + (cp ? 8 : 10) + rows * im + (rows - 1) * gap + p;
    if (!draw) return h;
    cardBox(c, x, y, w, h, true);
    let cy = y + p;
    cardTitle(c, 'Les plus vendus · 7 jours', x + px, cy); cy += 14 + (cp ? 8 : 10);
    if (!list.length) { c.font = font(400, 13); c.fillStyle = MUTED; c.fillText('Rien cette semaine pour le moment.', x + px, cy + 8); return h; }
    list.forEach((pr, i) => {
      c.textBaseline = 'middle';
      c.font = font(600, 14); c.fillStyle = 'rgba(124, 226, 255, .85)'; c.fillText(String(i + 1), x + px, cy + im / 2);
      cover(c, getImg(pr.image), x + px + 26, cy, im, im, 9);
      const right = x + w - px; const sold = `${num(pr.qty)} vendu${pr.qty > 1 ? 's' : ''}`;
      c.font = font(400, 12); c.fillStyle = MUTED; c.textAlign = 'right'; c.fillText(sold, right, cy + im / 2);
      const sw = c.measureText(sold).width + 14; c.textAlign = 'left';
      const tx = x + px + 26 + im + 12;
      c.font = font(600, 14); c.fillStyle = WHITE; c.fillText(fit(c, pr.name, right - sw - tx), tx, cy + im / 2);
      cy += im + gap;
    });
    c.textBaseline = 'top';
    return h;
  }

  // Une image de la vidéo
  function paint(t) {
    const c = vCtx; const W = vW; const H = vH; const d = ssData;
    c.setTransform(vR, 0, 0, vR, 0, 0);
    c.textBaseline = 'top'; c.textAlign = 'left';
    // Fond : nuit bleue, halos qui dérivent lentement (calque refait 5 fois par seconde), étoiles qui scintillent
    if (t - bgAt > 200) {
      bgL = layer(bgL); bgAt = t;
      paintBg(bgL.getContext('2d'), W, H, t);
    }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bgL, 0, 0); c.setTransform(vR, 0, 0, vR, 0, 0);
    c.fillStyle = '#dfeaff';
    for (let k = 0; k < 6; k++) starB[k].length = 0;
    for (const s of vStars) {
      const a = reduce ? s.a : s.a * (0.6 + 0.4 * Math.sin(t * s.s + s.p));
      starB[Math.min(5, Math.floor(a * 8))].push(s);
    }
    for (let k = 0; k < 6; k++) {
      if (!starB[k].length) continue;
      c.globalAlpha = (k + 0.5) / 8; c.beginPath();
      for (const s of starB[k]) { c.moveTo(s.x + s.r, s.y); c.arc(s.x, s.y, s.r, 0, Math.PI * 2); }
      c.fill();
    }
    c.globalAlpha = 1;
    paintTop(c, W, H, t, d);
  }
  function paintBg(c, W, H, t) {
    c.setTransform(vR, 0, 0, vR, 0, 0);
    const bg = c.createRadialGradient(W * 0.32, H * 0.55, 0, W * 0.32, H * 0.55, Math.max(W, H) * 0.85);
    bg.addColorStop(0, '#0d2148'); bg.addColorStop(0.45, '#071027'); bg.addColorStop(1, '#02050d');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const drift = reduce ? 0 : Math.sin((t - vT0) / 19000);
    for (const [x, y, r, col] of [[-0.18 * W + 0.04 * W * drift, -0.32 * W, 0.35 * W, '64, 120, 255, .24'], [W * 1.05 - 0.03 * W * drift, H + 0.05 * W, 0.3 * W, '150, 90, 255, .20'], [W * 0.48, H * 0.45 + 0.03 * H * drift, 0.2 * W, '0, 200, 255, .08']]) {
      const g = c.createRadialGradient(x + r, y + r, 0, x + r, y + r, r);
      g.addColorStop(0, `rgba(${col})`); g.addColorStop(0.62, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.fillRect(x, y, r * 2, r * 2);
    }
  }
  function paintTop(c, W, H, t, d) {
    c.textBaseline = 'top'; c.textAlign = 'left';
    const land = W >= H;
    const padX = 40; const top = land ? 128 : 130; const bottom = 30;
    // En-tête : logo, « En direct », horloge
    const logo = logoFrame(t);
    let bx = padX;
    if (logo) { const lh = 34; const lw = (logo.w / logo.h) * lh; c.drawImage(logo.im, bx, 26 + 15 - lh / 2, lw, lh); bx += lw + 18; }
    else if (!ss.dataset.logo) { c.font = font(700, 20); c.fillStyle = WHITE; c.textBaseline = 'middle'; bx += spaced(c, shop.toUpperCase(), bx, 41, 6) + 18; c.textBaseline = 'top'; }
    c.font = font(600, 11.5);
    const pw = 13 + 7 + 8 + c.measureText('EN DIRECT').width + 9 * 1.6 + 13;
    rrect(c, bx, 26, pw, 30, 15); c.fillStyle = 'rgba(124, 226, 255, .08)'; c.fill(); c.strokeStyle = 'rgba(124, 226, 255, .25)'; c.stroke();
    const blink = reduce ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(((t % 2000) / 2000) * Math.PI * 2));
    c.globalAlpha = blink; c.fillStyle = '#7ce2ff'; c.beginPath(); c.arc(bx + 13 + 3.5, 41, 3.5, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    c.fillStyle = '#a9eeff'; c.textBaseline = 'middle'; spaced(c, 'EN DIRECT', bx + 13 + 7 + 8, 41.5, 1.6); c.textBaseline = 'top';
    const now = new Date();
    const hh = now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
    let date = now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/Paris' });
    date = date.charAt(0).toUpperCase() + date.slice(1);
    const cs = Math.min(66, Math.max(40, W * 0.046));
    c.textAlign = 'right'; c.font = font(200, cs); c.fillStyle = WHITE; c.fillText(hh, W - padX, 26);
    c.font = font(400, 15); c.fillStyle = 'rgba(234, 242, 255, .6)'; c.fillText(date, W - padX, 26 + cs + 6); c.textAlign = 'left';

    // Zones : globe et cartes
    const cp = H <= 880;
    let ga; let cards;
    if (land) {
      const sideW = Math.max(340, W * 0.34);
      ga = { x: padX, y: top, w: W - padX * 2 - 32 - sideW, h: H - top - bottom };
      cards = { x: W - padX - sideW, w: sideW };
    } else {
      const w2 = (W - padX * 2 - 14) / 2;
      const hT = d ? todayCard(c, d, 0, 0, W - padX * 2, cp, false) : 0;
      const hB = d ? Math.max(recentCard(c, d, 0, 0, w2, cp, false), topCard(c, d, 0, 0, w2, cp, false)) : 0;
      ga = { x: padX, y: top, w: W - padX * 2, h: H - top - bottom - hT - hB - 28 };
      cards = { portrait: true, y: H - bottom - hB - 14 - hT, hT, w2 };
    }
    // Globe
    const gs = Math.floor(Math.min(ga.w, ga.h));
    if (gs > 50) {
      vGlobe.setSize(gs, vR); vGlobe.step(t);
      c.drawImage(vGlobe.canvas, ga.x + (ga.w - gs) / 2, ga.y + (ga.h - gs) / 2, gs, gs);
    }
    // En ligne + phrase
    if (d) {
      const os = Math.min(72, Math.max(48, W * 0.055));
      const oy = ga.y + ga.h - 10 - 6 - 14 - os;
      c.save(); c.shadowColor = 'rgba(124, 226, 255, .45)'; c.shadowBlur = 30;
      c.font = font(200, os); c.fillStyle = '#c8f6ff'; c.fillText(num(d.count), ga.x, oy); c.restore();
      c.font = font(600, 12); c.fillStyle = MUTED; spaced(c, (d.count > 1 ? 'visiteurs en ligne' : 'visiteur en ligne').toUpperCase(), ga.x, oy + os + 6, 1.7);
    }
    // Cartes (calque refait quand les chiffres changent, et chaque seconde pour « il y a … min »)
    if (d && (cardsDirty || t - cardsAt > 1000)) {
      cardsL = layer(cardsL); cardsAt = t; cardsDirty = false;
      const k = cardsL.getContext('2d');
      k.setTransform(1, 0, 0, 1, 0, 0); k.clearRect(0, 0, cardsL.width, cardsL.height); k.setTransform(vR, 0, 0, vR, 0, 0);
      paintCards(k, d, W, H, cards, cp, padX, top, bottom);
    }
    if (d && cardsL) { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cardsL, 0, 0); c.setTransform(vR, 0, 0, vR, 0, 0); }
    paintToast(c, W, H, t);
  }
  function paintCards(c, d, W, H, cards, cp, padX, top, bottom) {
    c.textBaseline = 'top'; c.textAlign = 'left';
    {
      if (cards.portrait) {
        todayCard(c, d, padX, cards.y, W - padX * 2, cp, true);
        const y2 = cards.y + cards.hT + 14;
        recentCard(c, d, padX, y2, cards.w2, cp, true);
        topCard(c, d, padX + cards.w2 + 14, y2, cards.w2, cp, true);
      } else {
        const g = cp ? 10 : 14;
        const avail = H - top - bottom;
        const hs = [todayCard(c, d, 0, 0, cards.w, cp, false), recentCard(c, d, 0, 0, cards.w, cp, false), topCard(c, d, 0, 0, cards.w, cp, false)];
        if (hs[0] + hs[1] + hs[2] + 2 * g > avail) hs.pop(); // pas la place : sans les plus vendus
        const total = hs.reduce((a, b) => a + b, 0) + g * (hs.length - 1);
        let y = top + Math.max(0, (avail - total) / 2);
        [todayCard, recentCard, topCard].slice(0, hs.length).forEach((fn, i) => { fn(c, d, cards.x, y, cards.w, cp, true); y += hs[i] + g; });
      }
    }
  }
  function paintToast(c, W, H, t) {
    // Nouvelle commande : grande carte au centre pendant 9 secondes
    if (toastOrder) {
      const e = t - toastAt;
      if (e > 9600) toastOrder = null;
      else {
        const a = e < 600 ? e / 600 : e > 9000 ? 1 - (e - 9000) / 600 : 1;
        const o = toastOrder; const sub = `${o.number}${o.place ? ` · ${o.place}` : ''}`;
        c.font = font(300, 46); const tw = Math.max(c.measureText(eur(o.total)).width, (c.font = font(400, 15), c.measureText(sub).width), 200);
        const bw = 38 + 66 + 22 + tw + 38; const bh = 132;
        const x = (W - bw) / 2; const y = (H - bh) / 2 + (1 - a) * 12;
        c.globalAlpha = Math.max(0, a);
        c.save(); c.shadowColor = 'rgba(124, 226, 255, .3)'; c.shadowBlur = 80;
        rrect(c, x, y, bw, bh, 28); c.fillStyle = 'rgba(10, 26, 52, .92)'; c.fill(); c.restore();
        c.strokeStyle = 'rgba(124, 226, 255, .35)'; rrect(c, x + 0.5, y + 0.5, bw - 1, bh - 1, 28); c.stroke();
        c.fillStyle = 'rgba(124, 226, 255, .14)'; c.beginPath(); c.arc(x + 38 + 33, y + bh / 2, 33, 0, Math.PI * 2); c.fill();
        // sac (icône au trait)
        c.strokeStyle = '#a9eeff'; c.lineWidth = 2; const ix = x + 38 + 33; const iy = y + bh / 2;
        rrect(c, ix - 11, iy - 6, 22, 18, 3); c.stroke();
        c.beginPath(); c.arc(ix, iy - 6, 6, Math.PI, 0); c.stroke(); c.lineWidth = 1;
        const tx = x + 38 + 66 + 22;
        c.font = font(600, 12); c.fillStyle = '#a9eeff'; spaced(c, 'NOUVELLE COMMANDE', tx, y + 24, 1.9);
        c.font = font(300, 46); c.fillStyle = WHITE; c.fillText(eur(o.total), tx, y + 42);
        c.font = font(400, 15); c.fillStyle = 'rgba(234, 242, 255, .7)'; c.fillText(sub, tx, y + 96);
        c.globalAlpha = 1;
      }
    }
  }

  // ---------- Logo animé (GIF) dans la vidéo ----------
  // Un canvas ne dessine que la première image d'un GIF : on le décode ici (images + durées), en petit, pour l'animer.
  async function decodeGif(url, px) {
    const buf = new Uint8Array(await (await fetch(url)).arrayBuffer());
    if (String.fromCharCode(buf[0], buf[1], buf[2]) !== 'GIF') return null;
    let pos = 6;
    const u16 = () => { const v = buf[pos] | (buf[pos + 1] << 8); pos += 2; return v; };
    const W = u16(); const H = u16(); const flags = buf[pos++]; pos += 2;
    const readTable = (n) => { const t = buf.subarray(pos, pos + n * 3); pos += n * 3; return t; };
    const gct = flags & 0x80 ? readTable(2 << (flags & 7)) : null;
    const screen = new Uint8ClampedArray(W * H * 4);
    // Réduction par moyenne de blocs (couleurs pondérées par l'opacité, pour des bords propres)
    const shrink = (src, sw, sh, dw, dh) => {
      const out = new ImageData(dw, dh); const o = out.data;
      for (let y = 0; y < dh; y++) {
        const y0 = Math.floor((y * sh) / dh); const y1 = Math.max(y0 + 1, Math.floor(((y + 1) * sh) / dh));
        for (let x = 0; x < dw; x++) {
          const x0 = Math.floor((x * sw) / dw); const x1 = Math.max(x0 + 1, Math.floor(((x + 1) * sw) / dw));
          let r = 0; let g = 0; let b = 0; let a = 0; let n = 0;
          for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
            const p = (yy * sw + xx) * 4; const al = src[p + 3];
            r += src[p] * al; g += src[p + 1] * al; b += src[p + 2] * al; a += al; n++;
          }
          const q = (y * dw + x) * 4;
          if (a) { o[q] = r / a; o[q + 1] = g / a; o[q + 2] = b / a; }
          o[q + 3] = a / n;
        }
      }
      return out;
    };
    const scale = px / Math.max(W, H);
    const frames = []; const delays = [];
    let delay = 100; let transp = -1; let disposal = 0;
    const subBlocks = () => { const out = []; let len; while ((len = buf[pos++])) { out.push(buf.subarray(pos, pos + len)); pos += len; } return out; };
    const lzw = (minSize, data, count) => { // décompression LZW du GIF
      const out = new Uint8Array(count);
      const clear = 1 << minSize; const eoi = clear + 1;
      let size = minSize + 1; let mask = (1 << size) - 1; let next = eoi + 1;
      const prefix = new Int16Array(4096); const suffix = new Uint8Array(4096); const stack = new Uint8Array(4097);
      let old = -1; let first = 0; let o = 0; let bits = 0; let acc = 0;
      for (let i = 0; i < data.length && o < count; i++) {
        acc |= data[i] << bits; bits += 8;
        while (bits >= size && o < count) {
          let code = acc & mask; acc >>>= size; bits -= size;
          if (code === clear) { size = minSize + 1; mask = (1 << size) - 1; next = eoi + 1; old = -1; continue; }
          if (code === eoi) { i = data.length; break; }
          if (old === -1) { out[o++] = suffix[code] = code; old = code; first = code; continue; }
          const inCode = code; let sp = 0;
          if (code >= next) { stack[sp++] = first; code = old; }
          while (code > clear) { stack[sp++] = suffix[code]; code = prefix[code]; }
          first = code < clear ? code : suffix[code]; stack[sp++] = first;
          while (sp && o < count) out[o++] = stack[--sp];
          if (next < 4096) { prefix[next] = old; suffix[next] = first; next++; if (next > mask && size < 12) { size++; mask = (1 << size) - 1; } }
          old = inCode;
        }
      }
      return out;
    };
    while (pos < buf.length) {
      const b = buf[pos++];
      if (b === 0x3B) break; // fin
      if (b === 0x21) { // extension
        const label = buf[pos++];
        if (label === 0xF9) {
          const blk = subBlocks()[0];
          disposal = (blk[0] >> 2) & 7; delay = Math.max(20, ((blk[1] | (blk[2] << 8)) || 10) * 10); transp = blk[0] & 1 ? blk[3] : -1;
        } else subBlocks();
        continue;
      }
      if (b !== 0x2C) break;
      const x = u16(); const y = u16(); const w = u16(); const h = u16(); const f = buf[pos++];
      const lct = f & 0x80 ? readTable(2 << (f & 7)) : null;
      const interlace = f & 0x40;
      const minSize = buf[pos++];
      const parts = subBlocks(); let total = 0; for (const p of parts) total += p.length;
      const data = new Uint8Array(total); let off = 0; for (const p of parts) { data.set(p, off); off += p.length; }
      const idx = lzw(minSize, data, w * h);
      const table = lct || gct;
      const saved = disposal === 3 ? screen.slice() : null;
      const rows = []; // lignes entrelacées : ordre 0,8,… puis 4,… puis 2,… puis 1,…
      if (interlace) { for (const [s, st] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let r = s; r < h; r += st) rows.push(r); } else for (let r = 0; r < h; r++) rows.push(r);
      for (let i = 0; i < h; i++) {
        const ry = y + rows[i]; if (ry >= H) continue;
        for (let j = 0; j < w; j++) {
          const c = idx[i * w + j]; if (c === transp || x + j >= W) continue;
          const p = (ry * W + x + j) * 4;
          screen[p] = table[c * 3]; screen[p + 1] = table[c * 3 + 1]; screen[p + 2] = table[c * 3 + 2]; screen[p + 3] = 255;
        }
      }
      const fr = document.createElement('canvas'); const fw = Math.max(1, Math.round(W * scale)); const fh = Math.max(1, Math.round(H * scale));
      fr.width = fw; fr.height = fh;
      fr.getContext('2d').putImageData(shrink(screen, W, H, fw, fh), 0, 0);
      frames.push(fr); delays.push(delay);
      if (disposal === 2) { for (let r = y; r < Math.min(H, y + h); r++) screen.fill(0, (r * W + x) * 4, (r * W + Math.min(W, x + w)) * 4); }
      else if (disposal === 3 && saved) screen.set(saved);
      transp = -1; disposal = 0; delay = 100;
    }
    if (!frames.length) return null;
    return { frames, delays, total: delays.reduce((a, b) => a + b, 0), w: W, h: H };
  }
  async function decodeNative(url, px) { // décodeur du navigateur (WebCodecs), quand il existe
    if (!('ImageDecoder' in window)) return null;
    const res = await fetch(url);
    const dec = new window.ImageDecoder({ data: await res.arrayBuffer(), type: 'image/gif' });
    await dec.tracks.ready;
    const n = dec.tracks.selectedTrack?.frameCount || 0;
    if (n < 2) return null;
    const frames = []; const delays = []; let w = 0; let h = 0;
    for (let i = 0; i < n; i++) {
      const { image } = await dec.decode({ frameIndex: i });
      w = image.displayWidth; h = image.displayHeight;
      const k = px / Math.max(w, h);
      const fr = document.createElement('canvas'); fr.width = Math.round(w * k); fr.height = Math.round(h * k);
      fr.getContext('2d').drawImage(image, 0, 0, fr.width, fr.height);
      frames.push(fr); delays.push(Math.max(20, (image.duration || 50000) / 1000));
      image.close();
    }
    dec.close();
    return { frames, delays, total: delays.reduce((a, b) => a + b, 0), w, h };
  }
  let gifLogo = null; let gifTried = false;
  const logoFrame = (t) => { // image du logo à l'instant t (GIF animé), ou le logo fixe
    const url = ss.dataset.logo;
    if (!url) return null;
    if (!gifTried && /\.gif(\?|$)/i.test(url)) {
      gifTried = true; diag.gif = 'en cours';
      (async () => {
        let g = null;
        try { g = await decodeNative(url, 120); if (g) diag.gif = `navigateur : ${g.frames.length} images`; } catch (e) { diag.gif = `navigateur : erreur ${String(e.message || e).slice(0, 80)} ; `; }
        if (!g) {
          try { g = await decodeGif(url, 120); diag.gif += g ? `maison : ${g.frames.length} images` : 'maison : rien'; } catch (e) { diag.gif += `maison : erreur ${String(e.message || e).slice(0, 80)}`; }
        }
        // Vérification : combien d'images du logo sont vraiment différentes une fois relues
        try {
          if (g) {
            const seen = new Set();
            for (const fr of g.frames) { const px = fr.getContext('2d').getImageData(0, 0, fr.width, fr.height).data; let h = 0; for (let i = 0; i < px.length; i += 16) h = (h * 31 + px[i] + px[i + 3]) | 0; seen.add(h); }
            diag.gifDistinct = seen.size;
          }
        } catch (e) { diag.gifDistinct = `erreur ${String(e.message || e).slice(0, 60)}`; }
        gifLogo = g;
      })();
    }
    if (gifLogo) {
      let m = t % gifLogo.total; let i = 0;
      while (m >= gifLogo.delays[i] && i < gifLogo.frames.length - 1) { m -= gifLogo.delays[i]; i++; }
      return { im: gifLogo.frames[i], w: gifLogo.w, h: gifLogo.h };
    }
    const im = getImg(url);
    return im ? { im, w: im.naturalWidth, h: im.naturalHeight } : null;
  };

  // Boucle de la vidéo : 60 images par seconde. requestAnimationFrame quand l'iPad le donne,
  // une minuterie en secours (il peut s'arrêter quand le lecteur vidéo recouvre la page) ; un seul des deux dessine.
  let vLast = 0; let vRaf = 0; let fpsN = 0; let fpsAt = 0; let behind = 0; let vStart = 0; let vTrack = null;
  let vDue = 0; // heure prévue de la prochaine image : cadence régulière, temps de dessin compris
  const vSchedule = () => {
    cancelAnimationFrame(vRaf); clearTimeout(vTimer);
    vRaf = requestAnimationFrame(vLoop);
    vTimer = setTimeout(vLoop, Math.max(0, vDue - performance.now()));
  };
  function vLoop() {
    if (!video) return;
    const t = performance.now();
    const step = 1000 / LEVELS[level].fps;
    if (vLast && t < vDue - 2) { vSchedule(); return; }
    vDue = vDue && t - vDue < step ? vDue + step : t + step; // garde le rythme sans rattraper un retard
    const dt = vLast ? Math.min(100, t - vLast) : 16; vLast = t;
    if (ssData) {
      const ease = 1 - Math.pow(0.996, dt);
      for (const k of ['sales', 'orders', 'visits']) {
        const target = ssData.today[k];
        const v = reduce || Math.abs(target - shown[k]) < 0.5 ? target : shown[k] + (target - shown[k]) * ease;
        if (v !== shown[k]) cardsDirty = true;
        shown[k] = v;
      }
    }
    videoSize();
    try { paint(t); } catch (e) { if (diag.errors.length < 5) diag.errors.push(String(e.message || e).slice(0, 120)); }
    vTrack?.requestFrame?.(); // l'image dessinée part dans la vidéo, une seule fois, au bon moment
    const ms = performance.now() - t;
    diag.paintMs = Math.round((diag.paintMs * 0.95 + ms * 0.05) * 10) / 10;
    fpsN++;
    if (t - fpsAt >= 1000) {
      diag.fps = fpsN;
      // l'iPad ne suit pas pendant 2 secondes : un cran plus léger (après 2 s de mise en route)
      if (t - vStart > 3000 && fpsN < LEVELS[level].fps * 0.8) behind++; else behind = 0;
      if (behind >= 2 && level < LEVELS.length - 1) { level++; behind = 0; diag.level = level; }
      fpsN = 0; fpsAt = t;
    }
    vSchedule();
  }

  function enterVideo() {
    if (!video) return;
    const go = () => {
      try {
        if (video.webkitEnterFullscreen) video.webkitEnterFullscreen();
        else if (video.requestFullscreen) video.requestFullscreen().catch(() => { fullBtn.hidden = false; });
      } catch { fullBtn.hidden = false; } // refusé (pas de geste) : bouton « Plein écran »
    };
    if (video.readyState >= 1) go();
    else video.addEventListener('loadedmetadata', go, { once: true });
  }
  const fullBtn = $('[data-ss-full]');
  function startVideo() {
    vCanvas = document.createElement('canvas'); vCtx = vCanvas.getContext('2d');
    vGlobe = createGlobe(document.createElement('canvas'), { dark: true, scale: 0.4, arcs: true, fixed: true, touch: false });
    if (ssData) vGlobe.setData(ssData.live, ssData.past);
    vW = 0; vLast = 0; vT0 = performance.now();
    videoSize(); paint(performance.now());
    // captureStream(0) + requestFrame : une image de vidéo par image dessinée (sinon l'iPad en prend au hasard)
    vStream = vCanvas.captureStream(0);
    vTrack = vStream.getVideoTracks()[0];
    if (!vTrack?.requestFrame) { vStream = vCanvas.captureStream(60); vTrack = null; }
    diag.requestFrame = Boolean(vTrack); vStart = performance.now(); diag.level = level; vDue = 0;
    diag.errors = []; diag.fs = false;
    setTimeout(sendDiag, 12000);
    video = document.createElement('video');
    video.className = 'ss-video';
    video.muted = true; video.playsInline = true; video.setAttribute('playsinline', ''); video.setAttribute('muted', '');
    video.srcObject = vStream;
    ss.appendChild(video);
    // Sortie du lecteur (bouton « OK » / croix de l'iPad) : on quitte l'écran de veille
    video.addEventListener('webkitendfullscreen', () => close());
    // Pendant la vidéo, la version de la page (cachée dessous) s'arrête pour ne pas fatiguer l'iPad
    const pauseDom = () => { bigGlobe.stop(); cancelAnimationFrame(skyRaf); };
    video.addEventListener('webkitbeginfullscreen', () => { diag.fs = true; pauseDom(); });
    video.addEventListener('fullscreenchange', () => { if (document.fullscreenElement === video) pauseDom(); });
    video.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) close(); });
    document.addEventListener('fullscreenchange', onVideoFs);
    fullBtn.hidden = true;
    vLoop();
    const p = video.play();
    if (p?.catch) p.catch(() => { fullBtn.hidden = false; });
    enterVideo();
  }
  const onVideoFs = () => { if (video && document.fullscreenElement === video) fullBtn.hidden = true; };
  function stopVideo() {
    if (!video) return;
    clearTimeout(vTimer); cancelAnimationFrame(vRaf);
    sendDiag();
    document.removeEventListener('fullscreenchange', onVideoFs);
    const v = video; video = null;
    vStream?.getTracks().forEach((tr) => tr.stop()); vStream = null; vTrack = null;
    try { if (document.fullscreenElement === v) document.exitFullscreen().catch(() => {}); else v.webkitExitFullscreen?.(); } catch { /* déjà sorti */ }
    v.pause(); v.srcObject = null; v.remove();
    vGlobe = null; vCanvas = null; vCtx = null;
    fullBtn.hidden = true;
  }

  ssBtn.addEventListener('click', open);
  $('[data-ss-close]').addEventListener('click', (e) => { e.stopPropagation(); close(); });
  $('[data-ss-full]').addEventListener('click', (e) => { e.stopPropagation(); enterVideo(); });
  // Raccourcis : stats?ecran=1 ouvre directement l'écran de veille (pratique en favori sur l'iPad), ecran=video force la vidéo
  const q = new URLSearchParams(location.search).get('ecran');
  if (q === '1' || q === 'video') open(null, q === 'video');
})();
