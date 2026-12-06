// Atelier : stories Instagram 1080 × 1920 dessinées dans un canvas (aperçu = image téléchargée).
(() => {
'use strict';
const STAR = ['M 415,1 409,1 407,2 403,6 401,10 399,20 396,27 396,30 391,44 390,51 386,61 384,71 380,81 380,84 377,91 377,94 374,101 374,104 372,107 372,110 357,154 355,157 354,162 352,165 344,187 341,192 341,194 331,214 316,237 312,242 286,267 266,280 254,286 252,286 240,292 213,301 201,303 200,304 197,304 188,307 184,307 179,309 175,309 174,310 170,310 169,311 165,311 159,313 154,313 148,315 143,315 142,316 124,318 123,319 117,319 116,320 110,320 109,321 103,321 102,322 96,322 95,323 88,323 87,324 81,324 80,325 73,325 72,326 48,328 47,329 41,329 40,330 32,330 31,331 23,331 22,332 9,333 5,335 2,338 1,341 2,347 5,350 10,352 34,354 35,355 43,355 44,356 53,356 54,357 62,357 63,358 71,358 72,359 88,360 89,361 95,361 96,362 103,362 104,363 112,363 113,364 120,364 121,365 128,365 129,366 135,366 136,367 150,368 151,369 168,371 169,372 173,372 179,374 184,374 189,376 193,376 194,377 217,382 237,389 257,399 270,408 284,422 295,439 301,456 303,468 304,469 304,475 305,476 306,508 307,509 306,537 305,538 305,551 304,552 302,580 301,581 301,588 300,589 300,596 299,597 299,604 298,605 295,632 294,633 292,651 291,652 291,657 290,658 290,663 289,664 289,669 288,670 288,675 287,676 287,681 285,688 285,694 287,699 290,702 293,703 301,702 307,696 341,631 343,629 354,606 356,604 366,583 368,581 375,566 377,564 377,562 385,549 392,534 394,532 409,503 411,501 413,496 432,464 448,441 460,427 483,407 497,398 522,386 548,377 551,377 555,375 558,375 570,371 574,371 583,368 587,368 588,367 606,364 607,363 612,363 618,361 623,361 624,360 629,360 630,359 640,358 641,357 647,357 648,356 654,356 661,354 667,354 668,353 674,353 675,352 681,352 682,351 688,351 689,350 696,350 697,349 703,349 704,348 711,348 712,347 719,347 720,346 736,345 737,344 743,344 744,343 768,341 769,340 777,340 778,339 786,339 787,338 795,338 796,337 805,337 812,335 817,329 817,324 813,319 807,317 782,315 781,314 772,314 771,313 762,313 761,312 741,311 740,310 731,310 730,309 721,309 720,308 711,308 710,307 701,307 700,306 691,306 690,305 682,305 681,304 673,304 672,303 664,303 663,302 655,302 654,301 645,301 644,300 636,300 635,299 628,299 627,298 620,298 619,297 605,296 604,295 592,294 585,292 579,292 578,291 559,288 558,287 543,284 518,275 502,267 490,259 473,242 466,232 458,217 452,200 452,197 450,193 450,190 447,181 446,172 444,167 443,157 441,151 441,145 440,144 439,134 438,133 438,127 436,120 436,114 435,113 435,107 434,106 434,100 433,99 433,93 432,92 432,86 431,85 431,79 430,78 430,72 429,71 429,65 428,64 428,57 427,56 427,49 426,48 426,41 425,40 425,33 424,32 422,11 419,4 Z', 'M 702,5 698,5 695,9 689,35 682,56 674,73 668,82 655,95 649,99 632,107 614,111 613,112 583,117 581,118 578,122 579,126 583,129 613,133 638,140 652,148 664,159 668,165 675,181 675,184 678,193 679,205 680,206 683,240 684,242 686,243 692,242 694,238 697,221 699,217 699,213 702,206 702,203 710,181 715,171 724,158 734,148 741,143 755,136 771,131 775,131 780,129 784,129 785,128 808,124 811,121 811,116 806,112 787,110 786,109 775,108 774,107 757,104 743,98 729,87 720,74 714,59 714,56 712,52 712,48 710,43 710,39 709,38 705,9 Z'];
const W = 1080, H = 1920, M = 100, SW = 818, SH = 704;
const STAR_P = STAR.map((d) => new Path2D(d));
const LOGOS = {
  mr: { src: '/admin-assets/atelier/mr.png', label: 'Mondial Relay', h: 0.5 },
  col: { src: '/admin-assets/atelier/col.png', label: 'Colissimo', h: 0.74 },
  stripe: { src: '/admin-assets/atelier/stripe.png', label: 'Stripe', h: 0.48 },
  pay: { src: '/admin-assets/atelier/pay.png', label: 'Moyens de paiement', h: 0.3 },
};
const STYLES = {
  label: { size: 24, lh: 1.35, ls: 0.2, alpha: 0.6, upper: true, name: 'Petit titre gris' },
  title: { size: 84, lh: 1.12, ls: -0.03, alpha: 1, name: 'Titre' },
  body: { size: 32, lh: 1.45, ls: 0, alpha: 0.85, name: 'Texte' },
  big: { size: 150, lh: 1.02, ls: -0.05, alpha: 1, name: 'Très grand' },
};
const FONT = 'AtMono';
const fontReady = (async () => {
  try { const f = new FontFace(FONT, 'url(/fonts/roboto-mono-400.woff2)'); await f.load(); document.fonts.add(f); } catch { /* police du système */ }
})();

// ---------- Images (chargées une fois, redessin quand elles arrivent) ----------
const imgs = new Map();
let onAsset = () => {};
function getImg(src) {
  if (!src) return null;
  let e = imgs.get(src);
  if (!e) {
    e = { img: new Image(), ok: false };
    e.img.onload = () => { e.ok = true; onAsset(); };
    e.img.src = src;
    imgs.set(src, e);
  }
  return e.ok ? e.img : null;
}
// Photo sur fond blanc → version fond noir (négatif en gris, fond remis au noir)
const invCache = new Map();
function inverted(src) {
  const img = getImg(src);
  if (!img) return null;
  if (invCache.has(src)) return invCache.get(src);
  const max = 1600, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0, c.width, c.height);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const corner = (i) => 255 - (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]);
  const bg = Math.max(corner(0), corner((c.width - 1) * 4), corner((c.height - 1) * c.width * 4));
  for (let i = 0; i < p.length; i += 4) {
    let v = 255 - (0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]);
    v = v < bg + 12 ? 0 : Math.min(255, (v - bg - 12) * 1.5);
    v = 255 * Math.pow(v / 255, 0.8);
    p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  invCache.set(src, c);
  return c;
}
function isWhiteBg(src) {
  const img = getImg(src);
  if (!img) return null;
  const c = document.createElement('canvas'); c.width = 20; c.height = 20;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, 20, 20);
  const p = x.getImageData(0, 0, 20, 20).data;
  const lum = (i) => 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2];
  return [0, 19 * 4, 19 * 20 * 4, (19 * 20 + 19) * 4].every((i) => lum(i) > 200);
}

