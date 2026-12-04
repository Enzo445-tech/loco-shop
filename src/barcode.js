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

// Dessin SVG du code (barres + chiffres dessous)
export function eanSvg(c, { height = 60 } = {}) {
  const QL = 11; const QR = 7; const W = QL + 95 + QR; const h = height; const fs = 12;
  const b = bits(c); const isGuard = (i) => i < 3 || (i >= 45 && i < 50) || i >= 92;
  let path = '';
  for (let i = 0; i < 95; i += 1) if (b[i] === '1') path += `M${QL + i} 0h1v${isGuard(i) ? h + fs * 0.55 : h}h-1z`;
  const digits = [[c[0], QL - 4]];
  for (let i = 0; i < 6; i += 1) digits.push([c[1 + i], QL + 6.5 + i * 7]);
  for (let i = 0; i < 6; i += 1) digits.push([c[7 + i], QL + 53.5 + i * 7]);
  const txt = digits.map(([d, x]) => `<text x="${x}" y="${h + fs * 0.95}" text-anchor="middle">${d}</text>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h + fs + 2}" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges" role="img" aria-label="Code-barres ${c}"><rect width="${W}" height="${h + fs + 2}" fill="#fff"/><path d="${path}" fill="#000"/><g font-family="ui-monospace,Menlo,Consolas,monospace" font-size="${fs}" fill="#000">${txt}</g></svg>`;
}
