// Atelier : mini Canva pour les stories Instagram 1080 × 1920 (aperçu = image téléchargée).
(() => {
'use strict';
const STAR = ['M 415,1 409,1 407,2 403,6 401,10 399,20 396,27 396,30 391,44 390,51 386,61 384,71 380,81 380,84 377,91 377,94 374,101 374,104 372,107 372,110 357,154 355,157 354,162 352,165 344,187 341,192 341,194 331,214 316,237 312,242 286,267 266,280 254,286 252,286 240,292 213,301 201,303 200,304 197,304 188,307 184,307 179,309 175,309 174,310 170,310 169,311 165,311 159,313 154,313 148,315 143,315 142,316 124,318 123,319 117,319 116,320 110,320 109,321 103,321 102,322 96,322 95,323 88,323 87,324 81,324 80,325 73,325 72,326 48,328 47,329 41,329 40,330 32,330 31,331 23,331 22,332 9,333 5,335 2,338 1,341 2,347 5,350 10,352 34,354 35,355 43,355 44,356 53,356 54,357 62,357 63,358 71,358 72,359 88,360 89,361 95,361 96,362 103,362 104,363 112,363 113,364 120,364 121,365 128,365 129,366 135,366 136,367 150,368 151,369 168,371 169,372 173,372 179,374 184,374 189,376 193,376 194,377 217,382 237,389 257,399 270,408 284,422 295,439 301,456 303,468 304,469 304,475 305,476 306,508 307,509 306,537 305,538 305,551 304,552 302,580 301,581 301,588 300,589 300,596 299,597 299,604 298,605 295,632 294,633 292,651 291,652 291,657 290,658 290,663 289,664 289,669 288,670 288,675 287,676 287,681 285,688 285,694 287,699 290,702 293,703 301,702 307,696 341,631 343,629 354,606 356,604 366,583 368,581 375,566 377,564 377,562 385,549 392,534 394,532 409,503 411,501 413,496 432,464 448,441 460,427 483,407 497,398 522,386 548,377 551,377 555,375 558,375 570,371 574,371 583,368 587,368 588,367 606,364 607,363 612,363 618,361 623,361 624,360 629,360 630,359 640,358 641,357 647,357 648,356 654,356 661,354 667,354 668,353 674,353 675,352 681,352 682,351 688,351 689,350 696,350 697,349 703,349 704,348 711,348 712,347 719,347 720,346 736,345 737,344 743,344 744,343 768,341 769,340 777,340 778,339 786,339 787,338 795,338 796,337 805,337 812,335 817,329 817,324 813,319 807,317 782,315 781,314 772,314 771,313 762,313 761,312 741,311 740,310 731,310 730,309 721,309 720,308 711,308 710,307 701,307 700,306 691,306 690,305 682,305 681,304 673,304 672,303 664,303 663,302 655,302 654,301 645,301 644,300 636,300 635,299 628,299 627,298 620,298 619,297 605,296 604,295 592,294 585,292 579,292 578,291 559,288 558,287 543,284 518,275 502,267 490,259 473,242 466,232 458,217 452,200 452,197 450,193 450,190 447,181 446,172 444,167 443,157 441,151 441,145 440,144 439,134 438,133 438,127 436,120 436,114 435,113 435,107 434,106 434,100 433,99 433,93 432,92 432,86 431,85 431,79 430,78 430,72 429,71 429,65 428,64 428,57 427,56 427,49 426,48 426,41 425,40 425,33 424,32 422,11 419,4 Z', 'M 702,5 698,5 695,9 689,35 682,56 674,73 668,82 655,95 649,99 632,107 614,111 613,112 583,117 581,118 578,122 579,126 583,129 613,133 638,140 652,148 664,159 668,165 675,181 675,184 678,193 679,205 680,206 683,240 684,242 686,243 692,242 694,238 697,221 699,217 699,213 702,206 702,203 710,181 715,171 724,158 734,148 741,143 755,136 771,131 775,131 780,129 784,129 785,128 808,124 811,121 811,116 806,112 787,110 786,109 775,108 774,107 757,104 743,98 729,87 720,74 714,59 714,56 712,52 712,48 710,43 710,39 709,38 705,9 Z'];
const W = 1080, M = 100, SW = 818, SH = 704;
// Formats : la largeur reste 1080, seule la hauteur change
const FORMATS = {
  story: { name: 'Story Instagram', short: 'Story', h: 1920 },
  post: { name: 'Publication Instagram', short: 'Publication 4:5', h: 1350 },
  square: { name: 'Publication carrée', short: 'Carré 1:1', h: 1080 },
};
let H = 1920, FMT = 'story';
function setFormat(f) { FMT = FORMATS[f] ? f : 'story'; H = FORMATS[FMT].h; }
// Zone sûre : en story, Instagram cache le haut et le bas ; en publication, simple marge
const TOP = () => (FMT === 'story' ? 300 : 100);
const BOT = () => (FMT === 'story' ? 1620 : H - 100);
const titleY = () => TOP() + 62;
const STAR_P = STAR.map((d) => new Path2D(d));
const LOGOS = {
  mr: { src: '/admin-assets/atelier/mr.png', label: 'Mondial Relay', h: 0.5, title: 'Mondial Relay', sub: 'Pickup point & locker' },
  col: { src: '/admin-assets/atelier/col.png', label: 'Colissimo', h: 0.74, title: 'Colissimo', sub: 'Home delivery' },
  stripe: { src: '/admin-assets/atelier/stripe.png', label: 'Stripe', h: 0.48 },
  pay: { src: '/admin-assets/atelier/pay.png', label: 'Apple Pay, Google Pay, cartes', h: 0.3 },
};
const STYLES = {
  label: { size: 24, lh: 1.35, ls: 0.2, alpha: 0.6, upper: true, name: 'Petit titre gris', sample: 'SHIPPING' },
  title: { size: 84, lh: 1.12, ls: -0.03, alpha: 1, name: 'Titre', sample: 'Your title.' },
  body: { size: 32, lh: 1.45, ls: 0, alpha: 0.85, name: 'Texte', sample: 'A short sentence.' },
  big: { size: 150, lh: 1.02, ls: -0.05, alpha: 1, name: 'Très grand', sample: '-20%' },
  outline: { size: 240, lh: 1, ls: -0.04, alpha: 1, outline: true, name: 'Contour', sample: '01' },
  bold: { size: 84, lh: 1.04, ls: -0.04, alpha: 1, bold: true, name: 'Titre gras', sample: 'Less, but silver.' },
  heavy: { size: 300, lh: 0.95, ls: -0.06, alpha: 1, bold: true, name: 'Énorme', sample: 'DROP' },
  heavyline: { size: 300, lh: 0.95, ls: -0.06, alpha: 1, bold: true, outline: true, name: 'Énorme contour', sample: '02' },
};
const FONT = 'AtMono', FONTB = 'AtMonoB';
const fontReady = Promise.all([[FONT, 400], [FONTB, 700]].map(async ([name, wt]) => {
  try { const f = new FontFace(name, `url(/fonts/roboto-mono-${wt}.woff2)`, { weight: String(wt), style: "normal" }); await f.load(); document.fonts.add(f); } catch { /* police du système */ }
}));

// ---------- Images (chargées une fois, redessin quand elles arrivent) ----------
const imgs = new Map();
const assetHooks = new Set();
const mediaSrc = (k) => (!k ? '' : k.startsWith('/') ? k : `/media/${k}`);
function getImg(src) {
  if (!src) return null;
  let e = imgs.get(src);
  if (!e) {
    e = { img: new Image(), ok: false };
    e.img.onload = () => { e.ok = true; assetHooks.forEach((f) => f()); };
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
function rrect(x, a, b, w, h, r) { x.beginPath(); r = Math.max(0, Math.min(r, w / 2, h / 2)); x.roundRect ? x.roundRect(a, b, w, h, r) : x.rect(a, b, w, h); }
function star(x, a, b, w, opt = {}) {
  x.save(); x.translate(a, b); x.scale(w / SW, w / SW);
  if (opt.stroke) { x.strokeStyle = opt.color || '#fff'; x.lineWidth = Math.max(1.5, 3 * SW / w); STAR_P.forEach((p) => x.stroke(p)); } else { x.fillStyle = opt.color || '#fff'; STAR_P.forEach((p) => x.fill(p)); }
  x.restore();
}
function cw(x, size, b) { x.font = b ? `700 ${size}px ${FONTB}, ui-monospace, monospace` : `${size}px ${FONT}, ui-monospace, monospace`; return x.measureText('M').width; }
// Texte en chasse fixe, lettre par lettre (espacement des lettres identique partout)
function spaced(x, s, a, b, size, ls, stroke, bold) {
  const w = cw(x, size, bold) + ls * size;
  [...s].forEach((ch, i) => (stroke ? x.strokeText(ch, a + i * w, b) : x.fillText(ch, a + i * w, b)));
  return [...s].length * w - ls * size;
}
function textWidth(x, s, size, ls, b) { const n = [...s].length; return n ? n * (cw(x, size, b) + ls * size) - ls * size : 0; }
function wrap(x, text, size, ls, maxW, b) {
  const out = [];
  String(text ?? '').split('\n').forEach((para) => {
    let line = '';
    para.split(/ +/).forEach((word) => {
      const t = line ? `${line} ${word}` : word;
      if (line && textWidth(x, t, size, ls, b) > maxW) { out.push(line); line = word; } else line = t;
    });
    out.push(line);
  });
  return out;
}
const st = (e) => STYLES[e.style] || STYLES.body;
const tsize = (e) => Math.round(st(e).size * (e.scale || 1));
const card = (x, a, b, w, h, r = 32) => { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, a + 1, b + 1, w - 2, h - 2, r); x.stroke(); x.restore(); };
const ROW_H = 124, PARTNER_H = 200;

const DRAW = {
  text(x, e) {
    const s = st(e), size = tsize(e), ls = s.ls, lh = size * s.lh, up = e.upper ?? s.upper;
    const lines = wrap(x, up ? String(e.text ?? '').toUpperCase() : e.text, size, ls, e.w, s.bold);
    const col = e.tone === 'black' ? '#000' : '#fff';
    x.save(); x.fillStyle = col; x.strokeStyle = col; x.lineWidth = Math.max(2, size * (s.bold ? 0.012 : 0.018));
    x.globalAlpha *= e.tone === 'grey' ? 0.6 : e.tone === 'white' || e.tone === 'black' ? 1 : s.alpha; x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const tw = textWidth(x, l, size, ls, s.bold);
      const a = e.align === 'center' ? e.x + (e.w - tw) / 2 : e.align === 'right' ? e.x + e.w - tw : e.x;
      spaced(x, l, a, e.y + i * lh + lh / 2, size, ls, s.outline, s.bold);
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: Math.max(lh, lines.length * lh) };
  },
  star(x, e) { star(x, e.x, e.y, e.w, { stroke: e.stroke, color: e.tone === 'black' ? '#000' : '#fff' }); return { x: e.x, y: e.y, w: e.w, h: e.w * SH / SW }; },
  ring(x, e) {
    const n = 12, s = e.s || 72;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2;
      star(x, e.x + e.r * Math.cos(a) - s / 2, e.y + e.r * Math.sin(a) - (s * SH / SW) / 2, s, { stroke: e.stroke });
    }
    const R = e.r + s / 2;
    return { x: e.x - R, y: e.y - R, w: 2 * R, h: 2 * R };
  },
  image(x, e) {
    const src = mediaSrc(e.src), im = src ? (e.invert ? inverted(src) : getImg(src)) : null;
    if (im && !e.h) e.h = Math.round(e.w * (im.naturalHeight || im.height) / (im.naturalWidth || im.width));
    const h = e.h || Math.round(e.w * 1.25);
    if (!im) {
      x.save(); x.strokeStyle = 'rgba(150,150,150,.6)'; x.setLineDash([14, 12]); x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, 32); x.stroke(); x.restore();
      const sw = Math.min(e.w, h) * 0.35;
      x.save(); x.globalAlpha *= 0.3; star(x, e.x + (e.w - sw) / 2, e.y + (h - sw * SH / SW) / 2, sw, { color: '#8f8f8f' }); x.restore();
      return { x: e.x, y: e.y, w: e.w, h };
    }
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const k = (e.fit === 'cover' ? Math.max(e.w / iw, h / ih) : Math.min(e.w / iw, h / ih)) * (e.fit === 'cover' ? e.zoom || 1 : 1);
    const dw = iw * k, dh = ih * k, dx = e.x + (e.w - dw) / 2, dy = e.y + (h - dh) / 2;
    x.save();
    const r = e.round === false || e.invert || e.white ? 0 : 32;
    if (e.shape === 'circle') { x.beginPath(); x.ellipse(e.x + e.w / 2, e.y + h / 2, e.w / 2, h / 2, 0, 0, Math.PI * 2); x.clip(); }
    else if (e.fit === 'cover') { rrect(x, e.x, e.y, e.w, h, r); x.clip(); } else if (r) { rrect(x, dx, dy, dw, dh, r); x.clip(); }
    if (e.white) x.globalCompositeOperation = 'difference';
    x.drawImage(im, dx, dy, dw, dh);
    x.restore();
    if (e.frame) { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(e.x + 2, e.y + 2, e.w - 4, h - 4); x.restore(); }
    return { x: e.x, y: e.y, w: e.w, h };
  },
  rows(x, e) {
    const rows = e.rows || [], h = Math.max(1, rows.length) * ROW_H, p = 44;
    const plain = e.plain;
    if (!plain) card(x, e.x, e.y, e.w, h);
    x.save(); x.textBaseline = 'alphabetic';
    const p0 = plain ? 0 : p;
    rows.forEach((r, i) => {
      const yb = e.y + i * ROW_H + ROW_H / 2 + 14;
      if (plain) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(e.x, e.y + (i + 1) * ROW_H - 1, e.w, 1); }
      else if (i) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(e.x + p, e.y + i * ROW_H, e.w - 2 * p, 1); }
      x.fillStyle = 'rgba(255,255,255,.6)'; spaced(x, String(r.k || ''), e.x + p0, yb - 2, 26, 0);
      x.fillStyle = '#fff'; const v = String(r.v || ''); spaced(x, v, e.x + e.w - p0 - textWidth(x, v, 44, -0.02), yb + 2, 44, -0.02);
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  button(x, e) {
    const h = e.h || 110;
    if (e.filled) { x.save(); x.fillStyle = '#fff'; rrect(x, e.x, e.y, e.w, h, Math.min(40, h / 2)); x.fill(); x.restore(); } else card(x, e.x, e.y, e.w, h, Math.min(40, h / 2));
    x.save(); x.fillStyle = e.filled ? '#000' : '#fff'; x.textBaseline = 'middle';
    const t = String(e.text || '') + (e.arrow ? '  →' : ''), tw = textWidth(x, t, 32, 0.02);
    spaced(x, t, e.x + (e.w - tw) / 2, e.y + h / 2, 32, 0.02);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  pill(x, e) {
    const k = e.scale || 1, size = 24 * k, h = 64 * k, pad = 34 * k, t = String(e.text || '').toUpperCase();
    const w = textWidth(x, t, size, 0.16, e.filled) + 2 * pad;
    if (e.filled) { x.save(); x.fillStyle = '#fff'; rrect(x, e.x, e.y, w, h, h / 2); x.fill(); x.restore(); } else card(x, e.x, e.y, w, h, h / 2);
    x.save(); x.fillStyle = e.filled ? '#000' : '#fff'; x.textBaseline = 'middle'; spaced(x, t, e.x + pad, e.y + h / 2 + 1, size, 0.16, false, e.filled); x.restore();
    return { x: e.x, y: e.y, w, h };
  },
  price(x, e) {
    const k = e.scale || 1, big = 130 * k, small = 44 * k;
    x.save(); x.textBaseline = 'alphabetic';
    let y = e.y;
    if (e.was) {
      y += small * 1.1;
      x.fillStyle = 'rgba(255,255,255,.5)';
      const tw = spaced(x, String(e.was), e.x, y, small, 0);
      x.fillRect(e.x - 4, y - small * 0.33, tw + 8, Math.max(2, 3 * k));
      y += small * 0.5;
    }
    y += big * 0.95;
    x.fillStyle = '#fff'; spaced(x, String(e.now || ''), e.x, y, big, -0.05);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: y - e.y + big * 0.12 };
  },
  partner(x, e) {
    const h = PARTNER_H, L = LOGOS[e.logo];
    card(x, e.x, e.y, e.w, h);
    x.save(); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    spaced(x, String(e.title || ''), e.x + 44, e.y + h / 2 - 2, 30, -0.01);
    x.fillStyle = 'rgba(255,255,255,.55)'; spaced(x, String(e.sub || ''), e.x + 44, e.y + h / 2 + 38, 22, 0.02);
    const im = L ? getImg(L.src) : null;
    if (im) { const lh = h * L.h * 0.92, lw = lh * im.naturalWidth / im.naturalHeight; x.drawImage(im, e.x + e.w - 44 - lw, e.y + (h - lh) / 2, lw, lh); }
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  logos(x, e) {
    const items = (e.items || []).filter((k) => LOGOS[k]), h = e.h || 160, gap = 24, n = Math.max(1, items.length);
    const cwid = (e.w - gap * (n - 1)) / n;
    if (!items.length) { x.save(); x.strokeStyle = 'rgba(255,255,255,.3)'; x.setLineDash([14, 12]); x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, 32); x.stroke(); x.restore(); }
    items.forEach((k, i) => {
      const a = e.x + i * (cwid + gap);
      if (e.boxed !== false) card(x, a, e.y, cwid, h);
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
    if (e.boxed !== false) card(x, e.x, e.y, e.w, h);
    x.save();
    const sw = h * 0.44, lh = h * L.h, lw = im ? lh * im.naturalWidth / im.naturalHeight : 0, gap = 50;
    x.font = `36px ${FONT}, monospace`; const xw = x.measureText('×').width;
    let a = e.x + (e.w - (sw + gap + xw + gap + lw)) / 2;
    star(x, a, e.y + (h - sw * SH / SW) / 2, sw); a += sw + gap;
    x.fillStyle = 'rgba(255,255,255,.5)'; x.textBaseline = 'middle'; x.fillText('×', a, e.y + h / 2); a += xw + gap;
    if (im) x.drawImage(im, a, e.y + (h - lh) / 2, lw, lh);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  line(x, e) {
    x.save(); x.strokeStyle = e.tone === 'black' ? '#000' : `rgba(255,255,255,${e.strong ? 1 : 0.35})`; x.lineWidth = 2; if (e.dashed) x.setLineDash([16, 12]);
    x.beginPath(); if (e.v) { x.moveTo(e.x + 1, e.y); x.lineTo(e.x + 1, e.y + (e.h || 600)); } else { x.moveTo(e.x, e.y + 1); x.lineTo(e.x + e.w, e.y + 1); } x.stroke(); x.restore();
    return e.v ? { x: e.x - 12, y: e.y, w: 26, h: e.h || 600 } : { x: e.x, y: e.y - 12, w: e.w, h: 26 };
  },
  arrow(x, e) {
    const len = e.w, t = 3, hd = 26, vert = e.dir === 'down' || e.dir === 'up';
    x.save(); x.strokeStyle = '#fff'; x.lineWidth = t; x.lineCap = 'round'; x.lineJoin = 'round';
    x.translate(e.x + (vert ? hd : 0), e.y + (vert ? 0 : hd));
    const ang = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[e.dir || 'right'];
    if (e.dir === 'left') x.translate(len, 0); if (e.dir === 'up') x.translate(0, len);
    x.rotate(ang);
    x.beginPath(); x.moveTo(0, 0); x.lineTo(len, 0); x.moveTo(len - hd, -hd); x.lineTo(len, 0); x.lineTo(len - hd, hd); x.stroke();
    x.restore();
    return vert ? { x: e.x, y: e.y, w: 2 * hd, h: len } : { x: e.x, y: e.y, w: len, h: 2 * hd };
  },
  box(x, e) { card(x, e.x, e.y, e.w, e.h || 400, e.radius ?? 32); return { x: e.x, y: e.y, w: e.w, h: e.h || 400 }; },
  circle(x, e) { x.save(); x.strokeStyle = e.tone === 'black' ? '#000' : '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(e.x + e.w / 2, e.y + e.w / 2, e.w / 2 - 1, 0, Math.PI * 2); x.stroke(); x.restore(); return { x: e.x, y: e.y, w: e.w, h: e.w }; },
  // Forme pleine (aussi utilisée comme fond de page)
  rect(x, e) {
    const h = e.h || e.w;
    x.save(); x.fillStyle = FILLS[e.fill] || '#fff'; rrect(x, e.x, e.y, e.w, h, e.radius || 0); x.fill(); x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  // Dégradé ou voile sombre sur une photo
  shade(x, e) {
    const h = e.h || 600, a = e.a ?? 0.9;
    x.save();
    if (e.flat) x.fillStyle = `rgba(0,0,0,${a})`;
    else { const g = x.createLinearGradient(0, e.y, 0, e.y + h); g.addColorStop(e.up ? 1 : 0, 'rgba(0,0,0,0)'); g.addColorStop(e.up ? 0 : 1, `rgba(0,0,0,${a})`); x.fillStyle = g; }
    x.fillRect(e.x, e.y, e.w, h); x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  // Texte qui se répète en biais sur toute une zone
  ticker(x, e) {
    const h = e.h || H, size = e.size || 150, t = `${String(e.text || 'NEW DROP').toUpperCase()} · `;
    x.save(); rrect(x, e.x, e.y, e.w, h, 0); x.clip();
    x.translate(e.x + e.w / 2, e.y + h / 2); x.rotate((e.angle ?? -8) * Math.PI / 180);
    const D = Math.hypot(e.w, h), step = size * 1.25, unitW = textWidth(x, t, size, 0, true), line = t.repeat(Math.ceil(D * 2 / Math.max(1, unitW)) + 4);
    x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = Math.max(2, size * 0.02); x.textBaseline = 'middle';
    const base = x.globalAlpha;
    for (let i = -Math.ceil(D / step / 2) - 1, n = 0; i <= Math.ceil(D / step / 2) + 1; i++, n++) {
      x.globalAlpha = base * (e.alt === false ? 1 : (n % 2 ? 0.9 : 1));
      const sh = TIME == null ? 0 : (TIME * (e.speed ?? 90)) % Math.max(1, unitW); // défile dans la vidéo, une ligne sur deux dans l'autre sens
      spaced(x, line, -D - (n % 2) * size * 1.1 - unitW + (n % 2 ? -sh : sh), i * step, size, 0, e.alt !== false && n % 2 === 1, true);
    }
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  // Compteur (10, 9, 8… ou 72:00:00 qui défile) : un texte dont la valeur suit le temps de la vidéo
  counter(x, e) {
    const val = counterValue(e, TIME), te = { ...e, t: 'text', text: val };
    if (TIME != null && e.bump !== false) {
      const k = Math.max(0, (TIME - (e.at || 0)) / Math.max(0.1, Number(e.step || 1)));
      const ph = k - Math.floor(k), s = st(te), lh = tsize(te) * s.lh, cx = e.x + e.w / 2, cy = e.y + lh / 2;
      if (k > 0 && ph < 0.22 && counterValue(e, TIME) !== counterValue(e, TIME - 0.25)) {
        const z = 1 + 0.07 * (1 - ph / 0.22); x.save(); x.translate(cx, cy); x.scale(z, z); x.translate(-cx, -cy);
        const b = DRAW.text(x, te); x.restore(); return b;
      }
    }
    return DRAW.text(x, te);
  },
  // Effets en mouvement : confettis, neige, feu d'artifice, paillettes (figés sur l'image fixe)
  fx(x, e) { return drawFx(x, e, TIME == null ? (e.kind === 'fireworks' ? 2.35 : 1.7) : TIME); },
  // Ruban en biais (« SOLD OUT · SOLD OUT »), x / y = centre
  tape(x, e) {
    const L = e.w || 1900, th = e.h || 140, a = (e.angle ?? -15) * Math.PI / 180, size = th * 0.5;
    const t = `${String(e.text || 'SOLD OUT').toUpperCase()} · `;
    x.save(); x.translate(e.x, e.y); x.rotate(a);
    x.fillStyle = e.dark ? '#000' : '#fff'; x.fillRect(-L / 2, -th / 2, L, th);
    if (e.dark) { x.strokeStyle = '#fff'; x.lineWidth = 3; x.strokeRect(-L / 2, -th / 2, L, th); }
    x.beginPath(); x.rect(-L / 2, -th / 2, L, th); x.clip();
    x.fillStyle = e.dark ? '#fff' : '#000'; x.textBaseline = 'middle';
    const uw = textWidth(x, t, size, 0.02, true) + size * 0.02, sh = TIME == null ? 0 : (TIME * (e.speed ?? 110)) % Math.max(1, uw);
    spaced(x, t.repeat(Math.ceil(L / Math.max(1, uw)) + 2), -L / 2 + 20 - uw + sh, 4, size, 0.02, false, true);
    x.restore();
    const c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a)), bw = L * c + th * sn, bh = L * sn + th * c;
    return { x: e.x - bw / 2, y: e.y - bh / 2, w: bw, h: bh };
  },
  // Photo découpée dans l'étoile LOCO Clothings
  starphoto(x, e) {
    const h = e.w * SH / SW, src = mediaSrc(e.src), im = src ? getImg(src) : null;
    x.save(); x.translate(e.x, e.y); x.scale(e.w / SW, e.w / SW);
    const clip = new Path2D(); STAR_P.forEach((p) => clip.addPath(p));
    x.save(); x.clip(clip);
    if (im) {
      const k = Math.max(SW / im.naturalWidth, SH / im.naturalHeight) * (e.zoom || 1);
      x.drawImage(im, (SW - im.naturalWidth * k) / 2, (SH - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k);
    } else { x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 0, SW, SH); }
    x.restore();
    if (e.outline !== false) { x.strokeStyle = '#fff'; x.lineWidth = 2.5 * SW / e.w; STAR_P.forEach((p) => x.stroke(p)); }
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  // Étiquette reliée par un trait à un point (x / y = le point)
  tag(x, e) {
    const dx = e.dx ?? 220, dy = e.dy ?? -140, size = 26, t = String(e.text || '');
    const tw0 = textWidth(x, t, size, 0) + 40, lx = e.x + dx, ly = e.y + dy, right = dx >= 0;
    const bx = right ? lx + 50 : lx - 50 - tw0;
    x.save(); x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 2;
    x.beginPath(); x.moveTo(e.x, e.y); x.lineTo(lx, ly); x.lineTo(right ? bx : bx + tw0, ly); x.stroke();
    x.beginPath(); x.arc(e.x, e.y, 9, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#000'; x.fillRect(bx, ly - 30, tw0, 60); x.strokeRect(bx, ly - 30, tw0, 60);
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; spaced(x, t, bx + 20, ly + 1, size, 0);
    x.restore();
    const x0 = Math.min(e.x - 10, bx), x1 = Math.max(e.x + 10, bx + tw0), y0 = Math.min(e.y - 10, ly - 30), y1 = Math.max(e.y + 10, ly + 30);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  },
  // Étapes reliées par un trait vertical
  steps(x, e) {
    const items = e.items || [], gap = e.gap || 250, done = e.done ?? items.length - 1;
    x.save(); x.fillStyle = 'rgba(255,255,255,.35)'; if (items.length > 1) x.fillRect(e.x + 21, e.y + 22, 2, (items.length - 1) * gap);
    items.forEach((it, i) => {
      const y = e.y + i * gap;
      x.beginPath(); x.arc(e.x + 22, y + 22, 22, 0, Math.PI * 2); x.fillStyle = i < done ? '#fff' : '#000'; x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 3; x.stroke();
      x.fillStyle = '#fff'; x.textBaseline = 'middle'; spaced(x, String(it.t || ''), e.x + 90, y + 22, 46, -0.02);
      x.globalAlpha = 0.55; spaced(x, String(it.s || ''), e.x + 90, y + 84, 27, 0); x.globalAlpha = 1;
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: Math.max(1, items.length - 1) * gap + 110 };
  },
  // Photo façon polaroïd (cadre blanc)
  polaroid(x, e) {
    const h = Math.round(e.w * 1.28), m = e.w * 0.045, src = mediaSrc(e.src), im = src ? (e.invert ? inverted(src) : getImg(src)) : null;
    x.save(); x.fillStyle = '#fff'; x.fillRect(e.x, e.y, e.w, h);
    const iw = e.w - 2 * m, ih = e.w * 1.04;
    x.fillStyle = '#1a1a1a'; x.fillRect(e.x + m, e.y + m, iw, ih);
    if (im) {
      const nw = im.naturalWidth || im.width, nh = im.naturalHeight || im.height, k = Math.max(iw / nw, ih / nh);
      x.beginPath(); x.rect(e.x + m, e.y + m, iw, ih); x.clip();
      x.drawImage(im, e.x + m + (iw - nw * k) / 2, e.y + m + (ih - nh * k) / 2, nw * k, nh * k);
    } else { x.globalAlpha *= 0.25; star(x, e.x + e.w * 0.3, e.y + m + ih * 0.35, e.w * 0.4); }
    x.restore();
    if (e.caption) { x.save(); x.fillStyle = '#000'; x.textBaseline = 'middle'; const cs = e.w * 0.055; spaced(x, String(e.caption), e.x + (e.w - textWidth(x, String(e.caption), cs, 0)) / 2, e.y + m + ih + (h - m - ih) / 2, cs, 0); x.restore(); }
    return { x: e.x, y: e.y, w: e.w, h };
  },
  // Rond plein avec un mot (« or », « NEW »)
  badge(x, e) {
    const r = e.w / 2, t = String(e.text || ''), size = e.w * (t.length > 3 ? 0.18 : 0.3);
    x.save(); x.beginPath(); x.arc(e.x + r, e.y + r, r - 2, 0, Math.PI * 2);
    x.fillStyle = e.dark ? '#000' : '#fff'; x.fill(); x.strokeStyle = e.dark ? '#fff' : '#000'; x.lineWidth = 3; x.stroke();
    x.fillStyle = e.dark ? '#fff' : '#000'; x.textBaseline = 'middle';
    spaced(x, t, e.x + r - textWidth(x, t, size, 0, e.bold) / 2, e.y + r + 2, size, 0, false, e.bold);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: e.w };
  },
  // Tampon rond : texte qui tourne autour d'une étoile
  stamp(x, e) {
    const r = e.w / 2, cx = e.x + r, cy = e.y + r, t = `${String(e.text || 'NEW DROP').toUpperCase()} · `, size = e.w * 0.075;
    x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2;
    x.beginPath(); x.arc(cx, cy, r - 2, 0, Math.PI * 2); x.stroke();
    x.beginPath(); x.arc(cx, cy, r - size * 2.3, 0, Math.PI * 2); x.stroke();
    x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = `700 ${size}px ${FONTB}, monospace`;
    const unit = textWidth(x, t, size, 0.1, true), rr = r - size * 1.15, n = Math.max(1, Math.floor((2 * Math.PI * rr) / unit));
    const full = t.repeat(n), chars = [...full], step = (2 * Math.PI) / chars.length;
    chars.forEach((ch, i) => { x.save(); x.translate(cx, cy); x.rotate(i * step - Math.PI / 2); x.translate(0, -rr); x.fillText(ch, -size * 0.3, 0); x.restore(); });
    star(x, cx - r * 0.38, cy - r * 0.38 * SH / SW, r * 0.76);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: e.w };
  },
  // Calendrier de l'Avent : 24 cases, jours passés barrés, case du jour pleine avec une étoile
  advent(x, e) {
    const cols = 4, n = 24, gap = e.w * 0.035, cw2 = (e.w - gap * (cols - 1)) / cols, ch = cw2 * 0.7, day = Math.max(1, Math.min(n, e.day || 1));
    const size = cw2 * 0.17;
    x.save(); x.textBaseline = 'top'; x.lineWidth = 2;
    for (let i = 0; i < n; i++) {
      const a = e.x + (i % cols) * (cw2 + gap), b = e.y + Math.floor(i / cols) * (ch + gap), d = i + 1;
      const past = d < day, now = d === day;
      rrect(x, a + 1, b + 1, cw2 - 2, ch - 2, cw2 * 0.09);
      if (now) { x.fillStyle = '#fff'; x.fill(); } else { x.strokeStyle = past ? '#444' : '#fff'; x.stroke(); }
      x.fillStyle = now ? '#000' : past ? '#555' : '#fff';
      spaced(x, String(d), a + cw2 * 0.1, b + ch * 0.12 + size / 2, size, 0);
      if (past) { x.strokeStyle = '#444'; x.beginPath(); x.moveTo(a + cw2 * 0.08, b + ch * 0.9); x.lineTo(a + cw2 * 0.92, b + ch * 0.1); x.stroke(); }
      if (now) star(x, a + cw2 * 0.6, b + ch * 0.42, cw2 * 0.28, { stroke: true, color: '#000' });
    }
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: ch * 6 + gap * 5 };
  },
  // Pictogramme au trait
  icon(x, e) {
    const col = e.tone === 'black' ? '#000' : '#fff', im = picto(e.name, col, e.sw || 1.5), w = e.w;
    if (e.ring) { x.save(); x.strokeStyle = col; x.lineWidth = 2.5; x.beginPath(); x.arc(e.x + w / 2, e.y + w / 2, w / 2 - 2, 0, Math.PI * 2); x.stroke(); x.restore(); }
    const k = e.ring ? 0.56 : 1;
    if (im) x.drawImage(im, e.x + w * (1 - k) / 2, e.y + w * (1 - k) / 2, w * k, w * k);
    return { x: e.x, y: e.y, w, h: w };
  },
};
const FILLS = { white: '#fff', black: '#000', grey: '#8f8f8f', light: '#f2f2f2', blue: '#2f5bff', red: '#ff3b3b' };

// ---------- Pictogrammes (dessins au trait, 24 × 24) ----------
const PICTOS = {
  heart: ['Cœur', '<path d="M12 20s-7-4.4-9.2-8.6C1.3 8.4 3 5 6.4 5c2 0 3.6 1.2 4.6 2.8C12 6.2 13.6 5 15.6 5 19 5 20.7 8.4 19.2 11.4 17 15.6 12 20 12 20z"/>'],
  sparkle: ['Éclat', '<path d="M12 3c.6 4.6 2.4 6.4 7 7-4.6.6-6.4 2.4-7 7-.6-4.6-2.4-6.4-7-7 4.6-.6 6.4-2.4 7-7z"/><path d="M19 15c.3 1.7.8 2.2 2.5 2.5-1.7.3-2.2.8-2.5 2.5-.3-1.7-.8-2.2-2.5-2.5 1.7-.3 2.2-.8 2.5-2.5z"/>'],
  star5: ['Étoile', '<path d="m12 3 2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.4l-5.3 2.9 1.1-5.9L3.4 9.3l6-.8z"/>'],
  diamond: ['Diamant', '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3 7.5 9 12 21l4.5-12L15 3"/>'],
  necklace: ['Collier', '<path d="M4 3c0 7 3.5 11 8 11s8-4 8-11"/><path d="M12 14v2"/><path d="m12 16 2.5 2.5L12 21l-2.5-2.5z"/>'],
  ring: ['Bague', '<circle cx="12" cy="14.5" r="6.5"/><path d="m9 6.5 3-3.5 3 3.5-3 2z"/>'],
  tshirt: ['T-shirt', '<path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a4 4 0 0 1-8 0z"/>'],
  hanger: ['Cintre', '<path d="M12 7.5a2 2 0 1 0-2-2"/><path d="M12 7.5V9l-8.6 6.6A1 1 0 0 0 4 17.4h16a1 1 0 0 0 .6-1.8L12 9"/>'],
  crown: ['Couronne', '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>'],
  bag: ['Sac', '<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>'],
  cart: ['Panier', '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>'],
  gift: ['Cadeau', '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8c-1.5-3.5-5.5-4-5.5-1.5S10 8 12 8zM12 8c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8z"/>'],
  tag: ['Étiquette', '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>'],
  percent: ['Pourcentage', '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>'],
  card: ['Carte bancaire', '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>'],
  lock: ['Cadenas', '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'],
  shield: ['Protection', '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="m9 12 2 2 4-4"/>'],
  box: ['Colis', '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>'],
  truck: ['Camion', '<path d="M2 6h12v10H2zM14 9h4l3 3.5V16h-7"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>'],
  pin: ['Lieu', '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'],
  globe: ['Monde', '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'],
  home: ['Maison', '<path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'],
  returns: ['Retour', '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'],
  clock: ['Horloge', '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],
  hourglass: ['Sablier', '<path d="M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9"/>'],
  calendar: ['Calendrier', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  bell: ['Cloche', '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>'],
  bolt: ['Éclair', '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'],
  fire: ['Flamme', '<path d="M12 21c-4 0-7-2.8-7-6.5 0-4 3.5-6 4-10 2.5 1.5 3.5 4 3.5 5.5 1-1 1.5-2.5 1.5-3.5 2.5 2 5 5 5 8 0 3.7-3 6.5-7 6.5z"/>'],
  ruler: ['Règle', '<rect x="2.5" y="8" width="19" height="8" rx="1.5"/><path d="M6.5 8v3M10 8v4M13.5 8v3M17 8v4"/>'],
  scissors: ['Ciseaux', '<circle cx="6" cy="7" r="3"/><circle cx="6" cy="17" r="3"/><path d="M8.5 8.5 20 19M8.5 15.5 20 5"/>'],
  drop: ['Goutte', '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>'],
  wash: ['Lavage', '<path d="M3 6l2 13h14l2-13"/><path d="M3 10c2 0 2 1.5 4.5 1.5S10 10 12 10s2 1.5 4.5 1.5S19 10 21 10"/>'],
  leaf: ['Feuille', '<path d="M5 19C5 10 10 5 20 4c-1 10-6 15-15 15z"/><path d="M5 19 13 11"/>'],
  sun: ['Soleil', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'],
  moon: ['Lune', '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'],
  eye: ['Œil', '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
  camera: ['Appareil photo', '<path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.5"/>'],
  play: ['Vidéo', '<circle cx="12" cy="12" r="9"/><path d="m10 8.5 5.5 3.5-5.5 3.5z"/>'],
  music: ['Musique', '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>'],
  chat: ['Message', '<path d="M4 5h16v11H9l-5 4z"/>'],
  mail: ['E-mail', '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>'],
  phone: ['Téléphone', '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>'],
  at: ['Arobase', '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'],
  hashtag: ['Hashtag', '<path d="M5 9h15M4 15h15M10 3 8 21M16 3l-2 18"/>'],
  link: ['Lien', '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'],
  search: ['Loupe', '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'],
  smile: ['Sourire', '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>'],
  check: ['Validé', '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>'],
  question: ['Question', '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5M12 17h.01"/>'],
  info: ['Info', '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>'],
  plus: ['Plus', '<path d="M12 5v14M5 12h14"/>'],
  close: ['Croix', '<path d="M6 6l12 12M18 6 6 18"/>'],
  arrowr: ['Flèche droite', '<path d="M4 12h16M14 6l6 6-6 6"/>'],
  arrowd: ['Flèche bas', '<path d="M12 4v16M6 14l6 6 6-6"/>'],
  arrowur: ['Flèche diagonale', '<path d="M7 17 17 7M8 7h9v9"/>'],
  // ----- Ajouts : communauté, colis, dimensions, paiement, bijoux, drops -----
  people: ['Deux personnes', '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.6"/><path d="M16.5 14.2c2.6.3 4.5 2.4 4.5 5.8"/>'],
  group: ['Communauté', '<circle cx="12" cy="7.5" r="3"/><path d="M6.5 20c0-3.3 2.4-5.6 5.5-5.6s5.5 2.3 5.5 5.6"/><circle cx="5" cy="10" r="2.2"/><path d="M1.8 18.5c0-2.4 1.4-4 3.4-4.3"/><circle cx="19" cy="10" r="2.2"/><path d="M22.2 18.5c0-2.4-1.4-4-3.4-4.3"/>'],
  user: ['Personne', '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7.5 8-7.5s8 3.1 8 7.5"/>'],
  heartchat: ['Message cœur', '<path d="M4 5h16v11H9l-5 4z"/><path d="M12 13.5s-3-1.8-3-3.8c0-1 .8-1.7 1.6-1.7.6 0 1.1.3 1.4.8.3-.5.8-.8 1.4-.8.8 0 1.6.7 1.6 1.7 0 2-3 3.8-3 3.8z"/>'],
  review: ['Avis', '<path d="M4 5h16v11H9l-5 4z"/><path d="m12 7.3 1.1 2.2 2.4.3-1.7 1.7.4 2.4-2.2-1.2-2.2 1.2.4-2.4-1.7-1.7 2.4-.3z"/>'],
  quote: ['Citation', '<path d="M10 6H6.5A1.5 1.5 0 0 0 5 7.5V12h5zM10 12c0 3.2-1.6 5-4.5 5.8M19 6h-3.5A1.5 1.5 0 0 0 14 7.5V12h5zM19 12c0 3.2-1.6 5-4.5 5.8"/>'],
  thumb: ['Pouce', '<path d="M7 10v10H3.5V10z"/><path d="M7 10l4-7c1.4 0 2.3 1.1 2 2.5L12.3 9H19a2 2 0 0 1 2 2.3l-1.2 7A2 2 0 0 1 17.8 20H7"/>'],
  repost: ['Repartager', '<path d="M17 2l3 3-3 3"/><path d="M4 11V9a4 4 0 0 1 4-4h12"/><path d="M7 22l-3-3 3-3"/><path d="M20 13v2a4 4 0 0 1-4 4H4"/>'],
  megaphone: ['Annonce', '<path d="M3 9.5h4l8-5v15l-8-5H3z"/><path d="M7 14.5 8.5 20H11l-1.3-5.5"/><path d="M18.5 9a4 4 0 0 1 0 6"/>'],
  sparkheart: ['Cœur brillant', '<path d="M11 19s-6.5-4-8.5-8C1.1 8.2 2.7 5 5.8 5c1.9 0 3.4 1.1 4.2 2.6C10.8 6.1 12.3 5 14.2 5c3.1 0 4.7 3.2 3.3 6"/><path d="M19 13c.3 1.8 1 2.5 2.8 2.8-1.8.3-2.5 1-2.8 2.8-.3-1.8-1-2.5-2.8-2.8 1.8-.3 2.5-1 2.8-2.8z"/>'],
  hearts: ['Deux cœurs', '<path d="M9 19s-6-3.7-7.6-7.3C.2 9.1 1.6 6 4.5 6c1.7 0 3 1 3.8 2.3C9 7 10.4 6 12 6"/><path d="M16 21s-5.5-3.4-7-6.7C7.9 12 9.2 9 11.9 9c1.6 0 2.8.9 3.6 2.2.7-1.3 2-2.2 3.6-2.2 2.7 0 4 3 2.9 5.3C20.5 17.6 16 21 16 21z"/>'],
  selfie: ['Selfie', '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><circle cx="12" cy="10" r="2.5"/><path d="M8.5 17c.6-2 2-3 3.5-3s2.9 1 3.5 3"/>'],
  trophy: ['Trophée', '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8M9 18h6"/>'],
  parcel: ['Carton', '<path d="M3 8h18v12H3z"/><path d="M2 4h20v4H2z"/><path d="M10 12h4"/>'],
  openbox: ['Colis ouvert', '<path d="M4 10v10h16V10"/><path d="M4 10 2 6l8-2 2 6M20 10l2-4-8-2-2 6"/><path d="M4 10h16"/>'],
  pouch: ['Enveloppe matelassée', '<rect x="3" y="6" width="18" height="13" rx="1.5"/><path d="M3 9.5h18"/><path d="M14 13.5h4M14 16h2.5"/>'],
  shiplabel: ['Étiquette d\'envoi', '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M7 7h6M7 10h10M7 13h8"/><path d="M8 16v3M10 16v3M11.5 16v3M14 16v3M16 16v3"/>'],
  scan: ['Code-barres', '<path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4"/><path d="M7 8v8M10 8v8M12.5 8v8M15 8v8M17 8v8"/>'],
  delivered: ['Colis livré', '<path d="M21 12V7.5L12 3 3 7.5v9L12 21l2-1"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/><path d="m15.5 18 2 2 4-4"/>'],
  fasttruck: ['Livraison rapide', '<path d="M7 6h9v10H7zM16 9h3l3 3.5V16h-6"/><circle cx="10" cy="17.5" r="1.8"/><circle cx="18.5" cy="17.5" r="1.8"/><path d="M1 9h4M2 12h3M1 15h3"/>'],
  plane: ['Envoi', '<path d="M21 3 3 10.5l7 3 3 7.5z"/><path d="M10 13.5 21 3"/>'],
  store: ['Point relais', '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/>'],
  locker: ['Locker', '<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M12 3v18M3 9h9M3 15h9M12 12h9"/><path d="M9 5.5v1.5M9 11.5V13M9 17.5V19M15 7.5v2M15 14.5v2"/>'],
  map: ['Carte', '<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>'],
  route: ['Trajet', '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16"/>'],
  mailbox: ['Boîte aux lettres', '<path d="M7 6h10a4 4 0 0 1 4 4v8H3v-8a4 4 0 0 1 4-4z"/><path d="M7 6a4 4 0 0 1 4 4v8"/><path d="M15 10V3h3"/><path d="M12 18v3"/>'],
  timer: ['Chrono', '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2h4M12 2v3"/>'],
  tape: ['Mètre ruban', '<path d="M10 18a7 7 0 1 1 7-7v7z"/><circle cx="10" cy="11" r="2.5"/><path d="M17 18h4.5M19.5 18v-2"/>'],
  width: ['Largeur', '<path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/>'],
  height: ['Hauteur', '<path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/>'],
  resize: ['Taille', '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>'],
  setsquare: ['Équerre', '<path d="M4 20V4l16 16z"/><path d="M8 16v-4.5l4.5 4.5z"/><path d="M4 8h2.5M4 12h2"/>'],
  weight: ['Poids', '<path d="M6.5 8h11l3 12h-17z"/><circle cx="12" cy="5" r="2.5"/>'],
  sizechart: ['Guide des tailles', '<rect x="3" y="4" width="18" height="16" rx="1.5"/><path d="M3 9h18M3 14.5h18M9 4v16"/>'],
  necklen: ['Longueur collier', '<path d="M5 3c0 6 3 9.5 7 9.5S19 9 19 3"/><circle cx="12" cy="14.5" r="1.8"/><path d="M3 20h18M3 18v4M21 18v4"/>'],
  links: ['Maillons', '<rect x="1.5" y="8.5" width="9.5" height="7" rx="3.5"/><rect x="13" y="8.5" width="9.5" height="7" rx="3.5"/><path d="M8.5 12h7"/>'],
  pendant: ['Pendentif', '<path d="M4 3c0 5 3.6 8 8 8s8-3 8-8"/><path d="M12 11v2"/><path d="M12 13l3 4-3 4-3-4z"/>'],
  earring: ['Boucle d\'oreille', '<path d="M12 2.5v3"/><circle cx="12" cy="7" r="1.5"/><path d="M12 8.5c-3 3.2-3 8.3 0 11.5 3-3.2 3-8.3 0-11.5z"/>'],
  bracelet: ['Bracelet', '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="5" r="1.7"/><circle cx="18.1" cy="15.5" r="1.7"/><circle cx="5.9" cy="15.5" r="1.7"/>'],
  watch: ['Montre', '<rect x="7" y="7" width="10" height="10" rx="2.5"/><path d="M9 7l1-4h4l1 4M9 17l1 4h4l1-4M12 10v2.5l1.5 1"/>'],
  hoodie: ['Sweat', '<path d="M8 4.5C8 3 10 2.5 12 2.5S16 3 16 4.5"/><path d="M8 4.5 4 7 2.5 14l2.5.5V21h14v-6.5l2.5-.5L20 7l-4-2.5"/><path d="M8 4.5c0 2.5 1.8 4 4 4s4-1.5 4-4"/><path d="M8.5 16h7"/>'],
  cap: ['Casquette', '<path d="M4 15c0-5 3-8.5 7.5-8.5S19 10 19 15z"/><path d="M19 15h3c0 1.4-1 2.5-2.5 2.5H6"/><path d="M11.5 6.5c-1.6 2-2.3 5-2.3 8.5"/>'],
  pants: ['Pantalon', '<path d="M6 3h12l1 18h-5l-2-11-2 11H5z"/><path d="M6 6.5h12"/>'],
  sneaker: ['Basket', '<path d="M2 17v-5l4-1 3-5h3l1 3 4 2.5 4.5 1A2.5 2.5 0 0 1 23 15v2z"/><path d="M2 17h21v2.5H2z"/><path d="M10 9l2 1M11 7.3l2 1"/>'],
  cards: ['Cartes', '<rect x="2.5" y="8" width="16" height="11" rx="2"/><path d="M2.5 11.5h16M5.5 16h3"/><path d="M6 8V6.5A1.5 1.5 0 0 1 7.5 5h13A1.5 1.5 0 0 1 22 6.5v8a1.5 1.5 0 0 1-1.5 1.5h-2"/>'],
  contactless: ['Sans contact', '<path d="M7.5 9a4.5 4.5 0 0 1 0 6M11 6.5a8.5 8.5 0 0 1 0 11M14.5 4a12.5 12.5 0 0 1 0 16M18 2a16 16 0 0 1 0 20"/>'],
  wallet: ['Portefeuille', '<path d="M17 7V4.5A1.5 1.5 0 0 0 15.5 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2"/><path d="M16 14h2"/>'],
  coins: ['Pièces', '<ellipse cx="10" cy="6" rx="6.5" ry="2.5"/><path d="M3.5 6v4.5c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V6"/><path d="M3.5 10.5V15c0 1.4 2.9 2.5 6.5 2.5"/><circle cx="17" cy="16.5" r="4.5"/>'],
  euro: ['Euro', '<path d="M17.5 6.5a7 7 0 1 0 0 11"/><path d="M4 10h9M4 14h9"/>'],
  receipt: ['Ticket', '<path d="M5 2.5h14v19l-2.3-1.5-2.4 1.5-2.3-1.5-2.3 1.5-2.4-1.5L5 21.5z"/><path d="M8.5 7.5h7M8.5 11h7M8.5 14.5h4"/>'],
  banknote: ['Billet', '<rect x="2.5" y="6" width="19" height="12" rx="1.5"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9.5v5M18 9.5v5"/>'],
  shieldok: ['Paiement sécurisé', '<rect x="2.5" y="5" width="15" height="11" rx="2"/><path d="M2.5 8.5h15M5 13h3"/><rect x="14" y="14" width="7.5" height="6.5" rx="1.2"/><path d="M15.8 14v-1.5a2 2 0 0 1 4 0V14"/>'],
  phonepay: ['Payer au téléphone', '<rect x="4" y="2.5" width="11" height="19" rx="2.5"/><path d="M8.5 18h2"/><path d="M18 9a4 4 0 0 1 0 6M20.5 6.5a8 8 0 0 1 0 11"/>'],
  terminal: ['Terminal', '<rect x="5" y="2.5" width="14" height="19" rx="2"/><rect x="8" y="5.5" width="8" height="5" rx="1"/><path d="M8.5 14h.01M12 14h.01M15.5 14h.01M8.5 17.5h.01M12 17.5h.01M15.5 17.5h.01"/>'],
  giftcard: ['Carte cadeau', '<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="M9 6v13M2.5 11h19"/><path d="M9 11c-1.5-2.5-4-3-4-1s2.5 1 4 1c1.5 0 4 1 4-1s-2.5-1.5-4 1"/>'],
  bagcheck: ['Commande validée', '<path d="M5 8h14l-1 13H6z"/><path d="M9 8a3 3 0 0 1 6 0"/><path d="m9 14.5 2 2 4-4"/>'],
  rocket: ['Lancement', '<path d="M12 15c-2-2-3-4.5-3-7.5C9 5 10.5 3 12 2c1.5 1 3 3 3 5.5 0 3-1 5.5-3 7.5z"/><path d="M9 11.5 6 14v4l3-2M15 11.5l3 2.5v4l-3-2"/><circle cx="12" cy="8" r="1.3"/><path d="M11 18.5 12 22l1-3.5"/>'],
  alarm: ['Réveil', '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M4 4.5 6.5 2.5M20 4.5 17.5 2.5"/>'],
  key: ['Clé', '<circle cx="8" cy="15" r="4"/><path d="M11 12 20 3M16 7l3 3M18 5l2 2"/>'],
  infinity: ['Infini', '<path d="M12 12c-2-3-3.5-4.5-6-4.5a4.5 4.5 0 0 0 0 9c2.5 0 4-1.5 6-4.5zm0 0c2 3 3.5 4.5 6 4.5a4.5 4.5 0 0 0 0-9c-2.5 0-4 1.5-6 4.5z"/>'],
  flag: ['Drapeau', '<path d="M5 21V4M5 4h12l-2 4 2 4H5"/>'],
  mirror: ['Miroir', '<ellipse cx="12" cy="9" rx="6" ry="6.5"/><path d="M9.3 7a3.2 3.2 0 0 1 2.7-2"/><path d="M12 15.5V22M9.5 22h5"/>'],
  book: ['Guide', '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/>'],
  bulb: ['Idée', '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z"/>'],
  mic: ['Micro', '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>'],
  snow: ['Flocon', '<path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7"/><path d="m9 4 3 2 3-2M9 20l3-2 3 2"/>'],
  tree: ['Sapin', '<path d="M12 3 7 9h3l-4 5h4l-5 5h14l-5-5h4l-4-5h3z"/><path d="M12 19v2.5"/>'],
  pumpkin: ['Citrouille', '<path d="M12 6.5c-5 0-8.5 3-8.5 7.2S7 21 12 21s8.5-3.1 8.5-7.3S17 6.5 12 6.5z"/><path d="M12 6.5c-2 0-3.2 3.4-3.2 7.2S10 21 12 21M12 6.5c2 0 3.2 3.4 3.2 7.2S14 21 12 21"/><path d="M12 6.5V4c0-.8.6-1.4 1.6-1.4"/>'],
  ghost: ['Fantôme', '<path d="M5.5 21V10.5a6.5 6.5 0 0 1 13 0V21l-2.2-1.7-2.1 1.7-2.2-1.7-2.2 1.7-2.1-1.7z"/><circle cx="9.6" cy="11" r=".5"/><circle cx="14.4" cy="11" r=".5"/>'],
  web: ['Toile', '<path d="M3 3l18 18M3 3v18M3 3h18"/><path d="M3 9.5q3.5-.6 6.5-6.5M3 15q6.3-1.2 12-12M3 20.5q9-2 17.5-17.5"/>'],
  bat: ['Chauve-souris', '<path d="M12 9.5c-.9-1.3-1.1-2.2-1-3l1 1 1-1c.1.8-.1 1.7-1 3z"/><path d="M12 9.5c1.6-2.3 4.5-3.2 9-3-1.5 1.2-2 2.4-1.8 4-1.6-.7-3-.5-4 .7-.9-.6-2-.6-3.2 1.3-1.2-1.9-2.3-1.9-3.2-1.3-1-1.2-2.4-1.4-4-.7.2-1.6-.3-2.8-1.8-4 4.5-.2 7.4.7 9 3z"/>'],
  candle: ['Bougie', '<path d="M8.5 21V11h7v10"/><path d="M6 21h12"/><path d="M12 11V8.6"/><path d="M12 2.5c1.6 1.9 2.3 3 2.3 4.1a2.3 2.3 0 0 1-4.6 0c0-1.1.7-2.2 2.3-4.1z"/>'],
  burst: ['Feu d\'artifice', '<path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M4.9 19.1l2.5-2.5M16.6 7.4l2.5-2.5"/><path d="M8.2 2.7l.7 2M15.1 19.3l.7 2M2.7 15.8l2-.7M19.3 8.2l2-.7M2.7 8.2l2 .7M19.3 15.8l2 .7M8.2 21.3l.7-2M15.1 4.7l.7-2"/><circle cx="12" cy="12" r="1.2"/>'],
  bow: ['Nœud', '<path d="M12 12c-2.5-3.8-6.8-5.5-8.3-3.8-1.4 1.6.3 5.6 8.3 3.8z"/><path d="M12 12c2.5-3.8 6.8-5.5 8.3-3.8 1.4 1.6-.3 5.6-8.3 3.8z"/><path d="M12 12l-3.5 8.5M12 12l3.5 8.5"/><circle cx="12" cy="12" r="1.3"/>'],
  ornament: ['Boule de Noël', '<circle cx="12" cy="14" r="7"/><path d="M10 7V5h4v2"/><path d="M12 5V3"/><path d="M5.5 12.5c3.5 1.4 9.5 1.4 13 0"/>'],
};
const pictoCache = new Map();
function picto(name, col, sw) {
  const p = PICTOS[name]; if (!p) return null;
  const key = `${name}|${col}|${sw}`;
  let e = pictoCache.get(key);
  if (!e) {
    e = { img: new Image(), ok: false };
    e.img.onload = () => { e.ok = true; assetHooks.forEach((f) => f()); };
    e.img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="480" height="480" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${p[1]}</svg>`)}`;
    pictoCache.set(key, e);
  }
  return e.ok ? e.img : null;
}
const NAMES = { counter: 'Compteur', fx: 'Effet animé', advent: 'Calendrier de l\'Avent', text: 'Texte', star: 'Étoile', ring: 'Cercle Europe', image: 'Photo', rows: 'Dimensions', button: 'Bouton', pill: 'Pastille', price: 'Prix', partner: 'Transporteur', logos: 'Logos', lockup: 'Étoile × logo', line: 'Trait', arrow: 'Flèche', box: 'Cadre', circle: 'Cercle', rect: 'Forme', shade: 'Dégradé', ticker: 'Texte répété', tape: 'Ruban', starphoto: 'Photo dans l\'étoile', tag: 'Étiquette fléchée', steps: 'Étapes', polaroid: 'Polaroïd', badge: 'Badge', stamp: 'Tampon', icon: 'Pictogramme' };
// Photos d'exemple (premières photos des articles en ligne), pour que les modèles ne soient pas vides
const SAMPLES = (() => { try { return JSON.parse(document.querySelector('[data-at-samples]')?.textContent || '[]'); } catch { return []; } })();
const ph = (i) => SAMPLES.length ? SAMPLES[i % SAMPLES.length] : '';

// ---------- Modèles validés : ce sont des éléments ordinaires (rôles pour « Remplir avec un article ») ----------
const head = (f) => [
  { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: f.label },
  { t: 'text', role: 'title', style: 'title', x: M, y: titleY(), w: W - 2 * M, text: f.title },
];
const titleBottom = (t) => titleY() + String(t || '').split('\n').length * 84 * 1.12;
const bigStar = (side) => side === 'left' ? [{ t: 'star', x: -215, y: H - 641, w: 1000 }] : side === 'right' ? [{ t: 'star', x: 400, y: H - 641, w: 1000 }] : [];
const TEMPLATES = {
  product: {
    name: 'Produit', sub: 'Photo, nom, taille et dimensions',
    defaults: { label: 'Size S', title: 'Silver Basic\nNecklace.', image: '', invert: true, rows: [{ k: 'Length (laid flat)', v: '50 cm' }, { k: 'Width', v: '4 mm' }] },
    build(f) {
      const rows = (f.rows || []).filter((r) => r.k || r.v);
      const cardY = 1620 - Math.max(1, rows.length) * ROW_H;
      const top = titleBottom(f.title) + 70, bottom = (rows.length ? cardY : 1620) - 50;
      const els = [...head(f), { t: 'image', role: 'photo', src: f.image, invert: Boolean(f.invert), x: M, y: Math.round(top), w: W - 2 * M, h: Math.round(bottom - top) }];
      if (rows.length) els.push({ t: 'rows', role: 'dims', x: M, y: cardY, w: W - 2 * M, rows });
      return els;
    },
  },
  shipping: {
    name: 'Livraison', sub: 'Mondial Relay et Colissimo',
    defaults: { label: 'Shipping', title: 'Our partners\nfor sending\nyour order.', mr: true, mrTitle: 'Mondial Relay', mrSub: 'Pickup point & locker', col: true, colTitle: 'Colissimo', colSub: 'Home delivery', star: 'right' },
    build(f) {
      let y = titleBottom(f.title) + 136;
      const els = [...bigStar(f.star), ...head(f)];
      if (f.mr) { els.push({ t: 'partner', logo: 'mr', title: f.mrTitle, sub: f.mrSub, x: M, y: Math.round(y), w: W - 2 * M }); y += 224; }
      if (f.col) els.push({ t: 'partner', logo: 'col', title: f.colTitle, sub: f.colSub, x: M, y: Math.round(y), w: W - 2 * M });
      return els;
    },
  },
  payment: {
    name: 'Paiement', sub: 'Paiement sécurisé avec Stripe',
    defaults: { label: 'Payment', title: 'Our secure\npayment\npartner.', pay: true, star: 'left' },
    build(f) {
      const y = Math.round(titleBottom(f.title) + 76);
      const els = [...bigStar(f.star), ...head(f), { t: 'lockup', logo: 'stripe', x: M, y, w: W - 2 * M, h: 250 }];
      if (f.pay) els.push({ t: 'logos', items: ['pay'], x: M, y: y + 274, w: W - 2 * M, h: 130 });
      return els;
    },
  },
  europe: {
    name: 'Europe', sub: 'Livraison dans toute l\'Union européenne',
    defaults: { label: 'Shipping', title: 'We ship\nacross the\nentire European\nUnion.', ring: 'right', mr: true, col: true },
    build(f) {
      const els = [...head(f), f.ring === 'center' ? { t: 'ring', x: 540, y: 1090, r: 255, s: 72 } : { t: 'ring', x: 790, y: 1105, r: 290, s: 72 }];
      const items = [f.mr && 'mr', f.col && 'col'].filter(Boolean);
      if (items.length) els.push({ t: 'logos', items, x: M, y: 1480, w: W - 2 * M, h: 160 });
      return els;
    },
  },
  free: { name: 'Page vide', sub: 'Juste le petit titre et le titre', defaults: { label: 'Label', title: 'Your title.' }, build: (f) => head(f) },
  poster: {
    name: 'Drop en affiche', sub: 'Photo pleine page, date et numéro du drop', group: 'Drops',
    build: () => [
      { t: 'image', role: 'photo', src: ph(0), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false },
      { t: 'shade', x: 0, y: 700, w: W, h: H - 700, a: 0.95 },
      { t: 'text', style: 'bold', scale: 0.42, x: 70, y: 110, w: 400, text: '12.12' },
      { t: 'text', style: 'body', scale: 1.06, tone: 'white', align: 'right', x: 610, y: 106, w: 400, text: '18:00 CET' },
      { t: 'text', style: 'heavy', x: 50, y: 1245, w: 1000, text: 'DROP' },
      { t: 'text', style: 'heavyline', x: 50, y: 1525, w: 600, text: '02' },
      { t: 'text', style: 'body', scale: 1.06, tone: 'white', align: 'right', x: 610, y: 1640, w: 400, text: 'The Silver\nCollection' },
    ],
  },
  ticker: {
    name: 'Bandeaux new drop', sub: 'Vidéo · le texte en biais défile, la photo apparaît', group: 'Drops', video: { dur: 8 },
    build: () => [
      { t: 'ticker', x: 0, y: 0, w: W, h: H, text: 'NEW DROP', size: 150, angle: -8 },
      { t: 'rect', fill: 'black', x: 190, y: 560, w: 700, h: 800, in: 'zoom', at: 0.3 },
      { t: 'image', role: 'photo', src: ph(0), x: 210, y: 580, w: 660, h: 760, fit: 'cover', round: false, in: 'zoom', at: 0.4 },
      { t: 'box', x: 190, y: 560, w: 700, h: 800, radius: 0, in: 'zoom', at: 0.4 },
      { t: 'button', filled: true, x: 290, y: 1440, w: 500, h: 110, text: 'FRIDAY 6 PM', in: 'pop', at: 1.1 },
    ],
  },
  starframe: {
    name: 'Photo dans l\'étoile', sub: 'La photo découpée dans la grande étoile', group: 'Produit',
    build: () => [
      { t: 'text', role: 'label', style: 'label', x: M, y: 210, w: W - 2 * M, text: 'The Silver Collection' },
      { t: 'starphoto', src: ph(0), x: -35, y: 470, w: 1150 },
      { t: 'text', role: 'title', style: 'title', scale: 1.1, x: M, y: 1540, w: W - 2 * M, text: 'Shine\nevery day.' },
    ],
  },
  anatomy: {
    name: 'Anatomie', sub: 'Les détails d\'un article, fléchés sur la photo', group: 'Produit',
    build: () => [
      { t: 'image', role: 'photo', src: ph(0), x: 0, y: 0, w: W, h: 1150, fit: 'cover', round: false },
      { t: 'shade', x: 0, y: 850, w: W, h: 300, a: 1 },
      { t: 'tag', x: 190, y: 470, dx: 210, dy: -140, text: '925 silver' },
      { t: 'tag', x: 848, y: 700, dx: -208, dy: -140, text: '4 mm curb' },
      { t: 'tag', x: 560, y: 1045, dx: 180, dy: 65, text: '50 cm' },
      { t: 'text', role: 'label', style: 'label', x: M, y: 1290, w: W - 2 * M, text: 'Anatomy' },
      { t: 'text', role: 'title', style: 'title', x: M, y: 1352, w: W - 2 * M, text: 'Every detail,\non purpose.' },
      { t: 'rows', role: 'dims', plain: true, x: M, y: 1600, w: W - 2 * M, rows: [{ k: 'Silver Basic Necklace', v: '€29.90' }] },
    ],
  },
  white: {
    name: 'Version blanche', sub: 'Fond blanc, grand titre gras, photo fondue', group: 'Produit',
    build: () => [
      { t: 'rect', fill: 'white', x: 0, y: 0, w: W, h: H, locked: true },
      { t: 'text', role: 'title', style: 'bold', scale: 2, tone: 'black', x: 90, y: 250, w: 900, text: 'Less,\nbut\nsilver.' },
      { t: 'image', role: 'photo', src: ph(1), white: true, x: 330, y: 980, w: 700, h: 760 },
      { t: 'text', role: 'label', style: 'label', tone: 'black', x: 90, y: 1774, w: 600, text: 'Silver Basic Necklace' },
      { t: 'text', style: 'label', tone: 'black', align: 'right', x: 590, y: 1774, w: 400, text: '€29.90' },
    ],
  },
  countdown: {
    name: 'Compte à rebours', sub: 'Vidéo · le compteur défile seconde par seconde', group: 'Drops', video: { dur: 10 },
    build: () => [
      { t: 'counter', fmt: 'clock', from: 72 * 3600, to: 0, step: 1, at: 0.6, bump: false, style: 'heavyline', scale: 0.8, rot: -90, x: -400, y: 845, w: 1110, in: 'fade' },
      { t: 'line', v: true, x: 320, y: 120, h: H - 240, in: 'wipe', at: 0 },
      { t: 'text', role: 'label', style: 'label', x: 380, y: 232, w: 600, text: 'Drop 02', in: 'fade', at: 0.3 },
      { t: 'text', role: 'title', style: 'title', x: 380, y: 300, w: 600, text: 'Until\nthe drop.', in: 'up', at: 0.5 },
      { t: 'star', x: 720, y: 640, w: 260, in: 'pop', at: 0.9, move: 'spin', speed: 0.5 },
      { t: 'rows', plain: true, x: 380, y: 1200, w: 600, rows: [{ k: 'Friday', v: '12.12' }, { k: 'Time', v: '18:00' }, { k: 'Pieces', v: '3' }], in: 'up', at: 1.2 },
    ],
  },
  soldout: {
    name: 'Sold out', sub: 'Deux rubans sur la photo', group: 'Drops',
    build: () => [
      { t: 'image', role: 'photo', src: ph(0), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false },
      { t: 'shade', flat: true, x: 0, y: 0, w: W, h: H, a: 0.35 },
      { t: 'tape', x: 540, y: 820, w: 2000, h: 140, angle: -18, text: 'Sold out' },
      { t: 'tape', x: 540, y: 1080, w: 2000, h: 140, angle: 15, text: 'Sold out' },
      { t: 'text', style: 'body', scale: 1.25, tone: 'white', x: M, y: 1620, w: W - 2 * M, text: 'Want a restock?\nReply to this story.' },
    ],
  },
  poll: {
    name: 'Sondage', sub: 'Moitié blanche, moitié noire : argent ou or ?', group: 'Communauté',
    build: () => [
      { t: 'rect', fill: 'white', x: 0, y: 0, w: W, h: H / 2 },
      { t: 'text', style: 'label', tone: 'black', align: 'center', x: M, y: 170, w: W - 2 * M, text: 'Next drop' },
      { t: 'text', style: 'heavy', scale: 0.67, tone: 'black', align: 'center', x: 40, y: 440, w: W - 80, text: 'Silver' },
      { t: 'star', tone: 'black', x: 430, y: 700, w: 220 },
      { t: 'badge', x: 460, y: 880, w: 160, text: 'or' },
      { t: 'star', stroke: true, x: 430, y: 1060, w: 220 },
      { t: 'text', style: 'heavy', scale: 0.67, align: 'center', x: 40, y: 1385, w: W - 80, text: 'Gold?' },
      { t: 'text', style: 'body', align: 'center', x: M, y: 1740, w: W - 2 * M, text: 'Vote below.' },
    ],
  },
  manifesto: {
    name: 'Manifeste', sub: 'Très grands mots, plein et contour', group: 'Communauté',
    build: () => [
      { t: 'text', style: 'heavy', scale: 1.1, x: 70, y: 260, w: 1000, text: 'Made' },
      { t: 'text', style: 'body', scale: 1.6, tone: 'white', x: 90, y: 585, w: 900, text: 'for every day.' },
      { t: 'text', style: 'heavyline', scale: 1.1, x: 70, y: 800, w: 1000, text: 'Not' },
      { t: 'text', style: 'body', scale: 1.6, tone: 'white', x: 90, y: 1125, w: 900, text: 'for one day.' },
      { t: 'star', x: 640, y: 1420, w: 360 },
      { t: 'text', style: 'label', x: 90, y: 1770, w: 600, text: 'LOCO Clothings' },
    ],
  },
  drop_day: {
    name: 'Le jour du drop', sub: 'Le jour en énorme, l\'heure en contour', group: 'Drops',
    build: () => [
      { t: 'text', role: 'label', style: 'label', x: M, y: 220, w: W - 2 * M, text: 'Drop 02' },
      { t: 'text', style: 'heavy', scale: 0.86, x: 70, y: 300, w: 1000, text: 'Friday' },
      { t: 'text', style: 'body', scale: 1.6, tone: 'white', x: 90, y: 590, w: 900, text: 'the silver collection.' },
      { t: 'text', style: 'heavyline', scale: 0.86, x: 70, y: 780, w: 1000, text: '18:00' },
      { t: 'text', style: 'body', scale: 1.6, tone: 'white', x: 90, y: 1070, w: 900, text: 'paris time. online only.' },
      ...bigStar('right'),
    ],
  },
  gone: {
    name: 'Épuisé', sub: 'Un merci après le drop, sans promo', group: 'Drops',
    build: () => {
      const title = 'Gone in\nfour minutes.';
      return [...bigStar('left'), ...head({ label: 'Drop 02', title }), { t: 'text', style: 'body', tone: 'grey', scale: 1.15, x: M, y: Math.round(titleBottom(title) + 70), w: W - 2 * M, text: 'Thank you.\nNext time, you hear it first.' }];
    },
  },
  new_white: {
    name: 'Nouveauté blanche', sub: 'Fond blanc, nom en gras, photo en bas', group: 'Produit',
    build: () => [
      { t: 'rect', fill: 'white', x: 0, y: 0, w: W, h: H, locked: true },
      { t: 'text', style: 'label', tone: 'black', x: 90, y: TOP(), w: 880, text: 'New' },
      { t: 'text', role: 'title', style: 'bold', scale: 1.7, tone: 'black', x: 90, y: titleY(), w: 900, text: 'The\nRope\nChain.' },
      { t: 'image', role: 'photo', src: ph(0), white: true, x: 280, y: 980, w: 760, h: 760 },
      { t: 'text', role: 'label', style: 'label', tone: 'black', x: 90, y: 1774, w: 600, text: '55 cm · Silver' },
    ],
  },
  lengths: {
    name: 'Les longueurs', sub: 'Les tailles d\'un article, dans la carte', group: 'Produit',
    build: () => {
      const title = 'Three lengths.\nOne chain.';
      return [...bigStar('right'), ...head({ label: 'Sizes', title }), { t: 'rows', role: 'dims', x: M, y: Math.round(titleBottom(title) + 110), w: W - 2 * M, rows: [{ k: '45 cm', v: 'Close to the neck' }, { k: '50 cm', v: 'On the collarbone' }, { k: '55 cm', v: 'Just below' }] }];
    },
  },
  returns_info: {
    name: 'Retours', sub: 'Grande question, les règles de retour', group: 'Infos boutique',
    build: () => {
      const title = 'Changed\nyour mind?';
      return [...bigStar('left'), ...head({ label: 'Returns', title }), { t: 'rows', plain: true, x: M, y: Math.round(titleBottom(title) + 110), w: W - 2 * M, rows: [{ k: 'Window', v: '14 days' }, { k: 'Request', v: 'Online form' }, { k: 'Refund', v: 'Same card' }] }];
    },
  },
  packed: {
    name: 'Préparation', sub: 'Préparé à la main, à Paris', group: 'Infos boutique',
    build: () => {
      const title = 'Every order\nis packed by hand\nin Paris.';
      return [...bigStar('right'), ...head({ label: 'Packing', title }), { t: 'rows', plain: true, x: M, y: Math.round(titleBottom(title) + 110), w: W - 2 * M, rows: [{ k: 'Prepared', v: 'By hand' }, { k: 'Shipped', v: 'Within 2 days' }, { k: 'Tracking', v: 'Every order' }] }];
    },
  },
  care: {
    name: 'Entretien', sub: 'Les bons gestes pour un bijou', group: 'Infos boutique',
    build: () => {
      const title = 'Keep it\nshining.';
      return [...head({ label: 'Care', title }), { t: 'rows', plain: true, x: M, y: Math.round(titleBottom(title) + 110), w: W - 2 * M, rows: [{ k: 'Store', v: 'Dry pouch' }, { k: 'Avoid', v: 'Perfume, water' }, { k: 'Clean', v: 'Soft cloth' }] }, { t: 'ring', x: 790, y: 1390, r: 290, s: 72 }];
    },
  },
  asked: {
    name: 'Vous avez demandé', sub: 'Une question de client, la réponse en gris', group: 'Infos boutique',
    build: () => {
      const title = 'Can I return\na necklace?';
      return [...bigStar('right'), ...head({ label: 'You asked', title }), { t: 'text', style: 'body', tone: 'grey', scale: 1.15, x: M, y: Math.round(titleBottom(title) + 70), w: W - 2 * M, text: 'Yes. Within 14 days of delivery,\nthrough the returns form\non our website.' }];
    },
  },
  manifesto2: {
    name: 'Manifeste II', sub: 'Less noise. More silver.', group: 'Communauté',
    build: () => [
      { t: 'text', style: 'heavy', scale: 1.1, x: 70, y: 260, w: 1000, text: 'Less' },
      { t: 'text', style: 'body', scale: 1.6, tone: 'white', x: 90, y: 585, w: 900, text: 'noise.' },
      { t: 'text', style: 'heavyline', scale: 1.1, x: 70, y: 800, w: 1000, text: 'More' },
      { t: 'text', style: 'body', scale: 1.6, tone: 'white', x: 90, y: 1125, w: 900, text: 'silver.' },
      { t: 'star', x: 640, y: 1420, w: 360 },
      { t: 'text', style: 'label', x: 90, y: 1770, w: 600, text: 'LOCO Clothings' },
    ],
  },
  thanks: {
    name: 'Merci (blanc)', sub: 'Fond blanc, un merci simple, l\'étoile noire', group: 'Communauté',
    build: () => [
      { t: 'rect', fill: 'white', x: 0, y: 0, w: W, h: H, locked: true },
      { t: 'text', style: 'label', tone: 'black', x: 90, y: TOP(), w: 880, text: 'From us' },
      { t: 'text', style: 'bold', scale: 2, tone: 'black', x: 90, y: titleY(), w: 900, text: 'Thank\nyou.' },
      { t: 'text', style: 'body', scale: 1.3, tone: 'black', x: 90, y: 820, w: 900, text: 'For every order,\nevery story,\nevery share.' },
      { t: 'star', tone: 'black', x: 400, y: H - 641, w: 1000 },
    ],
  },
  timeline: {
    name: 'Suivi de commande', sub: 'Les étapes, de la commande au colis', group: 'Infos boutique',
    build: () => [
      ...head({ label: 'Your order', title: 'From our hands\nto yours.' }),
      { t: 'steps', x: 118, y: 740, w: 860, done: 3, items: [{ t: 'Ordered', s: 'Day 0' }, { t: 'Packed by hand', s: 'within 48 h' }, { t: 'Shipped', s: 'Mondial Relay or Colissimo' }, { t: 'In your hands', s: '2-4 days later' }] },
    ],
  },
  repost: {
    name: 'Vos photos', sub: 'Trois polaroïds, « tag us »', group: 'Communauté',
    build: () => [
      { t: 'text', role: 'label', style: 'label', x: M, y: 230, w: W - 2 * M, text: 'You wore it' },
      { t: 'polaroid', src: ph(0), rot: -7, x: 80, y: 440, w: 500 },
      { t: 'polaroid', src: ph(1), rot: 6, x: 510, y: 580, w: 500 },
      { t: 'polaroid', src: ph(2), rot: -2, x: 220, y: 920, w: 500 },
      { t: 'text', role: 'title', style: 'title', x: M, y: 1610, w: W - 2 * M, text: 'Tag us.\nWe repost.' },
    ],
  },
  // ---------- Publications Instagram (4:5 et carré) ----------
  magazine: {
    name: 'Couverture magazine', sub: 'Photo pleine page, LOCO en énorme, titre du numéro', group: 'Drops', formats: ['post'],
    build: () => [
      { t: 'image', role: 'photo', src: ph(0), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false },
      { t: 'shade', x: 0, y: 0, w: W, h: 520, up: true, a: 0.75 },
      { t: 'shade', x: 0, y: H - 530, w: W, h: 530, a: 0.9 },
      { t: 'text', style: 'heavy', scale: 1.55, align: 'center', x: 0, y: 0, w: W, text: 'LOCO' },
      { t: 'text', role: 'label', style: 'label', tone: 'white', x: 60, y: 440, w: 500, text: 'N°02 · December 2026' },
      { t: 'text', style: 'label', tone: 'white', align: 'right', x: 520, y: 440, w: 500, text: 'The jewellery issue' },
      { t: 'text', role: 'title', style: 'bold', scale: 0.95, x: 60, y: H - 340, w: 700, text: 'The Silver\nIssue.' },
      { t: 'text', style: 'body', x: 60, y: H - 140, w: 700, text: '3 new pieces · Available now' },
      { t: 'stamp', x: 800, y: H - 290, w: 220, text: 'New drop' },
    ],
  },
  receipt: {
    name: 'Ticket de caisse', sub: 'Un ticket blanc avec des lignes pour rire et un code-barres', group: 'Communauté', formats: ['post'],
    build: () => {
      const bars = []; let bx = 300;
      [3, 1, 2, 1, 4, 1, 1, 3, 2, 1, 1, 2, 3, 1, 2, 4, 1, 1, 2, 1, 3, 2, 1, 1, 4, 2, 1, 3, 1, 2].forEach((g, i) => { bx += g * 7; bars.push({ t: 'rect', fill: 'black', x: bx, y: 880, w: i % 3 ? 4 : 9, h: 170 }); });
      return [
        { t: 'rect', fill: 'white', x: 190, y: 80, w: 700, h: 1190 },
        { t: 'text', style: 'bold', scale: 0.55, tone: 'black', align: 'center', x: 190, y: 150, w: 700, text: 'LOCO CLOTHINGS' },
        { t: 'text', style: 'label', tone: 'black', align: 'center', x: 190, y: 245, w: 700, text: 'Order #100 · 12.12.2026' },
        { t: 'line', tone: 'black', dashed: true, x: 240, y: 330, w: 600 },
        ...[['Silver necklace', '29.90'], ['Good mood', '0.00'], ['Compliments', 'x100'], ['Gift wrap', 'free']].flatMap(([k, v], i) => [
          { t: 'text', style: 'body', tone: 'black', x: 240, y: 380 + i * 66, w: 420, text: k },
          { t: 'text', style: 'body', tone: 'black', align: 'right', x: 600, y: 380 + i * 66, w: 240, text: v },
        ]),
        { t: 'line', tone: 'black', dashed: true, x: 240, y: 680, w: 600 },
        { t: 'text', style: 'bold', scale: 0.5, tone: 'black', x: 240, y: 715, w: 300, text: 'TOTAL' },
        { t: 'text', style: 'bold', scale: 0.5, tone: 'black', align: 'right', x: 440, y: 715, w: 400, text: 'WORTH IT' },
        { t: 'line', tone: 'black', dashed: true, x: 240, y: 820, w: 600 },
        ...bars,
        { t: 'text', style: 'label', tone: 'black', align: 'center', x: 190, y: 1100, w: 700, text: 'Thank you for shopping small' },
        { t: 'star', tone: 'black', x: 505, y: 1160, w: 70 },
      ];
    },
  },
  checker: {
    name: 'Damier LOCO', sub: 'Neuf cases : photos et lettres L-O-C-O', group: 'Produit', formats: ['square'],
    build: () => {
      const L = (x, y, t, black) => ({ t: 'text', style: 'heavy', scale: 0.9, tone: black ? 'black' : undefined, align: 'center', x, y: y + 52, w: 360, text: t });
      const I = (x, y, i, zoom) => ({ t: 'image', src: ph(i), x, y, w: 360, h: 360, fit: 'cover', round: false, zoom });
      return [
        I(0, 0, 0), { t: 'rect', fill: 'white', x: 360, y: 0, w: 360, h: 360 }, L(360, 0, 'L', true), I(720, 0, 1, 1.5),
        L(0, 360, 'O'), I(360, 360, 1), { t: 'rect', fill: 'white', x: 720, y: 360, w: 360, h: 360 }, L(720, 360, 'C', true),
        I(0, 720, 0, 2), L(360, 720, 'O'), { t: 'rect', fill: 'white', x: 720, y: 720, w: 360, h: 360 }, { t: 'star', tone: 'black', x: 800, y: 830, w: 200 },
      ];
    },
  },
  editorial: {
    name: 'Éditorial blanc', sub: 'Fond blanc, beaucoup d\'espace, nom et prix en bas', group: 'Produit', formats: ['post'],
    build: () => [
      { t: 'rect', fill: 'white', x: 0, y: 0, w: W, h: H, locked: true },
      { t: 'image', role: 'photo', src: ph(1), white: true, x: 240, y: 230, w: 600, h: 800 },
      { t: 'text', style: 'bold', scale: 0.4, tone: 'black', x: 80, y: 80, w: 300, text: 'N°01' },
      { t: 'text', style: 'label', tone: 'grey', align: 'right', x: 500, y: 90, w: 500, text: 'Winter 2026' },
      { t: 'text', style: 'label', tone: 'black', rot: -90, x: 690, y: 640, w: 700, text: 'LOCO Clothings · Silver collection' },
      { t: 'line', tone: 'black', x: 80, y: 1150, w: 920 },
      { t: 'text', role: 'title', style: 'body', tone: 'black', x: 80, y: 1185, w: 600, text: 'Silver Basic Necklace' },
      { t: 'text', style: 'body', tone: 'black', align: 'right', x: 600, y: 1185, w: 400, text: '€29.90' },
    ],
  },
  starword: {
    name: 'Étoile et mot répété', sub: 'La photo dans l\'étoile, un mot en fond', group: 'Produit', formats: ['square'],
    build: () => [
      ...[0, 1, 2, 3].map((i) => ({ t: 'text', style: i % 2 ? 'heavy' : 'heavyline', opacity: i % 2 ? 0.16 : 0.5, x: i % 2 ? -260 : -60, y: -40 + i * 285, w: 1600, text: 'SILVER SILVER' })),
      { t: 'starphoto', src: ph(0), x: 190, y: 220, w: 700 },
      { t: 'pill', filled: true, x: 430, y: 930, text: 'New in' },
    ],
  },
  soldout2: {
    name: 'Sold out (publication)', sub: 'Deux rubans croisés sur la photo', group: 'Drops', formats: ['post'],
    build: () => [
      { t: 'image', role: 'photo', src: ph(0), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false },
      { t: 'shade', flat: true, x: 0, y: 0, w: W, h: H, a: 0.35 },
      { t: 'tape', x: 540, y: 560, w: 1700, h: 150, angle: -12, text: 'Sold out' },
      { t: 'tape', dark: true, x: 540, y: 780, w: 1700, h: 150, angle: 9, text: 'Sold out' },
      { t: 'shade', x: 0, y: 1050, w: W, h: 300, a: 0.9 },
      { t: 'text', style: 'body', tone: 'white', align: 'center', x: 80, y: 1220, w: 920, text: 'In 48 hours. Thank you.' },
    ],
  },
  details: {
    name: 'Détails fléchés', sub: 'Photo pleine page, étiquettes reliées par un trait', group: 'Produit', formats: ['post'],
    build: () => [
      { t: 'image', role: 'photo', src: ph(1), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false },
      { t: 'tag', x: 45, y: 450, dx: 220, dy: -170, text: '925 silver' },
      { t: 'tag', x: 1012, y: 520, dx: -300, dy: -140, text: 'Curb chain' },
      { t: 'tag', x: 915, y: 900, dx: -300, dy: -60, text: '45 cm' },
      { t: 'shade', x: 0, y: 1000, w: W, h: 350, a: 0.95 },
      { t: 'text', role: 'title', style: 'heavy', scale: 0.38, x: 60, y: 1180, w: 1000, text: 'EVERY DETAIL' },
    ],
  },
  daynight: {
    name: 'Jour / nuit', sub: 'Moitié blanche, moitié noire, photo ronde au milieu', group: 'Communauté', formats: ['square'],
    build: () => [
      { t: 'rect', fill: 'white', x: 0, y: 0, w: W, h: 540 },
      { t: 'text', style: 'heavy', scale: 0.8, tone: 'black', x: 60, y: 130, w: 600, text: 'DAY' },
      { t: 'text', style: 'body', tone: 'black', x: 64, y: 385, w: 320, text: 'Wear it to work.' },
      { t: 'image', role: 'photo', src: ph(0), shape: 'circle', fit: 'cover', x: 400, y: 380, w: 320, h: 320 },
      { t: 'text', style: 'heavy', scale: 0.8, align: 'right', x: 0, y: 720, w: 1020, text: 'NIGHT' },
      { t: 'text', style: 'body', x: 64, y: 650, w: 340, text: 'Keep it on after.' },
    ],
  },
  worn: {
    name: 'Worn by you', sub: 'Trois polaroïds penchés, photos de clients', group: 'Communauté', formats: ['square'],
    build: () => [
      { t: 'text', role: 'title', style: 'bold', scale: 0.9, align: 'center', x: 0, y: 90, w: W, text: 'Worn by you.' },
      { t: 'polaroid', src: ph(1), x: 80, y: 330, w: 320, rot: -9, caption: 'Paris' },
      { t: 'polaroid', src: ph(0), x: 380, y: 290, w: 320, rot: 3, caption: 'Lyon' },
      { t: 'polaroid', src: ph(2), x: 680, y: 340, w: 320, rot: 10, caption: 'Brussels' },
      { t: 'text', style: 'body', align: 'center', x: 80, y: 900, w: 920, text: 'Tag LOCO Clothings to be featured.' },
    ],
  },
  qa: {
    name: 'Question / réponse', sub: 'Une question de client dans une bulle, la réponse en énorme', group: 'Infos boutique', formats: ['post'],
    build: () => [
      { t: 'icon', name: 'chat', x: 80, y: 90, w: 80 },
      { t: 'text', role: 'label', style: 'label', align: 'right', x: 500, y: 115, w: 500, text: 'You asked · 01' },
      { t: 'rect', fill: 'white', radius: 48, x: 80, y: 230, w: 920, h: 400 },
      { t: 'text', role: 'title', style: 'bold', scale: 0.85, tone: 'black', x: 150, y: 320, w: 800, text: 'Can I shower\nwith it?' },
      { t: 'text', style: 'heavy', scale: 0.85, x: 60, y: 720, w: 1000, text: 'YES.' },
      { t: 'text', style: 'body', x: 80, y: 1050, w: 900, text: 'Made to be worn every day.\nDry it after, it stays bright.' },
    ],
  },
};
// ---------- Fêtes (Noël, Halloween, 14 juillet, nouvel an, anniversaire, Black Friday) ----------
const confettiBits = (y0, y1, n, seed = 7) => Array.from({ length: n }, (_, i) => {
  const r = (k) => ((Math.sin((i + 1) * (seed + k) * 12.9898) * 43758.5453) % 1 + 1) % 1;
  return { t: 'rect', fill: 'white', x: Math.round(40 + r(1) * 1000), y: Math.round(y0 + r(2) * (y1 - y0)), w: 14 + Math.round(r(3) * 16), h: 7, rot: Math.round(r(4) * 180), opacity: +(0.35 + r(5) * 0.6).toFixed(2) };
});
Object.assign(TEMPLATES, {
  xmas_advent: {
    name: 'Calendrier de l\'Avent', sub: '24 cases, la case du jour en blanc', group: 'Fêtes',
    build: () => [
      ...head({ label: 'Advent calendar · Day 12', title: 'Door N°12\nis open.' }),
      { t: 'advent', day: 12, x: 130, y: 610, w: 820 },
      { t: 'text', style: 'body', x: M, y: 1580, w: W - 2 * M, text: 'A new piece every day\nuntil Christmas.' },
    ],
  },
  xmas_wrap: {
    name: 'Paquet cadeau', sub: 'La photo emballée avec un ruban et une étiquette', group: 'Fêtes',
    build: () => [
      ...head({ label: 'The gift guide', title: 'Wrapped\nin silver.' }),
      { t: 'image', role: 'photo', src: ph(0), x: 140, y: 680, w: 800, h: 800, fit: 'cover', round: false },
      { t: 'rect', fill: 'white', x: 524, y: 620, w: 32, h: 940 },
      { t: 'rect', fill: 'white', x: 80, y: 1064, w: 920, h: 32 },
      { t: 'icon', name: 'bow', x: 400, y: 940, w: 280, sw: 2.6 },
      { t: 'rect', fill: 'black', radius: 24, rot: -6, x: 600, y: 1510, w: 400, h: 190 },
      { t: 'box', radius: 24, rot: -6, x: 600, y: 1510, w: 400, h: 190 },
      { t: 'text', style: 'label', tone: 'white', rot: -6, x: 640, y: 1545, w: 330, text: 'To: you\nFrom: LOCO\nClothings' },
    ],
  },
  xmas_deadline: {
    name: 'Dernier jour pour Noël', sub: 'La date limite en très gros, dates par transporteur', group: 'Fêtes',
    build: () => [
      { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: 'Order before' },
      { t: 'text', style: 'heavyline', x: 80, y: 360, w: 1000, text: '18.12' },
      { t: 'text', role: 'title', style: 'title', x: M, y: 740, w: W - 2 * M, text: 'For it to be\nunder the tree.' },
      { t: 'rows', x: M, y: 1010, w: W - 2 * M, rows: rows(['Mondial Relay', '18 Dec'], ['Colissimo', '20 Dec']) },
      { t: 'text', style: 'body', tone: 'grey', x: M, y: 1330, w: W - 2 * M, text: 'Orders placed after that\narrive in time for New Year.' },
      { t: 'star', stroke: true, x: 560, y: 1440, w: 640 },
    ],
  },
  hw_missing: {
    name: 'Avis de disparition', sub: 'Affiche « Missing » façon film d\'horreur', group: 'Fêtes',
    build: () => [
      { t: 'text', style: 'heavy', scale: 0.72, align: 'center', x: 0, y: 250, w: W, text: 'MISSING' },
      { t: 'text', style: 'label', align: 'center', x: 0, y: 500, w: W, text: 'Since October 31' },
      { t: 'image', role: 'photo', src: ph(0), x: 214, y: 594, w: 652, h: 652, fit: 'cover', round: false },
      { t: 'box', radius: 0, x: 190, y: 570, w: 700, h: 700 },
      { t: 'text', style: 'body', scale: 1.1, tone: 'white', x: M, y: 1350, w: W - 2 * M, text: 'LAST SEEN: around your neck.\nANSWERS TO: "silver".\nREWARD: compliments.' },
      { t: 'text', style: 'label', align: 'center', x: 0, y: 1700, w: W, text: 'If found, keep it.' },
    ],
  },
  hw_specimen: {
    name: 'Radiographie', sub: 'Toile d\'araignée, étiquettes fléchées, chauves-souris', group: 'Fêtes',
    build: () => [
      { t: 'icon', name: 'web', x: -30, y: -30, w: 440, sw: 0.8, opacity: 0.6 },
      { t: 'icon', name: 'bat', x: 760, y: 250, w: 170, opacity: 0.8 },
      { t: 'icon', name: 'bat', x: 900, y: 400, w: 110, opacity: 0.5 },
      { t: 'text', role: 'label', style: 'label', x: M, y: 430, w: W - 2 * M, text: 'Specimen N°031 · Oct 31' },
      { t: 'text', role: 'title', style: 'title', x: M, y: 492, w: W - 2 * M, text: 'Do not\nopen after\nmidnight.' },
      { t: 'image', role: 'photo', src: ph(0), x: 200, y: 880, w: 680, h: 680, fit: 'cover', round: false },
      { t: 'tag', x: 330, y: 1000, dx: -150, dy: -60, text: 'Clasp' },
      { t: 'tag', x: 560, y: 1470, dx: 120, dy: 170, text: '50 cm · cursed' },
    ],
  },
  hw_trick: {
    name: 'Trick or Treat', sub: 'Deux cartes pour le sondage d\'Instagram', group: 'Fêtes',
    build: () => [
      ...head({ label: 'October 31', title: 'Trick\nor treat?' }),
      { t: 'box', x: M, y: 700, w: 420, h: 760 },
      { t: 'rect', fill: 'white', radius: 32, x: 560, y: 700, w: 420, h: 760 },
      { t: 'icon', name: 'pumpkin', x: 190, y: 880, w: 240, sw: 1.2 },
      { t: 'icon', name: 'ghost', tone: 'black', x: 650, y: 880, w: 240, sw: 1.2 },
      { t: 'text', style: 'body', tone: 'white', align: 'center', x: M, y: 1340, w: 420, text: 'TRICK' },
      { t: 'text', style: 'body', tone: 'black', align: 'center', x: 560, y: 1340, w: 420, text: 'TREAT' },
      { t: 'text', style: 'body', tone: 'grey', x: M, y: 1560, w: W - 2 * M, text: 'Vote with the sticker.\nResults tomorrow.' },
    ],
  },
  jul_fireworks: {
    name: 'Feu d\'artifice', sub: 'Vidéo · vrai feu d\'artifice bleu, blanc, rouge', group: 'Fêtes', video: { dur: 10 },
    build: () => [
      { t: 'fx', kind: 'fireworks', col: 'tri', level: 2, seed: 14, x: 0, y: 0, w: W, h: H },
      { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: 'Bastille Day', in: 'fade', at: 0.2 },
      { t: 'text', style: 'heavyline', x: 80, y: 340, w: 1000, text: '14.07', in: 'up', at: 0.4 },
      { t: 'icon', name: 'burst', x: 40, y: 610, w: 1000, sw: 0.22, in: 'zoom', at: 0.8, move: 'spin', speed: 0.25 },
      { t: 'image', role: 'photo', src: ph(0), shape: 'circle', fit: 'cover', x: 350, y: 920, w: 380, h: 380, in: 'pop', at: 1 },
      ...[[250, 760, 'blue'], [820, 760, 'red'], [200, 1420, 'red'], [860, 1430, 'blue'], [540, 640, 'blue'], [540, 1580, 'red']].map(([x, y, fill], i) => ({ t: 'rect', fill, radius: 12, x, y, w: 24, h: 24, in: 'pop', at: 1.2 + i * 0.1, move: 'float' })),
      { t: 'text', role: 'title', style: 'title', x: M, y: 1660, w: W - 2 * M, text: 'Shine like\nfireworks.', in: 'type', at: 1.6 },
    ],
  },
  jul_liberte: {
    name: 'Liberté, égalité, silver', sub: 'Le jeu de mots en très gros, trait tricolore', group: 'Fêtes',
    build: () => [
      { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: '14 juillet' },
      { t: 'text', style: 'heavyline', scale: 0.74, x: 80, y: 400, w: 1000, text: 'LIBERTÉ' },
      { t: 'text', style: 'heavyline', scale: 0.74, x: 80, y: 620, w: 1000, text: 'ÉGALITÉ' },
      { t: 'text', role: 'title', style: 'heavy', scale: 0.74, x: 80, y: 840, w: 1000, text: 'SILVER.' },
      { t: 'image', role: 'photo', src: ph(0), x: 140, y: 1100, w: 800, h: 560, fit: 'cover', round: false },
      { t: 'rect', fill: 'blue', x: M, y: 1730, w: 294, h: 12 },
      { t: 'rect', fill: 'white', x: M + 294, y: 1730, w: 293, h: 12 },
      { t: 'rect', fill: 'red', x: M + 587, y: 1730, w: 293, h: 12 },
    ],
  },
  ny_receipt: {
    name: 'Le ticket de l\'année', sub: 'Les chiffres de ton année sur un ticket', group: 'Fêtes',
    build: () => {
      const bars = []; let bx = 230;
      [3, 1, 2, 1, 4, 1, 1, 3, 2, 1, 1, 2, 3, 1, 2, 4, 1, 1, 2, 1, 3, 2, 1, 1, 4, 2, 1, 3, 1, 2, 2, 1, 3, 1].forEach((g, i) => { bx += g * 8; bars.push({ t: 'rect', fill: 'black', x: bx, y: 1250, w: i % 3 ? 5 : 10, h: 150 }); });
      return [
        { t: 'rect', fill: 'white', x: 150, y: 260, w: 780, h: 1320 },
        { t: 'text', style: 'bold', scale: 0.55, tone: 'black', align: 'center', x: 150, y: 340, w: 780, text: 'LOCO CLOTHINGS' },
        { t: 'text', style: 'label', tone: 'black', align: 'center', x: 150, y: 430, w: 780, text: 'Receipt · 2026' },
        { t: 'line', tone: 'black', dashed: true, x: 210, y: 520, w: 660 },
        ...[['Parcels shipped', '312'], ['Countries', '11'], ['Necklaces', '208'], ['Sleepless nights', 'many']].flatMap(([k, v], i) => [
          { t: 'text', style: 'body', tone: 'black', x: 210, y: 570 + i * 72, w: 460, text: k.toUpperCase() },
          { t: 'text', style: 'body', tone: 'black', align: 'right', x: 630, y: 570 + i * 72, w: 240, text: v.toUpperCase() },
        ]),
        { t: 'line', tone: 'black', dashed: true, x: 210, y: 890, w: 660 },
        { t: 'text', style: 'bold', scale: 0.5, tone: 'black', x: 210, y: 935, w: 400, text: 'THANK YOU' },
        { t: 'text', style: 'bold', scale: 0.5, tone: 'black', align: 'right', x: 470, y: 935, w: 400, text: 'FOREVER' },
        { t: 'line', tone: 'black', dashed: true, x: 210, y: 1050, w: 660 },
        ...bars,
        { t: 'text', style: 'label', tone: 'black', align: 'center', x: 150, y: 1460, w: 780, text: 'See you in 2027' },
        { t: 'star', x: 505, y: 1660, w: 70 },
      ];
    },
  },
  ny_countdown: {
    name: 'Compte à rebours du nouvel an', sub: 'Vidéo · 10, 9, 8… puis feu d\'artifice doré', group: 'Fêtes', video: { dur: 15 },
    build: () => [
      { t: 'fx', kind: 'fireworks', col: 'gold', level: 3, seed: 31, x: 0, y: 0, w: W, h: H, in: 'fade', at: 11 },
      { t: 'text', style: 'label', align: 'center', x: 0, y: TOP(), w: W, text: 'December 31 · 23:59:50', in: 'fade', at: 0.2, end: 11 },
      { t: 'counter', from: 10, to: 1, step: 1, at: 1, end: 11, style: 'heavy', scale: 2, align: 'center', x: 0, y: 600, w: W, in: 'fade' },
      { t: 'text', style: 'heavyline', scale: 1.1, align: 'center', x: 0, y: 560, w: W, text: '2027', in: 'pop', at: 11 },
      { t: 'text', role: 'title', style: 'heavy', scale: 0.38, align: 'center', x: 0, y: 1300, w: W, text: 'HAPPY NEW YEAR', in: 'up', at: 11.4 },
      { t: 'text', style: 'body', tone: 'grey', align: 'center', x: M, y: 1560, w: W - 2 * M, text: 'Thank you for this year.\nLOCO Clothings', in: 'fade', at: 12.2 },
      { t: 'fx', kind: 'confetti', col: 'gold', level: 2, seed: 9, x: 0, y: 0, w: W, h: H, in: 'fade', at: 11 },
    ],
  },
  bday_candle: {
    name: 'Anniversaire LOCO Clothings', sub: 'Le nombre d\'années en très grand, une flamme', group: 'Fêtes',
    build: () => [
      { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: 'Est. 2025' },
      { t: 'icon', name: 'fire', x: 470, y: 400, w: 140, sw: 1.3 },
      { t: 'text', style: 'heavyline', scale: 2.6, align: 'center', x: 0, y: 560, w: W, text: '1' },
      { t: 'text', role: 'title', style: 'title', x: M, y: 1400, w: W - 2 * M, text: 'One year of\nLOCO Clothings.' },
      { t: 'text', style: 'body', tone: 'grey', x: M, y: 1620, w: W - 2 * M, text: 'Thank you for every order,\nevery story, every share.' },
    ],
  },
  v_drop: {
    name: 'Drop animé', sub: 'Vidéo · titre tapé à la machine, photo qui se dévoile', group: 'Drops', video: { dur: 8 },
    build: () => [
      { t: 'fx', kind: 'sparkle', col: 'bw', level: 1, seed: 5, x: 0, y: 0, w: W, h: H },
      { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: 'New drop', in: 'fade', at: 0.2 },
      { t: 'text', role: 'title', style: 'title', x: M, y: titleY(), w: W - 2 * M, text: 'The Silver\nCollection.', in: 'type', at: 0.5 },
      { t: 'image', role: 'photo', src: ph(0), x: M, y: 700, w: W - 2 * M, h: 900, fit: 'cover', round: false, in: 'wipe', at: 1.6 },
      { t: 'button', filled: true, x: M, y: 1660, w: 520, h: 110, text: 'FRIDAY 6 PM', in: 'pop', at: 2.6 },
      { t: 'star', x: 800, y: 1630, w: 180, in: 'pop', at: 2.9, move: 'spin', speed: 0.6 },
    ],
  },
  v_reveal: {
    name: 'Article dévoilé', sub: 'Vidéo · photo qui zoome, nom, prix qui rebondit', group: 'Produit', video: { dur: 8 },
    build: () => [
      { t: 'image', role: 'photo', src: ph(1), x: 0, y: 0, w: W, h: 1300, fit: 'cover', round: false, in: 'zoom', at: 0 },
      { t: 'shade', x: 0, y: 1000, w: W, h: 300, a: 1 },
      { t: 'text', role: 'label', style: 'label', x: M, y: 1360, w: W - 2 * M, text: 'Just landed', in: 'fade', at: 0.8 },
      { t: 'text', role: 'title', style: 'title', x: M, y: 1420, w: W - 2 * M, text: 'Silver Basic\nNecklace.', in: 'up', at: 1.1 },
      { t: 'price', x: M, y: 1640, w: 700, now: '€29.90', was: '', in: 'pop', at: 1.8 },
    ],
  },
  xmas_snow: {
    name: 'Neige de Noël', sub: 'Vidéo · la neige tombe sur la photo', group: 'Fêtes', video: { dur: 10 },
    build: () => [
      { t: 'image', role: 'photo', src: ph(0), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false },
      { t: 'shade', flat: true, x: 0, y: 0, w: W, h: H, a: 0.35 },
      { t: 'fx', kind: 'snow', col: 'bw', level: 2, seed: 25, x: 0, y: 0, w: W, h: H },
      { t: 'text', role: 'label', style: 'label', x: M, y: TOP(), w: W - 2 * M, text: 'December 2026', in: 'fade', at: 0.4 },
      { t: 'text', role: 'title', style: 'title', scale: 1.1, x: M, y: 1460, w: W - 2 * M, text: 'Merry\nChristmas.', in: 'type', at: 0.8 },
      { t: 'star', x: 830, y: 1500, w: 150, in: 'pop', at: 2, move: 'pulse' },
    ],
  },
  black_friday: {
    name: 'Black Friday tout en noir', sub: 'Texte presque invisible, sans promo', group: 'Fêtes',
    build: () => [
      { t: 'text', role: 'label', style: 'label', opacity: 0.18, x: M, y: TOP(), w: W - 2 * M, text: 'Black Friday' },
      { t: 'text', role: 'title', style: 'title', scale: 1.15, tone: 'white', opacity: 0.09, x: M, y: titleY(), w: W - 2 * M, text: 'Everything\nis black\ntoday.' },
      { t: 'text', style: 'body', tone: 'white', opacity: 0.09, x: M, y: 760, w: W - 2 * M, text: 'Even this text.' },
      { t: 'image', role: 'photo', src: ph(0), x: 180, y: 900, w: 720, h: 720, fit: 'cover', round: false },
      { t: 'shade', flat: true, x: 180, y: 900, w: 720, h: 720, a: 0.65 },
      { t: 'text', style: 'label', tone: 'white', x: M, y: 1720, w: W - 2 * M, text: '(Turn up your brightness)' },
    ],
  },
});
TEMPLATES.product.group = TEMPLATES.shipping.group = TEMPLATES.payment.group = TEMPLATES.europe.group = TEMPLATES.free.group = 'Infos boutique';
TEMPLATES.product.group = 'Produit';
// Couvertures de stories à la une : un pictogramme au centre (Instagram rogne un rond au milieu de l'image)
const COVERS = [['hl_comm', 'Communauté', 'group'], ['hl_ship', 'Livraison', 'box'], ['hl_size', 'Dimensions', 'ruler'], ['hl_pay', 'Paiement', 'card'], ['hl_reviews', 'Avis', 'review'], ['hl_new', 'Nouveautés', 'sparkle'], ['hl_faq', 'Questions', 'question'], ['hl_returns', 'Retours', 'returns']];
COVERS.forEach(([key, n, icon]) => {
  TEMPLATES[key] = { name: `À la une · ${n}`, sub: 'Couverture de story à la une', group: 'À la une', formats: ['square'],
    build: () => [{ t: 'icon', name: icon, x: 140, y: 140, w: 800, sw: 1.2 }] };
});
const TPL_GROUPS = ['Vidéos', 'À la une', 'Drops', 'Produit', 'Infos boutique', 'Communauté', 'Fêtes'];
Object.values(TEMPLATES).forEach((T) => { T.defaults = T.defaults || {}; T.formats = T.formats || ['story']; });
TEMPLATES.free.formats = Object.keys(FORMATS);

// Ancien format (champs de modèle ou page libre) → liste d'éléments
function upgrade(d) {
  d = d && typeof d === 'object' ? d : {};
  if (d.v === 2 && Array.isArray(d.els)) return inferRoles({ ...d, fmt: FMT });
  const tpl = TEMPLATES[d.tpl] && TEMPLATES[d.tpl].formats.includes(FMT) ? d.tpl : 'free';
  let els;
  if (d.free || (tpl === 'free' && Array.isArray(d.els))) els = d.els || [];
  else els = TEMPLATES[tpl].build({ ...TEMPLATES[tpl].defaults, ...(d.fields || {}) });
  return inferRoles({ v: 2, tpl, els, fmt: FMT, video: TEMPLATES[tpl].video ? { on: true, dur: TEMPLATES[tpl].video.dur } : undefined });
}
// Anciennes stories sans rôles : on retrouve le titre, le petit titre, la photo et la carte des dimensions
function inferRoles(d) {
  if (d.tpl !== 'product' || d.els.some((e) => e.role)) return d;
  const first = (f) => d.els.find((e) => !e.role && f(e));
  const set = (e, r) => { if (e) e.role = r; };
  set(first((e) => e.t === 'text' && e.style === 'title'), 'title');
  set(first((e) => e.t === 'text' && e.style === 'label'), 'label');
  set(first((e) => e.t === 'image'), 'photo');
  set(first((e) => e.t === 'rows'), 'dims');
  return d;
}
// ---------- Animation (export vidéo) ----------
// TIME = null : image fixe (aperçu, vignettes, PNG) ; sinon secondes depuis le début de la vidéo.
let TIME = null;
const VIDEO_DURS = [5, 8, 10, 12, 15, 20, 30];
const ANIMS = [['none', 'Aucune'], ['fade', 'Fondu'], ['up', 'Monter'], ['down', 'Descendre'], ['left', 'Glisser'], ['zoom', 'Zoom'], ['pop', 'Rebond'], ['wipe', 'Dévoiler'], ['type', 'Machine à écrire']];
const MOVES = [['none', 'Aucun'], ['spin', 'Rotation'], ['pulse', 'Pulsation'], ['float', 'Flotter'], ['blink', 'Clignoter']];
const easeOut = (p) => 1 - Math.pow(1 - p, 3);
const easeBack = (p) => { const c = 2.2; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const animLen = (e) => e.len || (e.in === 'type' ? Math.max(0.4, Math.min(3, String(e.text || '').length * 0.05)) : e.in === 'pop' ? 0.55 : 0.7);
// Un élément est-il animé ? (sert à proposer la vidéo)
const isAnimated = (e) => Boolean((e.in && e.in !== 'none') || (e.move && e.move !== 'none') || e.end != null || e.t === 'counter' || e.t === 'fx');
// État d'un élément à l'instant t : visible ou non, transparence, déplacement, échelle, rotation, découpe, texte partiel
function animState(e, t) {
  const at = e.at || 0, s = { a: 1, dx: 0, dy: 0, sc: 1, rot: 0, wipe: 1, chars: null, tf: false };
  if (e.in && e.in !== 'none') {
    if (t < at) return null;
    const p = clamp01((t - at) / animLen(e)), q = easeOut(p);
    switch (e.in) {
      case 'fade': s.a = q; break;
      case 'up': s.a = q; s.dy = (1 - q) * 90; break;
      case 'down': s.a = q; s.dy = -(1 - q) * 90; break;
      case 'left': s.a = q; s.dx = -(1 - q) * 140; break;
      case 'zoom': s.a = q; s.sc = 0.82 + 0.18 * q; break;
      case 'pop': s.a = clamp01(p * 3); s.sc = Math.max(0.01, easeBack(p)); break;
      case 'wipe': s.wipe = q; break;
      case 'type': if (e.t === 'text') s.chars = Math.floor(p * [...String(e.text || '')].length); else s.a = q; break;
      default: break;
    }
  }
  if (e.end != null && t > e.end) { const p = (t - e.end) / 0.35; if (p >= 1) return null; s.a *= 1 - p; }
  const mt = t - at, sp = e.speed || 1;
  if (e.move === 'spin') s.rot = mt * 24 * sp;
  if (e.move === 'pulse') s.sc *= 1 + 0.045 * Math.sin(mt * Math.PI * 2 / 1.3 * sp);
  if (e.move === 'float') s.dy += 16 * Math.sin(mt * Math.PI * 2 / 2.6 * sp);
  if (e.move === 'blink') s.a *= 0.55 + 0.45 * Math.cos(mt * Math.PI * 2 / 1.2 * sp);
  s.tf = Boolean(s.dx || s.dy || s.sc !== 1 || s.rot);
  return s;
}
// Compteur : valeur affichée à l'instant t (image fixe = valeur de départ)
function counterValue(e, t) {
  const from = Number(e.from ?? 10), to = Number(e.to ?? 0), step = Math.max(0.1, Number(e.step || 1));
  const n = t == null ? 0 : Math.max(0, Math.floor((t - (e.at || 0)) / step));
  const v = from > to ? Math.max(to, from - n) : Math.min(to, from + n);
  if (e.fmt === 'clock') {
    const hh = Math.floor(v / 3600), mm = Math.floor(v / 60) % 60, ss = v % 60, p2 = (k) => String(k).padStart(2, '0');
    return `${p2(hh)}:${p2(mm)}:${p2(ss)}`;
  }
  return String(v);
}
const FX_COLORS = { bw: ['#fff', '#cfcfcf', '#8f8f8f'], gold: ['#f6d77f', '#d9ab45', '#fff1c2', '#b98a2e'], tri: ['#2f5bff', '#fff', '#ff3b3b'] };
const FX_KINDS = [['confetti', 'Confettis'], ['snow', 'Neige'], ['fireworks', 'Feu d\'artifice'], ['sparkle', 'Paillettes']];
// Particules calculées directement à partir du temps (on peut avancer, reculer, exporter image par image)
function drawFx(x, e, t) {
  const bx = e.x || 0, by = e.y || 0, bw = e.w || W, bh = e.h || H, R = rng(e.seed || 7);
  const cols = FX_COLORS[e.col] || FX_COLORS.bw, lvl = e.level || 2, kind = e.kind || 'confetti';
  x.save(); x.beginPath(); x.rect(bx, by, bw, bh); x.clip();
  if (kind === 'confetti' || kind === 'snow') {
    const snow = kind === 'snow', n = (snow ? 45 : 32) * lvl;
    for (let i = 0; i < n; i++) {
      const x0 = R() * bw, y0 = R() * (bh + 200), v = snow ? 60 + R() * 110 : 260 + R() * 260, ph = R() * 6.28, sw = snow ? 20 + R() * 30 : 25 + R() * 40;
      const col = cols[Math.floor(R() * cols.length)], size = snow ? 3 + R() * 7 : 12 + R() * 12, spin = 2 + R() * 5, alpha = snow ? 0.45 + R() * 0.55 : 0.75 + R() * 0.25;
      const y = by - 100 + ((y0 + v * t) % (bh + 200)), xx = bx + x0 + sw * Math.sin(t * (snow ? 0.9 : 1.6) + ph);
      x.globalAlpha = alpha; x.fillStyle = col;
      if (snow) { x.beginPath(); x.arc(xx, y, size, 0, Math.PI * 2); x.fill(); }
      else { x.save(); x.translate(xx, y); x.rotate(ph + t * spin * 0.6); x.scale(1, Math.cos(t * spin + ph)); x.fillRect(-size / 2, -size / 4, size, size / 2); x.restore(); }
    }
  } else if (kind === 'sparkle') {
    const n = 22 * lvl;
    for (let i = 0; i < n; i++) {
      const xx = bx + R() * bw, y = by + R() * bh, per = 1.2 + R() * 1.8, ph = R() * per, size = 10 + R() * 26, col = cols[Math.floor(R() * cols.length)];
      const k = Math.sin(((t + ph) % per) / per * Math.PI); if (k <= 0.02) continue;
      x.globalAlpha = k; x.fillStyle = col; x.save(); x.translate(xx, y); x.scale(k, k); x.beginPath();
      for (let j = 0; j < 8; j++) { const r = j % 2 ? size * 0.18 : size, a = j * Math.PI / 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      x.closePath(); x.fill(); x.restore();
    }
  } else {
    // Feu d'artifice : une fusée monte, éclate, les étincelles retombent et s'éteignent
    const per = 1.6 / lvl, rise = 0.7, life = 1.7, g = 260, drag = 1.7;
    const k0 = Math.max(0, Math.floor((t - rise - life) / per) - 1), k1 = Math.floor(t / per);
    for (let k = k0; k <= k1; k++) {
      const r = rng((e.seed || 7) * 977 + k * 131), t0 = k * per + r() * per * 0.6, tx = bx + bw * (0.18 + r() * 0.64), ty = by + bh * (0.12 + r() * 0.36);
      const col = cols[Math.floor(r() * cols.length)], col2 = cols[Math.floor(r() * cols.length)], n = 46 + Math.floor(r() * 24), spd = 260 + r() * 220;
      const dt = t - t0; if (dt < 0) continue;
      if (dt < rise) {
        const p = easeOut(dt / rise), sx = tx + (r() - 0.5) * 60, yy = by + bh + 20 - (by + bh + 20 - ty) * p;
        x.globalAlpha = 0.9; x.strokeStyle = col; x.lineWidth = 4; x.lineCap = 'round';
        x.beginPath(); x.moveTo(sx + (tx - sx) * p, yy); x.lineTo(sx + (tx - sx) * p, yy + 50); x.stroke();
        continue;
      }
      const b = dt - rise; if (b > life) continue;
      const fade = 1 - b / life, pos = (tt) => (1 - Math.exp(-drag * tt)) / drag;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + r() * 0.2, v = spd * (0.55 + r() * 0.45), p1 = pos(b), p0 = pos(Math.max(0, b - 0.08));
        const x1 = tx + Math.cos(a) * v * p1, y1 = ty + Math.sin(a) * v * p1 + 0.5 * g * b * b * 0.35;
        const x0 = tx + Math.cos(a) * v * p0, y0 = ty + Math.sin(a) * v * p0 + 0.5 * g * Math.max(0, b - 0.08) ** 2 * 0.35;
        x.globalAlpha = fade * (0.75 + 0.25 * Math.sin(b * 30 + i)); x.strokeStyle = i % 3 ? col : col2; x.lineWidth = 4.5; x.lineCap = 'round';
        x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke();
      }
      if (b < 0.15) { x.globalAlpha = 1 - b / 0.15; x.fillStyle = '#fff'; x.beginPath(); x.arc(tx, ty, 40 * (1 - b / 0.15) + 10, 0, Math.PI * 2); x.fill(); }
    }
  }
  x.restore();
  return { x: bx, y: by, w: bw, h: bh };
}
// Images d'une story chargées (avant l'export vidéo)
async function assetsReady(story) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  for (let i = 0; i < 3; i++) {
    render(c.getContext('2d'), story);
    const wait = [...imgs.values()].filter((v) => !v.ok && !v.bad).map((v) => new Promise((ok) => { v.img.addEventListener('load', ok, { once: true }); v.img.addEventListener('error', () => { v.bad = true; ok(); }, { once: true }); setTimeout(ok, 8000); }));
    if (!wait.length) break;
    await Promise.all(wait);
  }
}
// Petite bibliothèque MP4 (licence MIT), chargée seulement au premier export
let muxerP = null;
const loadMuxer = () => muxerP || (muxerP = new Promise((ok, ko) => {
  if (window.Mp4Muxer) { ok(window.Mp4Muxer); return; }
  const s = document.createElement('script'); s.src = '/vendor/mp4-muxer.js?v=1';
  s.onload = () => (window.Mp4Muxer ? ok(window.Mp4Muxer) : ko(new Error('Outil vidéo indisponible.'))); s.onerror = () => { muxerP = null; ko(new Error('Outil vidéo introuvable (connexion ?).')); };
  document.head.append(s);
}));
const canMakeVideo = () => typeof window.VideoEncoder === 'function' && typeof window.VideoFrame === 'function';
// Vidéo MP4 (H.264, 30 images / s, sans son : Instagram ajoute la musique), image par image : nette et sans saccade
async function makeVideo(story, { onProgress, signal } = {}) {
  if (!canMakeVideo()) throw new Error('Ce navigateur ne sait pas créer de vidéo. Utilise Safari ou Chrome à jour sur le Mac.');
  await fontReady; await assetsReady(story);
  const Mux = await loadMuxer();
  const fps = 30, dur = Math.max(1, Math.min(60, story.video?.dur || 10)), n = Math.round(dur * fps);
  let config = null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.640032', 'avc1.4d0032', 'avc1.42e032']) {
    const cfg = { codec, width: W, height: H, bitrate: 12e6, framerate: fps, avc: { format: 'avc' } };
    try { if ((await VideoEncoder.isConfigSupported(cfg)).supported) { config = cfg; break; } } catch { /* suivant */ }
  }
  if (!config) throw new Error('Ce navigateur ne sait pas encoder en MP4 (H.264).');
  const muxer = new Mux.Muxer({ target: new Mux.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: 'in-memory' });
  let failed = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (err) => { failed = err; } });
  enc.configure(config);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const cx = c.getContext('2d');
  const work = { els: story.els.map((e) => ({ ...e })) };
  try {
    for (let i = 0; i < n; i++) {
      if (signal?.aborted) throw new DOMException('Annulé', 'AbortError');
      if (failed) throw failed;
      render(cx, work, { t: i / fps });
      const fr = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) });
      enc.encode(fr, { keyFrame: i % (fps * 2) === 0 }); fr.close();
      while (enc.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 4));
      if (i % 3 === 0) { onProgress?.(i / n); await new Promise((r) => setTimeout(r, 0)); }
    }
    await enc.flush();
    if (failed) throw failed;
  } finally { try { enc.close(); } catch { /* déjà fermé */ } }
  muxer.finalize(); onProgress?.(1);
  return new Blob([muxer.target.buffer], { type: 'video/mp4' });
}

function render(x, story, opt = {}) {
  const prevT = TIME; TIME = opt.t ?? null;
  x.save();
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  story.els.forEach((e) => {
    const f = DRAW[e.t];
    if (!f || (e.hidden && !opt.ghost)) { e._box = null; return; }
    const an = TIME == null ? null : animState(e, TIME);
    if (TIME != null && !an) return; // pas encore apparu, ou déjà parti
    x.save(); x.globalAlpha = opt.skip === e ? 0 : (e.opacity ?? 1) * (e.hidden ? 0.25 : 1) * (an ? an.a : 1);
    const de = an?.chars != null ? { ...e, text: [...String(e.text || '')].slice(0, an.chars).join('') } : e;
    if (e.rot || an?.tf || (an && an.wipe < 1)) {
      const b = measure(e), cx = b.x + b.w / 2, cy = b.y + b.h / 2, a = ((e.rot || 0) + (an?.rot || 0)) * Math.PI / 180;
      if (an && an.wipe < 1) { x.beginPath(); x.rect(b.x - 4, b.y - 4, (b.w + 8) * an.wipe, b.h + 8); x.clip(); }
      x.translate(cx + (an?.dx || 0), cy + (an?.dy || 0)); x.rotate(a); if (an && an.sc !== 1) x.scale(an.sc, an.sc); x.translate(-cx, -cy); f(x, de);
      const ra = (e.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(ra)), sn = Math.abs(Math.sin(ra)), bw = b.w * c + b.h * sn, bh = b.w * sn + b.h * c;
      e._raw = e.rot ? b : null; e._box = { x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh };
    } else { e._raw = null; e._box = f(x, de); }
    x.restore();
  });
  x.restore();
  TIME = prevT;
}

// Vidéo : les vignettes montrent la dernière image (tout est apparu)
const restT = (sd) => (sd?.video?.on ? Math.max(0, (sd.video.dur || 10) - 0.01) : undefined);

// ---------- Vignettes (page de liste) ----------
function thumbs() {
  const list = [...document.querySelectorAll('canvas[data-at-thumb]')];
  if (!list.length) return;
  const draw = () => list.forEach((c) => {
    let d;
    if (c.dataset.tpl) d = { tpl: c.dataset.tpl };
    else { try { d = JSON.parse(c.nextElementSibling?.textContent || '{}'); } catch { d = {}; } }
    setFormat(d.fmt || c.dataset.fmt);
    const x = c.getContext('2d'); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); const sd = upgrade(d); render(x, sd, { t: restT(sd) });
  });
  let t; assetHooks.add(() => { clearTimeout(t); t = setTimeout(draw, 60); });
  fontReady.then(draw);
  hoverPlay(list);
}
// Ordinateur : survoler un modèle ou un design vidéo joue l'animation dans la vignette (sans clic)
function hoverPlay(list) {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  list.forEach((c) => {
    let d;
    if (c.dataset.tpl) d = { tpl: c.dataset.tpl };
    else { try { d = JSON.parse(c.nextElementSibling?.textContent || '{}'); } catch { d = {}; } }
    setFormat(d.fmt || c.dataset.fmt);
    const sd = upgrade(d); if (!sd.video?.on) return;
    const fmt = FMT, dur = sd.video.dur || 10, host = c.closest('button, a, .atl-card') || c;
    let raf = 0, t0 = 0, timer = 0;
    const frame = (now) => {
      setFormat(fmt);
      const tt = ((now - t0) / 1000) % (dur + 0.8); // petite pause sur la dernière image, puis on recommence
      const x = c.getContext('2d'); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0);
      render(x, sd, { t: Math.min(tt, dur - 0.01) });
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; host.classList.remove('at-playing');
      setFormat(fmt); const x = c.getContext('2d'); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); render(x, sd, { t: restT(sd) });
    };
    host.addEventListener('mouseenter', () => {
      // petit délai : on ne lance pas tout en traversant la page avec la souris
      timer = setTimeout(() => { if (raf) return; host.classList.add('at-playing'); fontReady.then(() => { t0 = performance.now(); raf = requestAnimationFrame(frame); }); }, 150);
    });
    host.addEventListener('mouseleave', stop);
  });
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
const clone = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k.startsWith('_') ? undefined : v)));
const slug = (s) => String(s || 'story').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'story';
const elName = (e) => (e.t === 'text' ? st(e).name : NAMES[e.t] || 'Élément');
const LEFT_TYPES = new Set(['text', 'rows', 'partner', 'button', 'pill', 'price', 'logos', 'lockup', 'line', 'box', 'steps']);