// ---------- Dessin ----------
function rrect(x, a, b, w, h, r) { x.beginPath(); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); }
function star(x, a, b, w, alpha = 1, color = '#fff') {
  x.save(); x.globalAlpha *= alpha; x.translate(a, b); x.scale(w / SW, w / SW); x.fillStyle = color;
  STAR_P.forEach((p) => x.fill(p)); x.restore();
}
function cw(x, size) { x.font = `${size}px ${FONT}, ui-monospace, monospace`; return x.measureText('M').width; }
// Texte en chasse fixe, lettre par lettre (espacement des lettres identique partout)
function spaced(x, s, a, b, size, ls) {
  const w = cw(x, size) + ls * size;
  [...s].forEach((ch, i) => x.fillText(ch, a + i * w, b));
  return [...s].length * w - ls * size;
}
function textWidth(x, s, size, ls) { return [...s].length * (cw(x, size) + ls * size) - ls * size; }
function wrap(x, text, size, ls, maxW) {
  const out = [];
  String(text || '').split('\n').forEach((para) => {
    let line = '';
    para.split(/ +/).forEach((word) => {
      const t = line ? `${line} ${word}` : word;
      if (line && textWidth(x, t, size, ls) > maxW) { out.push(line); line = word; } else line = t;
    });
    out.push(line);
  });
  return out;
}
const st = (e) => STYLES[e.style] || STYLES.body;
const tsize = (e) => Math.round(st(e).size * (e.scale || 1));

