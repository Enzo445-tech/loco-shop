// Atelier : mini Canva pour les stories Instagram 1080 × 1920 (aperçu = image téléchargée).
(() => {
'use strict';
const STAR = ['M 415,1 409,1 407,2 403,6 401,10 399,20 396,27 396,30 391,44 390,51 386,61 384,71 380,81 380,84 377,91 377,94 374,101 374,104 372,107 372,110 357,154 355,157 354,162 352,165 344,187 341,192 341,194 331,214 316,237 312,242 286,267 266,280 254,286 252,286 240,292 213,301 201,303 200,304 197,304 188,307 184,307 179,309 175,309 174,310 170,310 169,311 165,311 159,313 154,313 148,315 143,315 142,316 124,318 123,319 117,319 116,320 110,320 109,321 103,321 102,322 96,322 95,323 88,323 87,324 81,324 80,325 73,325 72,326 48,328 47,329 41,329 40,330 32,330 31,331 23,331 22,332 9,333 5,335 2,338 1,341 2,347 5,350 10,352 34,354 35,355 43,355 44,356 53,356 54,357 62,357 63,358 71,358 72,359 88,360 89,361 95,361 96,362 103,362 104,363 112,363 113,364 120,364 121,365 128,365 129,366 135,366 136,367 150,368 151,369 168,371 169,372 173,372 179,374 184,374 189,376 193,376 194,377 217,382 237,389 257,399 270,408 284,422 295,439 301,456 303,468 304,469 304,475 305,476 306,508 307,509 306,537 305,538 305,551 304,552 302,580 301,581 301,588 300,589 300,596 299,597 299,604 298,605 295,632 294,633 292,651 291,652 291,657 290,658 290,663 289,664 289,669 288,670 288,675 287,676 287,681 285,688 285,694 287,699 290,702 293,703 301,702 307,696 341,631 343,629 354,606 356,604 366,583 368,581 375,566 377,564 377,562 385,549 392,534 394,532 409,503 411,501 413,496 432,464 448,441 460,427 483,407 497,398 522,386 548,377 551,377 555,375 558,375 570,371 574,371 583,368 587,368 588,367 606,364 607,363 612,363 618,361 623,361 624,360 629,360 630,359 640,358 641,357 647,357 648,356 654,356 661,354 667,354 668,353 674,353 675,352 681,352 682,351 688,351 689,350 696,350 697,349 703,349 704,348 711,348 712,347 719,347 720,346 736,345 737,344 743,344 744,343 768,341 769,340 777,340 778,339 786,339 787,338 795,338 796,337 805,337 812,335 817,329 817,324 813,319 807,317 782,315 781,314 772,314 771,313 762,313 761,312 741,311 740,310 731,310 730,309 721,309 720,308 711,308 710,307 701,307 700,306 691,306 690,305 682,305 681,304 673,304 672,303 664,303 663,302 655,302 654,301 645,301 644,300 636,300 635,299 628,299 627,298 620,298 619,297 605,296 604,295 592,294 585,292 579,292 578,291 559,288 558,287 543,284 518,275 502,267 490,259 473,242 466,232 458,217 452,200 452,197 450,193 450,190 447,181 446,172 444,167 443,157 441,151 441,145 440,144 439,134 438,133 438,127 436,120 436,114 435,113 435,107 434,106 434,100 433,99 433,93 432,92 432,86 431,85 431,79 430,78 430,72 429,71 429,65 428,64 428,57 427,56 427,49 426,48 426,41 425,40 425,33 424,32 422,11 419,4 Z', 'M 702,5 698,5 695,9 689,35 682,56 674,73 668,82 655,95 649,99 632,107 614,111 613,112 583,117 581,118 578,122 579,126 583,129 613,133 638,140 652,148 664,159 668,165 675,181 675,184 678,193 679,205 680,206 683,240 684,242 686,243 692,242 694,238 697,221 699,217 699,213 702,206 702,203 710,181 715,171 724,158 734,148 741,143 755,136 771,131 775,131 780,129 784,129 785,128 808,124 811,121 811,116 806,112 787,110 786,109 775,108 774,107 757,104 743,98 729,87 720,74 714,59 714,56 712,52 712,48 710,43 710,39 709,38 705,9 Z'];
const W = 1080, H = 1920, M = 100, SW = 818, SH = 704;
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
};
const FONT = 'AtMono';
const fontReady = (async () => {
  try { const f = new FontFace(FONT, 'url(/fonts/roboto-mono-400.woff2)'); await f.load(); document.fonts.add(f); } catch { /* police du système */ }
})();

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
  if (opt.stroke) { x.strokeStyle = '#fff'; x.lineWidth = Math.max(1.5, 3 * SW / w); STAR_P.forEach((p) => x.stroke(p)); } else { x.fillStyle = '#fff'; STAR_P.forEach((p) => x.fill(p)); }
  x.restore();
}
function cw(x, size) { x.font = `${size}px ${FONT}, ui-monospace, monospace`; return x.measureText('M').width; }
// Texte en chasse fixe, lettre par lettre (espacement des lettres identique partout)
function spaced(x, s, a, b, size, ls, stroke) {
  const w = cw(x, size) + ls * size;
  [...s].forEach((ch, i) => (stroke ? x.strokeText(ch, a + i * w, b) : x.fillText(ch, a + i * w, b)));
  return [...s].length * w - ls * size;
}
function textWidth(x, s, size, ls) { const n = [...s].length; return n ? n * (cw(x, size) + ls * size) - ls * size : 0; }
function wrap(x, text, size, ls, maxW) {
  const out = [];
  String(text ?? '').split('\n').forEach((para) => {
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
const card = (x, a, b, w, h, r = 32) => { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; rrect(x, a + 1, b + 1, w - 2, h - 2, r); x.stroke(); x.restore(); };
const ROW_H = 124, PARTNER_H = 200;

const DRAW = {
  text(x, e) {
    const s = st(e), size = tsize(e), ls = s.ls, lh = size * s.lh, up = e.upper ?? s.upper;
    const lines = wrap(x, up ? String(e.text ?? '').toUpperCase() : e.text, size, ls, e.w);
    x.save(); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = Math.max(2, size * 0.018);
    x.globalAlpha *= e.tone === 'grey' ? 0.6 : e.tone === 'white' ? 1 : s.alpha; x.textBaseline = 'middle';
    lines.forEach((l, i) => {
      const tw = textWidth(x, l, size, ls);
      const a = e.align === 'center' ? e.x + (e.w - tw) / 2 : e.align === 'right' ? e.x + e.w - tw : e.x;
      spaced(x, l, a, e.y + i * lh + lh / 2, size, ls, s.outline);
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h: Math.max(lh, lines.length * lh) };
  },
  star(x, e) { star(x, e.x, e.y, e.w, { stroke: e.stroke }); return { x: e.x, y: e.y, w: e.w, h: e.w * SH / SW }; },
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
      x.save(); x.strokeStyle = 'rgba(255,255,255,.3)'; x.setLineDash([14, 12]); x.lineWidth = 2; rrect(x, e.x + 1, e.y + 1, e.w - 2, h - 2, 32); x.stroke(); x.restore();
      const sw = Math.min(e.w, h) * 0.35;
      x.save(); x.globalAlpha *= 0.2; star(x, e.x + (e.w - sw) / 2, e.y + (h - sw * SH / SW) / 2, sw); x.restore();
      return { x: e.x, y: e.y, w: e.w, h };
    }
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    const k = e.fit === 'cover' ? Math.max(e.w / iw, h / ih) : Math.min(e.w / iw, h / ih);
    const dw = iw * k, dh = ih * k, dx = e.x + (e.w - dw) / 2, dy = e.y + (h - dh) / 2;
    x.save();
    const r = e.round === false || e.invert ? 0 : 32;
    if (e.fit === 'cover') { rrect(x, e.x, e.y, e.w, h, r); x.clip(); } else if (r) { rrect(x, dx, dy, dw, dh, r); x.clip(); }
    x.drawImage(im, dx, dy, dw, dh);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  rows(x, e) {
    const rows = e.rows || [], h = Math.max(1, rows.length) * ROW_H, p = 44;
    card(x, e.x, e.y, e.w, h);
    x.save(); x.textBaseline = 'alphabetic';
    rows.forEach((r, i) => {
      const yb = e.y + i * ROW_H + ROW_H / 2 + 14;
      if (i) { x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(e.x + p, e.y + i * ROW_H, e.w - 2 * p, 1); }
      x.fillStyle = 'rgba(255,255,255,.6)'; spaced(x, String(r.k || ''), e.x + p, yb - 2, 26, 0);
      x.fillStyle = '#fff'; const v = String(r.v || ''); spaced(x, v, e.x + e.w - p - textWidth(x, v, 44, -0.02), yb + 2, 44, -0.02);
    });
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  button(x, e) {
    const h = e.h || 110;
    card(x, e.x, e.y, e.w, h, Math.min(40, h / 2));
    x.save(); x.fillStyle = '#fff'; x.textBaseline = 'middle';
    const t = String(e.text || '') + (e.arrow ? '  →' : ''), tw = textWidth(x, t, 32, 0.02);
    spaced(x, t, e.x + (e.w - tw) / 2, e.y + h / 2, 32, 0.02);
    x.restore();
    return { x: e.x, y: e.y, w: e.w, h };
  },
  pill(x, e) {
    const k = e.scale || 1, size = 24 * k, h = 64 * k, pad = 34 * k, t = String(e.text || '').toUpperCase();
    const w = textWidth(x, t, size, 0.16) + 2 * pad;
    card(x, e.x, e.y, w, h, h / 2);
    x.save(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; spaced(x, t, e.x + pad, e.y + h / 2 + 1, size, 0.16); x.restore();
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
  line(x, e) { x.save(); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(e.x, e.y, e.w, 2); x.restore(); return { x: e.x, y: e.y - 12, w: e.w, h: 26 }; },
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
  circle(x, e) { x.save(); x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(e.x + e.w / 2, e.y + e.w / 2, e.w / 2 - 1, 0, Math.PI * 2); x.stroke(); x.restore(); return { x: e.x, y: e.y, w: e.w, h: e.w }; },
};
const NAMES = { text: 'Texte', star: 'Étoile', ring: 'Cercle Europe', image: 'Photo', rows: 'Dimensions', button: 'Bouton', pill: 'Pastille', price: 'Prix', partner: 'Transporteur', logos: 'Logos', lockup: 'Étoile × logo', line: 'Trait', arrow: 'Flèche', box: 'Cadre', circle: 'Cercle' };

// ---------- Modèles validés : ce sont des éléments ordinaires (rôles pour « Remplir avec un article ») ----------
const TITLE_Y = 362;
const head = (f) => [
  { t: 'text', role: 'label', style: 'label', x: M, y: 300, w: W - 2 * M, text: f.label },
  { t: 'text', role: 'title', style: 'title', x: M, y: TITLE_Y, w: W - 2 * M, text: f.title },
];
const titleBottom = (t) => TITLE_Y + String(t || '').split('\n').length * 84 * 1.12;
const bigStar = (side) => side === 'left' ? [{ t: 'star', x: -215, y: 1279, w: 1000 }] : side === 'right' ? [{ t: 'star', x: 400, y: 1279, w: 1000 }] : [];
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
};

// Ancien format (champs de modèle ou page libre) → liste d'éléments
function upgrade(d) {
  d = d && typeof d === 'object' ? d : {};
  if (d.v === 2 && Array.isArray(d.els)) return inferRoles(d);
  const tpl = TEMPLATES[d.tpl] ? d.tpl : 'free';
  let els;
  if (d.free || (tpl === 'free' && Array.isArray(d.els))) els = d.els || [];
  else els = TEMPLATES[tpl].build({ ...TEMPLATES[tpl].defaults, ...(d.fields || {}) });
  return inferRoles({ v: 2, tpl, els });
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
function render(x, story, opt = {}) {
  x.save();
  x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
  story.els.forEach((e) => {
    const f = DRAW[e.t];
    if (!f || (e.hidden && !opt.ghost)) { e._box = null; return; }
    x.save(); x.globalAlpha = opt.skip === e ? 0 : (e.opacity ?? 1) * (e.hidden ? 0.25 : 1);
    e._box = f(x, e);
    x.restore();
  });
  x.restore();
}

// ---------- Vignettes (page de liste) ----------
function thumbs() {
  const list = [...document.querySelectorAll('canvas[data-at-thumb]')];
  if (!list.length) return;
  const draw = () => list.forEach((c) => {
    let d;
    if (c.dataset.tpl) d = { tpl: c.dataset.tpl };
    else { try { d = JSON.parse(c.nextElementSibling?.textContent || '{}'); } catch { d = {}; } }
    const x = c.getContext('2d'); x.setTransform(c.width / W, 0, 0, c.height / H, 0, 0); render(x, upgrade(d));
  });
  let t; assetHooks.add(() => { clearTimeout(t); t = setTimeout(draw, 60); });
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
const clone = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k.startsWith('_') ? undefined : v)));
const slug = (s) => String(s || 'story').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'story';
const elName = (e) => (e.t === 'text' ? st(e).name : NAMES[e.t] || 'Élément');
const LEFT_TYPES = new Set(['text', 'rows', 'partner', 'button', 'pill', 'price', 'logos', 'lockup', 'line', 'box']);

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
const GALLERY = {
  el: [
    ['Dimensions et prix', [
      { n: 'Dimensions · 2 lignes', make: () => ({ t: 'rows', w: W - 2 * M, rows: rows(['Length', '50 cm'], ['Width', '4 mm']) }) },
      { n: 'Dimensions · 3 lignes', make: () => ({ t: 'rows', w: W - 2 * M, rows: rows(['Length', '50 cm'], ['Width', '4 mm'], ['Weight', '6 g']) }) },
      { n: 'Prix', make: () => ({ t: 'price', w: 700, now: '€29.90', was: '' }) },
      { n: 'Prix barré', make: () => ({ t: 'price', w: 700, now: '€29.90', was: '€39.90' }) },
    ]],
    ['Transporteurs', [
      { n: 'Mondial Relay', make: () => ({ t: 'partner', w: W - 2 * M, logo: 'mr', title: LOGOS.mr.title, sub: LOGOS.mr.sub }) },
      { n: 'Colissimo', make: () => ({ t: 'partner', w: W - 2 * M, logo: 'col', title: LOGOS.col.title, sub: LOGOS.col.sub }) },
      { n: 'Logos des transporteurs', make: () => ({ t: 'logos', w: W - 2 * M, h: 160, items: ['mr', 'col'] }) },
      { n: 'Étoile × Mondial Relay', make: () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'mr' }) },
      { n: 'Étoile × Colissimo', make: () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'col' }) },
    ]],
    ['Paiement', [
      { n: 'Étoile × Stripe', make: () => ({ t: 'lockup', w: W - 2 * M, h: 250, logo: 'stripe' }) },
      { n: 'Moyens de paiement', make: () => ({ t: 'logos', w: W - 2 * M, h: 130, items: ['pay'] }) },
    ]],
    ['Boutons et pastilles', [
      { n: 'Bouton', make: () => ({ t: 'button', w: W - 2 * M, h: 110, text: 'Shop now' }) },
      { n: 'Bouton avec flèche', make: () => ({ t: 'button', w: W - 2 * M, h: 110, text: 'Link in bio', arrow: true }) },
      { n: 'Pastille', make: () => ({ t: 'pill', text: 'New drop' }) },
      { n: 'Pastille', make: () => ({ t: 'pill', text: 'Limited edition' }) },
      { n: 'Pastille', make: () => ({ t: 'pill', text: 'Sold out' }) },
      { n: 'Pastille', make: () => ({ t: 'pill', text: 'Back in stock' }) },
    ]],
    ['Étoiles et formes', [
      { n: 'Grande étoile à droite', page: true, make: () => ({ t: 'star', x: 400, y: 1279, w: 1000 }) },
      { n: 'Grande étoile à gauche', page: true, make: () => ({ t: 'star', x: -215, y: 1279, w: 1000 }) },
      { n: 'Étoile', make: () => ({ t: 'star', w: 260 }) },
      { n: 'Étoile contour', make: () => ({ t: 'star', w: 260, stroke: true }) },
      { n: 'Cercle Europe coupé', page: true, make: () => ({ t: 'ring', x: 790, y: 1105, r: 290, s: 72 }) },
      { n: 'Cercle Europe centré', page: true, make: () => ({ t: 'ring', x: 540, y: 1090, r: 255, s: 72 }) },
      { n: 'Trait', make: () => ({ t: 'line', w: W - 2 * M }) },
      { n: 'Flèche', make: () => ({ t: 'arrow', w: 260, dir: 'right' }) },
      { n: 'Flèche vers le bas', make: () => ({ t: 'arrow', w: 200, dir: 'down' }) },
      { n: 'Cadre', make: () => ({ t: 'box', w: W - 2 * M, h: 500, radius: 32 }) },
      { n: 'Cercle', make: () => ({ t: 'circle', w: 400 }) },
    ]],
  ],
  txt: [
    ['Styles de texte', Object.entries(STYLES).map(([k, s]) => ({ n: s.name, make: () => ({ t: 'text', style: k, text: s.sample, w: k === 'outline' || k === 'big' ? 700 : W - 2 * M }) }))],
    ['Ensembles', [
      { n: 'Petit titre + titre', page: true, fit: true, make: () => head({ label: 'Label', title: 'Your title.' }) },
      { n: 'Titre + texte', page: true, fit: true, make: () => [{ t: 'text', style: 'title', x: M, y: TITLE_Y, w: W - 2 * M, text: 'Your title.' }, { t: 'text', style: 'body', x: M, y: TITLE_Y + 140, w: W - 2 * M, text: 'A short sentence to explain.' }] },
      { n: 'Grand chiffre + texte', page: true, fit: true, make: () => [{ t: 'text', style: 'outline', x: M, y: 300, w: 700, text: '01' }, { t: 'text', style: 'title', x: M, y: 580, w: W - 2 * M, text: 'Choose your\npickup point.' }] },
    ]],
  ],
};

