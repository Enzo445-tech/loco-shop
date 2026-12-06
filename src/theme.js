// Thème du site (couleurs, polices) et sections de la page d'accueil, réglés dans l'éditeur visuel.

// Polices proposées (fichiers hébergés sur le site, pas de Google)
export const FONTS = [
  { id: 'roboto-mono', name: 'Roboto Mono', family: '"Roboto Mono", ui-monospace, Menlo, monospace', builtin: true },
  { id: 'open-sans', name: 'Open Sans', family: '"Open Sans", system-ui, sans-serif', builtin: true },
  { id: 'space-mono', name: 'Space Mono', family: '"Space Mono", ui-monospace, monospace', w: [400, 700] },
  { id: 'jetbrains-mono', name: 'JetBrains Mono', family: '"JetBrains Mono", ui-monospace, monospace', w: [400, 700] },
  { id: 'ibm-plex-mono', name: 'IBM Plex Mono', family: '"IBM Plex Mono", ui-monospace, monospace', w: [400, 700] },
  { id: 'inter', name: 'Inter', family: 'Inter, system-ui, sans-serif', w: [400, 700] },
  { id: 'space-grotesk', name: 'Space Grotesk', family: '"Space Grotesk", system-ui, sans-serif', w: [400, 700] },
  { id: 'dm-sans', name: 'DM Sans', family: '"DM Sans", system-ui, sans-serif', w: [400, 700] },
  { id: 'montserrat', name: 'Montserrat', family: 'Montserrat, system-ui, sans-serif', w: [400, 700] },
  { id: 'archivo', name: 'Archivo', family: 'Archivo, system-ui, sans-serif', w: [400, 700] },
  { id: 'syne', name: 'Syne', family: 'Syne, system-ui, sans-serif', w: [400, 700] },
  { id: 'oswald', name: 'Oswald', family: 'Oswald, system-ui, sans-serif', w: [400, 700] },
  { id: 'archivo-black', name: 'Archivo Black', family: '"Archivo Black", system-ui, sans-serif', w: [400] },
  { id: 'anton', name: 'Anton', family: 'Anton, Impact, sans-serif', w: [400] },
  { id: 'bebas-neue', name: 'Bebas Neue', family: '"Bebas Neue", Impact, sans-serif', w: [400] },
  { id: 'playfair-display', name: 'Playfair Display', family: '"Playfair Display", Georgia, serif', w: [400, 700] },
];
const fontById = (id) => FONTS.find((f) => f.id === id);

export const fontFaces = (fonts) => fonts.filter((f) => f && !f.builtin).map((f) => f.w.map((w) =>
  `@font-face{font-family:"${f.name}";src:url(/media/fonts/${f.id}-${w}.woff2) format("woff2");font-weight:${w};font-display:swap}`).join('')).join('');

export const DEFAULT_THEME = {
  bg: '#000000', fg: '#ffffff', muted: '#8a8a8a', line: '#333333', footer: '#0e0e0e',
  banner_bg: '#ffffff', banner_fg: '#000000', btn_bg: '#ffffff', btn_fg: '#000000',
  font_main: 'roboto-mono', font_alt: 'open-sans', uppercase_titles: true,
};

const HEX = /^#[0-9a-f]{6}$/i;
export function cleanTheme(t) {
  const out = { ...DEFAULT_THEME };
  for (const k of Object.keys(DEFAULT_THEME)) {
    const v = t?.[k];
    if (k.startsWith('font_')) { if (fontById(v)) out[k] = v; } else if (k === 'uppercase_titles') { if (typeof v === 'boolean') out[k] = v; } else if (HEX.test(v || '')) out[k] = v.toLowerCase();
  }
  return out;
}

export function getTheme(settings) {
  try { return cleanTheme(JSON.parse(settings.theme || '{}')); } catch { return { ...DEFAULT_THEME }; }
}

const isLight = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150;
};

// Feuille de style ajoutée dans chaque page selon le thème choisi
export function themeCss(settings) {
  const t = getTheme(settings);
  const main = fontById(t.font_main); const alt = fontById(t.font_alt);
  return `${fontFaces([main, alt])}:root{--bg:${t.bg};--fg:${t.fg};--muted:${t.muted};--line:${t.line};--field:${t.line};--footer:${t.footer};`
    + `--banner-bg:${t.banner_bg};--banner-fg:${t.banner_fg};--btn-bg:${t.btn_bg};--btn-fg:${t.btn_fg};`
    + `--mono:${main.family};--sans:${alt.family};color-scheme:${isLight(t.bg) ? 'light' : 'dark'}}`
    + (t.uppercase_titles ? '' : '.hero-title,.pdp-name,.h2,.h1,.h1-sm{text-transform:none}');
}

// ---------- Sections de la page d'accueil ----------
export const SECTION_TYPES = {
  slideshow: 'Diaporama',
  products: 'Produits',
  quote: 'Citation',
  image_text: 'Image et texte',
  image: 'Grande image',
  text: 'Texte',
  countdown: 'Compte à rebours',
  featured_product: 'Produit mis en avant',
  video: 'Vidéo',
  marquee: 'Bande défilante',
  spacer: 'Espace / séparateur',
};

let n = 0;
export const newId = () => `s${Date.now().toString(36)}${(n++).toString(36)}`;