const DRAW = {
  text(x, e) {
    const s = st(e), size = tsize(e), ls = s.ls, lh = size * s.lh;
    const lines = wrap(x, s.upper ? String(e.text || '').toUpperCase() : e.text, size, ls, e.w);
    x.save(); x.fillStyle = '#fff'; x.globalAlpha = s.alpha; x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const tw = textWidth(x, l, size, ls);
      const a = e.align === 'center' ? e.x + (e.w - tw) / 2 : e.align === 'right' ? e.x + e.w - tw : e.x;
      spaced(x, l, a, e.y + i * lh + lh / 2, size, ls);
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: Math.max(lh, lines.length * lh) };
  },
  star(x, e) { star(x, e.x, e.y, e.w, e.alpha ?? 1); return { x: e.x, y: e.y, w: e.w, h: e.w * SH / SW }; },
  ring(x, e) {
    const n = 12, s = e.s || 72;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      star(x, e.x + e.r * Math.cos(a) - s / 2, e.y + e.r * Math.sin(a) - (s * SH / SW) / 2, s);
    }
    const R = e.r + s / 2;
    return { x: e.x - R, y: e.y - R, w: 2 * R, h: 2 * R };
  },
  image(x, e) {
    const src = e.src ? (e.src.startsWith('/') ? e.src : `/media/${e.src}`) : '';
    const im = e.invert ? inverted(src) : getImg(src);
    if (!im) {
      const h = e.w * 1.25;
      x.save(); x.strokeStyle = 'rgba(255,255,255,.25)'; x.setLineDash([14, 12]); x.lineWidth = 2; rrect(x, e.x, e.y, e.w, h, 32); x.stroke(); x.restore();
      if (!e.src) star(x, e.x + e.w * 0.2, e.y + h / 2 - e.w * 0.6 * SH / SW / 2, e.w * 0.6, 0.15);
      return { x: e.x, y: e.y, w: e.w, h };
    }
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const h = e.w * ih / iw;
    x.save();
    if (e.radius && !e.invert) { rrect(x, e.x, e.y, e.w, h, e.radius); x.clip(); }
    x.drawImage(im, e.x, e.y, e.w, h);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  rows(x, e) {
    const rows = e.rows || [], rh = 124, h = Math.max(1, rows.length) * rh, p = 44;
    x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, 32); x.stroke();
    x.textBaseline = 'alphabetic';
    rows.forEach((r, i) => {
      const yb = e.y + i * rh + rh / 2 + 14;
      if (i) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(e.x + p, e.y + i * rh, e.w - 2 * p, 1); }
      x.fillStyle = 'rgba(255,255,255,.6)'; spaced(x, String(r.k || ''), e.x + p, yb - 2, 26, 0);
      x.fillStyle = '#fff'; const v = String(r.v || ''); spaced(x, v, e.x + e.w - p - textWidth(x, v, 44, -0.02), yb + 2, 44, -0.02);
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  button(x, e) {
    const h = e.h || 110;
    x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, h / 2 > 40 ? 40 : h / 2); x.stroke();
    x.fillStyle = '#fff'; x.textBaseline = 'middle';
    const t = String(e.text || ''), tw = textWidth(x, t, 32, 0.02);
    spaced(x, t, e.x + (e.w - tw) / 2, e.y + h / 2, 32, 0.02);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  partner(x, e) {
    const h = 200, L = LOGOS[e.logo] || LOGOS.mr;
    x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, 32); x.stroke();
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    spaced(x, String(e.title || ''), e.x + 44, e.y + h / 2 - 2, 30, -0.01);
    x.fillStyle = 'rgba(255,255,255,.55)'; spaced(x, String(e.sub || ''), e.x + 44, e.y + h / 2 + 38, 22, 0.02);
    const im = getImg(L.src);
    if (im) { const lh = h * L.h * 0.92, lw = lh * im.naturalWidth / im.naturalHeight; x.drawImage(im, e.x + e.w - 44 - lw, e.y + (h - lh) / 2, lw, lh); }
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  logos(x, e) {
    const items = (e.items || []).filter((k) => LOGOS[k]), h = e.h || 160, gap = 24, n = Math.max(1, items.length);
    const cwid = (e.w - gap * (n - 1)) / n;
    items.forEach((k, i) => {
      const a = e.x + i * (cwid + gap);
      if (e.boxed !== false) { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, a + 1, e.y + 1, cwid - 2, h - 2, 32); x.stroke(); x.restore(); }
      const im = getImg(LOGOS[k].src);
      if (im) {
        let lh = h * LOGOS[k].h, lw = lh * im.naturalWidth / im.naturalHeight;
        if (lw > cwid - 60) { lw = cwid - 60; lh = lw * im.naturalHeight / im.naturalWidth; }
        x.drawImage(im, a + (cwid - lw) / 2, e.y + (h - lh) / 2, lw, lh);
      }
    });
    return { x: e.x, y: e.y, w: e.w, h };
  },
  lockup(x, e) {
    const h = e.h || 250, L = LOGOS[e.logo] || LOGOS.stripe, im = getImg(L.src);
    x.save(); if (e.boxed !== false) { x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, 32); x.stroke(); }
    const sw = h * 0.44, lh = h * L.h, lw = im ? lh * im.naturalWidth / im.naturalHeight : 0, gap = 50;
    x.font = `36px ${FONT}, monospace`; const xw = x.measureText('×').width;
    let a = e.x + (e.w - (sw + gap + xw + gap + lw)) / 2;
    star(x, a, e.y + (h - sw * SH / SW) / 2, sw); a += sw + gap;
    x.fillStyle = 'rgba(255,255,255,.5)'; x.textBaseline = 'middle'; x.fillText('×', a, e.y + h / 2); a += xw + gap;
    if (im) x.drawImage(im, a, e.y + (h - lh) / 2, lw, lh);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  line(x, e) { x.save(); x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(e.x, e.y, e.w, 2); x.restore(); return { x: e.x, y: e.y - 10, w: e.w, h: 22 }; },
};

// ---------- Modèles (les informations changent, la mise en page reste) ----------
const TITLE_Y = 362, LINE = 84 * 1.12;
const titleLines = (t) => String(t || '').split('\n').length;
const head = (f) => [
  { t: 'text', style: 'label', x: M, y: 300, w: W - 2 * M, text: f.label },
  { t: 'text', style: 'title', x: M, y: TITLE_Y, w: W - 2 * M, text: f.title },
];
const bigStar = (side) => side === 'left' ? [{ t: 'star', x: -215, y: 1279, w: 1000 }] : side === 'right' ? [{ t: 'star', x: 400, y: 1279, w: 1000 }] : [];
const TEMPLATES = {
  product: {
    name: 'Produit',
    defaults: { label: 'Size S', title: 'Silver Basic\nNecklace.', image: '', invert: true, photo: 100, rows: [{ k: 'Length (laid flat)', v: '50 cm' }, { k: 'Width', v: '4 mm' }] },
    build(f) {
      const rows = (f.rows || []).filter((r) => r.k || r.v);
      const cardY = 1620 - Math.max(1, rows.length) * 124;
      const top = TITLE_Y + titleLines(f.title) * LINE + 70, bottom = (rows.length ? cardY : 1620) - 50;
      const zone = bottom - top, img = f.image ? getImg(`/media/${f.image}`) : null;
      const ratio = img ? img.naturalWidth / img.naturalHeight : 0.8;
      let h = zone * (f.photo || 100) / 100, w = h * ratio;
      if (w > W - 2 * M) { w = W - 2 * M; h = w / ratio; }
      const els = [...head(f), { t: 'image', src: f.image, invert: Boolean(f.invert), radius: 32, x: (W - w) / 2, y: top + (zone - h) / 2, w }];
      if (rows.length) els.push({ t: 'rows', x: M, y: cardY, w: W - 2 * M, rows });
      return els;
    },
  },
  shipping: {
    name: 'Livraison',
    defaults: { label: 'Shipping', title: 'Our partners\nfor sending\nyour order.', mr: true, mrTitle: 'Mondial Relay', mrSub: 'Pickup point & locker', col: true, colTitle: 'Colissimo', colSub: 'Home delivery', star: 'right' },
    build(f) {
      let y = TITLE_Y + titleLines(f.title) * LINE + 136;
      const els = [...bigStar(f.star), ...head(f)];
      if (f.mr) { els.push({ t: 'partner', logo: 'mr', title: f.mrTitle, sub: f.mrSub, x: M, y, w: W - 2 * M }); y += 224; }
      if (f.col) els.push({ t: 'partner', logo: 'col', title: f.colTitle, sub: f.colSub, x: M, y, w: W - 2 * M });
      return els;
    },
  },
  payment: {
    name: 'Paiement',
    defaults: { label: 'Payment', title: 'Our secure\npayment\npartner.', pay: true, star: 'left' },
    build(f) {
      const y = TITLE_Y + titleLines(f.title) * LINE + 76;
      const els = [...bigStar(f.star), ...head(f), { t: 'lockup', logo: 'stripe', x: M, y, w: W - 2 * M, h: 250 }];
      if (f.pay) els.push({ t: 'logos', items: ['pay'], x: M, y: y + 274, w: W - 2 * M, h: 130 });
      return els;
    },
  },
  europe: {
    name: 'Europe',
    defaults: { label: 'Shipping', title: 'We ship\nacross the\nentire European\nUnion.', ring: 'right', mr: true, col: true },
    build(f) {
      const els = [...head(f), f.ring === 'center' ? { t: 'ring', x: 540, y: 1090, r: 255, s: 72 } : { t: 'ring', x: 790, y: 1105, r: 290, s: 72 }];
      const items = [f.mr && 'mr', f.col && 'col'].filter(Boolean);
      if (items.length) els.push({ t: 'logos', items, x: M, y: 1480, w: W - 2 * M, h: 160 });
      return els;
    },
  },
  free: { name: 'Page libre', defaults: {}, build: () => [] },
};