// ---------- Éditeur ----------
function editor(root) {
  const id = root.dataset.id;
  const titleIn = document.querySelector('[data-at-title]'), stateEl = document.querySelector('[data-at-state]');
  let story; try { story = upgrade(JSON.parse(document.querySelector('[data-at-data]').textContent || '{}')); } catch { story = upgrade({}); }
  if (story.tpl === 'free' && !story.els.length && !story.touched) story.els = TEMPLATES.free.build(TEMPLATES.free.defaults);

  // ----- Interface -----
  const rail = h('nav', { class: 'at-rail' });
  const drawer = h('aside', { class: 'at-drawer' });
  const ctxBar = h('div', { class: 'at-ctx' });
  const canvas = h('canvas', { width: W, height: H }), x = canvas.getContext('2d');
  const hoverBox = h('div', { class: 'at-hover', hidden: true });
  const HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  const selBox = h('div', { class: 'at-sel', hidden: true }, HANDLES.map((k) => h('i', { class: `at-hd at-hd-${k}`, 'data-h': k })));
  const overlay = h('div', { class: 'at-ov' }, hoverBox, selBox);
  const actBar = h('div', { class: 'at-act', hidden: true });
  const wrapEl = h('div', { class: 'at-canvas-wrap' }, canvas, overlay, actBar);
  const pad = h('div', { class: 'at-pad' }, wrapEl);
  const stage = h('div', { class: 'at-stage' }, pad);
  const zoomLbl = h('span', { class: 'at-zl' });
  const zoomBar = h('div', { class: 'at-zoom' },
    h('button', { type: 'button', title: 'Dézoomer (⌘−)', onclick: () => setZoom(k() / 1.25) }, ICON('minus')), zoomLbl,
    h('button', { type: 'button', title: 'Zoomer (⌘+)', onclick: () => setZoom(k() * 1.25) }, ICON('plus')),
    h('span', { class: 'at-zdiv' }),
    h('button', { type: 'button', class: 'at-zfit', title: 'Ajuster à l\'écran (⌘0)', onclick: () => setZoom('fit') }, ICON('expand')));
  const center = h('div', { class: 'at-center' }, ctxBar, stage, zoomBar);
  root.append(rail, drawer, center);

  let sel = -1, hover = -1, guides = [], drag = null, editing = null, products = null, uploads = null;
  let tab = 'el', panel = null, posTab = 'arrange', dirty = false, saving = false, zoom = 'fit', dragItem = null, prodView = null, query = '';

  // ----- Dessin -----
  let raf = 0;
  const redraw = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(paint); };
  assetHooks.add(redraw);
  function paint() {
    render(x, story, { skip: editing?.el });
    if (guides.length) {
      x.save(); x.strokeStyle = '#ff3d7f'; x.lineWidth = Math.max(2, 1.5 / k()); x.setLineDash([12, 8]);
      guides.forEach(([o, v]) => { x.beginPath(); if (o === 'v') { x.moveTo(v, 0); x.lineTo(v, H); } else { x.moveTo(0, v); x.lineTo(W, v); } x.stroke(); });
      x.restore();
    }
    placeOverlay();
  }
  const pct = (b) => ({ left: `${b.x / W * 100}%`, top: `${b.y / H * 100}%`, width: `${b.w / W * 100}%`, height: `${b.h / H * 100}%` });
  function placeOverlay() {
    const e = story.els[sel], hv = story.els[hover];
    if (e?._box && !editing) {
      Object.assign(selBox.style, pct(e._box)); selBox.hidden = false;
      selBox.classList.toggle('locked', Boolean(e.locked));
      const rs = RS[e.t] || {};
      selBox.querySelectorAll('.at-hd').forEach((d) => {
        const hd = d.dataset.h, corner = hd.length === 2;
        d.hidden = e.locked || (corner ? !rs.corners : (hd === 'e' || hd === 'w') ? !rs.sides : rs.sides !== 'xy');
      });
    } else selBox.hidden = true;
    if (e?._box && !editing && !drag) {
      const b = e._box, below = b.y < 190;
      actBar.hidden = false; actBar.classList.toggle('below', below);
      Object.assign(actBar.style, { left: `${(b.x + b.w / 2) / W * 100}%`, top: `${(below ? b.y + b.h : b.y) / H * 100}%` });
    } else actBar.hidden = true;
    if (hv?._box && hover !== sel && !drag) { Object.assign(hoverBox.style, pct(hv._box)); hoverBox.hidden = false; } else hoverBox.hidden = true;
  }

  // ----- Zoom -----
  const fitK = () => { const r = stage.getBoundingClientRect(); return Math.max(0.1, Math.min((r.width - 96) / W, (r.height - 150) / H)); };
  const k = () => (zoom === 'fit' ? fitK() : zoom);
  function setZoom(z) {
    zoom = z === 'fit' ? 'fit' : Math.min(2, Math.max(0.15, z));
    const kk = k();
    wrapEl.style.width = `${Math.round(W * kk)}px`; wrapEl.style.height = `${Math.round(H * kk)}px`;
    zoomLbl.textContent = `${Math.round(kk * 100)} %`;
    stage.classList.toggle('fit', zoom === 'fit');
    if (editing) finishEdit(true);
  }
  new ResizeObserver(() => { if (zoom === 'fit') setZoom('fit'); }).observe(stage);

  // ----- Historique et enregistrement -----
  const snap = () => JSON.stringify({ tpl: story.tpl, els: clone(story.els) });
  let hist = [snap()], hpos = 0, commitT;
  function markDirty() { dirty = true; setState('Modifications non enregistrées'); clearTimeout(saveT); saveT = setTimeout(save, 1500); }
  function commit() {
    clearTimeout(commitT);
    const s = snap(); if (s === hist[hpos]) return;
    hist = hist.slice(0, hpos + 1); hist.push(s); if (hist.length > 120) hist.shift(); hpos = hist.length - 1;
    markDirty(); syncHist();
  }
  const commitSoon = () => { clearTimeout(commitT); commitT = setTimeout(commit, 500); };
  function live() { redraw(); markDirty(); commitSoon(); }
  function restore(i) {
    hpos = i; const d = JSON.parse(hist[hpos]); story.tpl = d.tpl; story.els = d.els;
    if (sel >= story.els.length) sel = -1; hover = -1;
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
      const r = await fetch(`/admin/atelier/${id}/save`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: titleIn.value, data: { v: 2, tpl: story.tpl, touched: true, els: clone(story.els) } }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || `Erreur ${r.status}`);
      dirty = false; setState('Enregistré', 'ok');
    } catch (err) { setState(`Pas enregistré : ${err.message}`, 'err'); }
    saving = false;
  }
  titleIn.addEventListener('input', markDirty);
  document.querySelector('[data-at-undo]').addEventListener('click', undo);
  document.querySelector('[data-at-redo]').addEventListener('click', redo);
  const undoBtn = document.querySelector('[data-at-undo]'), redoBtn = document.querySelector('[data-at-redo]');
  const syncHist = () => { undoBtn.disabled = hpos <= 0; redoBtn.disabled = hpos >= hist.length - 1; };
  window.addEventListener('beforeunload', (ev) => { if (dirty) { ev.preventDefault(); ev.returnValue = ''; } });

  // Téléchargement : image nette, sans cadre de sélection
  document.querySelector('[data-at-download]').addEventListener('click', async () => {
    if (editing) finishEdit(true);
    await fontReady;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    render(c.getContext('2d'), { els: story.els.map((e) => ({ ...e })) });
    redraw();
    c.toBlob((b) => {
      const a = h('a', { href: URL.createObjectURL(b), download: `${slug(titleIn.value)}.png` });
      document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    }, 'image/png');
  });

  // ----- Sélection -----
  function select(i) {
    if (editing) finishEdit(true);
    if (i === sel) return;
    sel = i;
    if (panel && (sel < 0 || panel === 'edit' && !hasEdit(cur()))) panel = null, renderDrawer(); else renderProps();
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
      if (at) { e.x = Math.round(at[0] - b.w / 2); e.y = Math.round(at[1] - b.h / 2); }
      else {
        e.x = Math.round(LEFT_TYPES.has(e.t) || b.w >= W - 2 * M ? M : (W - b.w) / 2);
        const y = freeSpot({ x: e.x + b.x, w: b.w, h: b.h });
        if (y != null) e.y = Math.round(y - b.y);
        else {
          e.y = Math.round(H / 2 - b.h / 2);
          while (story.els.some((o) => o.x === e.x && o.y === e.y)) e.y += 40;
        }
      }
    }
    if (made.some((e) => e.t === 'image' && e.src)) made.forEach((e) => e.t === 'image' && autoInvert(e));
    story.els.push(...made); sel = story.els.length - 1; story.touched = true;
    commit(); refresh();
  }
  // Première place libre de la page (de haut en bas, entre les marges), sans chevaucher un autre élément
  function freeSpot(r) {
    render(x, story);
    const obst = story.els.filter((o) => o._box && !o.hidden && !(o.t === 'star' && o.w > 500) && o.t !== 'ring').map((o) => o._box);
    const G = 40;
    for (let y = 300; y + r.h <= 1620; y += 4) {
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
  function remove() { if (sel < 0) return; story.els.splice(sel, 1); sel = -1; commit(); refresh(); }
  function duplicate() {
    const e = cur(); if (!e) return;
    const c = clone(e); delete c.role; c.x += 40; c.y += 40; c.locked = false;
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
    const dy = where === 'top' ? 300 - b.y : where === 'bottom' ? 1620 - (b.y + b.h) : where === 'vcenter' ? (H - b.h) / 2 - b.y : 0;
    e.x = Math.round(e.x + dx); e.y = Math.round(e.y + dy); commit(); refresh();
  }
  const CLIP = 'loco_at_clip';
  function copy() { const e = cur(); if (e) try { localStorage.setItem(CLIP, JSON.stringify(clone(e))); setState('Élément copié'); } catch { /* rien */ } }
  function paste() {
    let e; try { e = JSON.parse(localStorage.getItem(CLIP) || 'null'); } catch { e = null; }
    if (!e || !DRAW[e.t]) return;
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
    text: { sides: 'x', corners: 'ratio' }, image: { sides: 'xy', corners: 'ratio' }, star: { corners: 'ratio' }, ring: { corners: 'ratio' },
    circle: { corners: 'ratio' }, pill: { corners: 'ratio' }, price: { sides: 'x', corners: 'ratio' }, arrow: { corners: 'ratio' },
    rows: { sides: 'x' }, partner: { sides: 'x' }, line: { sides: 'x' },
    button: { sides: 'xy' }, logos: { sides: 'xy' }, lockup: { sides: 'xy' }, box: { sides: 'xy', corners: 'free' },
  };
  function snapLines() {
    const xs = [M, W / 2, W - M], ys = [300, H / 2, 1620];
    story.els.forEach((o, j) => { if (j === sel || !o._box || o.hidden) return; const b = o._box; xs.push(b.x, b.x + b.w / 2, b.x + b.w); ys.push(b.y, b.y + b.h / 2, b.y + b.h); });
    return { xs, ys };
  }
  function snapOne(vals, lines, T) {
    let best = null;
    vals.forEach((v) => lines.forEach((g) => { const d = g - v; if (Math.abs(d) < T && (!best || Math.abs(d) < Math.abs(best[0]))) best = [d, g]; }));
    return best;
  }
  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const p = toStory(ev);
    let i = hit(p);
    const s = cur();
    if (s && !s.locked && inBox(s._box, p)) i = sel;
    select(i);
    if (i < 0) return;
    const e = story.els[i];
    if (e.locked) return;
    drag = { mode: 'move', p, start: clone(e), box: { ...e._box }, moved: false, lines: snapLines() };
    ev.preventDefault();
  });
  selBox.addEventListener('pointerdown', (ev) => {
    const hd = ev.target.closest('.at-hd'); if (!hd) return;
    const e = cur(); if (!e || e.locked) return;
    ev.preventDefault(); ev.stopPropagation();
    drag = { mode: 'resize', h: hd.dataset.h, p: toStory(ev), start: clone(e), box: { ...e._box }, moved: false, lines: snapLines() };
  });
  window.addEventListener('pointermove', (ev) => {
    if (!drag) {
      if (ev.target !== canvas) { if (hover !== -1) { hover = -1; placeOverlay(); } return; }
      const i = hit(toStory(ev));
      canvas.style.cursor = i >= 0 ? 'move' : 'default';
      if (i !== hover) { hover = i; placeOverlay(); }
      return;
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
    const rs = RS[e.t] || {}, sx = hd.includes('w') ? -1 : hd.includes('e') ? 1 : 0, sy = hd.includes('n') ? -1 : hd.includes('s') ? 1 : 0;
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
      case 'text': if (corner) { e.scale = +(((s.scale || 1) * f).toFixed(3)); e.w = Math.round(s.w * f); } else e.w = Math.round(nb.w); e.x = Math.round(s.x + ox); e.y = Math.round(s.y + oy); break;
      case 'image': case 'box': Object.assign(e, { x: Math.round(nb.x), y: Math.round(nb.y), w: Math.round(nb.w), h: Math.round(nb.h) }); break;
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
    const moved = drag.moved; drag = null; guides = [];
    if (moved) { commit(); renderProps(); }
    redraw();
  });
  stage.addEventListener('pointerdown', (ev) => { if (ev.target === stage || ev.target === pad) select(-1); });

  // ----- Écrire directement sur la story (double-clic) -----
  canvas.addEventListener('dblclick', (ev) => {
    const p = toStory(ev), i = hit(p);
    if (i < 0) return;
    select(i); startEdit(story.els[i], p);
  });
  function startEdit(e, p) {
    if (!e?._box || e.locked) return;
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
      Object.assign(css, { fontSize: `${size * kk}px`, lineHeight: String(s.lh), letterSpacing: `${s.ls * size * kk}px`, textAlign: e.align || 'left', textTransform: (e.upper ?? s.upper) ? 'uppercase' : 'none', opacity: e.tone === 'grey' ? 0.6 : e.tone === 'white' ? 1 : s.alpha });
      if (s.outline) Object.assign(css, { color: 'transparent', webkitTextStroke: `${Math.max(1, size * 0.018 * kk)}px #fff`, caretColor: '#fff' });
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
    rail.replaceChildren(...TABS.map(([key, ic, label]) => h('button', { type: 'button', class: !panel && tab === key ? 'on' : '', onclick: () => {
      if (!panel && tab === key && key === 'prod' && prodView) prodView = null;
      tab = key; panel = null; query = ''; renderDrawer(); renderCtx();
    } }, ICON(ic), h('span', {}, label))));
  }
  const tileCanvases = [];
  let tileT;
  assetHooks.add(() => { clearTimeout(tileT); tileT = setTimeout(() => tileCanvases.forEach(([c, it]) => c.isConnected && (it.raw ? it.raw() : drawTile(c, it))), 80); });
  function tile(item) {
    const c = h('canvas', { width: 320, height: 240 });
    const b = h('button', { type: 'button', class: 'at-tile', draggable: 'true', title: `${item.n} · clique ou glisse sur la story`, tabindex: '-1', onmousedown: (ev) => ev.preventDefault(), onclick: () => addItem(item) }, h('span', { class: 'at-tbox' }, c), h('span', { class: 'at-tn' }, item.n));
    b.addEventListener('dragstart', (ev) => { dragItem = item; ev.dataTransfer.setData('text/plain', item.n); ev.dataTransfer.effectAllowed = 'copy'; });
    b.addEventListener('dragend', () => { dragItem = null; });
    tileCanvases.push([c, item]); drawTile(c, item);
    return b;
  }
  const drawerHead = (t, sub) => h('div', { class: 'at-dh' }, h('b', {}, t), sub ? h('small', {}, sub) : null);
  function gallery(groups) {
    const q = query.trim().toLowerCase();
    const out = [];
    groups.forEach(([g, items]) => {
      const list = items.filter((it) => !q || `${it.n} ${g}`.toLowerCase().includes(q));
      if (!list.length) return;
      out.push(h('p', { class: 'at-g' }, g), h('div', { class: 'at-tiles' }, list.map(tile)));
    });
    if (!out.length) out.push(h('p', { class: 'at-empty' }, 'Aucun élément ne correspond.'));
    return out;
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
      drawer.append(h('div', { class: 'at-tpl-grid' }, Object.entries(TEMPLATES).map(([key, T]) => {
        const c = h('canvas', { width: 270, height: 480 });
        const tc = c.getContext('2d'); tc.setTransform(270 / W, 0, 0, 480 / H, 0, 0);
        const doDraw = () => render(tc, { els: T.build(T.defaults) });
        doDraw(); tileCanvases.push([c, { make: () => [], page: true, raw: doDraw }]);
        return h('button', { type: 'button', class: `at-tplb${story.tpl === key ? ' on' : ''}`, onclick: () => {
          if (story.els.length && !confirm(`Remplacer la page par le modèle « ${T.name} » ? (⌘Z pour revenir en arrière)`)) return;
          story.tpl = key; story.els = T.build(T.defaults); sel = -1; story.touched = true;
          if (autoTitle()) titleIn.value = T.name;
          commit(); refresh(); renderDrawer();
        } }, h('span', { class: 'at-tbox' }, c), h('b', {}, T.name));
      })));
    }
    if (tab === 'el') {
      const box = h('div', {});
      const fill = () => { tileCanvases.length = 0; box.replaceChildren(...gallery(GALLERY.el)); };
      drawer.append(h('div', { class: 'at-dtop' }, searchBox('Rechercher un élément', fill)), box); fill();
    }
    if (tab === 'txt') {
      drawer.append(h('div', { class: 'at-dtop' }, drawerHead('Textes', 'Clique pour ajouter, puis double-clique pour écrire.')),
        h('div', { class: 'at-qts' }, quickText('title', 'Ajouter un titre', 'q-title'), quickText('label', 'AJOUTER UN PETIT TITRE', 'q-label'), quickText('body', 'Ajouter du texte', 'q-body')),
        ...gallery([['Grands chiffres', GALLERY.txt[0][1].filter((it) => /Très grand|Contour/.test(it.n))], GALLERY.txt[1]]));
    }
    if (tab === 'prod') productsDrawer();
    if (tab === 'up') uploadsDrawer();
    if (tab === 'layers') drawer.append(h('div', { class: 'at-dtop' }, drawerHead('Calques', 'En haut de la liste = devant. Glisse une ligne pour changer l\'ordre.')), layersList());
  }
  // Panneaux qui s'ouvrent dans la colonne de gauche pour l'élément choisi
  function openPanel(name) { panel = panel === name ? null : name; renderDrawer(); renderCtx(); }
  const panelHead = (title) => h('div', { class: 'at-ph' },
    h('b', {}, title),
    h('button', { type: 'button', class: 'at-ib dark', title: 'Fermer', onclick: () => { panel = null; renderDrawer(); renderCtx(); } }, ICON('x')));
  const hasEdit = (e) => e && ['rows', 'partner', 'logos', 'lockup', 'image', 'price', 'button', 'pill', 'ring', 'box', 'text'].includes(e.t);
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
    if (d) d.y = 1620 - Math.max(1, d.rows.length) * ROW_H;
    if (t?._box && ph && ph.x === M && ph.w === W - 2 * M) {
      const top = t._box.y + t._box.h + 70, bottom = (d ? d.y : 1620) - 50;
      if (bottom - top > 200) { ph.y = Math.round(top); ph.h = Math.round(bottom - top); }
    }
  }
  function fillWithProduct(p, size) {
    // Ce qui manque sur la page est ajouté à sa place (titre en haut, photo au milieu, dimensions en bas)
    if (!role('title')) story.els.push({ t: 'text', role: 'title', style: 'title', x: M, y: TITLE_Y, w: W - 2 * M, text: '' });
    if (!role('photo') && p.images[0]) story.els.push({ t: 'image', role: 'photo', src: '', x: M, y: 620, w: W - 2 * M, h: 700 });
    if (!role('dims') && p.dims.length) story.els.push({ t: 'rows', role: 'dims', x: M, y: 1500, w: W - 2 * M, rows: [] });
    story.touched = true;
    const t = role('title'), l = role('label'), ph = role('photo'), d = role('dims');
    if (t) t.text = titleFromName(p.name);
    if (l) l.text = size ? `Size ${size}` : p.sizes[0] ? `Size ${p.sizes[0]}` : l.text;
    if (ph && p.images[0]) { ph.src = p.images[0]; autoInvert(ph); }
    if (d && p.dims.length) d.rows = p.dims.slice(0, 8).map(([kk, v]) => ({ k: kk, v }));
    if (autoTitle()) { titleIn.value = titleFromName(p.name).replace('\n', ' ').replace(/\.$/, ''); story._autoTitle = titleIn.value; }
    relayoutProduct(); commit(); refresh();
  }
  function useImage(key) {
    const e = cur();
    if (e?.t === 'image' && !e.locked) { e.src = key; e.invert = false; autoInvert(e); commit(); refresh(); return; }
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
    const imgSel = cur()?.t === 'image';
    const hasRoles = true;
    drawer.append(h('button', { type: 'button', class: 'at-backlink', onclick: () => { prodView = null; renderDrawer(); } }, ICON('back'), 'Tous les articles'),
      drawerHead(p.name, p.hidden ? 'Article masqué sur le site' : ''));
    if (hasRoles) drawer.append(h('div', { class: 'at-dsec' }, h('button', { type: 'button', class: 'btn primary at-full', onclick: () => fillWithProduct(p) }, ICON('check'), 'Remplir la story avec cet article'),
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
    if (uploads.length) drawer.append(h('p', { class: 'at-g' }, cur()?.t === 'image' ? 'Tes images · clique pour remplacer la photo choisie' : 'Tes images'),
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
  const tb = (ic, title, onclick, extra = {}) => h('button', { type: 'button', class: `at-tb${extra.on ? ' on' : ''}${extra.label && !ic ? ' txt' : ''}`, title, onclick, disabled: extra.disabled }, ic ? ICON(ic) : null, extra.label ? h('span', {}, extra.label) : null);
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
  function renderCtx() {
    const e = cur();
    closePop(); renderAct();
    ctxBar.replaceChildren();
    ctxBar.classList.toggle('idle', !e);
    if (!e) { ctxBar.append(h('span', { class: 'at-tip' }, 'Clique sur un élément pour le modifier · double-clic pour écrire')); return; }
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
        [[undefined, 'Selon le style', 'auto'], ['white', 'Blanc', 'white'], ['grey', 'Gris', 'grey']].forEach(([v, l, c]) => p.append(popItem(l, (e.tone || undefined) === v, () => apply(() => { e.tone = v; }), h('i', { class: `at-sw sw-${c}` }))));
      }) }, h('i', { class: `at-sw sw-${tone}` }));
      items.push(styleBtn, stepper(String(tsize(e)), 'Taille du texte', () => scaleBy(e, -0.1), () => scaleBy(e, 0.1)), tdiv(),
        colBtn,
        tb({ left: 'alignl', center: 'alignc', right: 'alignr' }[al], 'Alignement', () => apply(() => { e.align = next; })),
        tb('textcase', 'Tout en majuscules', () => apply(() => { e.upper = !(e.upper ?? s.upper); }), { on: e.upper ?? s.upper }));
    }
    if (e.t === 'image') {
      items.push(tb('image', 'Remplacer la photo', () => { tab = 'prod'; panel = null; renderDrawer(); }, { label: 'Remplacer' }), tdiv(),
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
    if (items.length) items.push(tdiv());
    items.push(opacityBtn(e), tb('position', 'Position, alignement et calques', () => openPanel('pos'), { label: 'Position', on: panel === 'pos' }));
    ctxBar.append(...items);
  }
  // Petite barre au-dessus de l'élément choisi
  function renderAct() {
    const e = cur();
    actBar.replaceChildren();
    if (!e) return;
    const ab = (ic, title, onclick, cls = '') => h('button', { type: 'button', class: cls, title, onmousedown: (ev) => ev.stopPropagation(), onpointerdown: (ev) => ev.stopPropagation(), onclick }, ICON(ic));
    if (e.locked) { actBar.append(ab('lock', 'Déverrouiller', () => apply(() => { e.locked = false; }), 'on')); return; }
    const more = ab('more', 'Plus', () => pop(more, (p) => {
      p.append(popItem('Avancer', false, () => { closePop(); order(1); }, ICON('up')), popItem('Reculer', false, () => { closePop(); order(-1); }, ICON('down')),
        popItem('Au premier plan', false, () => { closePop(); order('top'); }, ICON('front')), popItem('À l\'arrière-plan', false, () => { closePop(); order('bottom'); }, ICON('back2')),
        h('hr'), popItem('Copier  ⌘C', false, () => { closePop(); copy(); }, ICON('copy')), popItem('Coller  ⌘V', false, () => { closePop(); paste(); }, ICON('clear')));
    }));
    actBar.append(ab('copy', 'Dupliquer (⌘D)', duplicate), ab('lock', 'Verrouiller', () => apply(() => { e.locked = true; })), ab('trash', 'Supprimer (Suppr)', remove), more);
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
      case 'text':
        s.append(field('Texte', textIn(e, 'text', { multi: true, rows: 3, max: 400 }), 'Ou double-clique sur le texte de la story.'),
          field('Style', h('div', { class: 'at-styles' }, Object.entries(STYLES).map(([kk, v]) => h('button', { type: 'button', class: `at-style st-${kk}${e.style === kk ? ' on' : ''}`, onclick: () => { e.style = kk; e.scale = 1; commit(); refresh(); } }, h('span', {}, v.sample), h('small', {}, v.name))))),
          field('Taille', slider(() => Math.round((e.scale || 1) * 100), (v) => { e.scale = v / 100; }, 30, 300, 5, (v) => `${v} %`)),
          field('Alignement', seg([['left', 'Gauche'], ['center', 'Centre'], ['right', 'Droite']], e.align || 'left', (v) => { e.align = v; })),
          field('Couleur', seg([[undefined, 'Auto'], ['white', 'Blanc'], ['grey', 'Gris']], e.tone, (v) => { e.tone = v; })),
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
      h('p', { class: 'at-g' }, 'Transparence'),
      slider(() => Math.round((e.opacity ?? 1) * 100), (v) => { e.opacity = v / 100; }, 5, 100, 1, (v) => `${v} %`));
  }
  function layersList() {
    if (!story.els.length) return h('p', { class: 'at-empty' }, 'La page est vide : ajoute des éléments depuis Éléments ou Textes.');
    const list = h('div', { class: 'at-layers' });
    let from = -1;
    story.els.map((e, i) => [e, i]).reverse().forEach(([e, i]) => {
      const label = e.t === 'text' ? String(e.text || '').split('\n')[0].slice(0, 28) : e.t === 'partner' ? e.title : e.t === 'pill' || e.t === 'button' ? e.text : e.t === 'price' ? e.now : '';
      const th = h('canvas', { width: 96, height: 64 });
      const big = (e.t === 'star' && e.w > 500) || e.t === 'ring';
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
  syncHist(); renderDrawer(); renderCtx();
  fontReady.then(() => { redraw(); tileCanvases.forEach(([c, it]) => (it.raw ? it.raw() : drawTile(c, it))); });
}

const root = document.querySelector('[data-at-editor]');
if (root) editor(root); else thumbs();
})();
