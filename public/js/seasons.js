// Effets saisonniers : neige qui s'accumule, Halloween, nouvel an, 14 juillet, anniversaire LOCO.
// Réglages : éditeur visuel → « Effets saisonniers » (src/seasons.js). Un seul canvas au-dessus du site,
// qui ne capte jamais les clics. Coupé si « réduire les animations », en pause quand l'onglet est caché.
(() => {
  const tag = document.querySelector('script[data-fx]');
  if (!tag) return;
  let cfg;
  try { cfg = JSON.parse(tag.dataset.fx); } catch { return; }
  const PREVIEW = Boolean(cfg.preview);
  if (!PREVIEW && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const MOBILE = matchMedia('(max-width: 700px)').matches;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const store = (s, k, v) => { try { if (v === undefined) return s.getItem(k); s.setItem(k, v); } catch { /* bloqué */ } return null; };

  // Couleurs du thème (le site peut être noir ou clair)
  const cs = getComputedStyle(document.body);
  const FG = cs.color || '#fff';
  const lum = (c) => { const m = String(c).match(/\d+(\.\d+)?/g); return m ? (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255 : 0; };
  const LIGHT = lum(cs.backgroundColor) > 0.55;
  const SILVER = LIGHT ? ['#111', '#444', '#777'] : ['#fff', '#e2e2e2', '#b8b8b8'];

  // ---------- Heure de Paris ----------
  function paris() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
      .formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { y: +p.year, md: `${p.month}-${p.day}`, h: +p.hour, sec: +p.hour * 3600 + +p.minute * 60 + +p.second };
  }

  // ---------- Canvas et boucle ----------
  let cv = null; let ctx = null; let W = 0; let H = 0;
  const layers = new Set();
  let running = false; let last = 0;
  function canvas() {
    if (cv) return;
    cv = document.createElement('canvas');
    cv.setAttribute('aria-hidden', 'true');
    cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:55';
    document.body.append(cv);
    ctx = cv.getContext('2d');
    size();
    addEventListener('resize', size);
  }
  function size() {
    const dpr = Math.min(window.devicePixelRatio || 1, MOBILE ? 1.5 : 2);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function add(layer) { canvas(); layers.add(layer); if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } return layer; }
  function frame(now) {
    const k = Math.min(3, (now - last) / 16.67); last = now;
    ctx.clearRect(0, 0, W, H);
    for (const l of [...layers]) {
      if (l.step(k, now) === false) layers.delete(l);
      else l.draw();
    }
    if (layers.size) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  // ---------- Particules (paillettes, confettis, morceaux de neige, feux d'artifice) ----------
  const parts = [];
  let partLayer = null;
  function particles(list) {
    parts.push(...list);
    if (parts.length > 1400) parts.splice(0, parts.length - 1400);
    if (!partLayer || !layers.has(partLayer)) {
      partLayer = add({
        step(k) {
          for (let i = parts.length - 1; i >= 0; i--) {
            const p = parts[i];
            p.vx *= p.drag ** k; p.vy = p.vy * p.drag ** k + p.g * k;
            p.x += p.vx * k; p.y += p.vy * k; p.life -= k;
            if (p.rot != null) p.rot += p.vr * k;
            if (p.life <= 0 || p.y > H + 30) parts.splice(i, 1);
          }
          return parts.length > 0;
        },
        draw() {
          for (const p of parts) {
            const a = Math.max(0, Math.min(1, p.life / p.fade));
            ctx.globalAlpha = p.tw ? a * (0.55 + 0.45 * Math.sin(p.life * 0.7)) : a;
            ctx.fillStyle = p.c;
            if (p.kind === 'rect') {
              ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
              ctx.scale(1, Math.cos(p.rot * 1.7)); ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
            } else {
              ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
            }
          }
          ctx.globalAlpha = 1;
        },
      });
    }
  }
  const dot = (x, y, vx, vy, o = {}) => ({ x, y, vx, vy, g: 0.04, drag: 0.985, life: 80, fade: 40, r: 1.5, c: SILVER[0], ...o });

  function sparkle(x, y, n = 16) {
    particles(Array.from({ length: n }, () => {
      const a = rnd(0, 6.283); const s = rnd(0.8, 3.2);
      return dot(x, y, Math.cos(a) * s, Math.sin(a) * s - 0.6, { g: 0.05, drag: 0.95, life: rnd(30, 55), fade: 25, r: rnd(0.8, 1.9), c: SILVER[(Math.random() * 3) | 0], tw: true });
    }));
  }
  function confetti(n) {
    const pal = LIGHT ? ['#000', '#555', '#999'] : ['#fff', '#cfcfcf', '#8a8a8a'];
    particles(Array.from({ length: n }, () => ({
      kind: 'rect', x: rnd(0, W), y: rnd(-H * 0.5, -10), vx: rnd(-1.2, 1.2), vy: rnd(1, 3.2), g: 0.045, drag: 0.992,
      life: rnd(220, 340), fade: 60, w: rnd(5, 8), h: rnd(8, 13), rot: rnd(0, 6.283), vr: rnd(-0.12, 0.12), c: pal[(Math.random() * 3) | 0],
    })));
  }
  function explode(x, y) {
    const type = Math.random(); const n = MOBILE ? 46 : 70;
    const c = SILVER[(Math.random() * 3) | 0];
    particles(Array.from({ length: n }, (_, i) => {
      const a = type < 0.35 ? (i / n) * 6.283 : rnd(0, 6.283);
      const s = type < 0.35 ? 3.1 : type < 0.7 ? rnd(0.6, 3.8) : rnd(0.4, 2.2);
      return dot(x, y, Math.cos(a) * s, Math.sin(a) * s, type >= 0.7
        ? { g: 0.03, drag: 0.975, life: rnd(110, 160), fade: 70, r: 1.3, c, tw: true }
        : { g: 0.04, drag: 0.982, life: rnd(60, 95), fade: 40, r: rnd(1.2, 2), c: Math.random() < 0.25 ? SILVER[0] : c, tw: Math.random() < 0.4 });
    }));
  }

  // ---------- Feux d'artifice ----------
  function fireworks({ rate = 0.6, until = Infinity, alpha = 1 } = {}) {
    const rockets = []; let next = 0;
    return add({
      stop: false,
      step(k, now) {
        if (!this.stop && now < until && now > next) {
          rockets.push({ x: rnd(W * 0.12, W * 0.88), y: H + 4, vx: rnd(-0.6, 0.6), vy: -rnd(7, 10) * Math.sqrt(H / 850), top: rnd(H * 0.12, H * 0.45) });
          next = now + rnd(0.5, 1.5) * (1000 / rate);
        }
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.px = r.x; r.py = r.y; r.x += r.vx * k; r.y += r.vy * k; r.vy += 0.07 * k;
          if (r.y <= r.top || r.vy >= -1.2) { explode(r.x, r.y); rockets.splice(i, 1); }
        }
        return rockets.length > 0 || (!this.stop && now < until);
      },
      draw() {
        ctx.globalAlpha = alpha; ctx.strokeStyle = SILVER[1]; ctx.lineWidth = 1.5;
        for (const r of rockets) { ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - r.vx * 3, r.y - r.vy * 3); ctx.stroke(); }
        ctx.globalAlpha = 1;
      },
    });
  }

  // ---------- Neige qui tombe et s'accumule ----------
  // La neige se pose sur ce qu'on voit vraiment : le contour des boutons, le trait des icônes,
  // le bijou dans la photo (jamais sur un cadre invisible). Pas sur le logo (animé).
  const SNOW_ON = '.btn, .card-img, .gallery-main img, .hdr-icons svg, .chip span, .qty, .sz-unit, .cmp, .ftr-social svg';
  const BG = (cs.backgroundColor.match(/\d+/g) || [0, 0, 0]).map(Number);
  // Surface de chaque colonne de 3 px : distance depuis le haut de l'élément (-1 = rien à cet endroit)
  const surfaces = new WeakMap();
  function scanCanvas(c, w, h, full) {
    const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    const s = c.width / w; const n = Math.max(1, Math.ceil(w / 3)); const base = new Float32Array(n).fill(-1);
    for (let i = 0; i < n; i++) {
      const x0 = Math.floor(i * 3 * s); const x1 = Math.min(c.width, Math.ceil((i + 1) * 3 * s));
      for (let y = 0; y < c.height && base[i] < 0; y++) {
        for (let x = x0; x < x1; x++) {
          const o = (y * c.width + x) * 4;
          if (d[o + 3] > 110 && (full || Math.abs(d[o] - BG[0]) + Math.abs(d[o + 1] - BG[1]) + Math.abs(d[o + 2] - BG[2]) > 60)) { base[i] = y / s; break; }
        }
      }
    }
    return base;
  }
  function surfaceOf(el, w, h) {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    const old = surfaces.get(el);
    if (old && old.key === key) return old.base ? old : null;
    const sf = { key, base: null }; surfaces.set(el, sf);
    const boxed = () => { sf.base = new Float32Array(Math.max(1, Math.ceil(w / 3))).fill(0); };
    try {
      if (el instanceof SVGElement) {
        const cl = el.cloneNode(true);
        cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('width', w); cl.setAttribute('height', h);
        cl.setAttribute('color', '#fff'); cl.removeAttribute('class');
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas'); c.width = Math.ceil(w * 2); c.height = Math.ceil(h * 2);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          try { sf.base = scanCanvas(c, w, h, true); } catch { sf.base = new Float32Array(0); }
        };
        img.onerror = () => { sf.base = new Float32Array(0); };
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(cl))}`;
        return null;
      }
      const img = el.tagName === 'IMG' ? el : el.querySelector('img');
      if (!img) { boxed(); return sf; }
      if (!img.complete || !img.naturalWidth) { surfaces.delete(el); return null; }
      // Photo dessinée comme sur la page (object-fit), puis on cherche le premier point qui n'est pas le fond
      const nw = img.naturalWidth; const nh = img.naturalHeight; const fit = getComputedStyle(img).objectFit;
      const sc = fit === 'cover' ? Math.max(w / nw, h / nh) : fit === 'contain' ? Math.min(w / nw, h / nh) : 0;
      const dw = sc ? nw * sc : w; const dh = sc ? nh * sc : h;
      const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h);
      const x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = cs.backgroundColor; x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      const base = scanCanvas(c, w, h, false);
      // Photo sur fond de la couleur du site : son bord du haut ne se voit pas, la neige n'y tient pas
      const atTop = base.filter((b) => b >= 0 && b < 2).length;
      if (atTop < base.length * 0.6) base.forEach((b, i) => { if (b >= 0 && b < 2) base[i] = -1; });
      sf.base = base;
      return sf;
    } catch { boxed(); return sf; }
  }

  function snow(e, fast = false) {
    const n = Math.round([0, 45, 100, 180][e.level || 2] * (MOBILE ? 0.55 : 1));
    const flake = (anyY) => { const r = 0.8 + Math.random() ** 2 * 2.6; return { x: rnd(0, W || innerWidth), y: anyY ? rnd(0, H || innerHeight) : rnd(-20, -4), r, vy: 0.35 + r * 0.32 + rnd(0, 0.25), ph: rnd(0, 6.28), a: rnd(0.55, 1) }; };
    const flakes = Array.from({ length: n }, () => flake(true));
    const piles = new WeakMap(); let targets = []; let lastScan = 0;
    let px = -999; let py = -999;
    const onMove = (ev) => { px = ev.clientX; py = ev.clientY; };
    // Hauteur max de neige par colonne : moins sur les bords et les pentes (rien ne tient sur un mur)
    const pileOf = (el, sf, w) => {
      let p = piles.get(el);
      if (p && p.sf === sf) return p;
      const { base } = sf; const len = base.length; const max = Math.min(16, 4 + w * 0.035);
      const cap = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        if (base[i] < 0) continue;
        let d = 0; while (d < 4 && i - d - 1 >= 0 && i + d + 1 < len && base[i - d - 1] >= 0 && base[i + d + 1] >= 0) d++;
        const slope = Math.max(i > 0 && base[i - 1] >= 0 ? Math.abs(base[i] - base[i - 1]) : 0, i < len - 1 && base[i + 1] >= 0 ? Math.abs(base[i + 1] - base[i]) : 0);
        cap[i] = max * Math.min(1, (d + 0.6) / 4) * Math.max(0, Math.min(1, 1 - (slope - 1.2) / 3));
      }
      p = { sf, cols: new Float32Array(len), cap };
      piles.set(el, p);
      return p;
    };
    // Toucher un élément enneigé : sa neige tombe
    const shake = (v) => {
      const bits = []; const { cols } = v.p;
      cols.forEach((h, i) => { if (h > 1 && i % 2 === 0) bits.push(dot(v.r.left + i * 3 + 1.5, v.r.top + v.p.sf.base[i] - h / 2, rnd(-1.2, 1.2), rnd(-2.2, -0.4), { g: 0.22, drag: 0.99, life: 90, fade: 30, r: 1 + h / 6, c: '#fff' })); });
      cols.fill(0);
      if (bits.length) particles(bits);
    };
    let vis = [];
    const onDown = (ev) => { for (const v of vis) if (ev.clientX >= v.r.left - 8 && ev.clientX <= v.r.right + 8 && ev.clientY >= v.r.top - 20 && ev.clientY <= v.r.bottom + 8) shake(v); };
    let lastAcc = 0;
    const onMotion = (ev) => {
      const a = ev.accelerationIncludingGravity; if (!a) return;
      const m = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      if (lastAcc && Math.abs(m - lastAcc) > 22) vis.forEach(shake);
      lastAcc = m;
    };
    addEventListener('pointermove', onMove, { passive: true });
    if (e.pile) { addEventListener('pointerdown', onDown, { capture: true, passive: true }); addEventListener('devicemotion', onMotion); }
    return add({
      off() { this.stop = true; removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown, { capture: true }); removeEventListener('devicemotion', onMotion); },
      step(k, now) {
        if (this.stop) return false;
        if (e.pile && now - lastScan > 1200) {
          lastScan = now;
          targets = [...document.querySelectorAll(SNOW_ON)].filter((el) => el.getClientRects().length).slice(0, 120);
        }
        // Rien sous l'en-tête collant (sauf ses propres icônes), rien de coupé sur les côtés (photos qui défilent)
        const hb = document.querySelector('.hdr')?.getBoundingClientRect().bottom || 0;
        vis = [];
        if (e.pile) for (const el of targets) {
          const r = el.getBoundingClientRect();
          if (r.width < 10 || r.bottom < 0 || r.top > H || r.left < -1 || r.right > W + 1) continue;
          const inHdr = Boolean(el.closest('.hdr'));
          const sf = surfaceOf(el, r.width, r.height);
          if (!sf || !sf.base.length) continue;
          vis.push({ r, p: pileOf(el, sf, r.width), minY: inHdr ? 2 : hb + 2 });
        }
        this.vis = vis;
        const wind = Math.sin(now / 4000) * 0.4 + Math.sin(now / 1700) * 0.18;
        for (const f of flakes) {
          const oy = f.y;
          f.ph += 0.02 * k;
          f.y += f.vy * k; f.x += (wind * f.r * 0.5 + Math.sin(f.ph) * 0.3) * k;
          const dx = f.x - px; const dy = f.y - py; const d2 = dx * dx + dy * dy;
          if (d2 < 5000) { const d = Math.sqrt(d2) || 1; f.x += (dx / d) * 2.2 * k; f.y += (dy / d) * 0.6 * k; }
          if (f.x < -10) f.x = W + 8; else if (f.x > W + 10) f.x = -8;
          let landed = false;
          for (const v of vis) {
            if (f.x < v.r.left || f.x >= v.r.right) continue;
            const i = Math.floor((f.x - v.r.left) / 3); const { base } = v.p.sf;
            if (!(base[i] >= 0) || v.p.cap[i] < 0.5) continue;
            const top = v.r.top + base[i] - v.p.cols[i];
            if (top < v.minY || !(oy <= top && f.y >= top) || Math.random() > (fast ? 0.9 : 0.45)) continue;
            const amt = f.r * (fast ? 1.4 : 0.32);
            for (let j = -4; j <= 4; j++) {
              const c = i + j; if (c < 0 || c >= base.length || base[c] < 0) continue;
              v.p.cols[c] = Math.min(v.p.cap[c], v.p.cols[c] + amt * (1 - Math.abs(j) / 5));
            }
            landed = true; break;
          }
          if (landed || f.y > H + 6) Object.assign(f, flake(false));
        }
        return true;
      },
      draw() {
        ctx.fillStyle = '#fff';
        if (LIGHT) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2; }
        for (const f of flakes) { ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1;
        for (const v of this.vis || []) {
          const { cols } = v.p; const { base } = v.p.sf; const { left, top } = v.r;
          // Un morceau de neige par portion continue de surface
          let i = 0;
          while (i < cols.length) {
            if (!(base[i] >= 0) || cols[i] < 0.3 || top + base[i] < v.minY) { i++; continue; }
            let j = i; while (j + 1 < cols.length && base[j + 1] >= 0 && cols[j + 1] >= 0.3 && top + base[j + 1] >= v.minY) j++;
            const X = (c) => Math.min(left + c * 3 + 1.5, v.r.right); const S = (c) => top + base[c] + 0.5;
            // Dessus arrondi : moyenne avec les voisines, puis courbes entre les points
            const T = (c) => { let sum = 0; let n = 0; for (let q = Math.max(i, c - 1); q <= Math.min(j, c + 1); q++) { sum += S(q) - cols[q]; n++; } return Math.min(S(c), sum / n); };
            ctx.beginPath(); ctx.moveTo(X(i) - 1.5, S(i));
            ctx.lineTo(X(i), T(i));
            for (let c = i; c < j; c++) ctx.quadraticCurveTo(X(c), T(c), (X(c) + X(c + 1)) / 2, (T(c) + T(c + 1)) / 2);
            ctx.lineTo(X(j), T(j));
            ctx.lineTo(X(j) + 1.5, S(j));
            for (let c = j; c >= i; c--) ctx.lineTo(X(c), S(c));
            ctx.closePath(); ctx.fill();
            i = j + 1;
          }
        }
        ctx.shadowBlur = 0;
      },
    });
  }

  // ---------- Halloween : brume, chauves-souris, araignée, toiles ----------
  function halloween(e, forceSpider = false) {
    const lv = e.level || 2;
    const fog = Array.from({ length: 3 + lv * 2 }, () => ({ x: rnd(0, W || innerWidth), y: rnd(0.78, 1.05), r: rnd(160, 320), vx: rnd(-0.25, 0.25) }));
    const bats = []; let nextBat = performance.now() + 2500;
    let spider = null;
    if (forceSpider || !store(sessionStorage, 'loco_fx_spider')) {
      spider = { x: rnd(0.62, 0.88), len: 0, target: rnd(0.24, 0.34), state: 'wait', at: performance.now() + (forceSpider ? 600 : 4000), up: 0 };
      if (!forceSpider) store(sessionStorage, 'loco_fx_spider', '1');
    }
    let webs = []; let lastScan = 0;
    const near = (ev) => {
      if (!spider || spider.state === 'up' || spider.state === 'wait') return;
      const sx = spider.x * W; const sy = spider.top + spider.len;
      if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < (ev.type === 'pointerdown' ? 60 : 45)) spider.state = 'up';
    };
    addEventListener('pointermove', near, { passive: true }); addEventListener('pointerdown', near, { passive: true, capture: true });
    function drawBat(x, y, s, flap, dir) {
      const f = Math.sin(flap);
      ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1);
      ctx.beginPath();
      for (const side of [-1, 1]) {
        ctx.moveTo(0, -s * 0.05);
        ctx.quadraticCurveTo(side * s * 0.5, -s * 0.55 * f - s * 0.25, side * s, -s * 0.55 * f);
        ctx.quadraticCurveTo(side * s * 0.82, -s * 0.05 * f + s * 0.05, side * s * 0.68, s * 0.12 - s * 0.25 * f);
        ctx.quadraticCurveTo(side * s * 0.55, -s * 0.02, side * s * 0.4, s * 0.16 - s * 0.12 * f);
        ctx.quadraticCurveTo(side * s * 0.25, s * 0.02, 0, s * 0.18);
      }
      ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, s * 0.05, s * 0.12, s * 0.22, 0, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.12); ctx.lineTo(-s * 0.06, -s * 0.3); ctx.lineTo(-s * 0.02, -s * 0.14);
      ctx.moveTo(s * 0.1, -s * 0.12); ctx.lineTo(s * 0.06, -s * 0.3); ctx.lineTo(s * 0.02, -s * 0.14); ctx.fill();
      ctx.restore();
    }
    function drawSpider(x, y, t) {
      ctx.strokeStyle = FG; ctx.fillStyle = FG; ctx.lineWidth = 1.2;
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
        const w = Math.sin(t / 140 + i * 1.3) * 2;
        const a = -0.5 + i * 0.38;
        ctx.beginPath(); ctx.moveTo(x, y);
        const kx = x + side * (9 + i) ; const ky = y - 7 + i * 4 + w;
        ctx.lineTo(kx, ky); ctx.lineTo(kx + side * (6 + Math.cos(a) * 2), ky + 8 + i * 1.5); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(x, y + 6, 7, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y - 3, 4.2, 0, 6.283); ctx.fill();
    }
    function drawWeb(x, y, s, sx, sy) {
      ctx.strokeStyle = FG; ctx.globalAlpha = 0.42; ctx.lineWidth = 0.8;
      const ang = [0, 0.4, 0.8, 1.17, 1.5708];
      ctx.beginPath();
      for (const a of ang) { ctx.moveTo(x, y); ctx.lineTo(x + sx * Math.cos(a) * s, y + sy * Math.sin(a) * s); }
      for (const ring of [0.3, 0.52, 0.74, 0.95]) {
        for (let i = 0; i < ang.length - 1; i++) {
          const a1 = ang[i]; const a2 = ang[i + 1]; const am = (a1 + a2) / 2; const rr = ring * s;
          ctx.moveTo(x + sx * Math.cos(a1) * rr, y + sy * Math.sin(a1) * rr);
          ctx.quadraticCurveTo(x + sx * Math.cos(am) * rr * 0.8, y + sy * Math.sin(am) * rr * 0.8, x + sx * Math.cos(a2) * rr, y + sy * Math.sin(a2) * rr);
        }
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    return add({
      off() { this.stop = true; removeEventListener('pointermove', near); removeEventListener('pointerdown', near, { capture: true }); },
      step(k, now) {
        if (this.stop) return false;
        this.now = now;
        for (const f of fog) { f.x += f.vx * k; if (f.x < -f.r) f.x = W + f.r; if (f.x > W + f.r) f.x = -f.r; }
        if (now > nextBat) {
          const dir = Math.random() < 0.5 ? 1 : -1;
          bats.push({ x: dir > 0 ? -40 : W + 40, y: rnd(H * 0.15, H * 0.6), vx: dir * rnd(2.4, 3.6), ph: rnd(0, 6), s: rnd(13, 22), amp: rnd(10, 30), dir });
          nextBat = now + rnd(0.6, 1.4) * [0, 16000, 10000, 5500][lv];
        }
        for (let i = bats.length - 1; i >= 0; i--) {
          const b = bats[i]; b.x += b.vx * k; b.ph += 0.33 * k;
          if (b.x < -60 || b.x > W + 60) bats.splice(i, 1);
        }
        if (spider) {
          const hdr = document.querySelector('.hdr');
          spider.top = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) : 0;
          if (spider.state === 'wait' && now > spider.at) spider.state = 'down';
          if (spider.state === 'down') { spider.len += 1.3 * k; if (spider.len >= spider.target * H) { spider.state = 'hang'; spider.at = now + 25000; } }
          if (spider.state === 'hang' && now > spider.at) spider.state = 'up';
          if (spider.state === 'up') { spider.len -= 7 * k; if (spider.len <= 0) spider = null; }
        }
        if (now - lastScan > 1200) { lastScan = now; webs = [...document.querySelectorAll('.card-img, .gallery-main')].slice(0, 60); }
        return true;
      },
      draw() {
        const now = this.now || 0;
        for (const f of fog) {
          const y = f.y * H; const g = ctx.createRadialGradient(f.x, y, 0, f.x, y, f.r);
          const a = [0, 0.05, 0.08, 0.12][lv];
          g.addColorStop(0, LIGHT ? `rgba(60,60,60,${a})` : `rgba(210,210,210,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g; ctx.fillRect(f.x - f.r, y - f.r, f.r * 2, f.r * 2);
        }
        ctx.fillStyle = FG;
        for (const b of bats) { ctx.globalAlpha = 0.9; drawBat(b.x, b.y + Math.sin(b.ph * 0.25) * b.amp, b.s, b.ph, b.dir); }
        ctx.globalAlpha = 1;
        webs.forEach((el, i) => {
          const r = el.getBoundingClientRect();
          if (r.width < 60 || r.bottom < 0 || r.top > H) return;
          const s = Math.min(48, r.width * 0.2);
          if (i % 2) drawWeb(r.right, r.top, s, -1, 1); else drawWeb(r.left, r.top, s, 1, 1);
        });
        if (spider && spider.state !== 'wait') {
          const sway = spider.state === 'hang' ? Math.sin(now / 900) * 0.05 : 0;
          const x0 = spider.x * W; const y0 = spider.top;
          const x = x0 + Math.sin(sway) * spider.len; const y = y0 + Math.cos(sway) * spider.len;
          ctx.strokeStyle = FG; ctx.globalAlpha = 0.6; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y - 6); ctx.stroke(); ctx.globalAlpha = 1;
          drawSpider(x, y, now);
        }
      },
    });
  }

  // ---------- Petit encadré (compte à rebours du nouvel an, message d'anniversaire) ----------
  let pillEl = null;
  function pill(text, ms) {
    if (!pillEl) {
      pillEl = document.createElement('div');
      pillEl.setAttribute('role', 'status');
      pillEl.style.cssText = `position:fixed;z-index:58;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);max-width:calc(100vw - 28px);
        background:${cs.backgroundColor};color:${FG};border:1px solid ${FG};padding:10px 16px;font:13px/1.4 var(--mono,monospace);text-align:center;transition:opacity .5s`;
      document.body.append(pillEl);
    }
    pillEl.textContent = text; pillEl.style.opacity = '1'; pillEl.hidden = false;
    clearTimeout(pillEl.t);
    if (ms) pillEl.t = setTimeout(() => { pillEl.style.opacity = '0'; setTimeout(() => { pillEl.hidden = true; }, 500); }, ms);
  }
  const hidePill = () => { if (pillEl) { clearTimeout(pillEl.t); pillEl.hidden = true; } };

  // ---------- Nouvel an ----------
  function newyear(preview = false) {
    const timers = [];
    const onDown = (ev) => sparkle(ev.clientX, ev.clientY);
    addEventListener('pointerdown', onDown, { passive: true, capture: true });
    const pad = (n) => String(n).padStart(2, '0');
    const show = (year, done) => {
      if (done) {
        pill(`Happy ${year}.`, 60000);
        const fw = fireworks({ rate: 1.3, until: performance.now() + (preview ? 15000 : 60000) });
        timers.push(() => { fw.stop = true; });
        return;
      }
    };
    const p = paris();
    if (preview) {
      let left = 10; const y = p.y + 1;
      const tick = () => { if (left > 0) { pill(`${y} in 00:00:${pad(left)}`); left -= 1; timers.push(clearTimeout.bind(null, setTimeout(tick, 1000))); } else show(y, true); };
      tick();
    } else if (p.md === '12-31') {
      let left = 86400 - p.sec; const y = p.y + 1;
      const tick = () => {
        if (left > 0) { pill(`${y} in ${pad(Math.floor(left / 3600))}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`); left -= 1; }
        else { show(y, true); clearInterval(iv); }
      };
      tick(); const iv = setInterval(tick, 1000); timers.push(() => clearInterval(iv));
    } else if (p.md === '01-01' && !store(sessionStorage, 'loco_fx_ny')) {
      store(sessionStorage, 'loco_fx_ny', '1');
      pill(`Happy ${p.y}.`, 8000);
      const fw = fireworks({ rate: 1.2, until: performance.now() + 6000 }); timers.push(() => { fw.stop = true; });
    }
    return { off() { removeEventListener('pointerdown', onDown, { capture: true }); timers.forEach((f) => f()); hidePill(); } };
  }

  // ---------- 14 juillet : feux d'artifice (le soir, ou toute la journée) ----------
  function bastille(e, preview = false) {
    let fw = null;
    const check = () => {
      const on = preview || !e.evening || paris().h >= 22;
      if (on && !fw) fw = fireworks({ rate: MOBILE ? 0.45 : 0.6, alpha: 0.9 });
      if (!on && fw) { fw.stop = true; fw = null; }
    };
    check(); const iv = setInterval(check, 30000);
    return { off() { clearInterval(iv); if (fw) fw.stop = true; } };
  }

  // ---------- Anniversaire LOCO : confettis à la première visite du jour ----------
  function birthday(e, preview = false) {
    if (!preview) { if (store(localStorage, 'loco_fx_bday') === e.day) return null; store(localStorage, 'loco_fx_bday', e.day); }
    setTimeout(() => { confetti(MOBILE ? 90 : 160); if (e.text) pill(e.text, 7000); }, preview ? 100 : 900);
    return { off() { hidePill(); parts.length = 0; } };
  }

  // ---------- Démarrage ----------
  const START = {
    snow: (e, pv) => snow(e, pv),
    halloween: (e, pv) => halloween(e, pv),
    newyear: (e, pv) => newyear(pv),
    bastille: (e, pv) => bastille(e, pv),
    birthday: (e, pv) => birthday(e, pv),
  };
  const go = () => {
    if (PREVIEW) return;
    for (const t of Object.keys(START)) if (cfg[t]) START[t](cfg[t], false);
  };
  if (document.readyState === 'complete') go(); else addEventListener('load', go);

  // Aperçu de l'éditeur : l'effet choisi seulement quand son panneau est ouvert
  let current = null; let currentType = null;
  window.locoFxPreview = (type) => {
    if (type === currentType) return;
    if (current?.off) current.off();
    for (const l of [...layers]) { if (l.off) l.off(); layers.delete(l); }
    parts.length = 0; hidePill();
    current = null; currentType = type;
    if (type && START[type] && cfg[type]) current = START[type](cfg[type], true);
  };
})();
