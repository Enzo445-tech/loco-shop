// Effets saisonniers : neige qui s'accumule, Halloween, nouvel an, 14 juillet, anniversaire LOCO Clothings.
// Réglages : éditeur visuel → « Effets saisonniers » (src/seasons.js). Un canvas au-dessus du site qui ne capte
// jamais les clics ; tout ce qui y est dessiné suit le défilement de la page (DY). La neige accumulée et les
// toiles d'araignée sont de petits canvas posés dans la page : ils défilent exactement avec elle.
// Coupé si « réduire les animations », en pause quand l'onglet est caché.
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
  // Défilement depuis l'image précédente : tout ce qui est dessiné bouge avec la page
  let DY = 0; let lastSY = scrollY;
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
  function add(layer) { canvas(); layers.add(layer); if (!running) { running = true; last = performance.now(); lastSY = scrollY; requestAnimationFrame(frame); } return layer; }
  function frame(now) {
    const k = Math.min(3, (now - last) / 16.67); last = now;
    DY = scrollY - lastSY; lastSY = scrollY;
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
            p.x += p.vx * k; p.y += p.vy * k - DY; p.life -= k;
            if (p.rot != null) p.rot += p.vr * k;
            if (p.life <= 0 || p.y > H + 400 || p.y < -400) parts.splice(i, 1);
          }
          return parts.length > 0;
        },
        draw() {
          for (const p of parts) {
            ctx.globalCompositeOperation = !LIGHT && p.glow ? 'lighter' : 'source-over';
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
          ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
        },
      });
    }
  }
  const dot = (x, y, vx, vy, o = {}) => ({ x, y, vx, vy, g: 0.04, drag: 0.985, life: 80, fade: 40, r: 1.5, c: SILVER[0], ...o });

  function sparkle(x, y, n = 16, pal = SILVER) {
    canvas();
    particles(Array.from({ length: n }, () => {
      const a = rnd(0, 6.283); const s = rnd(0.8, 3.2);
      return dot(x, y, Math.cos(a) * s, Math.sin(a) * s - 0.6, { g: 0.05, drag: 0.95, life: rnd(30, 55), fade: 25, r: rnd(0.8, 1.9), c: pal[(Math.random() * pal.length) | 0], tw: true, glow: true });
    }));
  }
  function confetti(n, pal = LIGHT ? ['#000', '#555', '#999'] : ['#fff', '#cfcfcf', '#8a8a8a']) {
    canvas(); // sans ça, W et H valent 0 au premier appel : tout partait du coin gauche
    particles(Array.from({ length: n }, () => ({
      kind: 'rect', x: rnd(0, W), y: rnd(-H * 0.5, -10), vx: rnd(-1.2, 1.2), vy: rnd(1, 3.2), g: 0.045, drag: 0.992,
      life: rnd(220, 340), fade: 60, w: rnd(5, 8), h: rnd(8, 13), rot: rnd(0, 6.283), vr: rnd(-0.12, 0.12), c: pal[(Math.random() * pal.length) | 0],
    })));
  }
  // Bleu, blanc, rouge (14 juillet), un peu éclaircis pour bien briller sur fond noir
  const TRICOLOR = LIGHT ? ['#0055a4', '#9a9a9a', '#ef4135'] : ['#3d7bff', '#ffffff', '#ff3d3d'];
  function explode(x, y, pal = SILVER, big = 1) {
    const type = Math.random(); const n = Math.round((MOBILE ? 46 : 70) * big);
    const c = pal[(Math.random() * pal.length) | 0];
    // Anneaux tricolores : un anneau par couleur, l'un dans l'autre
    if (pal === TRICOLOR && type < 0.3) {
      const m = Math.round(n / 2);
      particles(pal.flatMap((col, ring) => Array.from({ length: m }, (_, i) => {
        const a = (i / m) * 6.283; const sp = (2 + ring * 1.2) * big;
        return dot(x, y, Math.cos(a) * sp, Math.sin(a) * sp, { g: 0.035, drag: 0.982, life: rnd(75, 100), fade: 45, r: 1.8, c: col, glow: true });
      })));
      return;
    }
    particles(Array.from({ length: n }, (_, i) => {
      const a = type < 0.35 ? (i / n) * 6.283 : rnd(0, 6.283);
      const sp = (type < 0.35 ? 3.1 : type < 0.7 ? rnd(0.6, 3.8) : rnd(0.4, 2.2)) * big;
      const col = pal === TRICOLOR ? pal[(Math.random() * 3) | 0] : Math.random() < 0.25 ? pal[0] : c;
      return dot(x, y, Math.cos(a) * sp, Math.sin(a) * sp, type >= 0.7
        ? { g: 0.03, drag: 0.975, life: rnd(110, 160), fade: 70, r: 1.5, c: col, tw: true, glow: true }
        : { g: 0.04, drag: 0.982, life: rnd(60, 95), fade: 40, r: rnd(1.3, 2.2), c: col, tw: Math.random() < 0.4, glow: true });
    }));
  }

  // ---------- Feux d'artifice ----------
  // Accrochés à la page : les fusées partent du bas de la page et éclatent tout en haut (bandeau, diaporama),
  // même quand on défile. En bas de la page, on ne voit que les fusées qui montent.
  function fireworks({ rate = 0.6, until = Infinity, alpha = 1, pal = SILVER, salvo = 0 } = {}) {
    const rockets = []; let next = 0; let nextSalvo = performance.now() + salvo;
    const docH = () => Math.max(document.documentElement.scrollHeight, H);
    const launch = (x) => {
      const from = docH() + 4; const top = rnd(H * 0.06, H * 0.42);
      // Toujours environ 2 à 3 s de montée, quelle que soit la longueur de la page
      rockets.push({ x, py: from, vx: rnd(-0.5, 0.5), vy: -(from - top) / rnd(120, 170), top, big: rnd(0.95, 1.4) });
    };
    return add({
      stop: false,
      step(k, now) {
        if (!this.stop && now < until && now > next) {
          launch(rnd(W * 0.1, W * 0.9));
          next = now + rnd(0.5, 1.5) * (1000 / rate);
        }
        // Bouquet : plusieurs fusées en même temps, de temps en temps
        if (salvo && !this.stop && now < until && now > nextSalvo) {
          for (let i = 0; i < 5; i++) launch(W * (0.12 + i * 0.19) + rnd(-20, 20));
          nextSalvo = now + salvo * rnd(0.8, 1.2);
        }
        for (let i = rockets.length - 1; i >= 0; i--) {
          const r = rockets[i];
          r.x += r.vx * k; r.py += r.vy * k;
          if (r.py <= r.top) { explode(r.x, r.top - scrollY, pal, r.big); rockets.splice(i, 1); }
        }
        return rockets.length > 0 || (!this.stop && now < until);
      },
      draw() {
        ctx.globalAlpha = alpha; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        for (const r of rockets) {
          const y = r.py - scrollY; if (y < -60 || y > H + 60) continue;
          const len = Math.min(70, -r.vy * 3);
          const g = ctx.createLinearGradient(r.x, y, r.x, y + len);
          g.addColorStop(0, LIGHT ? '#444' : '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(r.x, y); ctx.lineTo(r.x - r.vx * 3, y + len); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      },
    });
  }

  // ---------- Neige qui tombe et s'accumule ----------
  // La neige tient seulement sur ce qui a un vrai bord visible : les boutons, les cases (tailles, quantité),
  // et le trait des icônes loupe / panier. Jamais sur le logo, les photos produit ni les petits logos du bas.
  // Chaque tas est un petit canvas posé dans la page : il défile exactement avec son élément.
  const SNOW_ON = '.btn, .hdr-icons svg, .chip span, .qty, .sz-unit, .cmp';
  const SNOW_NOT = '.drawer, .wc, .cookie-bar, dialog, .mnav, .search-results';
  // Surface de chaque colonne de 3 px : distance depuis le haut de l'élément (-1 = rien à cet endroit)
  const surfaces = new WeakMap();
  function surfaceOf(el, w, h) {
    const key = `${Math.round(w)}x${Math.round(h)}`;
    const old = surfaces.get(el);
    if (old && old.key === key) return old.base ? old : null;
    const sf = { key, base: null }; surfaces.set(el, sf);
    const n = Math.max(1, Math.ceil(w / 3));
    if (!(el instanceof SVGElement)) { sf.base = new Float32Array(n).fill(0); return sf; }
    // Icône : on la redessine pour trouver le haut de son trait, colonne par colonne
    const cl = el.cloneNode(true);
    cl.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); cl.setAttribute('width', w); cl.setAttribute('height', h);
    cl.setAttribute('color', '#fff'); cl.removeAttribute('class');
    const img = new Image();
    img.onload = () => {
      try {
        const S = 2; const c = document.createElement('canvas'); c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data; const base = new Float32Array(n).fill(-1);
        for (let i = 0; i < n; i++) {
          const x0 = i * 3 * S; const x1 = Math.min(c.width, (i + 1) * 3 * S);
          for (let y = 0; y < c.height && base[i] < 0; y++) for (let xx = x0; xx < x1; xx++) if (d[(y * c.width + xx) * 4 + 3] > 110) { base[i] = y / S; break; }
        }
        sf.base = base;
      } catch { sf.base = new Float32Array(0); }
    };
    img.onerror = () => { sf.base = new Float32Array(0); };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(cl))}`;
    return null;
  }

  function snow(e, fast = false) {
    const n = Math.round([0, 45, 100, 180][e.level || 2] * (MOBILE ? 0.55 : 1));
    const flake = (y) => { const r = 0.8 + Math.random() ** 2 * 2.6; return { x: rnd(0, W || innerWidth), y, r, vy: 0.35 + r * 0.32 + rnd(0, 0.25), ph: rnd(0, 6.28), a: rnd(0.55, 1) }; };
    const flakes = Array.from({ length: n }, () => flake(rnd(0, innerHeight)));
    const piles = new Map(); let lastScan = -1e9;
    let px = -999; let py = -999;
    const onMove = (ev) => { px = ev.clientX; py = ev.clientY; };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Un tas par élément : colonnes de 3 px, hauteur max moins grande sur les bords et les pentes
    function makePile(el, sf, r) {
      const { base } = sf; const len = base.length; const max = Math.min(12, 4 + r.width * 0.03);
      const cap = new Float32Array(len); let deep = 0;
      for (let i = 0; i < len; i++) {
        if (base[i] < 0) continue;
        deep = Math.max(deep, base[i]);
        let d = 0; while (d < 4 && i - d - 1 >= 0 && i + d + 1 < len && base[i - d - 1] >= 0 && base[i + d + 1] >= 0) d++;
        const slope = Math.max(i > 0 && base[i - 1] >= 0 ? Math.abs(base[i] - base[i - 1]) : 0, i < len - 1 && base[i + 1] >= 0 ? Math.abs(base[i + 1] - base[i]) : 0);
        cap[i] = max * Math.min(1, (d + 0.6) / 4) * Math.max(0, Math.min(1, 1 - (slope - 1.2) / 3));
      }
      const hdr = el.closest('.hdr');
      const c = document.createElement('canvas'); c.className = 'fx-pile'; c.setAttribute('aria-hidden', 'true');
      const pad = Math.ceil(max) + 2; const cw = Math.ceil(r.width) + 4; const ch = pad + Math.ceil(deep) + 3;
      c.width = Math.ceil(cw * dpr); c.height = Math.ceil(ch * dpr);
      c.style.cssText = `position:absolute;pointer-events:none;z-index:${hdr ? 3 : 5};width:${cw}px;height:${ch}px;left:0;top:0`;
      (hdr || document.body).append(c);
      return { el, sf, key: sf.key, cols: new Float32Array(len), cap, c, pad, host: hdr, dirty: false, pos: '' };
    }
    // Place le tas au-dessus de son élément (coordonnées de la page : il défile avec elle)
    function place(p, r) {
      let left; let top;
      if (p.host) { const h = p.host.getBoundingClientRect(); left = r.left - h.left - 2; top = r.top - h.top - p.pad; }
      else { left = r.left + scrollX - 2; top = r.top + scrollY - p.pad; }
      const pos = `${Math.round(left)},${Math.round(top)}`;
      if (pos !== p.pos) { p.pos = pos; p.c.style.transform = `translate(${Math.round(left)}px,${Math.round(top)}px)`; }
    }
    function paint(p) {
      p.dirty = false;
      const x = p.c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
      x.clearRect(0, 0, p.c.width, p.c.height);
      x.fillStyle = '#fff';
      if (LIGHT) { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 2; }
      const { cols } = p; const { base } = p.sf;
      const X = (c) => 2 + c * 3 + 1.5; const S = (c) => p.pad + base[c] + 0.5;
      let i = 0;
      while (i < cols.length) {
        if (!(base[i] >= 0) || cols[i] < 0.3) { i++; continue; }
        let j = i; while (j + 1 < cols.length && base[j + 1] >= 0 && cols[j + 1] >= 0.3) j++;
        // Dessus arrondi : moyenne avec les voisines, puis courbes entre les points
        const T = (c) => { let sum = 0; let k = 0; for (let q = Math.max(i, c - 1); q <= Math.min(j, c + 1); q++) { sum += S(q) - cols[q]; k++; } return Math.min(S(c), sum / k); };
        x.beginPath(); x.moveTo(X(i) - 1.5, S(i)); x.lineTo(X(i), T(i));
        for (let c = i; c < j; c++) x.quadraticCurveTo(X(c), T(c), (X(c) + X(c + 1)) / 2, (T(c) + T(c + 1)) / 2);
        x.lineTo(X(j), T(j)); x.lineTo(X(j) + 1.5, S(j));
        for (let c = j; c >= i; c--) x.lineTo(X(c), S(c));
        x.closePath(); x.fill();
        i = j + 1;
      }
    }
    // Toucher un élément enneigé : sa neige tombe
    const shake = (p) => {
      if (!p.cols.some((h) => h > 0.5)) return;
      const r = p.el.getBoundingClientRect(); const bits = [];
      p.cols.forEach((h, i) => { if (h > 1 && i % 2 === 0) bits.push(dot(r.left + i * 3 + 1.5, r.top + p.sf.base[i] - h / 2, rnd(-1.2, 1.2), rnd(-2.2, -0.4), { g: 0.22, drag: 0.99, life: 90, fade: 30, r: 1 + h / 6, c: '#fff' })); });
      p.cols.fill(0); p.dirty = true;
      if (bits.length) particles(bits);
    };
    const onDown = (ev) => {
      for (const p of piles.values()) {
        const r = p.el.getBoundingClientRect();
        if (ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8 && ev.clientY >= r.top - 20 && ev.clientY <= r.bottom + 8) shake(p);
      }
    };
    let lastAcc = 0;
    const onMotion = (ev) => {
      const a = ev.accelerationIncludingGravity; if (!a) return;
      const m = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0);
      if (lastAcc && Math.abs(m - lastAcc) > 22) piles.forEach(shake);
      lastAcc = m;
    };
    addEventListener('pointermove', onMove, { passive: true });
    if (e.pile) { addEventListener('pointerdown', onDown, { capture: true, passive: true }); addEventListener('devicemotion', onMotion); }
    let vis = [];
    return add({
      off() {
        this.stop = true;
        removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown, { capture: true }); removeEventListener('devicemotion', onMotion);
        piles.forEach((p) => p.c.remove()); piles.clear();
      },
      step(k, now) {
        if (this.stop) return false;
        if (e.pile && now - lastScan > 1000) {
          lastScan = now;
          const els = new Set([...document.querySelectorAll(SNOW_ON)].filter((el) => !el.closest(SNOW_NOT) && el.getClientRects().length).slice(0, 80));
          for (const [el, p] of piles) if (!els.has(el)) { p.c.remove(); piles.delete(el); }
          for (const el of els) {
            const r = el.getBoundingClientRect(); if (r.width < 10) continue;
            const sf = surfaceOf(el, r.width, r.height);
            const p = piles.get(el);
            if (p && (!sf || p.key !== sf.key)) { p.c.remove(); piles.delete(el); }
            if (sf && sf.base.length && !piles.has(el)) piles.set(el, makePile(el, sf, r));
          }
        }
        // Tas visibles à l'écran (pour que les flocons s'y posent) ; tous restent bien placés dans la page
        vis = [];
        for (const p of piles.values()) {
          const r = p.el.getBoundingClientRect();
          place(p, r);
          if (r.bottom > 0 && r.top < H && r.width >= 10) vis.push({ p, r });
        }
        const wind = Math.sin(now / 4000) * 0.4 + Math.sin(now / 1700) * 0.18;
        for (const f of flakes) {
          // Les flocons tombent devant l'écran, comme derrière une fenêtre : ils ne suivent pas le défilement
          const oy = f.y;
          f.ph += 0.02 * k;
          f.y += f.vy * k; f.x += (wind * f.r * 0.5 + Math.sin(f.ph) * 0.3) * k;
          const dx = f.x - px; const dy = f.y - py; const d2 = dx * dx + dy * dy;
          if (d2 < 5000) { const d = Math.sqrt(d2) || 1; f.x += (dx / d) * 2.2 * k; f.y += (dy / d) * 0.6 * k; }
          if (f.x < -10) f.x = W + 8; else if (f.x > W + 10) f.x = -8;
          if (f.y < -30) { Object.assign(f, flake(rnd(-20, -4))); continue; }
          if (f.y > H + 30) { Object.assign(f, flake(rnd(-20, -4))); continue; }
          for (const { p, r } of vis) {
            if (f.x < r.left || f.x >= r.right) continue;
            const i = Math.floor((f.x - r.left) / 3); const { base } = p.sf;
            if (!(base[i] >= 0) || p.cap[i] < 0.5) continue;
            const top = r.top + base[i] - p.cols[i];
            if (!(oy <= top && f.y >= top) || Math.random() > (fast ? 0.9 : 0.45)) continue;
            const amt = f.r * (fast ? 1.4 : 0.32);
            for (let j = -4; j <= 4; j++) {
              const c = i + j; if (c < 0 || c >= base.length || base[c] < 0) continue;
              p.cols[c] = Math.min(p.cap[c], p.cols[c] + amt * (1 - Math.abs(j) / 5));
            }
            p.dirty = true;
            Object.assign(f, flake(rnd(-20, -4)));
            break;
          }
        }
        for (const p of piles.values()) if (p.dirty) paint(p);
        return true;
      },
      draw() {
        ctx.fillStyle = '#fff';
        if (LIGHT) { ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 2; }
        for (const f of flakes) { ctx.globalAlpha = f.a; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); }
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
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
    // Toiles : petits canvas posés dans les coins des photos des cartes produit (elles défilent avec la page)
    const webs = new Map(); let lastScan = -1e9;
    const webCanvas = (corner, size) => {
      const c = document.createElement('canvas'); const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.ceil(size * dpr); c.height = Math.ceil(size * dpr); c.className = 'fx-web'; c.setAttribute('aria-hidden', 'true');
      c.style.cssText = `position:absolute;top:0;${corner}:0;width:${size}px;height:${size}px;pointer-events:none;z-index:2`;
      const x = c.getContext('2d'); x.scale(dpr, dpr);
      const o = ctx; ctx = x; drawWeb(corner === 'left' ? 0 : size, 0, size, corner === 'left' ? 1 : -1, 1); ctx = o;
      return c;
    };
    const scanWebs = () => {
      document.querySelectorAll('.card-img').forEach((el, i) => {
        if (webs.has(el) || webs.size > 80) return;
        const w = el.getBoundingClientRect().width; if (w < 60) return;
        const c = webCanvas(i % 2 ? 'right' : 'left', Math.round(Math.min(48, w * 0.2)));
        el.append(c); webs.set(el, c);
      });
    };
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
      off() { this.stop = true; removeEventListener('pointermove', near); removeEventListener('pointerdown', near, { capture: true }); webs.forEach((c) => c.remove()); webs.clear(); },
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
          const b = bats[i]; b.x += b.vx * k; b.y -= DY; b.ph += 0.33 * k;
          if (b.x < -60 || b.x > W + 60 || b.y < -300 || b.y > H + 300) bats.splice(i, 1);
        }
        if (spider) {
          const hdr = document.querySelector('.hdr');
          spider.top = hdr ? Math.max(0, hdr.getBoundingClientRect().bottom) : 0;
          if (spider.state === 'wait' && now > spider.at) spider.state = 'down';
          if (spider.state === 'down') { spider.len += 1.3 * k; if (spider.len >= spider.target * H) { spider.state = 'hang'; spider.at = now + 25000; } }
          if (spider.state === 'hang' && now > spider.at) spider.state = 'up';
          if (spider.state === 'up') { spider.len -= 7 * k; if (spider.len <= 0) spider = null; }
        }
        if (now - lastScan > 1500) { lastScan = now; scanWebs(); }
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

  // ---------- Grand texte au milieu de l'écran (compte à rebours final, « Happy 2027 ») ----------
  let bigEl = null;
  // glow : 'gold' (nouvel an) ou 'white' (anniversaire, noir et blanc). steady : on change juste le texte
  // s'il est déjà affiché (compte à rebours : pas de clignotement entre deux chiffres).
  function bigText(text, ms, { glow = 'gold', steady = false } = {}) {
    if (!bigEl) {
      bigEl = document.createElement('div'); bigEl.setAttribute('aria-hidden', 'true');
      document.body.append(bigEl);
    }
    const shadow = LIGHT ? 'none' : glow === 'gold' ? '0 0 24px rgba(255,215,106,.55),0 0 60px rgba(255,180,70,.35)' : '0 0 22px rgba(255,255,255,.35),0 0 60px rgba(255,255,255,.18)';
    const size = text.length > 9 ? 'clamp(38px,9vw,120px)' : 'clamp(46px,13vw,150px)';
    bigEl.style.cssText = `position:fixed;z-index:57;left:4vw;right:4vw;top:50%;text-align:center;pointer-events:none;
      font:700 ${size}/1.02 var(--mono,monospace);letter-spacing:-.02em;color:${LIGHT ? '#111' : '#fff'};text-shadow:${shadow};
      transition:opacity .5s, transform .5s;opacity:${bigEl.style.opacity || 0};transform:${bigEl.style.transform || 'translateY(-50%) scale(.9)'}`;
    clearTimeout(bigEl.t); clearTimeout(bigEl.t2);
    const shown = !bigEl.hidden && bigEl.style.opacity === '1';
    bigEl.textContent = text; bigEl.hidden = false;
    if (!(steady && shown)) {
      bigEl.style.opacity = '0'; bigEl.style.transform = 'translateY(-50%) scale(.9)';
      requestAnimationFrame(() => requestAnimationFrame(() => { bigEl.style.opacity = '1'; bigEl.style.transform = 'translateY(-50%) scale(1)'; }));
    }
    if (ms) bigEl.t = setTimeout(() => { bigEl.style.opacity = '0'; bigEl.t2 = setTimeout(() => { bigEl.hidden = true; }, 500); }, ms);
  }
  const hideBig = () => { if (bigEl) { clearTimeout(bigEl.t); clearTimeout(bigEl.t2); bigEl.hidden = true; bigEl.style.opacity = '0'; } };

  // ---------- Nouvel an : champagne, compte à rebours, grand final à minuit ----------
  const GOLD = LIGHT ? ['#b8860b', '#555', '#c9a227'] : ['#ffd76a', '#ffffff', '#ffb347', '#f5e6c4'];
  function newyear(e = {}, preview = false) {
    const pick = (auto) => e.year || auto; // année choisie dans l'éditeur, sinon automatique
    const stops = [];
    const onDown = (ev) => sparkle(ev.clientX, ev.clientY, 22, GOLD);
    addEventListener('pointerdown', onDown, { passive: true, capture: true });
    const pad = (n) => String(n).padStart(2, '0');
    // Feux d'artifice dorés toute la période
    const ambient = fireworks({ rate: MOBILE ? 0.55 : 0.75, pal: GOLD, salvo: 15000 });
    stops.push(() => { ambient.stop = true; });
    const finale = (year, ms) => {
      bigText(`HAPPY ${year}`, Math.min(ms, 9000));
      pill(`Happy ${year}. Thank you for being part of LOCO Clothings.`, Math.min(ms, 12000));
      confetti(MOBILE ? 110 : 190, GOLD);
      const fw = fireworks({ rate: MOBILE ? 2.2 : 3, pal: GOLD, salvo: 2200, until: performance.now() + ms });
      stops.push(() => { fw.stop = true; });
    };
    // Calé sur l'horloge (pas de dérive) : un chiffre par seconde, les 10 dernières en grand, sans clignoter
    const countdown = (secs, year) => {
      const end = Date.now() + secs * 1000; let shown = -1;
      const tick = () => {
        const left = Math.ceil((end - Date.now()) / 1000);
        if (left === shown) return;
        shown = left;
        if (left > 0) {
          pill(`${year} in ${pad(Math.floor(left / 3600))}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`);
          if (left <= 10) bigText(String(left), 0, { steady: true });
        } else { clearInterval(iv); finale(year, preview ? 15000 : 60000); }
      };
      tick(); const iv = setInterval(tick, 100); stops.push(() => clearInterval(iv));
    };
    const p = paris();
    if (preview) countdown(15, pick(p.y + 1));
    else if (p.md === '12-31') countdown(86400 - p.sec, pick(p.y + 1)); // p.sec = secondes écoulées depuis minuit (Paris)
    else if (p.md === '01-01' && !store(sessionStorage, 'loco_fx_ny')) {
      store(sessionStorage, 'loco_fx_ny', '1');
      setTimeout(() => finale(pick(p.y), 8000), 700);
    }
    return { off() { removeEventListener('pointerdown', onDown, { capture: true }); stops.forEach((f) => f()); hidePill(); hideBig(); } };
  }

  // ---------- 14 juillet : feux d'artifice (le soir, ou toute la journée) ----------
  function bastille(e, preview = false) {
    let fw = null;
    const check = () => {
      const on = preview || !e.evening || paris().h >= 22;
      if (on && !fw) fw = fireworks({ rate: MOBILE ? 0.9 : 1.2, pal: TRICOLOR, salvo: 14000 });
      if (!on && fw) { fw.stop = true; fw = null; }
    };
    check(); const iv = setInterval(check, 30000);
    return { off() { clearInterval(iv); if (fw) fw.stop = true; } };
  }

  // ---------- Anniversaire LOCO Clothings : pluie de confettis toute la journée + grand titre à la première visite du jour ----------
  // Pluie de confettis noir et blanc toute la journée, comme la neige (ne suit pas le défilement, ne s'accumule pas)
  function confettiRain(e) {
    const n = Math.round([0, 30, 65, 120][e.level || 2] * (MOBILE ? 0.55 : 1));
    const pal = LIGHT ? ['#000', '#555', '#999'] : ['#fff', '#cfcfcf', '#8a8a8a'];
    const bit = (y) => ({ x: rnd(0, W || innerWidth), y, w: rnd(4, 7), h: rnd(7, 11), vy: rnd(0.7, 1.4), ph: rnd(0, 6.28), sw: rnd(0.4, 1.1),
      rot: rnd(0, 6.283), vr: rnd(-0.06, 0.06), flip: rnd(0.03, 0.08), c: pal[(Math.random() * pal.length) | 0], a: rnd(0.65, 1) });
    const bits = Array.from({ length: n }, () => bit(rnd(0, innerHeight)));
    return add({
      stop: false,
      step(k) {
        for (const b of bits) {
          b.ph += 0.03 * k; b.rot += b.vr * k;
          b.y += b.vy * k; b.x += Math.sin(b.ph) * b.sw * 0.5 * k;
          if (b.y > H + 14) { if (this.stop) { b.dead = true; continue; } Object.assign(b, bit(-14)); }
          if (b.x < -14) b.x = W + 10; else if (b.x > W + 14) b.x = -10;
        }
        return !this.stop || bits.some((b) => !b.dead);
      },
      draw() {
        for (const b of bits) {
          if (b.dead) continue;
          ctx.globalAlpha = b.a; ctx.fillStyle = b.c;
          ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot); ctx.scale(1, Math.cos(b.ph * b.flip * 40));
          ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
        }
        ctx.globalAlpha = 1;
      },
      off() { this.stop = true; },
    });
  }

  function birthday(e, preview = false) {
    const rain = confettiRain(e);
    const timers = [];
    const off = () => { rain.off(); timers.forEach(clearTimeout); hidePill(); hideBig(); };
    // Grand titre, salve de confettis et phrase : une seule fois par jour et par visiteur
    if (!preview) { if (store(localStorage, 'loco_fx_bday') === e.day) return { off }; store(localStorage, 'loco_fx_bday', e.day); }
    timers.push(setTimeout(() => {
      if (e.title) bigText(e.title, 3800, { glow: 'white' });
      confetti(MOBILE ? 110 : 220);
      timers.push(setTimeout(() => confetti(MOBILE ? 60 : 120), 1400));
      if (e.text) timers.push(setTimeout(() => pill(e.text, 7000), e.title ? 2600 : 0));
    }, preview ? 150 : 900));
    return { off() { off(); parts.length = 0; } };
  }

  // ---------- Démarrage ----------
  const START = {
    snow: (e, pv) => snow(e, pv),
    halloween: (e, pv) => halloween(e, pv),
    newyear: (e, pv) => newyear(e, pv),
    bastille: (e, pv) => bastille(e, pv),
    birthday: (e, pv) => birthday(e, pv),
  };
  // Aperçu de l'éditeur : les effets du jour jouent comme sur le site (cfg.live) ; un panneau d'effet ouvert les remplace
  const LIVE = PREVIEW ? (cfg.live || {}) : cfg;
  let liveFx = [];
  const startLive = () => {
    liveFx = [];
    for (const t of Object.keys(START)) if (LIVE[t]) { const h = START[t](LIVE[t], false); if (h) liveFx.push(h); }
  };
  const go = () => { if (PREVIEW && matchMedia('(prefers-reduced-motion: reduce)').matches) return; startLive(); };
  if (document.readyState === 'complete') go(); else addEventListener('load', go);

  // Aperçu de l'éditeur : l'effet choisi seulement quand son panneau est ouvert
  let current = null; let currentType = null;
  let ready = false; addEventListener('load', () => { ready = true; });
  window.locoFxPreview = (type) => {
    if (type === currentType) return;
    if (current?.off) current.off();
    for (const h of liveFx) if (h?.off) h.off();
    liveFx = [];
    for (const l of [...layers]) { if (l.off) l.off(); layers.delete(l); }
    parts.length = 0; hidePill(); hideBig();
    current = null; currentType = type;
    if (type && START[type] && cfg[type]) current = START[type](cfg[type], true);
    else if (!type && (ready || document.readyState === 'complete')) startLive();
  };
})();