// Mesure d'un élément sans le dessiner
const measureCtx = document.createElement('canvas').getContext('2d');
function measure(e) { measureCtx.save(); measureCtx.globalAlpha = 0; const b = DRAW[e.t](measureCtx, e); measureCtx.restore(); return b; }

// Vignette d'un élément (ou d'un ensemble posé sur une mini page)
function drawTile(c, item) {
  const x = c.getContext('2d'), els = [].concat(item.make());
  x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#0b0b0b'; x.fillRect(0, 0, c.width, c.height);
  if (item.fit) {
    const bs = els.map(measure), x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
    const bw = Math.max(...bs.map((b) => b.x + b.w)) - x0, bh = Math.max(...bs.map((b) => b.y + b.h)) - y0, pad = c.width * 0.1;
    const k = Math.min((c.width - 2 * pad) / bw, (c.height - 2 * pad) / bh);
    x.save(); x.translate(c.width / 2 - (x0 + bw / 2) * k, c.height / 2 - (y0 + bh / 2) * k); x.scale(k, k); els.forEach((e) => DRAW[e.t](x, e)); x.restore();
    return;
  }
  if (item.page) {
    const k = (c.height - 16) / H, ox = (c.width - W * k) / 2;
    x.save(); x.translate(ox, 8); x.scale(k, k); x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    x.beginPath(); x.rect(0, 0, W, H); x.clip();
    els.forEach((e) => DRAW[e.t](x, e)); x.restore();
    x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = 1; x.strokeRect(ox + 0.5, 8.5, W * k - 1, H * k - 1);
    return;
  }
  const e = els[0]; e.x = 0; e.y = 0;
  if (e.t === 'text') { const s = st(e), up = e.upper ?? s.upper; e.w = Math.max(...String(e.text).split('\n').map((l) => textWidth(measureCtx, up ? l.toUpperCase() : l, tsize(e), s.ls))) + 4; }
  const b = measure(e), pad = c.width * 0.1;
  const k = Math.min((c.width - 2 * pad) / b.w, (c.height - 2 * pad) / b.h);
  x.save(); x.translate(c.width / 2 - (b.x + b.w / 2) * k, c.height / 2 - (b.y + b.h / 2) * k); x.scale(k, k); DRAW[e.t](x, e); x.restore();
}

