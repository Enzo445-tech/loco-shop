// Codes-barres EAN-13 (même calcul que l'appli Postmark : préfixe 200 = usage interne au magasin)
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const R = L.map((c) => c.replace(/./g, (b) => (b === '0' ? '1' : '0')));
const G = R.map((c) => c.split('').reverse().join(''));
const PAR = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLL', 'LGLLGL', 'LLGLLG'];

const check = (d12) => { let sum = 0; for (let i = 0; i < 12; i += 1) sum += Number(d12[i]) * (i % 2 ? 3 : 1); return String((10 - (sum % 10)) % 10); };
export const eanValid = (c) => typeof c === 'string' && /^\d{13}$/.test(c) && check(c.slice(0, 12)) === c[12];

export function eanCreate(used) {
  for (let k = 0; k < 1000; k += 1) {
    const r = crypto.getRandomValues(new Uint8Array(9));
    const d = '200' + [...r].map((x) => x % 10).join('');
    const c = d + check(d);
    if (!used.has(c)) { used.add(c); return c; }
  }
  throw new Error('Impossible de créer un code-barres.');
}

function bits(c) {
  const par = PAR[Number(c[0])]; let out = '101';
  for (let i = 1; i <= 6; i += 1) out += (par[i - 1] === 'L' ? L : G)[Number(c[i])];
  out += '01010';
  for (let i = 7; i <= 12; i += 1) out += R[Number(c[i])];
  return out + '101';
}

// Style « chiffres au-dessus » (choisi le 7 décembre 2026) : chiffres en gras alignés à gauche au-dessus des barres.
// Le dessin s'adapte au format de l'étiquette (en mm) : le code prend toute la largeur utile,
// la taille des chiffres et la hauteur des barres suivent, et le tout est centré.
// Même calcul dans l'appli Postmark (public/postmark/index.html, EAN13.label) : garder les deux pareils.
export function eanLayout(w, h) {
  const m = w / 113;                                   // largeur d'une barre fine (11 + 95 + 7 modules)
  const fs = Math.min(h * 0.2, (95 * m) / (13 * 0.62)); // chiffres : 20 % de la hauteur, sans dépasser la largeur du code
  const gap = fs * 0.35;
  const bh = Math.min(h - fs - gap, 95 * m * 0.75);     // barres pas plus hautes que les 3/4 de leur largeur
  const y0 = (h - (fs + gap + bh)) / 2;
  return { m, fs, gap, bh, y0, x0: 11 * m };
}
export function eanLabelSvg(c, w = 50, h = 25) {
  const { m, fs, gap, bh, y0, x0 } = eanLayout(w, h);
  const b = bits(c); const r = (n) => Math.round(n * 1000) / 1000;
  let path = '';
  for (let i = 0; i < 95; i += 1) if (b[i] === '1') path += `M${r(x0 + i * m)} ${r(y0 + fs + gap)}h${r(m)}v${r(bh)}h${r(-m)}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(w)} ${r(h)}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" role="img" aria-label="Code-barres ${c}"><rect width="${r(w)}" height="${r(h)}" fill="#fff"/><text x="${r(x0)}" y="${r(y0 + fs * 0.8)}" font-family="'Roboto Mono',ui-monospace,Menlo,Consolas,monospace" font-weight="700" font-size="${r(fs)}" fill="#000">${c}</text><path d="${path}" fill="#000"/></svg>`;
}