export function defaultSection(type) {
  switch (type) {
    case 'slideshow': return { type, slides: [{ image_key: '', title: 'NEW COLLECTION', subtitle: '', button_text: 'SHOP NOW', button_link: '/products' }], interval: 6 };
    case 'products': return { type, title: '', source: 'featured', category: '', limit: 8, button_text: 'Explore Products', button_link: '/products' };
    case 'quote': return { type, text: '"Your quote here."' };
    case 'image_text': return { type, image_key: '', title: 'TITLE', text: 'Tell your story here.', button_text: '', button_link: '', image_side: 'left' };
    case 'image': return { type, image_key: '', link: '', title: '' };
    case 'text': return { type, title: 'TITLE', text: 'Your text here.', align: 'center' };
    case 'countdown': return { type, title: 'NEW DROP', label: 'Available in', at: '', show_date: true, end_text: 'Available now', button_text: 'SHOP NOW', button_link: '/products', waitlist: true, waitlist_text: '', waitlist_button: '' };
    case 'featured_product': return { type, product: '', label: 'FEATURED', text: '', button_text: 'SHOP NOW', image_side: 'left' };
    case 'video': return { type, video_key: '', poster_key: '', title: '', subtitle: '', button_text: '', button_link: '/products', height: 'full', shade: 30 };
    case 'marquee': return { type, text: 'FREE SHIPPING FROM €50', speed: 'normal', size: 'medium', invert: false };
    case 'spacer': return { type, height: 48, line: false };
    default: return null;
  }
}

const s = (v, max = 300) => String(v ?? '').slice(0, max);
const key = (k) => (typeof k === 'string' && /^[\w./-]{0,200}$/.test(k) ? k : '');
const link = (u) => { const v = s(u).trim(); return /^(\/(?!\/)|https?:\/\/|mailto:)/i.test(v) ? v : ''; };

export function cleanSection(x) {
  if (!x || !SECTION_TYPES[x.type]) return null;
  const base = { id: /^[\w-]{1,40}$/.test(x.id || '') ? x.id : newId(), type: x.type, hidden: Boolean(x.hidden) };
  switch (x.type) {
    case 'slideshow': return { ...base, interval: Math.max(3, Math.min(20, Number(x.interval) || 6)),
      slides: (Array.isArray(x.slides) ? x.slides : []).slice(0, 10).map((sl) => ({ image_key: key(sl.image_key), title: s(sl.title, 120), subtitle: s(sl.subtitle, 160), button_text: s(sl.button_text, 40), button_link: link(sl.button_link) })) };
    case 'products': return { ...base, title: s(x.title, 120), source: ['featured', 'newest', 'category', 'all'].includes(x.source) ? x.source : 'featured',
      category: s(x.category, 80), limit: Math.max(1, Math.min(24, Number(x.limit) || 8)), show_button: x.show_button !== false, gift: x.gift === true, button_text: s(x.button_text, 40), button_link: link(x.button_link) };
    case 'quote': return { ...base, text: s(x.text, 400) };
    case 'image_text': return { ...base, image_key: key(x.image_key), title: s(x.title, 120), text: s(x.text, 1500), button_text: s(x.button_text, 40), button_link: link(x.button_link), image_side: x.image_side === 'right' ? 'right' : 'left' };
    case 'image': return { ...base, image_key: key(x.image_key), link: link(x.link), title: s(x.title, 120) };
    case 'text': return { ...base, title: s(x.title, 120), text: s(x.text, 3000), align: x.align === 'left' ? 'left' : 'center' };
    case 'countdown': return { ...base, title: s(x.title, 120), label: s(x.label, 60), at: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x.at || '') ? x.at : '',
      show_date: x.show_date !== false, end_text: s(x.end_text, 160), button_text: s(x.button_text, 40), button_link: link(x.button_link),
      waitlist: x.waitlist !== false, waitlist_text: s(x.waitlist_text, 120), waitlist_button: s(x.waitlist_button, 30) };
    case 'featured_product': return { ...base, product: /^[\w-]{1,120}$/.test(x.product || '') ? x.product : '', label: s(x.label, 60), text: s(x.text, 600),
      button_text: s(x.button_text, 40), image_side: x.image_side === 'right' ? 'right' : 'left' };
    case 'video': return { ...base, video_key: /^video\/[\w.-]{1,120}\.(mp4|webm)$/.test(x.video_key || '') ? x.video_key : '', poster_key: key(x.poster_key),
      title: s(x.title, 120), subtitle: s(x.subtitle, 160), button_text: s(x.button_text, 40), button_link: link(x.button_link),
      height: ['full', 'large', 'medium'].includes(x.height) ? x.height : 'full', shade: Math.max(0, Math.min(70, Math.round(Number(x.shade) || 0))) };
    case 'marquee': return { ...base, text: s(x.text, 200), speed: ['slow', 'normal', 'fast'].includes(x.speed) ? x.speed : 'normal',
      size: ['small', 'medium', 'large'].includes(x.size) ? x.size : 'medium', invert: Boolean(x.invert) };
    case 'spacer': return { ...base, height: Math.max(0, Math.min(200, Math.round(Number(x.height) || 0))), line: Boolean(x.line) };
    default: return null;
  }
}

export const cleanSections = (list) => (Array.isArray(list) ? list.slice(0, 30).map(cleanSection).filter(Boolean) : null);

// Sections de l'accueil ; la première fois, elles reprennent l'ancien diaporama et la citation
export function getHomeSections(settings, legacySlides = []) {
  if (settings.home_sections) {
    try { const v = cleanSections(JSON.parse(settings.home_sections)); if (v) return v; } catch { /* défaut */ }
  }
  return [
    { id: 'hero', type: 'slideshow', hidden: false, interval: 6, slides: legacySlides.map((sl) => ({ image_key: sl.image_key || '', title: sl.title, subtitle: sl.subtitle, button_text: sl.button_text, button_link: sl.button_link })) },
    { id: 'featured', type: 'products', hidden: false, title: '', source: 'featured', category: '', limit: 8, button_text: 'Explore Products', button_link: '/products' },
    ...(settings.quote ? [{ id: 'quote', type: 'quote', hidden: false, text: settings.quote }] : []),
  ];
}