const rows = (...r) => r.map(([k, v]) => ({ k, v }));
const pills = (...t) => t.map((x) => ({ n: `Pastille ${x}`, make: () => ({ t: 'pill', text: x }) }));
// Pictogrammes rangés par thème (galerie et menu « Pictogramme » de la barre d'outils)
const PICTO_THEMES = (() => {
  const T = [
    ['Communauté', ['group', 'people', 'user', 'heart', 'hearts', 'sparkheart', 'heartchat', 'review', 'quote', 'thumb', 'smile', 'chat', 'repost', 'megaphone', 'selfie', 'camera', 'trophy']],
    ['Colis et livraison', ['box', 'parcel', 'openbox', 'pouch', 'shiplabel', 'scan', 'delivered', 'truck', 'fasttruck', 'plane', 'store', 'locker', 'pin', 'map', 'route', 'mailbox', 'home', 'globe', 'timer', 'returns']],
    ['Dimensions et tailles', ['ruler', 'tape', 'width', 'height', 'resize', 'setsquare', 'weight', 'sizechart', 'necklen', 'links', 'scissors', 'hanger']],
    ['Paiement', ['card', 'cards', 'contactless', 'phonepay', 'wallet', 'coins', 'euro', 'banknote', 'receipt', 'terminal', 'shieldok', 'lock', 'shield', 'giftcard', 'gift', 'percent', 'tag', 'bagcheck']],
    ['Bijoux et vêtements', ['necklace', 'pendant', 'ring', 'earring', 'bracelet', 'watch', 'diamond', 'crown', 'tshirt', 'hoodie', 'cap', 'pants', 'sneaker', 'bag', 'cart']],
    ['Drops et nouveautés', ['sparkle', 'star5', 'fire', 'bolt', 'rocket', 'alarm', 'hourglass', 'calendar', 'clock', 'bell', 'key', 'infinity', 'flag', 'eye']],
    ['Infos et entretien', ['info', 'question', 'book', 'bulb', 'check', 'drop', 'wash', 'leaf', 'sun', 'moon', 'mirror', 'snow', 'tree']],
    ['Fêtes', ['tree', 'gift', 'bow', 'ornament', 'snow', 'candle', 'burst', 'pumpkin', 'ghost', 'bat', 'web', 'moon', 'star5', 'sparkle']],
    ['Contact et réseaux', ['mail', 'phone', 'at', 'hashtag', 'link', 'search', 'play', 'music', 'mic']],
  ];
  const used = new Set(T.flatMap(([, k]) => k));
  const rest = Object.keys(PICTOS).filter((k) => !used.has(k));
  if (rest.length) T.push(['Flèches et signes', rest]);
  return T.map(([n, keys]) => [n, keys.filter((k) => PICTOS[k])]);
})();
const RING_ICONS = ['group', 'heart', 'review', 'box', 'truck', 'store', 'ruler', 'tape', 'card', 'shieldok', 'returns', 'pin', 'gift', 'sparkle', 'necklace', 'question', 'chat', 'camera', 'globe', 'clock', 'lock', 'bell'];
// Galerie rangée par catégories (une rangée par catégorie, « Tout voir » pour la liste complète)
const GALLERY = {
  el: [
    ['Animations (vidéo)', [
      { n: 'Compteur 10 → 0', make: () => ({ t: 'counter', from: 10, to: 0, step: 1, at: 0.5, style: 'heavy', scale: 1.4, align: 'center', w: 700 }) },
      { n: 'Chrono 72:00:00', make: () => ({ t: 'counter', fmt: 'clock', from: 72 * 3600, to: 0, step: 1, bump: false, style: 'heavyline', scale: 0.55, align: 'center', w: W - 2 * M }) },
      { n: 'Confettis noir et blanc', page: true, make: () => ({ t: 'fx', kind: 'confetti', col: 'bw', level: 2, seed: 3, x: 0, y: 0, w: W, h: H }) },
      { n: 'Confettis dorés', page: true, make: () => ({ t: 'fx', kind: 'confetti', col: 'gold', level: 2, seed: 4, x: 0, y: 0, w: W, h: H }) },
      { n: 'Neige', page: true, make: () => ({ t: 'fx', kind: 'snow', col: 'bw', level: 2, seed: 5, x: 0, y: 0, w: W, h: H }) },
      { n: 'Feu d\'artifice doré', page: true, make: () => ({ t: 'fx', kind: 'fireworks', col: 'gold', level: 2, seed: 6, x: 0, y: 0, w: W, h: H }) },
      { n: 'Feu d\'artifice bleu, blanc, rouge', page: true, make: () => ({ t: 'fx', kind: 'fireworks', col: 'tri', level: 2, seed: 7, x: 0, y: 0, w: W, h: H }) },
      { n: 'Feu d\'artifice blanc', page: true, make: () => ({ t: 'fx', kind: 'fireworks', col: 'bw', level: 2, seed: 8, x: 0, y: 0, w: W, h: H }) },
      { n: 'Paillettes', page: true, make: () => ({ t: 'fx', kind: 'sparkle', col: 'bw', level: 2, seed: 9, x: 0, y: 0, w: W, h: H }) },
      { n: 'Bande de texte qui défile', make: () => ({ t: 'ticker', w: W, h: 200, text: 'NEW DROP', size: 120, angle: 0, alt: false }) },
    ]],
    ...PICTO_THEMES.map(([theme, keys]) => [`Pictogrammes · ${theme}`, keys.map((k) => ({ n: PICTOS[k][0], small: true, make: () => ({ t: 'icon', name: k, w: 200 }) }))]),
    ['Pictogrammes en cercle', RING_ICONS.map((k) => ({ n: `${PICTOS[k][0]} en cercle`, small: true, make: () => ({ t: 'icon', name: k, ring: true, w: 220 }) }))],
    ['Étoiles LOCO Clothings', [
      { n: 'Grande étoile à droite', page: true, make: () => ({ t: 'star', x: 400, y: H - 641, w: 1000 }) },
      { n: 'Grande étoile à gauche', page: true, make: () => ({ t: 'star', x: -215, y: H - 641, w: 1000 }) },
      { n: 'Étoile', make: () => ({ t: 'star', w: 260 }) },
      { n: 'Étoile contour', make: () => ({ t: 'star', w: 260, stroke: true }) },
      { n: 'Photo dans l\'étoile', make: () => ({ t: 'starphoto', src: ph(0), w: 760 }) },
      { n: 'Tampon étoile', make: () => ({ t: 'stamp', w: 360, text: 'LOCO Clothings' }) },
      { n: 'Cercle Europe coupé', page: true, make: () => ({ t: 'ring', x: 790, y: Math.round(H * 0.575), r: 290, s: 72 }) },
      { n: 'Cercle Europe centré', page: true, make: () => ({ t: 'ring', x: 540, y: Math.round(H * 0.57), r: Math.min(255, Math.round(H * 0.3)), s: 72 }) },
    ]],
    ['Badges et tampons', [
      { n: 'Badge NEW', make: () => ({ t: 'badge', w: 220, text: 'NEW', bold: true }) },
      { n: 'Badge noir -20%', make: () => ({ t: 'badge', w: 240, text: '-20%', dark: true, bold: true }) },
      { n: 'Badge « or »', make: () => ({ t: 'badge', w: 160, text: 'or' }) },
      { n: 'Badge 01', make: () => ({ t: 'badge', w: 200, text: '01', dark: true }) },
      { n: 'Tampon New drop', make: () => ({ t: 'stamp', w: 360, text: 'New drop' }) },
      { n: 'Tampon Limited edition', make: () => ({ t: 'stamp', w: 360, text: 'Limited edition' }) },
      { n: 'Tampon Packed by hand', make: () => ({ t: 'stamp', w: 360, text: 'Packed by hand' }) },
      { n: 'Pastille pleine New', make: () => ({ t: 'pill', text: 'New', filled: true }) },
      ...pills('New drop', 'Limited edition', 'Sold out', 'Back in stock', 'Last pieces'),
    ]],
    ['Rubans et bandeaux', [
      { n: 'Ruban Sold out', make: () => ({ t: 'tape', w: 1300, h: 120, angle: -12, text: 'Sold out' }) },
      { n: 'Ruban noir New drop', make: () => ({ t: 'tape', w: 1300, h: 120, angle: 10, text: 'New drop', dark: true }) },
      { n: 'Ruban Last pieces', make: () => ({ t: 'tape', w: 1300, h: 120, angle: -6, text: 'Last pieces' }) },
      { n: 'Ruban droit Back in stock', make: () => ({ t: 'tape', w: W, h: 110, angle: 0, text: 'Back in stock' }) },
      { n: 'Fond New drop en biais', page: true, back: true, make: () => ({ t: 'ticker', x: 0, y: 0, w: W, h: H, text: 'NEW DROP', size: 150, angle: -8 }) },
      { n: 'Fond LOCO Clothings', page: true, back: true, make: () => ({ t: 'ticker', x: 0, y: 0, w: W, h: H, text: 'LOCO CLOTHINGS', size: 110, angle: 0, opacity: 0.25 }) },
      { n: 'Bande de texte', make: () => ({ t: 'ticker', w: W, h: 200, text: 'NEW DROP', size: 120, angle: 0, alt: false }) },
    ]],
    ['Photos', [
      { n: 'Photo', make: () => ({ t: 'image', src: ph(0), w: 760, h: 900 }) },
      { n: 'Photo pleine page', page: true, back: true, make: () => ({ t: 'image', src: ph(0), x: 0, y: 0, w: W, h: H, fit: 'cover', round: false }) },
      { n: 'Photo ronde', make: () => ({ t: 'image', src: ph(0), w: 600, h: 600, fit: 'cover', shape: 'circle' }) },
      { n: 'Photo encadrée', make: () => ({ t: 'image', src: ph(0), w: 700, h: 800, fit: 'cover', round: false, frame: true }) },
      { n: 'Polaroïd', make: () => ({ t: 'polaroid', src: ph(0), w: 500, rot: -4 }) },
      { n: 'Polaroïd avec légende', make: () => ({ t: 'polaroid', src: ph(1), w: 500, rot: 3, caption: 'Silver, always.' }) },
      { n: 'Photo dans l\'étoile', make: () => ({ t: 'starphoto', src: ph(0), w: 760 }) },
      { n: 'Étiquette fléchée', make: () => ({ t: 'tag', dx: 200, dy: -120, text: '925 silver' }) },
      { n: 'Étiquette fléchée à gauche', make: () => ({ t: 'tag', dx: -200, dy: -120, text: '50 cm' }) },
    ]],
    ['Infos produit', [
      { n: 'Dimensions · 2 lignes', make: () => ({ t: 'rows', w: W - 2 * M, rows: rows(['Length', '50 cm'], ['Width', '4 mm']) }) },
      { n: 'Dimensions · 3 lignes', make: () => ({ t: 'rows', w: W - 2 * M, rows: rows(['Length', '50 cm'], ['Width', '4 mm'], ['Weight', '6 g']) }) },
      { n: 'Liste sans cadre', make: () => ({ t: 'rows', plain: true, w: W - 2 * M, rows: rows(['Friday', '12.12'], ['Time', '18:00'], ['Pieces', '3']) }) },
      { n: 'Nom et prix', make: () => ({ t: 'rows', plain: true, w: W - 2 * M, rows: rows(['Silver Basic Necklace', '€29.90']) }) },
      { n: 'Prix', make: () => ({ t: 'price', w: 700, now: '€29.90', was: '' }) },
      { n: 'Prix barré', make: () => ({ t: 'price', w: 700, now: '€29.90', was: '€39.90' }) },
      { n: 'Étapes', make: () => ({ t: 'steps', w: 860, done: 2, items: [{ t: 'Ordered', s: 'Day 0' }, { t: 'Packed', s: 'within 48 h' }, { t: 'Shipped', s: 'Mondial Relay or Colissimo' }] }) },
    ]],
    ['Transporteurs et paiement', [
      { n: 'Mondial Relay', make: () => ({ t: 'partner', w: W - 2 * M, logo: 'mr', title: LOGOS.mr.title, sub: LOGOS.mr.sub }) },
      { n: 'Colissimo', make: () => ({ t: 'partner', w: W - 2 * M, logo: 'col', title: LOGOS.col.title, sub: LOGOS.col.sub }) },
      { n: 'Logos des transporteurs', make: () => ({ t: 'logos', w: W - 2 * M, h: 160, items: ['mr', 'col'] }) },
      { n: 'Étoile × Mondial Relay', make: () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'mr' }) },
      { n: 'Étoile × Colissimo', make: () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'col' }) },
      { n: 'Étoile × Stripe', make: () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'stripe' }) },
      { n: 'Moyens de paiement', make: () => ({ t: 'logos', w: W - 2 * M, h: 130, items: ['pay'] }) },
    ]],
    ['Boutons', [
      { n: 'Bouton', make: () => ({ t: 'button', w: W - 2 * M, h: 110, text: 'Shop now' }) },
      { n: 'Bouton plein', make: () => ({ t: 'button', w: 600, h: 110, text: 'Shop now', filled: true }) },
      { n: 'Bouton avec flèche', make: () => ({ t: 'button', w: W - 2 * M, h: 110, text: 'Link in bio', arrow: true }) },
      { n: 'Bouton plein avec flèche', make: () => ({ t: 'button', w: 600, h: 110, text: 'Link in bio', arrow: true, filled: true }) },
      { n: 'Petit bouton', make: () => ({ t: 'button', w: 420, h: 90, text: 'Vote below' }) },
    ]],
    ['Fêtes', [
      { n: 'Calendrier de l\'Avent', make: () => ({ t: 'advent', day: 1, w: 820 }) },
      { n: 'Feu d\'artifice', make: () => ({ t: 'icon', name: 'burst', w: 700, sw: 0.3 }) },
      { n: 'Nœud cadeau', small: true, make: () => ({ t: 'icon', name: 'bow', w: 260, sw: 2.4 }) },
      { n: 'Point bleu', small: true, make: () => ({ t: 'rect', fill: 'blue', radius: 20, w: 40, h: 40 }) },
      { n: 'Point rouge', small: true, make: () => ({ t: 'rect', fill: 'red', radius: 20, w: 40, h: 40 }) },
      { n: 'Bande bleue', make: () => ({ t: 'rect', fill: 'blue', w: 294, h: 12 }) },
      { n: 'Bande rouge', make: () => ({ t: 'rect', fill: 'red', w: 294, h: 12 }) },
    ]],
    ['Formes', [
      { n: 'Carré blanc', make: () => ({ t: 'rect', w: 400, h: 400, fill: 'white' }) },
      { n: 'Rectangle arrondi', make: () => ({ t: 'rect', w: W - 2 * M, h: 300, fill: 'white', radius: 40 }) },
      { n: 'Rond blanc', make: () => ({ t: 'rect', w: 400, h: 400, fill: 'white', radius: 200 }) },
      { n: 'Rectangle gris', make: () => ({ t: 'rect', w: W - 2 * M, h: 300, fill: 'grey', radius: 32 }) },
      { n: 'Cadre', make: () => ({ t: 'box', w: W - 2 * M, h: 500, radius: 32 }) },
      { n: 'Cadre carré', make: () => ({ t: 'box', w: 600, h: 600, radius: 0 }) },
      { n: 'Cercle', make: () => ({ t: 'circle', w: 400 }) },
    ]],
    ['Lignes et flèches', [
      { n: 'Trait', make: () => ({ t: 'line', w: W - 2 * M }) },
      { n: 'Trait blanc', make: () => ({ t: 'line', w: W - 2 * M, strong: true }) },
      { n: 'Pointillés', make: () => ({ t: 'line', w: W - 2 * M, dashed: true, strong: true }) },
      { n: 'Trait vertical', make: () => ({ t: 'line', v: true, h: 800 }) },
      { n: 'Flèche', make: () => ({ t: 'arrow', w: 260, dir: 'right' }) },
      { n: 'Flèche vers le bas', make: () => ({ t: 'arrow', w: 200, dir: 'down' }) },
      { n: 'Flèche vers le haut', make: () => ({ t: 'arrow', w: 200, dir: 'up' }) },
      { n: 'Flèche diagonale', small: true, make: () => ({ t: 'icon', name: 'arrowur', w: 200 }) },
    ]],
    ['Fonds et effets', [
      { n: 'Fond blanc', page: true, back: true, make: () => ({ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'white', locked: true }) },
      { n: 'Fond gris clair', page: true, back: true, make: () => ({ t: 'rect', x: 0, y: 0, w: W, h: H, fill: 'light', locked: true }) },
      { n: 'Moitié blanche', page: true, back: true, make: () => ({ t: 'rect', x: 0, y: 0, w: W, h: H / 2, fill: 'white' }) },
      { n: 'Dégradé en bas', page: true, make: () => ({ t: 'shade', x: 0, y: Math.round(H * 0.47), w: W, h: Math.round(H * 0.53), a: 0.95 }) },
      { n: 'Dégradé en haut', page: true, make: () => ({ t: 'shade', x: 0, y: 0, w: W, h: Math.round(H * 0.36), a: 0.85, up: true }) },
      { n: 'Voile sombre', page: true, make: () => ({ t: 'shade', flat: true, x: 0, y: 0, w: W, h: H, a: 0.4 }) },
    ]],
  ],
  txt: [
    ['Ensembles', [
      { n: 'Petit titre + titre', page: true, fit: true, make: () => head({ label: 'Label', title: 'Your title.' }) },
      { n: 'Titre + texte', page: true, fit: true, make: () => [{ t: 'text', style: 'title', x: M, y: titleY(), w: W - 2 * M, text: 'Your title.' }, { t: 'text', style: 'body', x: M, y: titleY() + 140, w: W - 2 * M, text: 'A short sentence to explain.' }] },
      { n: 'Grand chiffre + texte', page: true, fit: true, make: () => [{ t: 'text', style: 'outline', x: M, y: 300, w: 700, text: '01' }, { t: 'text', style: 'title', x: M, y: 580, w: W - 2 * M, text: 'Choose your\npickup point.' }] },
      { n: 'DROP 02', page: true, fit: true, make: () => [{ t: 'text', style: 'heavy', x: 50, y: 300, w: 1000, text: 'DROP' }, { t: 'text', style: 'heavyline', x: 50, y: 580, w: 600, text: '02' }] },
      { n: 'Plein et contour', page: true, fit: true, make: () => [{ t: 'text', style: 'heavy', scale: 0.8, x: 70, y: 300, w: 1000, text: 'Made' }, { t: 'text', style: 'body', scale: 1.4, tone: 'white', x: 80, y: 560, w: 900, text: 'for every day.' }, { t: 'text', style: 'heavyline', scale: 0.8, x: 70, y: 680, w: 1000, text: 'Not' }, { t: 'text', style: 'body', scale: 1.4, tone: 'white', x: 80, y: 940, w: 900, text: 'for one day.' }] },
      { n: 'Date du drop', page: true, fit: true, make: () => [{ t: 'text', style: 'bold', scale: 1.4, x: M, y: 300, w: 900, text: '12.12' }, { t: 'text', style: 'label', x: M, y: 440, w: 900, text: 'Friday · 18:00 CET' }] },
    ]],
  ],
};
// ---------- Éditeur ----------
// Sur téléphone : story en grand, onglets en bas, galerie dans un panneau qui monte
const PHONE = matchMedia('(max-width: 760px)');
// ---------- Suppression de l'arrière-plan (dans le navigateur, modèle BiRefNet, licence MIT) ----------
const BGCUT = (() => {
  let worker = null, seq = 0, onProg = null;
  const waits = new Map();
  function get() {
    if (worker) return worker;
    worker = new Worker('/admin-assets/bgcut-worker.js?v=2', { type: 'module' });
    worker.onmessage = (ev) => {
      const m = ev.data || {};
      if (m.type === 'progress') { onProg?.(m); return; }
      const w = waits.get(m.id); if (!w) return;
      waits.delete(m.id);
      if (m.type === 'done') w[0](m); else w[1](new Error(m.message || 'erreur'));
    };
    worker.onerror = (ev) => { waits.forEach(([, ko]) => ko(new Error(ev.message || 'outil indisponible'))); waits.clear(); worker = null; };
    return worker;
  }
  async function cut(src, progress) {
    onProg = progress;
    const r = await fetch(src);
    if (!r.ok) throw new Error('photo introuvable');
    const full = await createImageBitmap(await r.blob());
    const sc = Math.min(1, 2400 / Math.max(full.width, full.height));
    const W0 = Math.round(full.width * sc), H0 = Math.round(full.height * sc);
    const copy = await createImageBitmap(full);
    const id = ++seq;
    const res = await new Promise((ok, ko) => { waits.set(id, [ok, ko]); get().postMessage({ type: 'run', id, bitmap: copy }, [copy]); });
    progress?.({ stage: 'finish' });
    // Masque (1024 × 1024) → transparence de la photo d'origine
    const n = res.size, mc = document.createElement('canvas'); mc.width = n; mc.height = n;
    const mg = mc.getContext('2d'), md = mg.createImageData(n, n);
    for (let i = 0; i < res.mask.length; i++) md.data[i * 4 + 3] = res.mask[i];
    mg.putImageData(md, 0, 0);
    const c = document.createElement('canvas'); c.width = W0; c.height = H0;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingQuality = 'high';
    g.drawImage(full, 0, 0, W0, H0);
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(mc, 0, 0, W0, H0);
    full.close?.();
    // Recadrage au plus près du sujet
    const a = g.getImageData(0, 0, W0, H0).data;
    let x0 = W0, y0 = H0, x1 = -1, y1 = -1;
    for (let y = 0; y < H0; y++) for (let xx = 0; xx < W0; xx++) {
      if (a[(y * W0 + xx) * 4 + 3] > 10) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) throw new Error('aucun sujet trouvé sur cette photo');
    const pad = Math.round(Math.max(x1 - x0, y1 - y0) * 0.02);
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W0 - 1, x1 + pad); y1 = Math.min(H0 - 1, y1 + pad);
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
    o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    const blob = await new Promise((ok) => o.toBlob(ok, 'image/png'));
    return { blob, w: o.width, h: o.height, device: res.device };
  }
  return { cut };
})();

