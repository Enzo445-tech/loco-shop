// Bloc « Size & details » (fiche produit) : lignes [nom, dimension] saisies dans l'admin,
// et « Compare with yours » (bijoux et accessoires seulement, activé produit par produit).

export const MAX_ROWS = 12;
export const COMPARE_KINDS = [
  ['necklace', 'Collier / chaîne', 'A necklace you already own'],
  ['bracelet', 'Bracelet', 'A bracelet you already own'],
  ['other', 'Autre accessoire', 'One you already own'],
];

const str = (v, n) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// Lignes propres : [[nom, dimension], …] (lignes vides retirées)
export function cleanDims(names, values) {
  const out = [];
  for (let i = 0; i < names.length && out.length < MAX_ROWS; i++) {
    const n = str(names[i], 40); const v = str(values[i], 60);
    if (n || v) out.push([n, v]);
  }
  return out;
}

export function parseDims(x) {
  if (Array.isArray(x)) return cleanDims(x.map((r) => r?.[0]), x.map((r) => r?.[1]));
  try { const a = JSON.parse(x || '[]'); return Array.isArray(a) ? parseDims(a) : []; } catch { return []; }
}

// « 50 cm », « 45,5cm », « 500 mm », « 18 in » → centimètres (sinon null)
export function toCm(value) {
  const m = String(value || '').trim().match(/^(\d+(?:[.,]\d+)?)\s*(cm|mm|in|inch|inches|")$/i);
  if (!m) return null;
  const n = parseFloat(m[1].replace(',', '.'));
  const u = m[2].toLowerCase();
  return u === 'cm' ? n : u === 'mm' ? n / 10 : n * 2.54;
}

// Longueur du produit (ligne « Length » / « Longueur ») en cm, pour « Compare with yours »
export function lengthCm(dims) {
  const row = dims.find(([n, v]) => /length|longueur/i.test(n) && toCm(v));
  return row ? toCm(row[1]) : null;
}

// Devine le type d'après la catégorie (pour pré-remplir le menu)
export function guessKind(categoryName = '') {
  const c = String(categoryName).toLowerCase();
  if (/neck|collier|chain|chaîne|chaine|pendant/.test(c)) return 'necklace';
  if (/brace|bracelet|bangle/.test(c)) return 'bracelet';
  return 'other';
}