function elements(story) {
  if (story.free || story.tpl === 'free' || !TEMPLATES[story.tpl]) return story.els || [];
  const T = TEMPLATES[story.tpl];
  return T.build({ ...T.defaults, ...(story.fields || {}) });
}
function render(x, story, opt = {}) {
  x.save();
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  const els = elements(story);
  els.forEach((e) => { const f = DRAW[e.t]; if (f) e._box = f(x, e); });
  x.restore();
  return els;
}

// ---------- Vignettes (page de liste) ----------
function thumbs() {
  const list = [...document.querySelectorAll('canvas[data-at-thumb]')];
  if (!list.length) return;
  const draw = () => list.forEach((c) => {
    let story;
    if (c.dataset.tpl) story = { tpl: c.dataset.tpl };
    else { try { story = JSON.parse(c.nextElementSibling?.textContent || '{}'); } catch { story = {}; } }
    if (c.dataset.tpl === 'free') story = { tpl: 'free', els: [{ t: 'star', x: 300, y: 820, w: 480, alpha: 0.18 }] };
    const x = c.getContext('2d'); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); render(x, story);
  });
  let t; onAsset = () => { clearTimeout(t); t = setTimeout(draw, 60); };
  fontReady.then(draw);
}

// ---------- Petits outils d'interface ----------
const ICON = (n) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.innerHTML = (window.ADMIN_ICONS || {})[n] || ''; return s; };
function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k === 'value') n.value = v;
    else if (k === 'checked') n.checked = Boolean(v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach((c) => { if (c == null || c === false) return; n.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return n;
}
const field = (label, input, hint) => h('label', { class: 'at-f' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
const clone = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k === '_box' ? undefined : v)));
const slug = (s) => String(s || 'story').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'story';

// ---------- Éditeur ----------
function editor(root) {
  const id = root.dataset.id;
  const canvas = root.querySelector('[data-at-canvas]'), x = canvas.getContext('2d');
  const side = root.querySelector('[data-at-side]'), wrapEl = root.querySelector('[data-at-wrap]'), stage = root.querySelector('[data-at-stage]');
  const titleIn = document.querySelector('[data-at-title]'), stateEl = document.querySelector('[data-at-state]');
  let story; try { story = JSON.parse(document.querySelector('[data-at-data]').textContent || '{}'); } catch { story = {}; }
  if (!TEMPLATES[story.tpl]) story.tpl = 'free';
  story.fields = { ...TEMPLATES[story.tpl].defaults, ...(story.fields || {}) };
  if (story.tpl === 'free') story.els = story.els || [];
  let sel = -1, guides = [], products = null, dirty = false, saving = false;
  const hist = [JSON.stringify(story)];
  const isFree = () => story.free || story.tpl === 'free';

  // Redessin
  let raf = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
  onAsset = redraw;
  function paint() {
    const els = render(x, story);
    const e = isFree() ? els[sel] : null;
    if (e && e._box) {
      const b = e._box; x.save(); x.strokeStyle = '#3d8bfd'; x.lineWidth = 3; x.setLineDash([]); x.strokeRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12); x.restore();
    }
    if (guides.length) {
      x.save(); x.strokeStyle = '#ff3d7f'; x.lineWidth = 2; x.setLineDash([10, 8]);
      guides.forEach(([o, v]) => { x.beginPath(); if (o === 'v') { x.moveTo(v, 0); x.lineTo(v, H); } else { x.moveTo(0, v); x.lineTo(W, v); } x.stroke(); });
      x.restore();
    }
  }
  // Taille de l'aperçu
  const fit = () => {
    const r = stage.getBoundingClientRect(), k = Math.min((r.width - 48) / W, (r.height - 48) / H);
    wrapEl.style.width = `${Math.floor(W * k)}px`; wrapEl.style.height = `${Math.floor(H * k)}px`;
  };
  new ResizeObserver(fit).observe(stage); fit();

  // Enregistrement
  const setState = (t, cls = '') => { stateEl.textContent = t; stateEl.className = `at-state ${cls}`; };
  let saveT;
  function changed(snapshot = true) {
    dirty = true; setState('Modifications non enregistrées');
    if (snapshot) { const s = JSON.stringify(story); if (s !== hist[hist.length - 1]) { hist.push(s); if (hist.length > 80) hist.shift(); } }
    clearTimeout(saveT); saveT = setTimeout(save, 1500);
    redraw();
  }
  async function save() {
    clearTimeout(saveT);
    if (saving) { saveT = setTimeout(save, 500); return; }
    saving = true; setState('Enregistrement…');
    try {
      const r = await fetch(`/admin/atelier/${id}/save`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: titleIn.value, data: clone(story) }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Erreur ${r.status}`);
      dirty = false; setState('Enregistré', 'ok');
    } catch (err) { setState(`Pas enregistré : ${err.message}`, 'err'); }
    saving = false;
  }
  titleIn.addEventListener('input', () => changed(false));
  document.querySelector('[data-at-save]').addEventListener('click', save);
  window.addEventListener('beforeunload', (ev) => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } });
  function undo() {
    if (hist.length < 2) return;
    hist.pop(); story = JSON.parse(hist[hist.length - 1]); sel = -1;
    dirty = true; clearTimeout(saveT); saveT = setTimeout(save, 1500); setState('Modifications non enregistrées');
    panel(); redraw();
  }
  document.querySelector('[data-at-undo]').addEventListener('click', undo);

  // Téléchargement : image nette, sans cadre de sélection
  document.querySelector('[data-at-download]').addEventListener('click', async () => {
    await fontReady;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    render(c.getContext('2d'), story);
    c.toBlob((b) => {
      const a = h('a', { href: URL.createObjectURL(b), download: `${slug(titleIn.value)}.png` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  });

  // ----- Panneau de gauche -----
  function panel() {
    side.replaceChildren();
    if (isFree()) freePanel(); else tplPanel();
  }
  const text = (obj, key, opts = {}) => {
    const inp = h(opts.multi ? 'textarea' : 'input', { value: obj[key] ?? '', rows: opts.rows || 3, maxlength: opts.max || 200, placeholder: opts.placeholder || '' });
    inp.addEventListener('input', () => { obj[key] = inp.value; changed(); });
    return inp;
  };
  const check = (obj, key, label) => {
    const inp = h('input', { type: 'checkbox', checked: obj[key] });
    inp.addEventListener('change', () => { obj[key] = inp.checked; changed(); panel(); });
    return h('label', { class: 'at-check' }, inp, h('span', {}, label));
  };
  const seg = (obj, key, opts) => {
    const box = h('div', { class: 'eseg at-seg' });
    opts.forEach(([v, label]) => box.append(h('button', { type: 'button', class: obj[key] === v ? 'on' : '', onclick: () => { obj[key] = v; changed(); panel(); } }, label)));
    return box;
  };
  const range = (obj, key, min, max, step = 1, onSet) => {
    const inp = h('input', { type: 'range', min, max, step, value: obj[key] });
    inp.addEventListener('input', () => { obj[key] = Number(inp.value); onSet?.(); changed(false); });
    inp.addEventListener('change', () => changed());
    return inp;
  };
  const rowsEditor = (obj) => {
    obj.rows = obj.rows || [];
    const box = h('div', { class: 'at-rows' });
    obj.rows.forEach((r, i) => box.append(h('div', { class: 'at-row' },
      text(r, 'k', { placeholder: 'Nom (ex. Length)', max: 40 }), text(r, 'v', { placeholder: 'Valeur (ex. 50 cm)', max: 20 }),
      h('button', { type: 'button', class: 'iconbtn', title: 'Retirer la ligne', onclick: () => { obj.rows.splice(i, 1); changed(); panel(); } }, ICON('x')))));
    if (obj.rows.length < 6) box.append(h('button', { type: 'button', class: 'btn small', onclick: () => { obj.rows.push({ k: '', v: '' }); changed(); panel(); } }, ICON('plus'), 'Ajouter une ligne'));
    return box;
  };
  const section = (title, ...kids) => h('section', { class: 'at-sec' }, h('h3', {}, title), ...kids);

  function tplPanel() {
    const f = story.fields, T = TEMPLATES[story.tpl];
    side.append(h('div', { class: 'at-head' }, h('b', {}, `Modèle · ${T.name}`), h('small', {}, 'Change les informations : la mise en page reste celle de LOCO Clothings.')));
    if (story.tpl === 'product') productFields(f);
    side.append(section('Textes',
      field('Petit titre gris', text(f, 'label', { max: 40 })),
      field('Titre', text(f, 'title', { multi: true, rows: 3, max: 90 }), 'Un retour à la ligne = une nouvelle ligne.')));
    if (story.tpl === 'product') side.append(section('Dimensions', rowsEditor(f)));
    if (story.tpl === 'shipping') side.append(section('Transporteurs',
      check(f, 'mr', 'Mondial Relay'), f.mr ? h('div', { class: 'at-2' }, field('Nom', text(f, 'mrTitle', { max: 30 })), field('Détail', text(f, 'mrSub', { max: 40 }))) : null,
      check(f, 'col', 'Colissimo'), f.col ? h('div', { class: 'at-2' }, field('Nom', text(f, 'colTitle', { max: 30 })), field('Détail', text(f, 'colSub', { max: 40 }))) : null));
    if (story.tpl === 'payment') side.append(section('Logos', check(f, 'pay', 'Apple Pay, Google Pay, Visa, Mastercard, CB')));
    if (story.tpl === 'shipping' || story.tpl === 'payment') side.append(section('Grande étoile', seg(f, 'star', [['left', 'À gauche'], ['right', 'À droite'], ['none', 'Aucune']])));
    if (story.tpl === 'europe') side.append(section('Cercle d\'étoiles', seg(f, 'ring', [['right', 'Coupé à droite'], ['center', 'Centré']])),
      section('Transporteurs', check(f, 'mr', 'Mondial Relay'), check(f, 'col', 'Colissimo')));
    side.append(h('section', { class: 'at-sec at-free-cta' },
      h('p', {}, 'Envie de déplacer, ajouter ou retirer des éléments ?'),
      h('button', { type: 'button', class: 'btn', onclick: () => {
        if (!confirm('Passer en page libre ? Tu pourras tout déplacer, mais les champs du modèle disparaîtront pour cette story.')) return;
        story.els = clone(elements(story)); story.free = true; sel = -1; changed(); panel();
      } }, ICON('grip'), 'Personnaliser librement')));
  }

  async function loadProducts() {
    if (!products) products = await fetch('/admin/atelier/products').then((r) => r.json()).catch(() => []);
    return products;
  }
  const titleFromName = (raw) => {
    let name = String(raw || '').trim();
    if (name === name.toUpperCase()) name = name.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
    const w = name.split(/\s+/);
    if (w.length < 2) return `${name}.`;
    let best = 1, diff = 1e9;
    for (let i = 1; i < w.length; i++) { const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (d < diff) { diff = d; best = i; } }
    return `${w.slice(0, best).join(' ')}\n${w.slice(best).join(' ')}.`;
  };
  function applyProduct(f, p) {
    f.productId = p.id; f.title = titleFromName(p.name); f.image = p.images[0] || '';
    f.rows = p.dims.length ? p.dims.slice(0, 6).map(([k, v]) => ({ k, v })) : f.rows;
    f.label = p.sizes[0] ? `Size ${p.sizes[0]}` : '';
    autoInvert(f, 'image');
  }
  function autoInvert(obj, key) {
    const src = obj[key] ? `/media/${obj[key]}` : '';
    if (!src) return;
    const go = () => { const w = isWhiteBg(src); if (w == null) return setTimeout(go, 150); obj.invert = w; changed(false); panel(); };
    go();
  }
  function productFields(f) {
    const box = section('Article');
    side.append(box);
    loadProducts().then((list) => {
      const sel_ = h('select', {}, h('option', { value: '' }, 'Choisir un article…'),
        list.map((p) => h('option', { value: p.id, selected: p.id === f.productId ? 'selected' : null }, p.name + (p.hidden ? ' (masqué)' : ''))));
      sel_.addEventListener('change', () => { const p = list.find((q) => q.id === Number(sel_.value)); if (p) { applyProduct(f, p); changed(); panel(); } });
      box.append(field('Article du catalogue', sel_));
      const p = list.find((q) => q.id === f.productId);
      if (p?.sizes.length) {
        const s = h('select', {}, h('option', { value: '' }, 'Sans taille'), p.sizes.map((z) => h('option', { value: z, selected: f.label === `Size ${z}` ? 'selected' : null }, z)));
        s.addEventListener('change', () => { f.label = s.value ? `Size ${s.value}` : ''; changed(); panel(); });
        box.append(field('Taille', s));
      }
      if (p?.images.length) box.append(field('Photo', photoPicker(p.images, f, 'image')));
      box.append(photoOptions(f));
    });
  }
  function photoPicker(keys, obj, key) {
    const g = h('div', { class: 'at-photos' });
    keys.forEach((k) => g.append(h('button', { type: 'button', class: obj[key] === k ? 'on' : '', onclick: () => { obj[key] = k; autoInvert(obj, key); changed(); panel(); } }, h('img', { src: `/media/${k}`, alt: '' }))));
    return g;
  }
  function photoOptions(obj, isEl) {
    const wrap = h('div', {});
    wrap.append(check(obj, 'invert', 'Photo sur fond blanc : la passer sur fond noir'));
    if (!isEl) wrap.append(field('Taille de la photo', range(obj, 'photo', 50, 100, 1)));
    return wrap;
  }

  // ----- Page libre -----
  const GALLERY = [
    ['Textes', [
      ['label', 'Petit titre gris', 'text', () => ({ t: 'text', style: 'label', text: 'Label', w: W - 2 * M })],
      ['title', 'Titre', 'text', () => ({ t: 'text', style: 'title', text: 'Your title.', w: W - 2 * M })],
      ['body', 'Texte', 'text', () => ({ t: 'text', style: 'body', text: 'A short sentence.', w: W - 2 * M })],
      ['big', 'Très grand', 'text', () => ({ t: 'text', style: 'big', text: '-20%', w: W - 2 * M })],
    ]],
    ['Cartes', [
      ['rows', 'Infos', 'list', () => ({ t: 'rows', w: W - 2 * M, rows: [{ k: 'Length', v: '50 cm' }, { k: 'Width', v: '4 mm' }] })],
      ['button', 'Bouton', 'link', () => ({ t: 'button', w: W - 2 * M, h: 110, text: 'Shop now' })],
      ['partner', 'Transporteur', 'shipping', () => ({ t: 'partner', w: W - 2 * M, logo: 'mr', title: 'Mondial Relay', sub: 'Pickup point & locker' })],
      ['logos', 'Logos', 'grid', () => ({ t: 'logos', w: W - 2 * M, h: 160, items: ['mr', 'col'] })],
      ['lockup', 'Étoile × logo', 'star', () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'stripe' })],
    ]],
    ['Graphisme', [
      ['bigstar', 'Grande étoile', 'star', () => ({ t: 'star', x: 400, y: 1279, w: 1000 })],
      ['star', 'Étoile', 'star', () => ({ t: 'star', w: 200 })],
      ['ring', 'Cercle Europe', 'globe', () => ({ t: 'ring', x: 540, y: 1000, r: 255, s: 72 })],
      ['line', 'Trait', 'minus', () => ({ t: 'line', w: W - 2 * M })],
    ]],
    ['Photos', [
      ['pimg', 'Photo d\'un article', 'products', () => ({ t: 'image', w: 600, src: '', invert: true, radius: 32, pick: true })],
      ['upload', 'Importer une image', 'upload', null],
    ]],
  ];
  const NAMES = { text: 'Texte', star: 'Étoile', ring: 'Cercle Europe', image: 'Photo', rows: 'Infos', button: 'Bouton', partner: 'Transporteur', logos: 'Logos', lockup: 'Étoile × logo', line: 'Trait' };
  function add(e) {
    if (e.x == null) e.x = M;
    if (e.y == null) {
      // Sous le dernier élément, comme on écrit une page (les grandes étoiles ne comptent pas)
      const bottoms = story.els.filter((q) => q._box && !(q.t === 'star' && q.w > 500)).map((q) => q._box.y + q._box.h);
      const gap = e.t === 'text' && e.style === 'title' ? 30 : 60;
      e.y = bottoms.length ? Math.round(Math.max(...bottoms) + gap) : 300;
      if (e.y > 1500) e.y = 860;
    }
    story.els.push(e); sel = story.els.length - 1; changed(); panel();
  }
  function uploadImage() {
    const inp = h('input', { type: 'file', accept: 'image/*' });
    inp.addEventListener('change', async () => {
      const file = inp.files[0]; if (!file) return;
      setState('Envoi de l\'image…');
      try {
        const bmp = await createImageBitmap(file);
        const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const blob = await new Promise((res) => c.toBlob(res, type, 0.9));
        const r = await fetch('/admin/upload?dir=atelier', { method: 'POST', headers: { 'content-type': type }, body: blob });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'envoi impossible');
        const e = { t: 'image', w: 700, src: j.key, invert: false, radius: 32 };
        add(e); autoInvert(e, 'src');
      } catch (err) { setState(`Image non envoyée : ${err.message}`, 'err'); }
    });
    inp.click();
  }
  function freePanel() {
    const gal = h('section', { class: 'at-sec' }, h('h3', {}, 'Ajouter un élément'));
    GALLERY.forEach(([g, items]) => gal.append(h('p', { class: 'at-g' }, g), h('div', { class: 'at-gal' },
      items.map(([k, label, ic, make]) => h('button', { type: 'button', onclick: () => (make ? add(make()) : uploadImage()) }, ICON(ic), h('span', {}, label))))));
    side.append(gal);
    const e = story.els[sel];
    if (e) side.append(props(e));
    side.append(layers());
  }
  function layers() {
    const s = section('Éléments de la story');
    if (!story.els.length) s.append(h('p', { class: 'hint' }, 'La page est vide : ajoute un élément ci-dessus.'));
    const list = h('div', { class: 'at-layers' });
    story.els.map((e, i) => [e, i]).reverse().forEach(([e, i]) => list.append(h('button', { type: 'button', class: i === sel ? 'on' : '', onclick: () => { sel = i; panel(); redraw(); } },
      h('span', {}, NAMES[e.t] || e.t), h('small', {}, e.t === 'text' ? String(e.text || '').split('\n')[0].slice(0, 26) : e.t === 'partner' ? e.title : ''))));
    s.append(list);
    return s;
  }
  function align(e, where) {
    const b = e._box || { x: e.x, y: e.y, w: e.w || 0, h: 0 }, dx = where === 'left' ? M - b.x : where === 'right' ? W - M - (b.x + b.w) : (W - b.w) / 2 - b.x;
    e.x += dx; changed(); panel();
  }
  function move(by) {
    const j = sel + by; if (j < 0 || j >= story.els.length) return;
    const [e] = story.els.splice(sel, 1); story.els.splice(j, 0, e); sel = j; changed(); panel();
  }
  function remove() { if (sel < 0) return; story.els.splice(sel, 1); sel = -1; changed(); panel(); }
  function duplicate() { const e = story.els[sel]; if (!e) return; const c = clone(e); c.x += 40; c.y += 40; story.els.push(c); sel = story.els.length - 1; changed(); panel(); }
  function props(e) {
    const s = section(NAMES[e.t] || 'Élément');
    if (e.t === 'text') {
      s.append(field('Texte', text(e, 'text', { multi: true, rows: 3, max: 300 })),
        field('Style', seg(e, 'style', Object.entries(STYLES).map(([k, v]) => [k, v.name]))),
        field('Alignement du texte', seg(e, 'align', [['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']])),
        field('Taille', range({ v: (e.scale || 1) * 100 }, 'v', 50, 200, 5, function () { })),
        field('Largeur du bloc', range(e, 'w', 120, W, 10)));
      const r = s.querySelectorAll('input[type=range]')[0];
      r.oninput = () => { e.scale = Number(r.value) / 100; changed(false); };
    }
    if (e.t === 'rows') s.append(rowsEditor(e), field('Largeur', range(e, 'w', 400, W, 10)));
    if (e.t === 'button') s.append(field('Texte', text(e, 'text', { max: 30 })), field('Largeur', range(e, 'w', 200, W, 10)), field('Hauteur', range(e, 'h', 80, 200, 2)));
    if (e.t === 'partner') {
      const l = h('select', {}, Object.entries(LOGOS).filter(([k]) => k !== 'pay').map(([k, v]) => h('option', { value: k, selected: e.logo === k ? 'selected' : null }, v.label)));
      l.addEventListener('change', () => { e.logo = l.value; changed(); });
      s.append(field('Logo', l), field('Nom', text(e, 'title', { max: 30 })), field('Détail', text(e, 'sub', { max: 40 })), field('Largeur', range(e, 'w', 400, W, 10)));
    }
    if (e.t === 'logos') {
      Object.entries(LOGOS).forEach(([k, v]) => {
        const inp = h('input', { type: 'checkbox', checked: (e.items || []).includes(k) });
        inp.addEventListener('change', () => { e.items = Object.keys(LOGOS).filter((q) => q === k ? inp.checked : (e.items || []).includes(q)); changed(); });
        s.append(h('label', { class: 'at-check' }, inp, h('span', {}, v.label)));
      });
      s.append(check(e, 'boxed', 'Dans des cartes à contour'), field('Hauteur', range(e, 'h', 80, 300, 2)), field('Largeur', range(e, 'w', 200, W, 10)));
      if (e.boxed == null) e.boxed = true;
    }
    if (e.t === 'lockup') {
      const l = h('select', {}, Object.entries(LOGOS).map(([k, v]) => h('option', { value: k, selected: e.logo === k ? 'selected' : null }, v.label)));
      l.addEventListener('change', () => { e.logo = l.value; changed(); });
      if (e.boxed == null) e.boxed = true;
      s.append(field('Logo', l), check(e, 'boxed', 'Dans une carte à contour'), field('Hauteur', range(e, 'h', 120, 400, 2)), field('Largeur', range(e, 'w', 400, W, 10)));
    }
    if (e.t === 'star') s.append(field('Taille', range(e, 'w', 40, 1600, 10)), field('Opacité', range({ v: (e.alpha ?? 1) * 100 }, 'v', 5, 100, 1, null)));
    if (e.t === 'star') { const r = s.querySelectorAll('input[type=range]')[1]; r.oninput = () => { e.alpha = Number(r.value) / 100; changed(false); }; }
    if (e.t === 'ring') s.append(field('Taille du cercle', range(e, 'r', 120, 500, 2)), field('Taille des étoiles', range(e, 's', 30, 140, 2)));
    if (e.t === 'line') s.append(field('Longueur', range(e, 'w', 40, W, 10)));
    if (e.t === 'image') {
      s.append(field('Largeur', range(e, 'w', 150, W + 200, 10)), photoOptions(e, true));
      const pick = h('div', {});
      loadProducts().then((list) => {
        const ps = h('select', {}, h('option', { value: '' }, 'Choisir un article…'), list.filter((p) => p.images.length).map((p) => h('option', { value: p.id }, p.name)));
        const photos = h('div', {});
        ps.addEventListener('change', () => { const p = list.find((q) => q.id === Number(ps.value)); photos.replaceChildren(p ? photoPicker(p.images, e, 'src') : ''); });
        pick.append(field('Photo d\'un article', ps), photos);
      });
      s.append(pick);
    }
    s.append(h('div', { class: 'at-tools' },
      h('button', { type: 'button', class: 'btn small', title: 'Coller à la marge de gauche', onclick: () => align(e, 'left') }, 'Marge gauche'),
      h('button', { type: 'button', class: 'btn small', onclick: () => align(e, 'center') }, 'Centrer'),
      h('button', { type: 'button', class: 'btn small', onclick: () => align(e, 'right') }, 'Marge droite')),
    h('div', { class: 'at-tools' },
      h('button', { type: 'button', class: 'btn small', onclick: () => move(1) }, 'Devant'),
      h('button', { type: 'button', class: 'btn small', onclick: () => move(-1) }, 'Derrière'),
      h('button', { type: 'button', class: 'btn small', onclick: duplicate }, ICON('copy'), 'Dupliquer'),
      h('button', { type: 'button', class: 'btn small danger', onclick: remove }, ICON('trash'))));
    return s;
  }

  // ----- Glisser les éléments (page libre), avec repères magnétiques -----
  const toStory = (ev) => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left) * W / r.width, (ev.clientY - r.top) * H / r.height]; };
  const hit = ([px, py]) => {
    for (let i = story.els.length - 1; i >= 0; i--) { const b = story.els[i]._box; if (b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return i; }
    return -1;
  };
  let drag = null;
  canvas.addEventListener('pointerdown', (ev) => {
    if (!isFree()) return;
    const p = toStory(ev), i = hit(p);
    if (i !== sel) { sel = i; panel(); }
    redraw();
    if (i < 0) return;
    const e = story.els[i];
    drag = { p, ox: e.x, oy: e.y, box: { ...e._box }, moved: false };
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const e = story.els[sel], [px, py] = toStory(ev);
    let dx = px - drag.p[0], dy = py - drag.p[1];
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    const b = drag.box, T = 14; guides = [];
    const vx = [[M, b.x + dx], [W - M, b.x + b.w + dx], [W / 2, b.x + b.w / 2 + dx]];
    for (const [g, v] of vx) if (Math.abs(g - v) < T) { dx += g - v; guides.push(['v', g]); break; }
    const vy = [[300, b.y + dy], [H - 300, b.y + b.h + dy], [H / 2, b.y + b.h / 2 + dy]];
    for (const [g, v] of vy) if (Math.abs(g - v) < T) { dy += g - v; guides.push(['h', g]); break; }
    e.x = Math.round(drag.ox + dx); e.y = Math.round(drag.oy + dy);
    redraw();
  });
  const end = () => { if (drag?.moved) changed(); drag = null; guides = []; redraw(); };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  document.addEventListener('keydown', (ev) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName);
    const mod = ev.metaKey || ev.ctrlKey;
    if (mod && ev.key.toLowerCase() === 's') { ev.preventDefault(); save(); return; }
    if (mod && ev.key.toLowerCase() === 'z' && !typing) { ev.preventDefault(); undo(); return; }
    if (typing || !isFree() || sel < 0) return;
    const e = story.els[sel];
    if (mod && ev.key.toLowerCase() === 'd') { ev.preventDefault(); duplicate(); return; }
    if (ev.key === 'Backspace' || ev.key === 'Delete') { ev.preventDefault(); remove(); return; }
    if (ev.key === 'Escape') { sel = -1; panel(); redraw(); return; }
    const step = ev.shiftKey ? 20 : 2, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (mv) { ev.preventDefault(); e.x += mv[0]; e.y += mv[1]; changed(); }
  });

  // Photo d'un article ajoutée depuis la galerie : ouvre directement le choix
  setState('Enregistré', 'ok');
  fontReady.then(() => { panel(); redraw(); });
}

const root = document.querySelector('[data-at-editor]');
if (root) editor(root); else thumbs();
})();