function editor(root) {
  const id = root.dataset.id;
  const titleIn = document.querySelector('[data-at-title]'), stateEl = document.querySelector('[data-at-state]');
  let raw0; try { raw0 = JSON.parse(document.querySelector('[data-at-data]').textContent || '{}'); } catch { raw0 = {}; }
  setFormat(raw0.fmt);
  const story = upgrade(raw0);
  if (story.tpl === 'free' && !story.els.length && !story.touched) story.els = TEMPLATES.free.build(TEMPLATES.free.defaults);
  const fresh = !story.touched;
  if (fresh && TEMPLATES[story.tpl]?.video && !story.video) story.video = { on: true, dur: TEMPLATES[story.tpl].video.dur };
  if (!story.video || typeof story.video !== 'object') story.video = { on: false, dur: 10 };
  const vOn = () => Boolean(story.video.on);
  // Modèle ouvert sans rien changer : il ne compte pas comme un design (pas dans « Designs récents »)
  let edited = !fresh;

  // ----- Interface -----
  const rail = h('nav', { class: 'at-rail' });
  const drawer = h('aside', { class: 'at-drawer' });
  const ctxBar = h('div', { class: 'at-ctx' });
  const canvas = h('canvas', { width: W, height: H }), x = canvas.getContext('2d');
  const hoverBox = h('div', { class: 'at-hover', hidden: true });
  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const selBox = h('div', { class: 'at-sel', hidden: true }, HANDLES.map((k) => h('i', { class: `at-hd at-hd-${k}`, 'data-h': k })));
  // Sélection de plusieurs éléments : cadre commun, contour léger de chaque élément, rectangle tiré à la souris
  const mBox = h('div', { class: 'at-msel', hidden: true });
  const mItems = h('div', { class: 'at-mitems' });
  const marq = h('div', { class: 'at-marq', hidden: true });
  const overlay = h('div', { class: 'at-ov' }, hoverBox, mItems, selBox, mBox, marq);
  const actBar = h('div', { class: 'at-act', hidden: true });
  const wrapEl = h('div', { class: 'at-canvas-wrap' }, canvas, overlay, actBar);
  // En-tête au-dessus de la page (comme « Page 1 » sur Canva)
  const pageHead = h('div', { class: 'at-phead' },
    h('span', {}, h('b', {}, FORMATS[FMT].name), ` · 1080 × ${H}`),
    h('span', { class: 'at-phbtns' },
      h('button', { type: 'button', class: 'at-vtog', 'data-vtog': '', title: 'Transformer en vidéo animée (MP4)', onclick: () => setVideo(!vOn()) }, ICON('video'), h('span', {}, 'Vidéo')),
      h('button', { type: 'button', title: 'Tout afficher dans les calques', onclick: () => { tab = 'layers'; panel = null; setDrawer(true); renderDrawer(); renderCtx(); } }, ICON('layers')),
      h('button', { type: 'button', title: 'Télécharger l\'image', onclick: () => document.querySelector('[data-at-download]').click() }, ICON('download'))));
  const page = h('div', { class: 'at-page' }, pageHead, wrapEl);
  const pad = h('div', { class: 'at-pad' }, page);
  const stage = h('div', { class: 'at-stage' }, pad);
  // Barre du bas : astuce à gauche, zoom à droite
  const zoomLbl = h('button', { type: 'button', class: 'at-zl', title: 'Ajuster à l\'écran (⌘0)', onclick: () => setZoom('fit') });
  const zoomRange = h('input', { type: 'range', min: 15, max: 200, step: 1, class: 'at-zr', 'aria-label': 'Zoom' });
  zoomRange.addEventListener('input', () => setZoom(Number(zoomRange.value) / 100));
  const tipEl = h('span', { class: 'at-ftip' });
  // Barre de lecture de la vidéo (lecture, curseur du temps, durée)
  const playBtn = h('button', { type: 'button', class: 'at-play', title: 'Lire l\'animation (barre d\'espace)', onclick: () => (playing ? pausePreview() : playPreview()) }, ICON('play'));
  const timeRange = h('input', { type: 'range', min: 0, max: 10, step: 0.01, value: 0, class: 'at-tr', 'aria-label': 'Temps de la vidéo' });
  timeRange.addEventListener('input', () => { const v = Number(timeRange.value); playing = false; cancelAnimationFrame(playRaf); playT = v; paint(); syncTime(); });
  const timeLbl = h('span', { class: 'at-tl' });
  const durSel = h('select', { class: 'at-dur', title: 'Durée de la vidéo' }, VIDEO_DURS.map((d) => h('option', { value: d }, `${d} s`)));
  durSel.addEventListener('change', () => { story.video.dur = Number(durSel.value); commit(); syncVideo(); });
  const vidBar = h('div', { class: 'at-vbar', hidden: true }, playBtn, timeRange, timeLbl, durSel);
  const footBar = h('div', { class: 'at-foot' }, tipEl, vidBar, h('div', { class: 'at-fz' },
    h('button', { type: 'button', title: 'Dézoomer (⌘−)', onclick: () => setZoom(k() / 1.25) }, ICON('minus')), zoomRange,
    h('button', { type: 'button', title: 'Zoomer (⌘+)', onclick: () => setZoom(k() * 1.25) }, ICON('plus')), zoomLbl,
    h('span', { class: 'at-zdiv' }),
    h('button', { type: 'button', title: 'Ajuster à l\'écran (⌘0)', onclick: () => setZoom('fit') }, ICON('expand'))));
  // Poignée pour replier le panneau de gauche
  const collapse = h('button', { type: 'button', class: 'at-collapse', title: 'Replier le panneau', onclick: () => setDrawer(root.classList.contains('nodrawer')) }, ICON('left'));
  const center = h('div', { class: 'at-center' }, ctxBar, stage, footBar, collapse);
  root.append(rail, drawer, center);
  if (PHONE.matches) root.classList.add('nodrawer');
  // Sur téléphone, le panneau se referme une fois l'élément posé, pour voir la story
  const phoneDone = () => { if (PHONE.matches) setDrawer(false); };
  function setDrawer(open) {
    root.classList.toggle('nodrawer', !open);
    collapse.title = open ? 'Replier le panneau' : 'Ouvrir le panneau';
    renderRail();
  }

  let sel = -1, hover = -1, guides = [], drag = null, editing = null, products = null, uploads = null, msel = [];
  // Plusieurs éléments choisis (rectangle de sélection, Maj + clic, ou un groupe)
  const multi = () => { if (sel >= 0) return null; msel = msel.filter((e) => story.els.includes(e)); return msel.length > 1 ? msel : null; };
  const groupMates = (e) => (e?.g ? story.els.filter((o) => o.g === e.g) : e ? [e] : []);
  const unionBox = (list) => {
    const bs = list.map((e) => e._box).filter(Boolean); if (!bs.length) return null;
    const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
    return { x: x0, y: y0, w: Math.max(...bs.map((b) => b.x + b.w)) - x0, h: Math.max(...bs.map((b) => b.y + b.h)) - y0 };
  };
  const isGroup = (list) => Boolean(list?.length > 1 && list[0].g && list.every((e) => e.g === list[0].g) && groupMates(list[0]).length === list.length);
  let tab = 'el', panel = null, posTab = 'arrange', dirty = false, saving = false, zoom = 'fit', dragItem = null, prodView = null, query = '', seeAll = null;

  // ----- Dessin -----
  let raf = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
  assetHooks.add(redraw);
  function paint() {
    render(x, story, { skip: editing?.el, t: playT });
    if (guides.length) {
      x.save(); x.strokeStyle = '#ff3d7f'; x.lineWidth = Math.max(2, 1.5 / k()); x.setLineDash([12, 8]);
      guides.forEach(([o, v]) => { x.beginPath(); if (o === 'v') { x.moveTo(v, 0); x.lineTo(v, H); } else { x.moveTo(0, v); x.lineTo(W, v); } x.stroke(); });
      x.restore();
    }
    placeOverlay();
  }
  const pct = (b) => ({ left: `${b.x / W * 100}%`, top: `${b.y / H * 100}%`, width: `${b.w / W * 100}%`, height: `${b.h / H * 100}%` });
  function placeOverlay() {
    wrapEl.classList.toggle('previewing', playT != null);
    const e = story.els[sel], hv = story.els[hover], m = multi(), mb = m && unionBox(m);
    if (mb && !editing) {
      Object.assign(mBox.style, pct(mb)); mBox.hidden = false; mBox.classList.toggle('grouped', isGroup(m));
      mItems.replaceChildren(...m.filter((o) => o._box).map((o) => { const d = h('i'); Object.assign(d.style, pct(o._box)); return d; }));
    } else { mBox.hidden = true; mItems.replaceChildren(); }
    if (drag?.mode === 'marquee' && drag.moved) Object.assign(marq.style, pct(rectOf(drag.p, drag.q)), { display: '' }); else marq.style.display = 'none';
    if (e?._box && !editing) {
      Object.assign(selBox.style, pct(e._box)); selBox.hidden = false;
      selBox.classList.toggle('locked', Boolean(e.locked));
      const rs = rsOf(e);
      selBox.querySelectorAll('.at-hd').forEach((d) => {
        const hd = d.dataset.h, corner = hd.length === 2;
        d.hidden = e.locked || (corner ? !rs.corners : (hd === 'e' || hd === 'w') ? !rs.sides || rs.sides === 'y' : rs.sides !== 'xy' && rs.sides !== 'y');
      });
    } else selBox.hidden = true;
    const ab = mb || e?._box;
    if (ab && !editing && !drag) {
      const b = ab, below = b.y < 190;
      actBar.hidden = false; actBar.classList.toggle('below', below);
      Object.assign(actBar.style, { left: `${(b.x + b.w / 2) / W * 100}%`, top: `${(below ? b.y + b.h : b.y) / H * 100}%` });
    } else actBar.hidden = true;
    const hb = hv && (hv.g ? unionBox(groupMates(hv)) : hv._box);
    if (hb && hover !== sel && !(m && m.includes(hv)) && !drag) { Object.assign(hoverBox.style, pct(hb)); hoverBox.hidden = false; } else hoverBox.hidden = true;
    if (cutting) placeBusy();
  }

  // ----- Vidéo : aperçu animé, durée, animation automatique -----
  let playT = null, playing = false, playFrom = 0, playRaf = 0;
  const fmtT = (v) => `${v.toFixed(1).replace('.', ',')} s`;
  function syncTime() {
    const d = story.video.dur || 10, t = playT ?? 0;
    timeRange.max = d; timeRange.value = t; timeRange.style.setProperty('--p', `${t / d * 100}%`);
    timeLbl.textContent = `${fmtT(t)} / ${d} s`;
    playBtn.replaceChildren(ICON(playing ? 'pause' : 'play')); playBtn.title = playing ? 'Pause (barre d\'espace)' : 'Lire l\'animation (barre d\'espace)';
  }
  function syncVideo() {
    const on = vOn();
    vidBar.hidden = !on; footBar.classList.toggle('vid', on);
    document.querySelectorAll('[data-vtog]').forEach((b) => b.classList.toggle('on', on));
    durSel.value = String(story.video.dur || 10);
    if (!on) stopPreview();
    syncTime();
  }
  function tickPreview(now) {
    if (!playing) return;
    const d = story.video.dur || 10;
    playT = Math.min(d, (now - playFrom) / 1000);
    if (playT >= d) playing = false;
    paint(); syncTime();
    if (playing) playRaf = requestAnimationFrame(tickPreview);
  }
  function playPreview(from) {
    if (editing) finishEdit(true);
    if (!vOn()) setVideo(true);
    const d = story.video.dur || 10;
    let t0 = from ?? playT ?? 0; if (t0 >= d - 0.05) t0 = 0;
    playing = true; playFrom = performance.now() - t0 * 1000; playT = t0;
    cancelAnimationFrame(playRaf); playRaf = requestAnimationFrame(tickPreview); syncTime();
  }
  function pausePreview() { playing = false; cancelAnimationFrame(playRaf); syncTime(); }
  function stopPreview() { const was = playT != null; playing = false; cancelAnimationFrame(playRaf); playT = null; if (was) { redraw(); syncTime(); } }
  // Animation automatique : les éléments apparaissent l'un après l'autre (le fond reste en place)
  function autoAnimate() {
    let i = 0;
    story.els.forEach((e) => {
      const b = e._box || measure(e), bg = e.locked || ['fx', 'ticker', 'shade'].includes(e.t) || (b && b.w >= W - 2 && b.h >= H - 2) || (e.t === 'rect' && b && b.w >= W - 2);
      if (bg || (e.in && e.in !== 'none')) return;
      e.in = e.t === 'text' ? (e.style === 'title' || e.style === 'heavy' || e.style === 'heavyline' ? 'up' : 'fade')
        : ['star', 'icon', 'badge', 'stamp', 'button', 'pill', 'price', 'circle', 'counter'].includes(e.t) ? 'pop'
          : e.t === 'image' || e.t === 'starphoto' || e.t === 'polaroid' ? 'zoom' : e.t === 'line' ? 'wipe' : 'fade';
      e.at = +Math.min((story.video.dur || 10) * 0.45, 0.2 + i * 0.25).toFixed(2); i++;
    });
  }
  function setVideo(on) {
    story.video.on = on;
    if (on && !story.els.some(isAnimated)) autoAnimate();
    commit(); syncVideo(); renderCtx();
    if (on) playPreview(0);
  }
  // Clic sur la story pendant l'aperçu : on revient à la page fixe pour la modifier
  wrapEl.addEventListener('pointerdown', () => { if (playT != null) stopPreview(); }, true);
  document.addEventListener('keydown', (ev) => {
    if (ev.code !== 'Space' || !vOn() || editing || ev.metaKey || ev.ctrlKey) return;
    if (ev.target.closest?.('input, textarea, select, [contenteditable]')) return;
    ev.preventDefault(); playing ? pausePreview() : playPreview();
  });

  // ----- Zoom -----
  const fitK = () => { const r = stage.getBoundingClientRect(), ph = PHONE.matches; return Math.max(0.1, Math.min((r.width - (ph ? 24 : 96)) / W, (r.height - (ph ? 84 : 176)) / H)); };
  const k = () => (zoom === 'fit' ? fitK() : zoom);
  function setZoom(z) {
    zoom = z === 'fit' ? 'fit' : Math.min(2, Math.max(0.15, z));
    const kk = k();
    wrapEl.style.width = `${Math.round(W * kk)}px`; wrapEl.style.height = `${Math.round(H * kk)}px`;
    zoomLbl.textContent = `${Math.round(kk * 100)} %`; zoomRange.value = Math.round(kk * 100);
    stage.classList.toggle('fit', zoom === 'fit');
    if (editing) finishEdit(true);
  }
  new ResizeObserver(() => { if (zoom === 'fit') setZoom('fit'); }).observe(stage);

  // ----- Historique et enregistrement -----
  const snap = () => JSON.stringify({ tpl: story.tpl, els: clone(story.els), video: { ...story.video } });
  let hist = [snap()], hpos = 0, commitT;
  function markDirty() { dirty = true; setState('Modifications non enregistrées'); clearTimeout(saveT); saveT = setTimeout(save, 1500); }
  function commit() {
    clearTimeout(commitT);
    const s = snap(); if (s === hist[hpos]) return;
    edited = true;
    hist = hist.slice(0, hpos + 1); hist.push(s); if (hist.length > 120) hist.shift(); hpos = hist.length - 1;
    markDirty(); syncHist();
  }
  const commitSoon = () => { clearTimeout(commitT); commitT = setTimeout(commit, 500); };
  function live() { redraw(); markDirty(); commitSoon(); }
  function restore(i) {
    hpos = i; const d = JSON.parse(hist[hpos]); story.tpl = d.tpl; story.els = d.els; story.video = d.video || { on: false, dur: 10 }; stopPreview(); syncVideo();
    if (sel >= story.els.length) sel = -1; hover = -1; msel = [];
    markDirty(); syncHist(); refresh();
  }
  const undo = () => { if (editing) finishEdit(true); commit(); if (hpos > 0) restore(hpos - 1); };
  const redo = () => { if (hpos < hist.length - 1) restore(hpos + 1); };
  const setState = (t, cls = '') => { stateEl.textContent = t; stateEl.className = `at-state ${cls}`; };
  let saveT;
  async function save() {
    clearTimeout(saveT);
    if (saving) { saveT = setTimeout(save, 500); return; }
    saving = true; setState('Enregistrement…');
    try {
      const r = await fetch(`/admin/atelier/${id}/save`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: titleIn.value, data: { v: 2, fmt: FMT, tpl: story.tpl, touched: edited, pristine: !edited || undefined, video: { on: vOn(), dur: story.video.dur || 10 }, els: clone(story.els) } }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Erreur ${r.status}`);
      dirty = false; setState('Enregistré', 'ok');
    } catch (err) { setState(`Pas enregistré : ${err.message}`, 'err'); }
    saving = false;
  }
  titleIn.addEventListener('input', () => { edited = true; markDirty(); });
  document.querySelector('[data-at-undo]').addEventListener('click', undo);
  document.querySelector('[data-at-redo]').addEventListener('click', redo);
  const undoBtn = document.querySelector('[data-at-undo]'), redoBtn = document.querySelector('[data-at-redo]');
  const syncHist = () => { undoBtn.disabled = hpos <= 0; redoBtn.disabled = hpos >= hist.length - 1; };
  window.addEventListener('beforeunload', (ev) => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } });

  // Téléchargement : image nette (PNG) ou vidéo animée (MP4), sans cadre de sélection
  const dlBtn = document.querySelector('[data-at-download]');
  async function giveFile(b, ext, type) {
    // Sur téléphone : feuille de partage (« Enregistrer » va dans Photos)
    const file = new File([b], `${slug(titleIn.value)}.${ext}`, { type });
    if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    const a = h('a', { href: URL.createObjectURL(b), download: file.name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  async function downloadPng() {
    if (editing) finishEdit(true);
    await fontReady; await assetsReady(story);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    render(c.getContext('2d'), { els: story.els.map((e) => ({ ...e })) }, { t: restT(story) });
    redraw();
    c.toBlob((b) => giveFile(b, 'png', 'image/png'), 'image/png');
  }
  let exporting = null;
  async function downloadVideo() {
    if (editing) finishEdit(true);
    if (exporting) return;
    stopPreview();
    const ctrl = new AbortController();
    const bar = h('i'), pctEl = h('b', {}, '0 %');
    const box = h('div', { class: 'at-export', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'at-exbox' },
      h('p', { class: 'at-ext' }, ICON('video'), h('span', {}, 'Création de la vidéo')), pctEl,
      h('div', { class: 'at-exbar' }, bar),
      h('small', {}, `${story.video.dur || 10} secondes · MP4 · 1080 × ${H} · sans son (ajoute ta musique dans Instagram)`),
      h('button', { type: 'button', class: 'at-exno', onclick: () => ctrl.abort() }, 'Annuler')));
    document.body.append(box); exporting = ctrl;
    try {
      const blob = await makeVideo({ els: story.els, video: story.video }, { signal: ctrl.signal, onProgress: (p) => { bar.style.width = `${Math.round(p * 100)}%`; pctEl.textContent = `${Math.round(p * 100)} %`; } });
      box.remove(); await giveFile(blob, 'mp4', 'video/mp4');
    } catch (err) {
      box.remove();
      if (err?.name !== 'AbortError') alert(`La vidéo n'a pas pu être créée : ${err?.message || err}`);
    } finally { exporting = null; redraw(); }
  }
  dlBtn.addEventListener('click', () => {
    if (!vOn()) { downloadPng(); return; }
    pop(dlBtn, (p) => {
      p.classList.add('at-dlpop');
      p.append(h('b', { class: 'at-pt' }, 'Télécharger'),
        h('button', { type: 'button', class: 'at-dlo', onclick: () => { closePop(); downloadVideo(); } }, ICON('video'), h('span', {}, h('b', {}, 'Vidéo MP4'), h('small', {}, `${story.video.dur || 10} s · pour la story Instagram`))),
        h('button', { type: 'button', class: 'at-dlo', onclick: () => { closePop(); downloadPng(); } }, ICON('image'), h('span', {}, h('b', {}, 'Image PNG'), h('small', {}, 'La dernière image de la vidéo'))),
        canMakeVideo() ? null : h('p', { class: 'hint' }, 'Ce navigateur ne sait pas créer de vidéo : utilise Safari ou Chrome à jour.'));
    });
  });

  // ----- Sélection -----
  function select(i) {
    if (editing) finishEdit(true);
    const hadMulti = msel.length > 0; msel = [];
    if (i === sel && !hadMulti) return;
    sel = i;
    if (panel && (sel < 0 || panel === 'edit' && !hasEdit(cur()))) panel = null, renderDrawer(); else renderProps();
    renderCtx(); redraw();
  }
  function setMulti(list) {
    list = [...new Set(list)].filter((e) => story.els.includes(e));
    if (list.length < 2) { select(list.length ? story.els.indexOf(list[0]) : -1); return; }
    if (editing) finishEdit(true);
    sel = -1; msel = list;
    if (panel) { panel = null; renderDrawer(); } else if (tab === 'layers') renderDrawer();
    renderCtx(); redraw();
  }
  function refresh() { renderCtx(); redraw(); if (panel || tab === 'layers' || (tab === 'prod' && prodView)) renderDrawer(); }
  const cur = () => story.els[sel];

  // ----- Ajouter des éléments -----
  function addItem(item, at) {
    const made = [].concat(item.make());
    if (!item.page) {
      const e = made[0];
      e.x = 0; e.y = 0; const b = measure(e);
      if (at) { e.x = Math.round(at[0] - b.w / 2 - b.x); e.y = Math.round(at[1] - b.h / 2 - b.y); }
      else {
        const left = b.w >= W ? (W - b.w) / 2 : LEFT_TYPES.has(e.t) || b.w >= W - 2 * M ? M : (W - b.w) / 2;
        e.x = Math.round(left - b.x);
        const y = freeSpot({ x: left, w: b.w, h: b.h });
        if (y != null) e.y = Math.round(y - b.y);
        else {
          e.y = Math.round(H / 2 - b.h / 2);
          while (story.els.some((o) => o.x === e.x && o.y === e.y)) e.y += 40;
        }
      }
    }
    if (made.some((e) => e.t === 'image' && e.src)) made.forEach((e) => e.t === 'image' && autoInvert(e));
    if (item.back) { story.els.unshift(...made); sel = made.length - 1; } else { story.els.push(...made); sel = story.els.length - 1; }
    story.touched = true;
    if (made.some(isAnimated) && !vOn()) { story.video.on = true; syncVideo(); }
    commit(); refresh(); phoneDone();
    if (made.some(isAnimated)) playPreview(0);
  }
  // Première place libre de la page (de haut en bas, entre les marges), sans chevaucher un autre élément
  function freeSpot(r) {
    render(x, story);
    const obst = story.els.filter((o) => o._box && !o.hidden && !(o.t === 'star' && o.w > 500) && o.t !== 'ring' && !(o._box.w >= W - 1 && o._box.h >= H / 2 - 1) && o.t !== 'shade').map((o) => o._box);
    const G = 40;
    for (let y = TOP(); y + r.h <= BOT(); y += 4) {
      if (!obst.some((o) => r.x < o.x + o.w && r.x + r.w > o.x && y < o.y + o.h + G && y + r.h + G > o.y)) return y;
    }
    return null;
  }
  function autoInvert(e) {
    const src = mediaSrc(e.src);
    if (!src) return;
    let n = 0;
    const go = () => { const w = isWhiteBg(src); if (w == null) { if (n++ < 60) setTimeout(go, 150); return; } if (e.invert !== w) { e.invert = w; redraw(); renderProps(); markDirty(); hist[hpos] = snap(); } };
    go();
  }
  function remove() { if (multi()) { removeMany(); return; } if (sel < 0) return; story.els.splice(sel, 1); sel = -1; commit(); refresh(); }
  function removeMany() { const m = multi(); if (!m) return; story.els = story.els.filter((e) => !m.includes(e)); msel = []; sel = -1; commit(); refresh(); }
  const newGroupId = () => `g${Math.random().toString(36).slice(2, 9)}`;
  function groupToggle() {
    const m = multi(); if (!m) return;
    if (isGroup(m)) m.forEach((e) => { delete e.g; });
    else { const g = newGroupId(); m.forEach((e) => { e.g = g; }); }
    commit(); renderCtx(); redraw(); if (tab === 'layers') renderDrawer();
  }
  // Copie d'une liste d'éléments : les groupes copiés restent groupés entre eux (nouvel identifiant)
  function cloneMany(list, dx = 40) {
    const ids = new Map();
    return list.map((e) => {
      const c = clone(e); delete c.role; c.locked = false; c.x += dx; c.y += dx;
      if (c.g) { if (!ids.has(c.g)) ids.set(c.g, newGroupId()); c.g = ids.get(c.g); }
      return c;
    });
  }
  function duplicateMany() {
    const m = multi(); if (!m) return;
    const ordered = story.els.filter((e) => m.includes(e)), copies = cloneMany(ordered);
    story.els.push(...copies); setMulti(copies); commit(); refresh();
  }
  function moveMany(dx, dy) { const m = multi(); if (!m) return; m.forEach((e) => { if (!e.locked) { e.x += dx; e.y += dy; } }); redraw(); markDirty(); commitSoon(); }
  // Aligner plusieurs éléments entre eux (sur leur cadre commun)
  function alignMany(where) {
    const m = multi(); const u = m && unionBox(m); if (!u) return;
    m.forEach((e) => {
      const b = e._box; if (!b || e.locked) return;
      if (where === 'left') e.x += u.x - b.x; else if (where === 'right') e.x += u.x + u.w - (b.x + b.w); else if (where === 'hcenter') e.x += u.x + u.w / 2 - (b.x + b.w / 2);
      else if (where === 'top') e.y += u.y - b.y; else if (where === 'bottom') e.y += u.y + u.h - (b.y + b.h); else if (where === 'vcenter') e.y += u.y + u.h / 2 - (b.y + b.h / 2);
      e.x = Math.round(e.x); e.y = Math.round(e.y);
    });
    commit(); refresh();
  }
  function duplicate() {
    const e = cur(); if (!e) return;
    const c = clone(e); delete c.role; delete c.g; c.x += 40; c.y += 40; c.locked = false;
    story.els.splice(sel + 1, 0, c); sel += 1; commit(); refresh();
  }
  function order(by) {
    const j = by === 'top' ? story.els.length - 1 : by === 'bottom' ? 0 : sel + by;
    if (sel < 0 || j < 0 || j >= story.els.length || j === sel) return;
    const [e] = story.els.splice(sel, 1); story.els.splice(j, 0, e); sel = j; commit(); refresh();
  }
  function alignTo(where) {
    const e = cur(); if (!e?._box || e.locked) return;
    const b = e._box;
    const dx = where === 'left' ? M - b.x : where === 'right' ? W - M - (b.x + b.w) : where === 'hcenter' ? (W - b.w) / 2 - b.x : 0;
    const dy = where === 'top' ? TOP() - b.y : where === 'bottom' ? BOT() - (b.y + b.h) : where === 'vcenter' ? (H - b.h) / 2 - b.y : 0;
    e.x = Math.round(e.x + dx); e.y = Math.round(e.y + dy); commit(); refresh();
  }
  const CLIP = 'loco_at_clip';
  function copy() {
    const m = multi();
    if (m) { try { localStorage.setItem(CLIP, JSON.stringify(clone(story.els.filter((e) => m.includes(e))))); setState(`${m.length} éléments copiés`); } catch { /* rien */ } return; }
    const e = cur(); if (e) try { localStorage.setItem(CLIP, JSON.stringify(clone(e))); setState('Élément copié'); } catch { /* rien */ }
  }
  function paste() {
    let e; try { e = JSON.parse(localStorage.getItem(CLIP) || 'null'); } catch { e = null; }
    if (Array.isArray(e)) {
      const list = e.filter((o) => o && DRAW[o.t]); if (!list.length) return;
      const copies = cloneMany(list);
      try { localStorage.setItem(CLIP, JSON.stringify(copies)); } catch { /* rien */ }
      story.els.push(...copies); setMulti(copies); commit(); refresh(); return;
    }
    if (!e || !DRAW[e.t]) return;
    delete e.g;
    delete e.role; e.x += 40; e.y += 40; e.locked = false;
    try { localStorage.setItem(CLIP, JSON.stringify(e)); } catch { /* rien */ }
    story.els.push(e); sel = story.els.length - 1; commit(); refresh();
  }

  // ----- Souris : déplacer, redimensionner, repères magnétiques -----
  const toStory = (ev) => { const r = canvas.getBoundingClientRect(); return [(ev.clientX - r.left) * W / r.width, (ev.clientY - r.top) * H / r.height]; };
  const inBox = (b, [px, py]) => b && px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h;
  const hit = (p) => { for (let i = story.els.length - 1; i >= 0; i--) { const e = story.els[i]; if (!e.locked && !e.hidden && inBox(e._box, p)) return i; } return -1; };
  // Quelles poignées pour quel élément
  const RS = {
    text: { sides: 'x', corners: 'ratio' }, counter: { sides: 'x', corners: 'ratio' }, fx: { sides: 'xy', corners: 'free' }, image: { sides: 'xy', corners: 'ratio' }, star: { corners: 'ratio' }, ring: { corners: 'ratio' },
    circle: { corners: 'ratio' }, pill: { corners: 'ratio' }, price: { sides: 'x', corners: 'ratio' }, arrow: { corners: 'ratio' },
    rows: { sides: 'x' }, partner: { sides: 'x' }, line: { sides: 'x' },
    button: { sides: 'xy' }, logos: { sides: 'xy' }, lockup: { sides: 'xy' }, box: { sides: 'xy', corners: 'free' },
    rect: { sides: 'xy', corners: 'free' }, shade: { sides: 'xy', corners: 'free' }, ticker: { sides: 'xy', corners: 'free' },
    starphoto: { corners: 'ratio' }, badge: { corners: 'ratio' }, advent: { corners: 'ratio' }, stamp: { corners: 'ratio' }, icon: { corners: 'ratio' }, polaroid: { corners: 'ratio' },
    steps: { sides: 'x' }, tape: {}, tag: {},
  };
  const rsOf = (e) => (e.rot ? (RS[e.t]?.corners === 'ratio' ? { corners: 'ratio' } : {}) : e.t === 'line' && e.v ? { sides: 'y' } : RS[e.t] || {});
  function snapLines(skip = []) {
    const xs = [M, W / 2, W - M], ys = [TOP(), H / 2, BOT()];
    story.els.forEach((o, j) => { if (j === sel || skip.includes(o) || !o._box || o.hidden) return; const b = o._box; xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h); });
    return { xs, ys };
  }
  function snapOne(vals, lines, T) {
    let best = null;
    vals.forEach((v) => lines.forEach((g) => { const d = g - v; if (Math.abs(d) < T && (!best || Math.abs(d) < Math.abs(best[0]))) best = [d, g]; }));
    return best;
  }
  let lastTap = { t: 0, i: -2 };
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const p = toStory(ev);
    let i = hit(p);
    const s = cur();
    if (s && !s.locked && inBox(s._box, p)) i = sel;
    if (PHONE.matches && !root.classList.contains('nodrawer') && !panel) setDrawer(false);
    // Toucher deux fois un élément (téléphone, tablette) = écrire dedans, comme le double-clic
    if (ev.pointerType !== 'mouse') {
      const now = Date.now(), twice = i >= 0 && lastTap.i === i && now - lastTap.t < 380;
      lastTap = { t: twice ? 0 : now, i };
      if (twice) { select(i); startEdit(story.els[i], p); ev.preventDefault(); return; }
    }
    const m = multi();
    // Maj + clic : ajouter ou retirer un élément de la sélection
    if (ev.shiftKey && i >= 0) {
      const base = m ? m.slice() : sel >= 0 ? groupMates(cur()) : [], add = groupMates(story.els[i]);
      setMulti(add.every((o) => base.includes(o)) ? base.filter((o) => !add.includes(o)) : base.concat(add));
      ev.preventDefault(); return;
    }
    // Dans le cadre de plusieurs éléments choisis : on les déplace ensemble
    if (m && inBox(unionBox(m), p)) { startGroupDrag(m, p); ev.preventDefault(); return; }
    // Clic dans le vide : rectangle de sélection (à la souris)
    if (i < 0) { select(-1); if (ev.pointerType !== 'touch') { drag = { mode: 'marquee', p, q: p, moved: false }; ev.preventDefault(); } return; }
    const e = story.els[i];
    // Un élément d'un groupe : tout le groupe est choisi
    if (e.g && i !== sel) {
      const mates = groupMates(e).filter((o) => !o.locked && !o.hidden);
      if (mates.length > 1) { setMulti(mates); startGroupDrag(mates, p); ev.preventDefault(); return; }
    }
    select(i);
    if (e.locked) return;
    drag = { mode: 'move', p, start: clone(e), box: { ...e._box }, moved: false, lines: snapLines() };
    ev.preventDefault();
  });
  function startGroupDrag(list, p) {
    const items = list.filter((o) => !o.locked);
    drag = { mode: 'gmove', p, items: items.map((o) => [o, o.x, o.y]), box: { ...unionBox(list) }, moved: false, lines: snapLines(list) };
  }
  const rectOf = (a, b) => ({ x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]), h: Math.abs(a[1] - b[1]) });
  selBox.addEventListener('pointerdown', (ev) => {
    const hd = ev.target.closest('.at-hd'); if (!hd) return;
    const e = cur(); if (!e || e.locked) return;
    ev.preventDefault(); ev.stopPropagation();
    drag = { mode: 'resize', h: hd.dataset.h, p: toStory(ev), start: clone(e), box: { ...(e._raw || e._box) }, moved: false, lines: snapLines() };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!drag) {
      if (ev.target !== canvas) { if (hover !== -1) { hover = -1; placeOverlay(); } return; }
      const i = hit(toStory(ev));
      canvas.style.cursor = i >= 0 ? 'move' : 'default';
      if (i !== hover) { hover = i; placeOverlay(); }
      return;
    }
    if (drag.mode === 'marquee') {
      drag.q = toStory(ev);
      if (!drag.moved && Math.hypot(drag.q[0] - drag.p[0], drag.q[1] - drag.p[1]) < 4 / k()) return;
      drag.moved = true; hover = -1; placeOverlay(); return;
    }
    if (drag.mode === 'gmove') {
      const [px, py] = toStory(ev);
      let dx = px - drag.p[0], dy = py - drag.p[1];
      if (!drag.moved && Math.hypot(dx, dy) < 3 / k()) return;
      drag.moved = true; hover = -1; guides = [];
      const T = 8 / k(), b = drag.box;
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (!ev.metaKey && !ev.ctrlKey) {
        const gx = snapOne([b.x + dx, b.x + b.w / 2 + dx, b.x + b.w + dx], drag.lines.xs, T);
        const gy = snapOne([b.y + dy, b.y + b.h / 2 + dy, b.y + b.h + dy], drag.lines.ys, T);
        if (gx) { dx += gx[0]; guides.push(['v', gx[1]]); }
        if (gy) { dy += gy[0]; guides.push(['h', gy[1]]); }
      }
      drag.items.forEach(([o, x0, y0]) => { o.x = Math.round(x0 + dx); o.y = Math.round(y0 + dy); });
      redraw(); return;
    }
    const e = cur(); if (!e) { drag = null; return; }
    const [px, py] = toStory(ev);
    let dx = px - drag.p[0], dy = py - drag.p[1];
    if (!drag.moved && Math.hypot(dx, dy) < 3 / k()) return;
    drag.moved = true; hover = -1;
    const T = 8 / k(), b = drag.box, s = drag.start;
    guides = [];
    if (drag.mode === 'move') {
      if (ev.shiftKey) { if (Math.abs(dx) > Math.abs(dy)) dy = 0; else dx = 0; }
      if (!ev.metaKey && !ev.ctrlKey) {
        const gx = snapOne([b.x + dx, b.x + b.w / 2 + dx, b.x + b.w + dx], drag.lines.xs, T);
        const gy = snapOne([b.y + dy, b.y + b.h / 2 + dy, b.y + b.h + dy], drag.lines.ys, T);
        if (gx) { dx += gx[0]; guides.push(['v', gx[1]]); }
        if (gy) { dy += gy[0]; guides.push(['h', gy[1]]); }
      }
      e.x = Math.round(s.x + dx); e.y = Math.round(s.y + dy);
    } else resizeTo(e, s, b, drag.h, dx, dy, T);
    redraw();
  });
  function resizeTo(e, s, b, hd, dx, dy, T) {
    const rs = rsOf(e), sx = hd.includes('w') ? -1 : hd.includes('e') ? 1 : 0, sy = hd.includes('n') ? -1 : hd.includes('s') ? 1 : 0;
    const corner = sx && sy;
    let nb = { ...b }, f = 1;
    if (corner && rs.corners === 'ratio') {
      f = Math.max(0.05, ((b.w + sx * dx) / b.w + (b.h + sy * dy) / b.h) / 2);
      nb.w = b.w * f; nb.h = b.h * f;
    } else {
      if (sx) {
        let edge = sx > 0 ? b.x + b.w + dx : b.x + dx;
        const g = snapOne([edge], drag.lines.xs, T); if (g) { edge += g[0]; guides.push(['v', g[1]]); }
        nb.w = Math.max(40, sx > 0 ? edge - b.x : b.x + b.w - edge);
      }
      if (sy) nb.h = Math.max(30, b.h + sy * dy);
      f = nb.w / b.w;
    }
    nb.x = sx < 0 ? b.x + b.w - nb.w : b.x;
    nb.y = sy < 0 ? b.y + b.h - nb.h : b.y;
    const ox = nb.x - b.x, oy = nb.y - b.y;
    switch (e.t) {
      case 'text': case 'counter': if (corner) { e.scale = +(((s.scale || 1) * f).toFixed(3)); e.w = Math.round(s.w * f); } else e.w = Math.round(nb.w); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'line': if (e.v) { e.h = Math.round(nb.h); e.y = Math.round(s.y + oy); } else { e.w = Math.round(nb.w); e.x = Math.round(s.x + ox); } break;
      case 'starphoto': case 'badge': case 'advent': case 'stamp': case 'icon': case 'polaroid': e.w = Math.round(s.w * f); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'image': case 'box': case 'rect': case 'shade': case 'ticker': Object.assign(e, { x: Math.round(nb.x), y: Math.round(nb.y), w: Math.round(nb.w), h: Math.round(nb.h) }); break;
      case 'star': case 'circle': e.w = Math.round(s.w * f); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'arrow': e.w = Math.max(60, Math.round(s.w * f)); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'ring': e.r = Math.round(s.r * f); e.s = Math.round(s.s * f); e.x = Math.round(nb.x + nb.w / 2); e.y = Math.round(nb.y + nb.h / 2); break;
      case 'pill': e.scale = +(((s.scale || 1) * f).toFixed(3)); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'price': if (corner) { e.scale = +(((s.scale || 1) * f).toFixed(3)); e.w = Math.round(s.w * f); } else e.w = Math.round(nb.w); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'button': case 'logos': case 'lockup': e.w = Math.round(nb.w); e.h = Math.round(nb.h); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      default: e.w = Math.round(nb.w); e.x = Math.round(s.x + ox);
    }
  }
  window.addEventListener('pointerup', () => {
    if (!drag) return;
    if (drag.mode === 'marquee') {
      const d = drag; drag = null;
      if (d.moved) {
        const r = rectOf(d.p, d.q);
        // Les éléments entièrement dans le rectangle (un groupe entier dès qu'un de ses éléments y est)
        const inside = story.els.filter((o) => !o.locked && !o.hidden && o._box && o._box.x >= r.x && o._box.y >= r.y && o._box.x + o._box.w <= r.x + r.w && o._box.y + o._box.h <= r.y + r.h);
        setMulti(inside.flatMap((o) => groupMates(o)).filter((o) => !o.locked && !o.hidden));
      }
      redraw(); return;
    }
    const moved = drag.moved; drag = null; guides = [];
    if (moved) { commit(); renderProps(); }
    redraw();
  });
  stage.addEventListener('pointerdown', (ev) => {
    if (ev.target !== stage && ev.target !== pad) return;
    select(-1); if (PHONE.matches && !panel) setDrawer(false);
    if (ev.button === 0 && ev.pointerType === 'mouse') { const p = toStory(ev); drag = { mode: 'marquee', p, q: p, moved: false }; ev.preventDefault(); }
  });

  // ----- Écrire directement sur la story (double-clic) -----
  canvas.addEventListener('dblclick', (ev) => {
    if (editing) return;
    const p = toStory(ev), i = hit(p);
    if (i < 0) return;
    select(i); startEdit(story.els[i], p);
  });
  function startEdit(e, p) {
    if (!e?._box || e.locked) return;
    if (e.rot) { openPanel('edit'); return; }
    const b = e._box, kk = k();
    let target = e, key = 'text', multi = false, rect = b, font = 30, align = 'left', exact = false;
    if (e.t === 'text') { multi = true; exact = true; }
    else if (e.t === 'button' || e.t === 'pill') { align = 'center'; font = 32 * (e.scale || 1); }
    else if (e.t === 'price') { key = e.was && p && p[1] < b.y + 44 * (e.scale || 1) * 1.6 ? 'was' : 'now'; font = key === 'was' ? 44 * (e.scale || 1) : 100 * (e.scale || 1); }
    else if (e.t === 'partner') {
      const top = !p || p[1] < b.y + PARTNER_H / 2 + 8;
      key = top ? 'title' : 'sub'; font = top ? 30 : 22;
      rect = { x: b.x + 30, y: b.y + (top ? 50 : 104), w: b.w * 0.6, h: 56 };
    } else if (e.t === 'rows') {
      const i = Math.min(e.rows.length - 1, Math.max(0, Math.floor(((p ? p[1] : b.y) - b.y) / ROW_H)));
      const right = p && p[0] > b.x + b.w * 0.55;
      target = e.rows[i]; key = right ? 'v' : 'k'; font = right ? 40 : 26; align = right ? 'right' : 'left';
      rect = { x: right ? b.x + b.w * 0.5 : b.x + 30, y: b.y + i * ROW_H + 26, w: b.w * 0.5 - 30, h: ROW_H - 52 };
    } else { openPanel('edit'); return; }
    if (!target) return;
    const before = target[key] ?? '';
    const ta = h(multi ? 'textarea' : 'input', { class: `at-inline${exact ? ' exact' : ''}`, value: before, spellcheck: 'false' });
    const css = { left: `${rect.x * kk}px`, top: `${rect.y * kk}px`, width: `${rect.w * kk}px`, fontSize: `${font * kk}px`, textAlign: align };
    if (exact) {
      const s = st(e), size = tsize(e);
      if (s.bold) Object.assign(css, { fontFamily: `${FONTB}, ui-monospace, monospace`, fontWeight: '700' });
      if (e.tone === 'black') Object.assign(css, { color: '#000', caretColor: '#000' });
      Object.assign(css, { fontSize: `${size * kk}px`, lineHeight: String(s.lh), letterSpacing: `${s.ls * size * kk}px`, textAlign: e.align || 'left', textTransform: (e.upper ?? s.upper) ? 'uppercase' : 'none', opacity: e.tone === 'grey' ? 0.6 : e.tone === 'white' || e.tone === 'black' ? 1 : s.alpha });
      if (s.outline) Object.assign(css, { color: 'transparent', webkitTextStroke: `${Math.max(1, size * (s.bold ? 0.012 : 0.018) * kk)}px ${e.tone === 'black' ? '#000' : '#fff'}`, caretColor: e.tone === 'black' ? '#000' : '#fff' });
    } else css.height = `${rect.h * kk}px`;
    Object.assign(ta.style, css);
    overlay.append(ta);
    editing = { el: exact ? e : null, ta, target, key, before };
    const grow = () => { if (exact) { ta.style.height = '0px'; ta.style.height = `${ta.scrollHeight}px`; } };
    ta.addEventListener('input', () => { target[key] = ta.value; grow(); redraw(); markDirty(); });
    ta.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); target[key] = editing.before; finishEdit(false); }
      else if (ev.key === 'Enter' && (!multi || ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); finishEdit(true); }
      ev.stopPropagation();
    });
    ta.addEventListener('blur', () => finishEdit(true));
    grow(); ta.focus(); ta.select();
    redraw();
  }
  function finishEdit(keep) {
    if (!editing) return;
    const ed = editing; editing = null;
    ed.ta.remove();
    if (keep) commit();
    renderProps(); redraw();
  }

  // ----- Clavier -----
  document.addEventListener('keydown', (ev) => {
    if (popEl && ev.key === 'Escape') { closePop(); return; }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    const mod = ev.metaKey || ev.ctrlKey, key = ev.key.toLowerCase();
    if (mod && key === 's') { ev.preventDefault(); commit(); save(); return; }
    if (typing || editing) return;
    if (mod && key === 'z') { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); return; }
    if (mod && key === 'y') { ev.preventDefault(); redo(); return; }
    if (mod && key === 'v') { ev.preventDefault(); paste(); return; }
    if (mod && (key === '=' || key === '+')) { ev.preventDefault(); setZoom(k() * 1.25); return; }
    if (mod && key === '-') { ev.preventDefault(); setZoom(k() / 1.25); return; }
    if (mod && key === '0') { ev.preventDefault(); setZoom('fit'); return; }
    if (mod && key === 'a') { ev.preventDefault(); setMulti(story.els.filter((o) => !o.locked && !o.hidden)); return; }
    const m = multi();
    if (m) {
      if (mod && key === 'c') { ev.preventDefault(); copy(); return; }
      if (mod && key === 'x') { ev.preventDefault(); copy(); removeMany(); return; }
      if (mod && key === 'd') { ev.preventDefault(); duplicateMany(); return; }
      if (mod && key === 'g') { ev.preventDefault(); if (ev.shiftKey === isGroup(m)) groupToggle(); return; }
      if (ev.key === 'Escape') { select(-1); return; }
      if (ev.key === 'Backspace' || ev.key === 'Delete') { ev.preventDefault(); removeMany(); return; }
      const st2 = ev.shiftKey ? 20 : 2, mv2 = { ArrowLeft: [-st2, 0], ArrowRight: [st2, 0], ArrowUp: [0, -st2], ArrowDown: [0, st2] }[ev.key];
      if (mv2) { ev.preventDefault(); moveMany(...mv2); }
      return;
    }
    const e = cur(); if (!e) return;
    if (mod && key === 'c') { ev.preventDefault(); copy(); return; }
    if (mod && key === 'x') { ev.preventDefault(); copy(); remove(); return; }
    if (mod && key === 'd') { ev.preventDefault(); duplicate(); return; }
    if (ev.key === 'Escape') { select(-1); return; }
    if (e.locked) return;
    if (ev.key === 'Backspace' || ev.key === 'Delete') { ev.preventDefault(); remove(); return; }
    if (ev.key === 'Enter') { ev.preventDefault(); startEdit(e, e._box ? [e._box.x + 1, e._box.y + 1] : null); return; }
    const step = ev.shiftKey ? 20 : 2, mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[ev.key];
    if (mv) { ev.preventDefault(); e.x += mv[0]; e.y += mv[1]; redraw(); markDirty(); commitSoon(); }
  });

  // ----- Glisser un élément de la galerie sur la story -----
  stage.addEventListener('dragover', (ev) => { if (dragItem) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'copy'; } });
  stage.addEventListener('drop', (ev) => {
    if (!dragItem) return;
    ev.preventDefault();
    const p = toStory(ev), it = dragItem; dragItem = null;
    addItem(it, it.page ? null : [Math.max(0, Math.min(W, p[0])), Math.max(0, Math.min(H, p[1]))]);
  });

  // ----- Colonne de gauche : onglets + galerie -----
  const TABS = [['tpl', 'slides', 'Modèles'], ['el', 'grid', 'Éléments'], ['txt', 'text', 'Textes'], ['prod', 'products', 'Articles'], ['up', 'upload', 'Importer'], ['layers', 'layers', 'Calques']];
  function renderRail() {
    const shut = root.classList.contains('nodrawer');
    rail.replaceChildren(...TABS.map(([key, ic, label]) => h('button', { type: 'button', class: !shut && !panel && tab === key ? 'on' : '', onclick: () => {
      // Comme sur Canva : recliquer sur l'onglet ouvert replie le panneau
      if (!shut && !panel && tab === key && !(key === 'prod' && prodView)) { setDrawer(false); return; }
      if (!panel && tab === key && key === 'prod' && prodView) prodView = null;
      tab = key; panel = null; query = ''; seeAll = null; root.classList.remove('nodrawer'); renderDrawer(); renderCtx();
    } }, h('span', { class: 'at-ri' }, ICON(ic)), h('span', {}, label))));
  }
  const tileCanvases = [];
  let tileT;
  assetHooks.add(() => { clearTimeout(tileT); tileT = setTimeout(() => tileCanvases.forEach(([c, it]) => c.isConnected && (it.raw ? it.raw() : drawTile(c, it))), 80); });
  // sq = rangée de petits carrés ; sinon chaque case est en 4:3 (un pictogramme y est dessiné centré, sans être étiré)
  function tile(item, sq = item.small) {
    const c = h('canvas', { width: sq ? 240 : 320, height: 240 });
    const b = h('button', { type: 'button', class: 'at-tile', draggable: 'true', title: `${item.n} · clique ou glisse sur la story`, tabindex: '-1', onmousedown: (ev) => ev.preventDefault(), onclick: () => addItem(item) }, h('span', { class: 'at-tbox' }, c), h('span', { class: 'at-tn' }, item.n));
    b.addEventListener('dragstart', (ev) => { dragItem = item; ev.dataTransfer.setData('text/plain', item.n); ev.dataTransfer.effectAllowed = 'copy'; });
    b.addEventListener('dragend', () => { dragItem = null; });
    tileCanvases.push([c, item]); drawTile(c, item);
    return b;
  }
  const drawerHead = (t, sub) => h('div', { class: 'at-dh' }, h('b', {}, t), sub ? h('small', {}, sub) : null);
  const tiles = (list) => { const sq = list.every((it) => it.small); return h('div', { class: `at-tiles${sq ? ' small' : ''}` }, list.map((it) => tile(it, sq))); };
  function gallery(groups, refill) {
    const q = query.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const norm = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (q) {
      const list = groups.flatMap(([g, items]) => items.filter((it) => norm(`${it.n} ${g}`).includes(q)));
      return list.length ? [h('p', { class: 'at-g' }, `${list.length} résultat${list.length > 1 ? 's' : ''}`), tiles(list)] : [h('p', { class: 'at-empty' }, 'Aucun élément ne correspond.')];
    }
    const open = groups.find(([g]) => g === seeAll);
    if (open) {
      return [h('button', { type: 'button', class: 'at-backlink', onclick: () => { seeAll = null; refill(); } }, ICON('back'), open[0]), tiles(open[1])];
    }
    return groups.map(([g, items]) => {
      const sq = items.every((it) => it.small);
      const strip = h('div', { class: `at-strip${sq ? ' small' : ''}` }, items.slice(0, 12).map((it) => tile(it, sq)));
      const more = items.length > (items.every((it) => it.small) ? 4 : 2);
      return h('section', { class: 'at-cat' },
        h('div', { class: 'at-cath' }, h('b', {}, g), more ? h('button', { type: 'button', onclick: () => { seeAll = g; refill(); drawer.scrollTop = 0; } }, 'Tout voir') : null),
        strip);
    });
  }
  function searchBox(ph, onInput) {
    const inp = h('input', { type: 'search', class: 'at-search', placeholder: ph, value: query });
    inp.addEventListener('input', () => { query = inp.value; onInput(); });
    return h('label', { class: 'at-sbox' }, ICON('search'), inp);
  }
  // Boutons « Ajouter un titre » de l'onglet Textes, écrits dans la police de la story
  const quickText = (style, label, cls) => h('button', { type: 'button', class: `at-qt ${cls}`, onmousedown: (ev) => ev.preventDefault(), draggable: 'true',
    ondragstart: (ev) => { dragItem = { n: label, make: () => ({ t: 'text', style, text: STYLES[style].sample, w: W - 2 * M }) }; ev.dataTransfer.setData('text/plain', label); },
    onclick: () => addItem({ make: () => ({ t: 'text', style, text: STYLES[style].sample, w: W - 2 * M }) }) }, label);
  function renderDrawer() {
    tileCanvases.length = 0;
    drawer.replaceChildren();
    renderRail();
    if (panel === 'edit' && cur()) return editPanel(cur());
    if (panel === 'pos' && cur()) return posPanel(cur());
    panel = null;
    if (tab === 'tpl') {
      drawer.append(drawerHead('Modèles', 'Les mises en page validées. Tout reste modifiable.'));
      const fits = Object.entries(TEMPLATES).filter(([, T]) => T.formats.includes(FMT));
      if (FMT !== 'story' && fits.length < 2) drawer.append(h('p', { class: 'hint' }, `Pas encore de modèle pour ce format : compose ta ${FORMATS[FMT].short.toLowerCase()} avec les onglets Éléments, Textes et Articles.`));
      TPL_GROUPS.forEach((g) => { const list = fits.filter(([, T]) => (g === 'Vidéos' ? T.video : T.group === g)); if (list.length) drawer.append(h('p', { class: 'at-g' }, g), h('div', { class: 'at-tpl-grid' }, list.map(([key, T]) => {
        const th = Math.round(270 * H / W), c = h('canvas', { width: 270, height: th });
        const tc = c.getContext('2d'); tc.setTransform(270 / W, 0, 0, th / H, 0, 0);
        const doDraw = () => render(tc, { els: T.build(T.defaults) }, { t: T.video ? T.video.dur - 0.01 : undefined });
        doDraw(); tileCanvases.push([c, { make: () => [], page: true, raw: doDraw }]);
        if (T.video && matchMedia('(hover: hover) and (pointer: fine)').matches) {
          const sd = { els: T.build(T.defaults) }; let raf = 0, t0 = 0, timer = 0;
          const frame = (now) => { const tt = ((now - t0) / 1000) % (T.video.dur + 0.8); render(tc, sd, { t: Math.min(tt, T.video.dur - 0.01) }); raf = requestAnimationFrame(frame); };
          c.addEventListener('mouseenter', () => { timer = setTimeout(() => { if (!raf) { t0 = performance.now(); raf = requestAnimationFrame(frame); } }, 150); });
          c.addEventListener('mouseleave', () => { clearTimeout(timer); cancelAnimationFrame(raf); raf = 0; doDraw(); });
        }
        return h('button', { type: 'button', class: `at-tplb${story.tpl === key ? ' on' : ''}`, onclick: () => {
          if (story.els.length && !confirm(`Remplacer la page par le modèle « ${T.name} » ? (⌘Z pour revenir en arrière)`)) return;
          story.tpl = key; story.els = T.build(T.defaults); sel = -1; story.touched = true;
          if (T.video) story.video = { on: true, dur: T.video.dur }; else if (story.video) story.video.on = false;
          syncVideo();
          story.els.forEach((e) => e.src && (e.t === 'image' || e.t === 'polaroid') && autoInvert(e));
          if (autoTitle()) titleIn.value = T.name;
          commit(); refresh(); renderDrawer(); phoneDone();
        } }, h('span', { class: 'at-tbox' }, c), h('b', {}, T.name));
      }))); });
    }
    if (tab === 'el') {
      const box = h('div', {});
      const fill = () => { tileCanvases.length = 0; box.replaceChildren(...gallery(GALLERY.el, fill)); };
      drawer.append(h('div', { class: 'at-dtop' }, searchBox('Rechercher un élément', fill)), box); fill();
    }
    if (tab === 'txt') {
      drawer.append(h('div', { class: 'at-dtop' }, h('button', { type: 'button', class: 'at-addtext', onclick: () => addItem({ make: () => ({ t: 'text', style: 'body', text: 'Your text.', w: W - 2 * M }) }) }, ICON('text'), 'Ajouter une zone de texte')),
        h('p', { class: 'at-g' }, 'Styles par défaut'),
        h('div', { class: 'at-qts' }, quickText('title', 'Ajouter un titre', 'q-title'), quickText('label', 'AJOUTER UN PETIT TITRE', 'q-label'), quickText('body', 'Ajouter du texte', 'q-body')),
        h('p', { class: 'at-g' }, 'Styles'),
        h('div', { class: 'at-tiles' }, Object.entries(STYLES).map(([kk, v]) => tile({ n: v.name, make: () => ({ t: 'text', style: kk, text: v.sample, w: ['outline', 'big', 'heavy', 'heavyline'].includes(kk) ? 900 : W - 2 * M }) }))),
        h('p', { class: 'at-g' }, 'Ensembles'), tiles(GALLERY.txt[0][1]));
    }
    if (tab === 'prod') productsDrawer();
    if (tab === 'up') uploadsDrawer();
    if (tab === 'layers') drawer.append(h('div', { class: 'at-dtop' }, drawerHead('Calques', 'En haut de la liste = devant. Glisse une ligne pour changer l\'ordre.')), layersList());
  }
  // Panneaux qui s'ouvrent dans la colonne de gauche pour l'élément choisi
  function openPanel(name) { panel = panel === name ? null : name; if (panel) root.classList.remove('nodrawer'); else phoneDone(); renderDrawer(); renderCtx(); }
  const panelHead = (title) => h('div', { class: 'at-ph' },
    h('b', {}, title),
    h('button', { type: 'button', class: 'at-ib dark', title: 'Fermer', onclick: () => { panel = null; renderDrawer(); renderCtx(); phoneDone(); } }, ICON('x')));
  const hasEdit = (e) => e && ['counter', 'rows', 'partner', 'logos', 'lockup', 'image', 'price', 'button', 'pill', 'ring', 'box', 'text', 'rect', 'shade', 'ticker', 'tape', 'starphoto', 'tag', 'steps', 'polaroid', 'badge', 'advent', 'stamp', 'icon'].includes(e.t);
  function editPanel(e) { drawer.append(panelHead(elName(e)), contentSection(e)); }
  function posPanel(e) {
    drawer.append(panelHead('Position'),
      h('div', { class: 'at-ptabs' }, [['arrange', 'Disposition'], ['layers', 'Calques']].map(([kk, l]) => h('button', { type: 'button', class: posTab === kk ? 'on' : '', onclick: () => { posTab = kk; renderDrawer(); } }, l))));
    drawer.append(posTab === 'layers' ? layersList() : layoutSection(e));
  }

  // ----- Articles du catalogue -----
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
  // Le nom de la story suit le modèle ou l'article tant qu'elle ne l'a pas changé elle-même
  const autoTitle = () => { const t = titleIn.value.trim(); return !t || Object.values(TEMPLATES).some((T) => T.name === t) || t === 'Page libre' || story._autoTitle === t; };
  const role = (r) => story.els.find((e) => e.role === r);
  function relayoutProduct() {
    render(x, story);
    const t = role('title'), ph = role('photo'), d = role('dims');
    if (d) d.y = BOT() - Math.max(1, d.rows.length) * ROW_H;
    if (t?._box && ph && ph.x === M && ph.w === W - 2 * M) {
      const top = t._box.y + t._box.h + 70, bottom = (d ? d.y : BOT()) - 50;
      if (bottom - top > 200) { ph.y = Math.round(top); ph.h = Math.round(bottom - top); }
    }
  }
  function fillWithProduct(p, size) {
    // Ce qui manque sur la page est ajouté à sa place (titre en haut, photo au milieu, dimensions en bas)
    if (!role('title')) story.els.push({ t: 'text', role: 'title', style: 'title', x: M, y: titleY(), w: W - 2 * M, text: '' });
    if (!role('photo') && p.images[0]) story.els.push({ t: 'image', role: 'photo', src: '', x: M, y: titleY() + 260, w: W - 2 * M, h: Math.round((BOT() - titleY()) * 0.5) });
    if (!role('dims') && p.dims.length) story.els.push({ t: 'rows', role: 'dims', x: M, y: BOT() - 120, w: W - 2 * M, rows: [] });
    story.touched = true;
    const t = role('title'), l = role('label'), ph = role('photo'), d = role('dims');
    if (t) t.text = titleFromName(p.name);
    if (l) l.text = size ? `Size ${size}` : p.sizes[0] ? `Size ${p.sizes[0]}` : l.text;
    if (ph && p.images[0]) { ph.src = p.images[0]; autoInvert(ph); }
    if (d && p.dims.length) d.rows = p.dims.slice(0, 8).map(([kk, v]) => ({ k: kk, v }));
    if (autoTitle()) { titleIn.value = titleFromName(p.name).replace('\n', ' ').replace(/\.$/, ''); story._autoTitle = titleIn.value; }
    relayoutProduct(); commit(); refresh(); phoneDone();
  }
  // ----- Supprimer / restaurer l'arrière-plan d'une photo -----
  let cutting = null;
  const busyEl = h('div', { class: 'at-busy', hidden: true }, h('span', { class: 'at-busyl' }, h('i', { class: 'at-spin' }), h('b', {})));
  overlay.append(busyEl);
  function placeBusy() {
    if (!cutting?.el?._box) { busyEl.hidden = true; return; }
    Object.assign(busyEl.style, pct(cutting.el._box)); busyEl.hidden = false;
    busyEl.querySelector('b').textContent = cutting.label;
  }
  async function removeBg(e) {
    if (!e || e.t !== 'image' || !e.src || cutting) return;
    const pre = { x: e.x, y: e.y, w: e.w, h: e.h, fit: e.fit, invert: e.invert, white: e.white, shape: e.shape };
    const putCut = (key, w, h) => {
      const fh = e.h || Math.round(e.w * 1.25), kk = Math.min(e.w / w, fh / h);
      const nw = Math.round(w * kk), nh = Math.round(h * kk);
      Object.assign(e, { orig: e.src, src: key, pre, x: Math.round(e.x + (e.w - nw) / 2), y: Math.round(e.y + (fh - nh) / 2), w: nw, h: nh, fit: 'contain', invert: false, white: false });
      delete e.shape;
      commit(); refresh();
    };
    // Déjà détourée une fois : on reprend le résultat sans recalculer
    if (e.cutOf?.src === e.src && e.cutOf.key) { putCut(e.cutOf.key, e.cutOf.w, e.cutOf.h); return; }
    // Sur téléphone, la mémoire ne suffit pas pour le modèle (la page plantait sur iPhone)
    if (/iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent)) {
      alert('Le détourage se fait sur ordinateur (Mac) : sur téléphone, la mémoire ne suffit pas.\n\nAstuce : détoure la photo une fois sur le Mac ; ensuite, elle reste détourée partout, même sur ton iPhone.');
      return;
    }
    cutting = { el: e, label: 'Suppression de l\'arrière-plan…' };
    placeBusy(); renderCtx();
    const say = (m) => {
      if (!cutting) return;
      if (m.stage === 'download') cutting.label = `Préparation (une seule fois) · ${m.total ? Math.round(m.got / m.total * 100) : Math.round(m.got / 1e6)} ${m.total ? '%' : 'Mo'}`;
      else if (m.stage === 'init') cutting.label = 'Préparation de l\'outil…';
      else if (m.stage === 'run') cutting.label = 'Suppression de l\'arrière-plan…';
      else if (m.stage === 'finish') cutting.label = 'Finitions…';
      placeBusy();
    };
    try {
      const res = await BGCUT.cut(mediaSrc(e.src), say);
      cutting.label = 'Enregistrement…'; placeBusy();
      const r = await fetch('/admin/upload?dir=atelier', { method: 'POST', headers: { 'content-type': 'image/png' }, body: res.blob });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || 'envoi impossible');
      uploads = uploads ? [j.key, ...uploads] : null;
      e.cutOf = { src: e.src, key: j.key, w: res.w, h: res.h };
      cutting = null; busyEl.hidden = true;
      putCut(j.key, res.w, res.h);
      setState('Arrière-plan supprimé', 'ok');
    } catch (err) {
      cutting = null; busyEl.hidden = true; renderCtx();
      const msg = /NOGPU|NOF16/.test(err.message) ? 'ce navigateur ne permet pas le détourage. Ouvre l\'Atelier dans Chrome ou Safari à jour.' : err.message;
      setState(`Arrière-plan non supprimé : ${msg}`, 'err');
    }
  }
  function restoreBg(e) {
    if (!e?.orig) return;
    const pre = e.pre || {};
    e.src = e.orig;
    ['x', 'y', 'w', 'h', 'fit', 'invert', 'white', 'shape'].forEach((kk) => { if (pre[kk] === undefined) delete e[kk]; else e[kk] = pre[kk]; });
    delete e.orig; delete e.pre;
    commit(); refresh();
  }

  function useImage(key) {
    const e = cur();
    if (e?.t === 'image' && !e.locked) { e.src = key; e.invert = false; delete e.orig; delete e.pre; autoInvert(e); commit(); refresh(); phoneDone(); return; }
    if ((e?.t === 'starphoto' || e?.t === 'polaroid') && !e.locked) { e.src = key; e.invert = false; if (e.t === 'polaroid') autoInvert(e); commit(); refresh(); phoneDone(); return; }
    addItem({ make: () => ({ t: 'image', src: key, w: 760 }) });
  }
  async function productsDrawer() {
    const list = await loadProducts();
    if (tab !== 'prod') return;
    drawer.replaceChildren();
    if (prodView) {
      const p = list.find((q) => q.id === prodView);
      if (p) return productDetail(p);
      prodView = null;
    }
    drawer.append(drawerHead('Articles', 'Choisis un article pour mettre sa photo, son nom, sa taille ou ses dimensions sur la story.'));
    const q = h('input', { type: 'search', class: 'at-search', placeholder: 'Rechercher un article' });
    const box = h('div', { class: 'at-plist' });
    const show = () => {
      const s = q.value.trim().toLowerCase();
      box.replaceChildren(...list.filter((p) => !s || p.name.toLowerCase().includes(s)).map((p) => h('button', { type: 'button', onclick: () => { prodView = p.id; renderDrawer(); } },
        p.images[0] ? h('img', { src: mediaSrc(p.images[0]), alt: '', loading: 'lazy' }) : h('span', { class: 'at-noimg' }),
        h('span', {}, h('b', {}, p.name), h('small', {}, [p.hidden ? 'Masqué' : '', p.dims.length ? `${p.dims.length} dimension${p.dims.length > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '))))));
      if (!box.children.length) box.append(h('p', { class: 'hint' }, 'Aucun article.'));
    };
    q.addEventListener('input', show); show();
    drawer.append(q, box);
  }
  function productDetail(p) {
    const imgSel = ['image', 'starphoto', 'polaroid'].includes(cur()?.t);
    const hasRoles = true;
    drawer.append(h('button', { type: 'button', class: 'at-backlink', onclick: () => { prodView = null; renderDrawer(); } }, ICON('back'), 'Tous les articles'),
      drawerHead(p.name, p.hidden ? 'Article masqué sur le site' : ''));
    if (hasRoles) drawer.append(h('div', { class: 'at-dsec' }, h('button', { type: 'button', class: 'btn primary at-full', onclick: () => fillWithProduct(p) }, ICON('check'), 'Remplir la page avec cet article'),
      h('small', { class: 'hint' }, 'Met le nom, la taille, la photo et les dimensions aux bons endroits du modèle.')));
    drawer.append(h('div', { class: 'at-dsec' }, h('p', { class: 'at-g' }, 'Nom'),
      h('button', { type: 'button', class: 'at-chip wide', onclick: () => {
        const t = role('title');
        if (t) { t.text = titleFromName(p.name); relayoutProduct(); commit(); refresh(); } else addItem({ make: () => ({ t: 'text', style: 'title', text: titleFromName(p.name), w: W - 2 * M }) });
      } }, titleFromName(p.name).replace('\n', ' '))));
    if (p.images.length) drawer.append(h('div', { class: 'at-dsec' }, h('p', { class: 'at-g' }, imgSel ? 'Photos · clique pour remplacer la photo choisie' : 'Photos · clique pour ajouter'),
      h('div', { class: 'at-photos' }, p.images.map((key) => h('button', { type: 'button', draggable: 'true', ondragstart: (ev) => { dragItem = { n: 'Photo', make: () => ({ t: 'image', src: key, w: 760 }) }; ev.dataTransfer.setData('text/plain', 'photo'); }, onclick: () => useImage(key) }, h('img', { src: mediaSrc(key), alt: '', loading: 'lazy' }))))));
    if (p.sizes.length) drawer.append(h('div', { class: 'at-dsec' }, h('p', { class: 'at-g' }, 'Tailles'),
      h('div', { class: 'at-chips' }, p.sizes.map((z) => h('button', { type: 'button', class: 'at-chip', onclick: () => {
        const l = role('label');
        if (l) { l.text = `Size ${z}`; commit(); refresh(); } else addItem({ make: () => ({ t: 'pill', text: `Size ${z}` }) });
      } }, z)))));
    if (p.dims.length) {
      const dimsSel = cur()?.t === 'rows';
      drawer.append(h('div', { class: 'at-dsec' }, h('p', { class: 'at-g' }, 'Dimensions'),
        h('table', { class: 'at-dtable' }, p.dims.map(([kk, v]) => h('tr', {}, h('td', {}, kk), h('td', {}, v)))),
        h('button', { type: 'button', class: 'btn at-full', onclick: () => {
          const r = p.dims.slice(0, 8).map(([kk, v]) => ({ k: kk, v }));
          const target = dimsSel ? cur() : role('dims');
          if (target) { target.rows = r; if (target.role) relayoutProduct(); commit(); refresh(); } else addItem({ make: () => ({ t: 'rows', w: W - 2 * M, rows: r }) });
        } }, ICON('list'), dimsSel || role('dims') ? 'Mettre ces dimensions dans la carte' : 'Ajouter la carte des dimensions')));
    } else drawer.append(h('p', { class: 'hint at-dsec' }, 'Pas de dimensions sur cet article (fiche produit → carte « Dimensions »).'));
  }

  // ----- Importer ses images -----
  async function uploadFiles(files) {
    for (const file of files) {
      setState('Envoi de l\'image…');
      try {
        const bmp = await createImageBitmap(file);
        const kk = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
        const c = document.createElement('canvas'); c.width = Math.round(bmp.width * kk); c.height = Math.round(bmp.height * kk);
        c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
        const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const blob = await new Promise((res) => c.toBlob(res, type, 0.9));
        const r = await fetch('/admin/upload?dir=atelier', { method: 'POST', headers: { 'content-type': type }, body: blob });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'envoi impossible');
        uploads = [j.key, ...(uploads || [])];
        useImage(j.key);
        setState('Image ajoutée', 'ok');
      } catch (err) { setState(`Image non envoyée : ${err.message}`, 'err'); }
    }
    if (tab === 'up') renderDrawer();
  }
  async function uploadsDrawer() {
    const inp = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    inp.addEventListener('change', () => uploadFiles([...inp.files]));
    const drop = h('button', { type: 'button', class: 'at-drop', onclick: () => inp.click() }, ICON('upload'), h('b', {}, 'Importer une image'), h('small', {}, 'ou glisse-la ici depuis le Finder'));
    drop.addEventListener('dragover', (ev) => { ev.preventDefault(); drop.classList.add('over'); });
    drop.addEventListener('dragleave', () => drop.classList.remove('over'));
    drop.addEventListener('drop', (ev) => { ev.preventDefault(); drop.classList.remove('over'); uploadFiles([...ev.dataTransfer.files].filter((f) => f.type.startsWith('image/'))); });
    drawer.append(drawerHead('Importer', 'Tes propres images (JPG ou PNG).'), drop, inp);
    if (!uploads) uploads = await fetch('/admin/atelier/uploads').then((r) => r.json()).catch(() => []);
    if (tab !== 'up') return;
    if (uploads.length) drawer.append(h('p', { class: 'at-g' }, ['image', 'starphoto', 'polaroid'].includes(cur()?.t) ? 'Tes images · clique pour remplacer la photo choisie' : 'Tes images'),
      h('div', { class: 'at-photos' }, uploads.map((key) => h('button', { type: 'button', onclick: () => useImage(key) }, h('img', { src: mediaSrc(key), alt: '', loading: 'lazy' })))));
  }
  // Fichier glissé depuis le Finder directement sur la story
  stage.addEventListener('dragover', (ev) => { if (!dragItem && [...(ev.dataTransfer?.items || [])].some((i) => i.kind === 'file')) ev.preventDefault(); });
  stage.addEventListener('drop', (ev) => {
    if (dragItem) return;
    const files = [...(ev.dataTransfer?.files || [])].filter((f) => f.type.startsWith('image/'));
    if (files.length) { ev.preventDefault(); uploadFiles(files); }
  });

  // ----- Petites fenêtres sous un bouton (style, couleur, transparence…) -----
  let popEl = null;
  function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
  function pop(anchor, build) {
    const again = popEl && popEl._anchor === anchor;
    closePop(); if (again) return;
    popEl = h('div', { class: 'at-pop' }); popEl._anchor = anchor;
    build(popEl);
    document.body.append(popEl);
    const r = anchor.getBoundingClientRect(), pw = popEl.offsetWidth;
    popEl.style.left = `${Math.max(8, Math.min(innerWidth - pw - 8, r.left + r.width / 2 - pw / 2))}px`;
    popEl.style.top = `${r.bottom + 8}px`;
  }
  document.addEventListener('pointerdown', (ev) => { if (popEl && !popEl.contains(ev.target) && !popEl._anchor.contains(ev.target)) closePop(); }, true);
  const popItem = (label, on, onclick, extra) => h('button', { type: 'button', class: `at-pi${on ? ' on' : ''}`, onclick }, extra || null, h('span', {}, label), on ? ICON('check') : null);

  // ----- Barre d'outils flottante au-dessus de la story -----
  const tb = (ic, title, onclick, extra = {}) => h('button', { type: 'button', class: `at-tb${extra.on ? ' on' : ''}${extra.label && !ic ? ' txt' : ''}${extra.cls ? ` ${extra.cls}` : ''}`, title, onclick, disabled: extra.disabled }, ic ? ICON(ic) : null, extra.label ? h('span', {}, extra.label) : null);
  const tdiv = () => h('span', { class: 'at-tdiv' });
  const apply = (fn) => { fn(); commit(); refresh(); };
  const stepper = (val, title, dec, inc) => h('div', { class: 'at-step', title }, tb('minus', 'Plus petit', dec), h('span', { class: 'at-tval' }, val), tb('plus', 'Plus grand', inc));
  const scaleBy = (e, d, min = 0.3, max = 4) => apply(() => { e.scale = Math.max(min, Math.min(max, +((e.scale || 1) + d).toFixed(2))); });
  const toggle = (label, on, fn, title) => tb(null, title || label, () => apply(fn), { label, on });
  function opacityBtn(e) {
    const b = tb('opacity', 'Transparence', () => pop(b, (p) => {
      p.append(h('b', { class: 'at-pt' }, 'Transparence'), slider(() => Math.round((e.opacity ?? 1) * 100), (v) => { e.opacity = v / 100; }, 5, 100, 1, (v) => `${v} %`));
    }));
    return b;
  }
  // Animation d'un élément : entrée, moment d'apparition, disparition, mouvement continu
  function animBtn(e) {
    const name = (ANIMS.find(([kk]) => kk === (e.in || 'none')) || ANIMS[0])[1];
    const label = e.in && e.in !== 'none' ? name : e.move && e.move !== 'none' ? (MOVES.find(([kk]) => kk === e.move) || MOVES[0])[1] : 'Animer';
    const b = tb('anim', 'Animation de l\'élément (vidéo)', () => pop(b, (p) => {
      p.classList.add('wide', 'at-anpop');
      const d = story.video.dur || 10;
      const choose = (fn) => { closePop(); if (!vOn()) { story.video.on = true; syncVideo(); } apply(fn); playPreview(Math.max(0, (e.at || 0) - 0.3)); };
      p.append(h('b', { class: 'at-pt' }, 'Entrée'), h('div', { class: 'at-angrid' }, ANIMS.filter(([kk]) => kk !== 'type' || e.t === 'text').map(([kk, lbl]) =>
        h('button', { type: 'button', class: `at-an an-${kk}${(e.in || 'none') === kk ? ' on' : ''}`, onclick: () => choose(() => { if (kk === 'none') delete e.in; else e.in = kk; }) }, h('i', {}, h('span')), h('small', {}, lbl)))));
      p.append(h('b', { class: 'at-pt' }, 'Apparaît à'), slider(() => e.at || 0, (v) => { e.at = v; }, 0, Math.max(0, d - 0.5), 0.1, fmtT));
      const endOn = e.end != null;
      p.append(h('div', { class: 'at-anrow' }, h('b', { class: 'at-pt' }, 'Disparaît'), h('button', { type: 'button', class: `at-switch${endOn ? ' on' : ''}`, title: 'Faire disparaître l\'élément pendant la vidéo', onclick: () => choose(() => { if (endOn) delete e.end; else e.end = +Math.min(d - 0.5, (e.at || 0) + 3).toFixed(1); }) }, h('i'))));
      if (endOn) p.append(slider(() => e.end, (v) => { e.end = v; }, 0.5, d, 0.1, fmtT));
      p.append(h('b', { class: 'at-pt' }, 'Mouvement continu'), h('div', { class: 'at-mvrow' }, MOVES.map(([kk, lbl]) => h('button', { type: 'button', class: `at-mv${(e.move || 'none') === kk ? ' on' : ''}`, onclick: () => choose(() => { if (kk === 'none') delete e.move; else e.move = kk; }) }, lbl))));
      p.append(h('button', { type: 'button', class: 'at-anplay', onclick: () => { closePop(); playPreview(Math.max(0, (e.at || 0) - 0.3)); } }, ICON('play'), h('span', {}, 'Voir l\'animation')));
    }), { label, on: Boolean((e.in && e.in !== 'none') || (e.move && e.move !== 'none')) });
    return b;
  }
  function renderCtx() {
    const e = cur(), m = multi();
    closePop(); renderAct();
    ctxBar.replaceChildren();
    ctxBar.classList.toggle('idle', !e && !m);
    if (m) {
      const grouped = isGroup(m);
      tipEl.textContent = grouped ? 'Groupe · glisse pour déplacer · double-clic sur un élément pour le modifier seul' : `${m.length} éléments · glisse pour les déplacer ensemble · Maj + clic pour en ajouter ou en retirer`;
      const al = (where, ic, title) => tb(ic, title, () => alignMany(where));
      ctxBar.append(h('span', { class: 'at-tcount' }, grouped ? 'Groupe' : `${m.length} éléments`), tdiv(),
        tb(grouped ? 'ungroup' : 'group', grouped ? 'Dissocier (⇧⌘G)' : 'Grouper (⌘G)', groupToggle, { label: grouped ? 'Dissocier' : 'Grouper' }), tdiv(),
        al('left', 'alignl', 'Aligner à gauche'), al('hcenter', 'alignc', 'Centrer'), al('right', 'alignr', 'Aligner à droite'),
        al('top', 'up', 'Aligner en haut'), al('vcenter', 'position', 'Centrer verticalement'), al('bottom', 'down', 'Aligner en bas'));
      return;
    }
    tipEl.textContent = !e ? 'Clique sur un élément pour le modifier · double-clic pour écrire' : e.locked ? 'Élément verrouillé' : `${elName(e)} · glisse pour déplacer, poignées pour la taille, double-clic pour écrire`;
    if (!e) return;
    if (e.locked) {
      ctxBar.append(h('span', { class: 'at-tip' }, ICON('lock'), 'Élément verrouillé'), tdiv(), tb('unlock', 'Déverrouiller', () => apply(() => { e.locked = false; }), { label: 'Déverrouiller' }));
      return;
    }
    const items = [];
    if (e.t === 'text') {
      const s = st(e);
      const styleBtn = h('button', { type: 'button', class: 'at-tdrop', title: 'Style du texte', onclick: () => pop(styleBtn, (p) => {
        p.classList.add('wide');
        Object.entries(STYLES).forEach(([kk, v]) => p.append(h('button', { type: 'button', class: `at-sty st-${kk}${e.style === kk ? ' on' : ''}`, onclick: () => apply(() => { e.style = kk; e.scale = 1; }) }, h('span', {}, v.sample), h('small', {}, v.name))));
      }) }, h('span', {}, s.name), ICON('down'));
      const al = e.align || 'left', next = { left: 'center', center: 'right', right: 'left' }[al];
      const tone = e.tone || 'auto';
      const colBtn = h('button', { type: 'button', class: 'at-tb', title: 'Couleur du texte', onclick: () => pop(colBtn, (p) => {
        p.append(h('b', { class: 'at-pt' }, 'Couleur'));
        [[undefined, 'Selon le style', 'auto'], ['white', 'Blanc', 'white'], ['grey', 'Gris', 'grey'], ['black', 'Noir (sur fond blanc)', 'black']].forEach(([v, l, c]) => p.append(popItem(l, (e.tone || undefined) === v, () => apply(() => { e.tone = v; }), h('i', { class: `at-sw sw-${c}` }))));
      }) }, h('i', { class: `at-sw sw-${tone}` }));
      items.push(styleBtn, stepper(String(tsize(e)), 'Taille du texte', () => scaleBy(e, -0.1), () => scaleBy(e, 0.1)), tdiv(),
        colBtn,
        tb({ left: 'alignl', center: 'alignc', right: 'alignr' }[al], 'Alignement', () => apply(() => { e.align = next; })),
        tb('textcase', 'Tout en majuscules', () => apply(() => { e.upper = !(e.upper ?? s.upper); }), { on: e.upper ?? s.upper }));
    }
    if (e.t === 'image') {
      const bgBtn = cutting?.el === e
        ? h('span', { class: 'at-tip' }, h('i', { class: 'at-spin dark' }), 'Détourage en cours…')
        : e.orig ? tb('undo', 'Remettre la photo d\'origine, avec son arrière-plan', () => restoreBg(e), { label: 'Restaurer l\'arrière-plan' })
          : tb('wand', 'Supprimer l\'arrière-plan de la photo (détourage automatique)', () => removeBg(e), { label: 'Supprimer l\'arrière-plan', cls: 'magic' });
      items.push(bgBtn, tdiv(), tb('image', 'Remplacer la photo', () => { tab = 'prod'; panel = null; renderDrawer(); }, { label: 'Remplacer' }), tdiv(),
        toggle('Photo entière', (e.fit || 'contain') === 'contain', () => { e.fit = 'contain'; }), toggle('Remplir le cadre', e.fit === 'cover', () => { e.fit = 'cover'; }), tdiv(),
        toggle('Fond noir', Boolean(e.invert), () => { e.invert = !e.invert; }, 'Photo sur fond blanc : la passer sur fond noir'));
    }
    if (e.t === 'rows') items.push(tb('list', 'Modifier les lignes', () => openPanel('edit'), { label: 'Modifier les lignes', on: panel === 'edit' }));
    if (e.t === 'partner') {
      const lb = h('button', { type: 'button', class: 'at-tdrop', title: 'Transporteur', onclick: () => pop(lb, (p) => {
        p.append(h('b', { class: 'at-pt' }, 'Transporteur'), h('div', { class: 'at-logos' }, ['mr', 'col', ''].map((kk) => logoTile(kk, (e.logo || '') === kk, () => apply(() => setCarrier(e, kk))))));
      }) }, h('span', {}, LOGOS[e.logo]?.label || 'Sans logo'), ICON('down'));
      items.push(lb, tb('edit', 'Modifier le texte', () => openPanel('edit'), { label: 'Texte', on: panel === 'edit' }));
    }
    if (e.t === 'lockup') {
      const lb = h('button', { type: 'button', class: 'at-tdrop', title: 'Logo', onclick: () => pop(lb, (p) => {
        p.append(h('b', { class: 'at-pt' }, 'Logo'), h('div', { class: 'at-logos' }, ['stripe', 'mr', 'col'].map((kk) => logoTile(kk, e.logo === kk, () => apply(() => { e.logo = kk; })))));
      }) }, h('span', {}, LOGOS[e.logo]?.label || 'Logo'), ICON('down'));
      items.push(lb, toggle('Carte', e.boxed ?? true, () => { e.boxed = !(e.boxed ?? true); }, 'Dans une carte à contour'));
    }
    if (e.t === 'logos') {
      const lb = h('button', { type: 'button', class: 'at-tdrop', title: 'Logos affichés', onclick: () => pop(lb, (p) => {
        p.append(h('b', { class: 'at-pt' }, 'Logos affichés'), h('div', { class: 'at-logos' }, Object.keys(LOGOS).map((kk) => logoTile(kk, (e.items || []).includes(kk), () => apply(() => {
          const on = (e.items || []).includes(kk); e.items = on ? e.items.filter((q) => q !== kk) : [...(e.items || []), kk];
        })))));
      }) }, h('span', {}, 'Logos'), ICON('down'));
      items.push(lb, toggle('Cartes', e.boxed ?? true, () => { e.boxed = !(e.boxed ?? true); }, 'Dans des cartes à contour'));
    }
    if (e.t === 'button') items.push(toggle('Flèche', Boolean(e.arrow), () => { e.arrow = !e.arrow; }));
    if (e.t === 'pill') items.push(stepper(`${Math.round((e.scale || 1) * 100)} %`, 'Taille', () => scaleBy(e, -0.1, 0.5, 3), () => scaleBy(e, 0.1, 0.5, 3)));
    if (e.t === 'price') items.push(stepper(`${Math.round((e.scale || 1) * 100)} %`, 'Taille', () => scaleBy(e, -0.1, 0.4, 2.5), () => scaleBy(e, 0.1, 0.4, 2.5)),
      toggle('Prix barré', Boolean(e.was), () => { e.was = e.was ? '' : '€39.90'; }), tb('edit', 'Modifier les prix', () => openPanel('edit'), { label: 'Prix', on: panel === 'edit' }));
    if (e.t === 'star' || e.t === 'ring') items.push(toggle('Plein', !e.stroke, () => { e.stroke = false; }), toggle('Contour', Boolean(e.stroke), () => { e.stroke = true; }));
    if (e.t === 'arrow') items.push(...[['left', 'left'], ['up', 'up'], ['down', 'down'], ['right', 'right']].map(([d, ic]) => tb(ic, 'Direction', () => apply(() => { e.dir = d; }), { on: (e.dir || 'right') === d })));
    if (e.t === 'box') {
      const rb = tb(null, 'Arrondi des coins', () => pop(rb, (p) => p.append(h('b', { class: 'at-pt' }, 'Arrondi des coins'), slider(() => e.radius ?? 32, (v) => { e.radius = v; }, 0, 200, 2))), { label: 'Arrondi' });
      items.push(rb);
    }
    const editBtn = (label, ic = 'edit') => tb(ic, label, () => openPanel('edit'), { label, on: panel === 'edit' });
    const colorPop = (title, opts, get, set) => {
      const b = h('button', { type: 'button', class: 'at-tb', title, onclick: () => pop(b, (p) => {
        p.append(h('b', { class: 'at-pt' }, title));
        opts.forEach(([v, l, c]) => p.append(popItem(l, get() === v, () => apply(() => set(v)), h('i', { class: `at-sw sw-${c}` }))));
      }) }, h('i', { class: `at-sw sw-${(opts.find(([v]) => v === get()) || opts[0])[2]}` }));
      return b;
    };
    const sliderPop = (label, get, set, min, max, stp, fmt) => { const b = tb(null, label, () => pop(b, (p) => p.append(h('b', { class: 'at-pt' }, label), slider(get, set, min, max, stp, fmt))), { label }); return b; };
    const replacePhoto = () => tb('image', 'Remplacer la photo', () => { tab = 'prod'; panel = null; renderDrawer(); }, { label: 'Remplacer' });
    if (e.t === 'rect') items.push(colorPop('Couleur', [['white', 'Blanc', 'white'], ['light', 'Gris clair', 'light'], ['grey', 'Gris', 'grey'], ['black', 'Noir', 'black']], () => e.fill || 'white', (v) => { e.fill = v; }),
      sliderPop('Arrondi', () => e.radius || 0, (v) => { e.radius = v; }, 0, 400, 2));
    if (e.t === 'shade') items.push(toggle('Dégradé', !e.flat, () => { e.flat = false; }), toggle('Voile', Boolean(e.flat), () => { e.flat = true; }),
      e.flat ? null : toggle('Vers le haut', Boolean(e.up), () => { e.up = !e.up; }), sliderPop('Intensité', () => Math.round((e.a ?? 0.9) * 100), (v) => { e.a = v / 100; }, 5, 100, 1, (v) => `${v} %`));
    if (e.t === 'ticker') items.push(editBtn('Texte'), stepper(String(e.size || 150), 'Taille du texte', () => apply(() => { e.size = Math.max(40, (e.size || 150) - 10); }), () => apply(() => { e.size = Math.min(400, (e.size || 150) + 10); })),
      sliderPop('Inclinaison', () => e.angle ?? -8, (v) => { e.angle = v; }, -45, 45, 1, (v) => `${v}°`), toggle('Plein et contour', e.alt !== false, () => { e.alt = e.alt === false; }));
    if (e.t === 'tape') items.push(editBtn('Texte'), toggle('Noir', Boolean(e.dark), () => { e.dark = !e.dark; }),
      sliderPop('Inclinaison', () => e.angle ?? -15, (v) => { e.angle = v; }, -45, 45, 1, (v) => `${v}°`), sliderPop('Épaisseur', () => e.h || 140, (v) => { e.h = v; }, 60, 300, 2));
    if (e.t === 'starphoto') items.push(replacePhoto(), tdiv(), sliderPop('Zoom', () => Math.round((e.zoom || 1) * 100), (v) => { e.zoom = v / 100; }, 50, 300, 5, (v) => `${v} %`), toggle('Contour', e.outline !== false, () => { e.outline = e.outline === false; }));
    if (e.t === 'polaroid') items.push(replacePhoto(), editBtn('Légende'), toggle('Fond noir', Boolean(e.invert), () => { e.invert = !e.invert; }, 'Photo sur fond blanc : la passer sur fond noir'));
    if (e.t === 'tag') items.push(editBtn('Texte'), toggle('À gauche', (e.dx ?? 220) < 0, () => { e.dx = -(e.dx ?? 220); }));
    if (e.t === 'steps') items.push(editBtn('Modifier les étapes', 'list'));
    if (e.t === 'badge') items.push(editBtn('Texte'), toggle('Noir', Boolean(e.dark), () => { e.dark = !e.dark; }), toggle('Gras', Boolean(e.bold), () => { e.bold = !e.bold; }));
    if (e.t === 'stamp') items.push(editBtn('Texte'));
    if (e.t === 'advent') items.push(sliderPop('Jour', () => e.day || 1, (v) => { e.day = v; }, 1, 24, 1, (v) => `Jour ${v}`));
    if (e.t === 'icon') {
      const pb = h('button', { type: 'button', class: 'at-tdrop', title: 'Changer de pictogramme', onclick: () => pop(pb, (p) => {
        p.classList.add('wide'); p.append(h('b', { class: 'at-pt' }, 'Pictogramme'), pictoGrid(e));
      }) }, h('span', {}, PICTOS[e.name]?.[0] || 'Pictogramme'), ICON('down'));
      items.push(pb, colorPop('Couleur', [[undefined, 'Blanc', 'white'], ['black', 'Noir', 'black']], () => e.tone, (v) => { e.tone = v; }),
        toggle('Cercle', Boolean(e.ring), () => { e.ring = !e.ring; }),
        stepper(String(e.sw || 1.5), 'Épaisseur du trait', () => apply(() => { e.sw = Math.max(0.75, +((e.sw || 1.5) - 0.25).toFixed(2)); }), () => apply(() => { e.sw = Math.min(3, +((e.sw || 1.5) + 0.25).toFixed(2)); })));
    }
    if (e.t === 'star') items.push(colorPop('Couleur', [[undefined, 'Blanc', 'white'], ['black', 'Noir', 'black']], () => e.tone, (v) => { e.tone = v; }));
    if (e.t === 'image') items.push(toggle('Rond', e.shape === 'circle', () => { e.shape = e.shape === 'circle' ? undefined : 'circle'; if (e.shape) e.fit = 'cover'; }));
    if (e.t === 'counter') items.push(editBtn('Réglages du compteur'), toggle('Chrono', e.fmt === 'clock', () => { if (e.fmt === 'clock') { e.fmt = 'n'; e.from = 10; e.to = 0; } else { e.fmt = 'clock'; e.from = 72 * 3600; e.to = 0; } }),
      stepper(`${Math.round((e.scale || 1) * 100)} %`, 'Taille', () => scaleBy(e, -0.1), () => scaleBy(e, 0.1)));
    if (e.t === 'fx') {
      const kb = h('button', { type: 'button', class: 'at-tdrop', title: 'Type d\'effet', onclick: () => pop(kb, (p) => FX_KINDS.forEach(([kk, label]) => p.append(popItem(label, (e.kind || 'confetti') === kk, () => { closePop(); apply(() => { e.kind = kk; }); playPreview(0); }))) ) }, h('span', {}, (FX_KINDS.find(([kk]) => kk === (e.kind || 'confetti')) || FX_KINDS[0])[1]), ICON('down'));
      items.push(kb, colorPop('Couleurs', [['bw', 'Noir et blanc', 'white'], ['gold', 'Doré', 'gold'], ['tri', 'Bleu, blanc, rouge', 'tri']], () => e.col || 'bw', (v) => { e.col = v; }),
        stepper(['', 'Léger', 'Moyen', 'Fort'][e.level || 2], 'Quantité', () => apply(() => { e.level = Math.max(1, (e.level || 2) - 1); }), () => apply(() => { e.level = Math.min(3, (e.level || 2) + 1); })),
        tb(null, 'Autre tirage au hasard', () => { apply(() => { e.seed = 1 + Math.floor(Math.random() * 9999); }); playPreview(0); }, { label: 'Mélanger' }));
    }
    if (items.length) items.push(tdiv());
    items.push(animBtn(e));
    items.push(opacityBtn(e), tb('position', 'Position, alignement et calques', () => openPanel('pos'), { label: 'Position', on: panel === 'pos' }));
    ctxBar.append(...items.filter(Boolean));
  }
  // Petite barre au-dessus de l'élément choisi
  function renderAct() {
    const e = cur(), m = multi();
    actBar.replaceChildren();
    const ab = (ic, title, onclick, cls = '') => h('button', { type: 'button', class: cls, title, onmousedown: (ev) => ev.stopPropagation(), onpointerdown: (ev) => ev.stopPropagation(), onclick }, ICON(ic));
    if (m) {
      const grouped = isGroup(m);
      actBar.append(h('button', { type: 'button', class: 'txt', title: grouped ? 'Dissocier (⇧⌘G)' : 'Grouper (⌘G)', onpointerdown: (ev) => ev.stopPropagation(), onclick: groupToggle }, ICON(grouped ? 'ungroup' : 'group'), h('span', {}, grouped ? 'Dissocier' : 'Grouper')),
        h('span', { class: 'at-adiv' }), ab('copy', 'Dupliquer (⌘D)', duplicateMany), ab('trash', 'Supprimer (Suppr)', removeMany));
      return;
    }
    if (!e) return;
    if (e.locked) { actBar.append(ab('lock', 'Déverrouiller', () => apply(() => { e.locked = false; }), 'on')); return; }
    const more = ab('more', 'Plus', () => pop(more, (p) => {
      p.append(popItem('Avancer', false, () => { closePop(); order(1); }, ICON('up')), popItem('Reculer', false, () => { closePop(); order(-1); }, ICON('down')),
        popItem('Au premier plan', false, () => { closePop(); order('top'); }, ICON('front')), popItem('À l\'arrière-plan', false, () => { closePop(); order('bottom'); }, ICON('back2')),
        h('hr'), popItem('Copier  ⌘C', false, () => { closePop(); copy(); }, ICON('copy')), popItem('Coller  ⌘V', false, () => { closePop(); paste(); }, ICON('clear')));
    }));
    actBar.append(ab('copy', 'Dupliquer (⌘D)', duplicate), ab('lock', 'Verrouiller', () => apply(() => { e.locked = true; })), ab('trash', 'Supprimer (Suppr)', remove), more);
  }
  function pictoGrid(e) {
    return h('div', { class: 'at-pthemes' }, PICTO_THEMES.map(([theme, keys]) => h('div', {}, h('p', { class: 'at-pth' }, theme), h('div', { class: 'at-pgrid' }, keys.map((kk) => {
      const [n, path] = PICTOS[kk];
      const b = h('button', { type: 'button', class: e.name === kk ? 'on' : '', title: n, 'aria-label': n, onclick: () => apply(() => { e.name = kk; }) });
      b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
      return b;
    })))));
  }
  function setCarrier(e, v) {
    const old = LOGOS[e.logo];
    if (e.t === 'partner' && (!e.title || e.title === old?.title)) e.title = LOGOS[v]?.title || '';
    if (e.t === 'partner' && (!e.sub || e.sub === old?.sub)) e.sub = LOGOS[v]?.sub || '';
    e.logo = v;
  }

  // ----- Colonne de droite : réglages de l'élément choisi + calques -----
  const sec = (title, ...kids) => h('section', { class: 'at-sec' }, title ? h('h3', {}, title) : null, ...kids);
  const field = (label, input, hint) => h('label', { class: 'at-f' }, h('span', {}, label), input, hint ? h('small', {}, hint) : null);
  const textIn = (obj, key, opts = {}) => {
    const inp = h(opts.multi ? 'textarea' : 'input', { value: obj[key] ?? '', rows: opts.rows || 3, maxlength: opts.max || 200, placeholder: opts.placeholder || '' });
    inp.addEventListener('input', () => { obj[key] = inp.value; live(); });
    inp.addEventListener('change', commit);
    return inp;
  };
  const check = (obj, key, label, dflt = false) => {
    const inp = h('input', { type: 'checkbox', checked: obj[key] ?? dflt });
    inp.addEventListener('change', () => { obj[key] = inp.checked; commit(); refresh(); });
    return h('label', { class: 'at-check' }, inp, h('span', {}, label));
  };
  const seg = (opts, val, set) => h('div', { class: 'eseg at-seg' }, opts.map(([v, label]) => h('button', { type: 'button', class: v === val ? 'on' : '', onclick: () => { set(v); commit(); refresh(); } }, label)));
  const slider = (get, set, min, max, step = 1, fmt = (v) => v) => {
    const out = h('output', {}, fmt(get()));
    const inp = h('input', { type: 'range', min, max, step, value: get() });
    inp.addEventListener('input', () => { set(Number(inp.value)); out.textContent = fmt(Number(inp.value)); redraw(); markDirty(); });
    inp.addEventListener('change', () => { commit(); renderCtx(); });
    return h('div', { class: 'at-slider' }, inp, out);
  };
  const logoTile = (kk, on, onclick) => h('button', { type: 'button', class: `at-logo${on ? ' on' : ''}`, onclick, title: LOGOS[kk]?.label || 'Aucun' },
    LOGOS[kk] ? h('img', { src: LOGOS[kk].src, alt: LOGOS[kk].label }) : h('span', {}, 'Sans logo'));
  function rowsTable(e) {
    const box = h('div', { class: 'at-rows' });
    box.append(h('div', { class: 'at-row at-rowh' }, h('span', {}, 'Nom'), h('span', {}, 'Dimension'), h('span', {})));
    e.rows.forEach((r, i) => box.append(h('div', { class: 'at-row' },
      textIn(r, 'k', { placeholder: 'Length', max: 40 }), textIn(r, 'v', { placeholder: '50 cm', max: 20 }),
      h('div', { class: 'at-rowact' },
        h('button', { type: 'button', class: 'iconbtn', title: 'Monter', disabled: i === 0, onclick: () => { e.rows.splice(i - 1, 0, e.rows.splice(i, 1)[0]); commit(); refresh(); } }, ICON('up')),
        h('button', { type: 'button', class: 'iconbtn', title: 'Retirer la ligne', disabled: e.rows.length < 2, onclick: () => { e.rows.splice(i, 1); if (e.role) relayoutProduct(); commit(); refresh(); } }, ICON('x'))))));
    if (e.rows.length < 8) box.append(h('button', { type: 'button', class: 'btn small', onclick: () => { e.rows.push({ k: '', v: '' }); if (e.role) relayoutProduct(); commit(); refresh(); } }, ICON('plus'), 'Ajouter une ligne'));
    const pick = h('div', {});
    loadProducts().then((list) => {
      const withDims = list.filter((p) => p.dims.length);
      if (!withDims.length) return;
      const s = h('select', {}, h('option', { value: '' }, 'Prendre les dimensions d\'un article…'), withDims.map((p) => h('option', { value: p.id }, p.name)));
      s.addEventListener('change', () => { const p = withDims.find((q) => q.id === Number(s.value)); if (p) { e.rows = p.dims.slice(0, 8).map(([kk, v]) => ({ k: kk, v })); if (e.role) relayoutProduct(); commit(); refresh(); } });
      pick.append(s);
    });
    box.append(pick);
    return box;
  }
  function contentSection(e) {
    const s = sec(null);
    switch (e.t) {
      case 'counter': {
        const clock = e.fmt === 'clock';
        const num = (key, min, max, stp = 1, hint) => { const inp = h('input', { type: 'number', min, max, step: stp, value: e[key] ?? '' }); inp.addEventListener('input', () => { const v = Number(inp.value); if (Number.isFinite(v)) { e[key] = Math.max(min, Math.min(max, v)); live(); } }); return inp; };
        const hms = (key) => {
          const v = Number(e[key] ?? 0), parts = [Math.floor(v / 3600), Math.floor(v / 60) % 60, v % 60];
          const ins = parts.map((n, i) => h('input', { type: 'number', min: 0, max: i ? 59 : 999, value: n }));
          ins.forEach((inp) => inp.addEventListener('input', () => { const [a, b, c] = ins.map((q) => Math.max(0, Number(q.value) || 0)); e[key] = a * 3600 + Math.min(59, b) * 60 + Math.min(59, c); live(); }));
          return h('div', { class: 'at-hms' }, ins[0], h('span', {}, 'h'), ins[1], h('span', {}, 'min'), ins[2], h('span', {}, 's'));
        };
        s.append(field('Affichage', seg([['n', 'Nombre (10, 9, 8…)'], ['clock', 'Chrono (72:00:00)']], clock ? 'clock' : 'n', (v) => { e.fmt = v; if (v === 'clock') { e.from = 72 * 3600; e.to = 0; } else { e.from = 10; e.to = 0; } })),
          clock ? field('Part de', hms('from'), 'Le chrono descend d\'une seconde par seconde dans la vidéo.') : field('Part de', num('from', -9999, 99999)),
          clock ? field('S\'arrête à', hms('to')) : field('S\'arrête à', num('to', -9999, 99999)),
          clock ? null : field('Une étape toutes les', num('step', 0.1, 10, 0.1), 'En secondes. 1 = le nombre change chaque seconde.'),
          field('Style', h('div', { class: 'at-styles' }, Object.entries(STYLES).map(([kk, v]) => h('button', { type: 'button', class: `at-style st-${kk}${e.style === kk ? ' on' : ''}`, onclick: () => { e.style = kk; e.scale = 1; commit(); refresh(); } }, h('span', {}, v.sample), h('small', {}, v.name))))),
          field('Alignement', seg([['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']], e.align || 'left', (v) => { e.align = v; })),
          h('p', { class: 'hint' }, 'Le compteur commence à défiler au moment choisi dans « Animer ». Sur l\'image fixe, il affiche la valeur de départ.'));
        break;
      }
      case 'text':
        s.append(field('Texte', textIn(e, 'text', { multi: true, rows: 3, max: 400 }), 'Ou double-clique sur le texte de la story.'),
          field('Style', h('div', { class: 'at-styles' }, Object.entries(STYLES).map(([kk, v]) => h('button', { type: 'button', class: `at-style st-${kk}${e.style === kk ? ' on' : ''}`, onclick: () => { e.style = kk; e.scale = 1; commit(); refresh(); } }, h('span', {}, v.sample), h('small', {}, v.name))))),
          field('Taille', slider(() => Math.round((e.scale || 1) * 100), (v) => { e.scale = v / 100; }, 30, 300, 5, (v) => `${v} %`)),
          field('Alignement', seg([['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']], e.align || 'left', (v) => { e.align = v; })),
          field('Couleur', seg([[undefined, 'Auto'], ['white', 'Blanc'], ['grey', 'Gris'], ['black', 'Noir']], e.tone, (v) => { e.tone = v; })),
          check(e, 'upper', 'Tout en majuscules', st(e).upper || false));
        break;
      case 'image': {
        const src = mediaSrc(e.src);
        s.append(src ? h('div', { class: 'at-imgprev' }, h('img', { src, alt: '' })) : h('p', { class: 'hint' }, 'Aucune photo pour l\'instant.'),
          h('div', { class: 'at-btns' },
            h('button', { type: 'button', class: 'btn small', onclick: () => { tab = 'prod'; renderRail(); renderDrawer(); } }, ICON('products'), 'Photo d\'un article'),
            h('button', { type: 'button', class: 'btn small', onclick: () => { tab = 'up'; renderRail(); renderDrawer(); } }, ICON('upload'), 'Importer')),
          field('Dans le cadre', seg([['contain', 'Photo entière'], ['cover', 'Remplir le cadre']], e.fit || 'contain', (v) => { e.fit = v; })),
          check(e, 'invert', 'Photo sur fond blanc : la passer sur fond noir'),
          check(e, 'round', 'Coins arrondis', true));
        if (src) s.append(h('button', { type: 'button', class: 'btn small', onclick: () => { const im = getImg(src); if (im) { e.h = Math.round(e.w * im.naturalHeight / im.naturalWidth); commit(); refresh(); } } }, 'Cadre aux proportions de la photo'));
        break;
      }
      case 'rows': s.append(rowsTable(e), h('small', { class: 'hint' }, 'Tu peux aussi double-cliquer sur une ligne de la story pour l\'écrire.')); break;
      case 'partner':
        s.append(field('Transporteur', h('div', { class: 'at-logos' }, ['mr', 'col', ''].map((kk) => logoTile(kk, (e.logo || '') === kk, () => { setCarrier(e, kk); commit(); refresh(); })))),
          field('Nom', textIn(e, 'title', { max: 30 })), field('Détail', textIn(e, 'sub', { max: 44 })));
        break;
      case 'logos':
        s.append(field('Logos affichés', h('div', { class: 'at-logos' }, Object.keys(LOGOS).map((kk) => logoTile(kk, (e.items || []).includes(kk), () => {
          const on = (e.items || []).includes(kk);
          e.items = on ? e.items.filter((q) => q !== kk) : [...(e.items || []), kk];
          commit(); refresh();
        }))), 'Clique pour ajouter ou retirer un logo.'), check(e, 'boxed', 'Dans des cartes à contour', true));
        break;
      case 'lockup':
        s.append(field('Logo', h('div', { class: 'at-logos' }, ['stripe', 'mr', 'col'].map((kk) => logoTile(kk, e.logo === kk, () => { e.logo = kk; commit(); refresh(); })))), check(e, 'boxed', 'Dans une carte à contour', true));
        break;
      case 'button': s.append(field('Texte', textIn(e, 'text', { max: 30 })), check(e, 'arrow', 'Avec une flèche')); break;
      case 'pill': s.append(field('Texte', textIn(e, 'text', { max: 30 })), field('Taille', slider(() => Math.round((e.scale || 1) * 100), (v) => { e.scale = v / 100; }, 50, 300, 5, (v) => `${v} %`))); break;
      case 'price': s.append(field('Prix', textIn(e, 'now', { max: 16, placeholder: '€29.90' })), field('Ancien prix (barré)', textIn(e, 'was', { max: 16, placeholder: 'Laisser vide si pas de promo' })),
        field('Taille', slider(() => Math.round((e.scale || 1) * 100), (v) => { e.scale = v / 100; }, 40, 250, 5, (v) => `${v} %`))); break;
      case 'star': s.append(field('Forme', seg([[false, 'Pleine'], [true, 'Contour']], Boolean(e.stroke), (v) => { e.stroke = v; }))); break;
      case 'ring': s.append(field('Étoiles', seg([[false, 'Pleines'], [true, 'Contour']], Boolean(e.stroke), (v) => { e.stroke = v; })),
        field('Taille des étoiles', slider(() => e.s || 72, (v) => { e.s = v; }, 24, 160, 2))); break;
      case 'arrow': s.append(field('Direction', seg([['right', 'Droite'], ['down', 'Bas'], ['left', 'Gauche'], ['up', 'Haut']], e.dir || 'right', (v) => { e.dir = v; }))); break;
      case 'box': s.append(field('Arrondi des coins', slider(() => e.radius ?? 32, (v) => { e.radius = v; }, 0, 200, 2))); break;
      case 'rect': s.append(field('Couleur', seg([['white', 'Blanc'], ['light', 'Gris clair'], ['grey', 'Gris'], ['black', 'Noir'], ['blue', 'Bleu'], ['red', 'Rouge']], e.fill || 'white', (v) => { e.fill = v; })),
        field('Arrondi des coins', slider(() => e.radius || 0, (v) => { e.radius = v; }, 0, 400, 2))); break;
      case 'shade': s.append(field('Type', seg([[false, 'Dégradé'], [true, 'Voile uni']], Boolean(e.flat), (v) => { e.flat = v; })),
        ...(e.flat ? [] : [check(e, 'up', 'Sombre en haut (au lieu d\'en bas)')]),
        field('Intensité', slider(() => Math.round((e.a ?? 0.9) * 100), (v) => { e.a = v / 100; }, 5, 100, 1, (v) => `${v} %`))); break;
      case 'ticker': s.append(field('Texte répété', textIn(e, 'text', { max: 40 })),
        field('Taille', slider(() => e.size || 150, (v) => { e.size = v; }, 40, 400, 5)),
        field('Inclinaison', slider(() => e.angle ?? -8, (v) => { e.angle = v; }, -45, 45, 1, (v) => `${v}°`)),
        check(e, 'alt', 'Une ligne sur deux en contour', true)); break;
      case 'tape': s.append(field('Texte répété', textIn(e, 'text', { max: 40 })), check(e, 'dark', 'Ruban noir'),
        field('Inclinaison', slider(() => e.angle ?? -15, (v) => { e.angle = v; }, -45, 45, 1, (v) => `${v}°`)),
        field('Épaisseur', slider(() => e.h || 140, (v) => { e.h = v; }, 60, 300, 2)),
        field('Longueur', slider(() => e.w || 1900, (v) => { e.w = v; }, 300, 2400, 10))); break;
      case 'starphoto': case 'polaroid': {
        const src = mediaSrc(e.src);
        s.append(src ? h('div', { class: 'at-imgprev' }, h('img', { src, alt: '' })) : h('p', { class: 'hint' }, 'Aucune photo pour l\'instant.'),
          h('div', { class: 'at-btns' },
            h('button', { type: 'button', class: 'btn small', onclick: () => { tab = 'prod'; panel = null; renderDrawer(); } }, ICON('products'), 'Photo d\'un article'),
            h('button', { type: 'button', class: 'btn small', onclick: () => { tab = 'up'; panel = null; renderDrawer(); } }, ICON('upload'), 'Importer')));
        if (e.t === 'starphoto') s.append(field('Zoom', slider(() => Math.round((e.zoom || 1) * 100), (v) => { e.zoom = v / 100; }, 50, 300, 5, (v) => `${v} %`)), check(e, 'outline', 'Contour de l\'étoile', true));
        else s.append(field('Légende sous la photo', textIn(e, 'caption', { max: 30, placeholder: 'Facultatif' })), check(e, 'invert', 'Photo sur fond blanc : la passer sur fond noir'));
        break;
      }
      case 'tag': s.append(field('Texte', textIn(e, 'text', { max: 24 })), field('Côté', seg([[1, 'Droite'], [-1, 'Gauche']], Math.sign(e.dx ?? 220) || 1, (v) => { e.dx = v * Math.abs(e.dx ?? 220); })),
        field('Longueur du trait', slider(() => Math.abs(e.dx ?? 220), (v) => { e.dx = Math.sign(e.dx ?? 220) * v; }, 40, 500, 5)),
        field('Hauteur du trait', slider(() => e.dy ?? -140, (v) => { e.dy = v; }, -400, 400, 5)),
        h('small', { class: 'hint' }, 'Place le point blanc sur le détail de la photo.')); break;
      case 'steps': {
        const box = h('div', { class: 'at-rows' });
        box.append(h('div', { class: 'at-row at-rowh' }, h('span', {}, 'Étape'), h('span', {}, 'Détail'), h('span', {})));
        e.items.forEach((it, i) => box.append(h('div', { class: 'at-row' }, textIn(it, 't', { max: 30, placeholder: 'Shipped' }), textIn(it, 's', { max: 40, placeholder: 'within 48 h' }),
          h('div', { class: 'at-rowact' }, h('button', { type: 'button', class: 'iconbtn', title: 'Retirer', disabled: e.items.length < 2, onclick: () => { e.items.splice(i, 1); commit(); refresh(); } }, ICON('x'))))));
        if (e.items.length < 6) box.append(h('button', { type: 'button', class: 'btn small', onclick: () => { e.items.push({ t: '', s: '' }); commit(); refresh(); } }, ICON('plus'), 'Ajouter une étape'));
        s.append(box, field('Étapes faites (rond plein)', slider(() => e.done ?? e.items.length - 1, (v) => { e.done = v; }, 0, e.items.length, 1)),
          field('Espace entre les étapes', slider(() => e.gap || 250, (v) => { e.gap = v; }, 140, 400, 5)));
        break;
      }
      case 'advent': s.append(field('Case du jour', slider(() => e.day || 1, (v) => { e.day = v; }, 1, 24, 1, (v) => `${v}`)), h('p', { class: 'at-hint' }, 'Les jours d\'avant sont barrés, la case du jour est blanche avec une étoile.')); break;
      case 'badge': s.append(field('Texte', textIn(e, 'text', { max: 8 })), check(e, 'dark', 'Badge noir'), check(e, 'bold', 'Texte en gras')); break;
      case 'stamp': s.append(field('Texte qui tourne', textIn(e, 'text', { max: 30 }))); break;
      case 'icon': s.append(field('Pictogramme', pictoGrid(e)), field('Couleur', seg([[undefined, 'Blanc'], ['black', 'Noir']], e.tone, (v) => { e.tone = v; })),
        check(e, 'ring', 'Dans un cercle'), field('Épaisseur du trait', slider(() => e.sw || 1.5, (v) => { e.sw = v; }, 0.75, 3, 0.25))); break;
      default: s.append(h('p', { class: 'hint' }, 'Utilise les poignées autour de l\'élément pour changer sa taille.'));
    }
    return s;
  }
  function layoutSection(e) {
    const num = (key, label) => {
      const inp = h('input', { type: 'number', value: Math.round(e[key] ?? 0), step: 1 });
      inp.addEventListener('change', () => { e[key] = Math.round(Number(inp.value) || 0); commit(); refresh(); });
      return h('label', { class: 'at-num' }, h('span', {}, label), inp);
    };
    const al = (where, ic, label) => h('button', { type: 'button', class: 'at-albtn', disabled: e.locked, onclick: () => alignTo(where) }, ICON(ic), h('span', {}, label));
    return h('div', { class: 'at-psec' },
      h('p', { class: 'at-g' }, 'Aligner sur la page'),
      h('div', { class: 'at-align' }, al('left', 'alignl', 'Gauche'), al('hcenter', 'alignc', 'Centre'), al('right', 'alignr', 'Droite'), al('top', 'up', 'Haut'), al('vcenter', 'position', 'Milieu'), al('bottom', 'down', 'Bas')),
      h('p', { class: 'at-g' }, 'Ordre'),
      h('div', { class: 'at-align two' },
        h('button', { type: 'button', class: 'at-albtn', disabled: sel >= story.els.length - 1, onclick: () => order(1) }, ICON('front'), h('span', {}, 'Avancer')),
        h('button', { type: 'button', class: 'at-albtn', disabled: sel <= 0, onclick: () => order(-1) }, ICON('back2'), h('span', {}, 'Reculer'))),
      h('p', { class: 'at-g' }, 'Taille et position'),
      h('div', { class: 'at-nums' }, num('x', 'X'), num('y', 'Y'), e.w != null && e.t !== 'ring' ? num('w', 'L') : null),
      h('p', { class: 'at-g' }, 'Rotation'),
      slider(() => e.rot || 0, (v) => { e.rot = v || undefined; }, -180, 180, 1, (v) => `${v}°`),
      h('p', { class: 'at-g' }, 'Transparence'),
      slider(() => Math.round((e.opacity ?? 1) * 100), (v) => { e.opacity = v / 100; }, 5, 100, 1, (v) => `${v} %`));
  }
  function layersList() {
    if (!story.els.length) return h('p', { class: 'at-empty' }, 'La page est vide : ajoute des éléments depuis Éléments ou Textes.');
    const list = h('div', { class: 'at-layers' });
    let from = -1;
    story.els.map((e, i) => [e, i]).reverse().forEach(([e, i]) => {
      const label = e.t === 'text' ? String(e.text || '').split('\n')[0].slice(0, 28) : e.t === 'partner' ? e.title : ['pill', 'button', 'tape', 'ticker', 'tag', 'badge', 'stamp'].includes(e.t) ? e.text : e.t === 'price' ? e.now : e.t === 'icon' ? PICTOS[e.name]?.[0] : '';
      const th = h('canvas', { width: 96, height: 64 });
      const big = (e.t === 'star' && e.w > 500) || e.t === 'ring' || (['rect', 'shade', 'ticker'].includes(e.t) && e.w >= W) || (e.t === 'image' && e.w >= W);
      try { drawTile(th, { page: big, make: () => clone(e) }); } catch { /* vignette vide */ }
      const row = h('div', { class: `at-layer${i === sel ? ' on' : ''}${e.hidden ? ' off' : ''}`, draggable: 'true' },
        h('span', { class: 'at-lgrip' }, ICON('grip')),
        h('button', { type: 'button', class: 'at-lname', onclick: () => select(i) }, th, h('span', {}, h('b', {}, elName(e)), label ? h('small', {}, label) : null)),
        h('button', { type: 'button', class: 'at-ib', title: e.hidden ? 'Afficher' : 'Masquer', onclick: () => { e.hidden = !e.hidden; commit(); refresh(); } }, ICON(e.hidden ? 'eyeoff' : 'eye')),
        h('button', { type: 'button', class: `at-ib${e.locked ? ' on' : ''}`, title: e.locked ? 'Déverrouiller' : 'Verrouiller', onclick: () => { e.locked = !e.locked; commit(); refresh(); } }, ICON(e.locked ? 'lock' : 'unlock')));
      row.addEventListener('dragstart', (ev) => { from = i; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', 'layer'); });
      row.addEventListener('dragover', (ev) => { if (from >= 0) { ev.preventDefault(); row.classList.add('over'); } });
      row.addEventListener('dragleave', () => row.classList.remove('over'));
      row.addEventListener('drop', (ev) => {
        ev.preventDefault(); if (from < 0 || from === i) return;
        const picked = story.els[sel];
        const [m] = story.els.splice(from, 1); story.els.splice(i, 0, m); from = -1;
        sel = picked ? story.els.indexOf(picked) : -1; commit(); refresh();
      });
      list.append(row);
    });
    return list;
  }
  function renderProps() { if (panel || tab === 'layers') renderDrawer(); }

  // ----- Départ -----
  setState('Enregistré', 'ok');
  setZoom('fit');
  syncHist(); renderDrawer(); renderCtx(); syncVideo();
  if (fresh && vOn()) fontReady.then(() => setTimeout(() => playPreview(0), 400));
  if (fresh) story.els.forEach((e) => e.src && (e.t === 'image' || e.t === 'polaroid') && autoInvert(e));
  fontReady.then(() => { redraw(); tileCanvases.forEach(([c, it]) => (it.raw ? it.raw() : drawTile(c, it))); });
}

// ---------- Page d'accueil de l'Atelier : onglets, recherche, défilement, menu « … » ----------
function home(el) {
  const q = el.querySelector('[data-atl-q]');
  let group = 'all', mine = 'all', showAll = false;
  const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const rows = [...el.querySelectorAll('[data-atl-row]')];
  function filter() {
    const s = norm(q.value.trim());
    let nt = 0;
    rows.forEach((r) => {
      let n = 0;
      r.querySelectorAll('.atl-tpl').forEach((f) => { const on = !s || norm(f.dataset.name).includes(s); f.hidden = !on; n += on; });
      const vis = n > 0 && (group === 'all' || r.dataset.atlRow === group);
      r.hidden = !vis; if (vis) nt += n;
      // Une seule catégorie choisie (ou une recherche) : tous les modèles en grille, comme « Tout voir » sur Canva
      r.classList.toggle('open', group !== 'all' || Boolean(s));
      r.querySelector('.atl-strip').scrollLeft = 0;
    });
    const cards = [...el.querySelectorAll('.atl-card')];
    let ns = 0;
    cards.forEach((c) => {
      const on = (mine === 'all' || c.dataset.fmt === mine) && (!s || norm(c.dataset.name).includes(s));
      c.hidden = !on; if (on) ns++;
      c.classList.toggle('cut', on && !showAll && !s && ns > 10);
    });
    const more = el.querySelector('[data-atl-more]'); if (more) more.hidden = showAll || Boolean(s) || ns <= 10;
    el.querySelector('[data-atl-none-tpl]').hidden = nt > 0;
    const none = el.querySelector('[data-atl-none-st]'); if (none) none.hidden = ns > 0 || !cards.length;
    rows.forEach(arrows);
  }
  const setGroup = (g) => { group = g; el.querySelectorAll('[data-atl-tab]').forEach((x) => x.classList.toggle('on', x.dataset.atlTab === g)); filter(); };
  el.querySelectorAll('[data-atl-tab]').forEach((b) => b.addEventListener('click', () => setGroup(b.dataset.atlTab)));
  el.querySelectorAll('[data-atl-tab-go]').forEach((b) => b.addEventListener('click', () => { setGroup(b.dataset.atlTabGo); document.getElementById('modeles')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  q.addEventListener('input', filter);
  el.querySelectorAll('[data-atl-mine]').forEach((b) => b.addEventListener('click', () => {
    mine = b.dataset.atlMine; el.querySelectorAll('[data-atl-mine]').forEach((x) => x.classList.toggle('on', x === b)); filter();
  }));
  el.querySelector('[data-atl-more]')?.addEventListener('click', () => { showAll = true; filter(); });
  function arrows(r) {
    const strip = r.querySelector('.atl-strip'), [prev, next] = r.querySelectorAll('[data-atl-scroll]');
    prev.disabled = strip.scrollLeft < 4; next.disabled = strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4;
    r.classList.toggle('noscroll', prev.disabled && next.disabled);
  }
  rows.forEach((r) => {
    const strip = r.querySelector('.atl-strip');
    r.querySelectorAll('[data-atl-scroll]').forEach((b) => b.addEventListener('click', () => strip.scrollBy({ left: Number(b.dataset.atlScroll) * strip.clientWidth * 0.8, behavior: 'smooth' })));
    strip.addEventListener('scroll', () => arrows(r), { passive: true });
  });
  addEventListener('resize', () => rows.forEach(arrows));
  filter();
  // Menu « … » d'un design
  let open = null;
  const close = () => { if (open) { open.hidden = true; open.closest('.atl-card').classList.remove('menu'); open = null; } };
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-atl-menu]');
    if (!b) { if (open && !open.contains(ev.target)) close(); return; }
    const pop = b.nextElementSibling, was = open === pop;
    close(); if (was) return;
    pop.hidden = false; open = pop; b.closest('.atl-card').classList.add('menu');
  });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
  // « / » pour aller dans la recherche, comme sur Canva
  document.addEventListener('keydown', (ev) => { if (ev.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { ev.preventDefault(); q.focus(); } });
}
const root = document.querySelector('[data-at-editor]');
if (root) editor(root); else { thumbs(); const hm = document.querySelector('[data-atl]'); if (hm) home(hm); }
})();
