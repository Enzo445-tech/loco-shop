// Menus du site (haut de page et pied de page), modifiables depuis l'admin.
// Stockés en JSON dans les réglages : menu_header et menu_footer.

export const DEFAULT_HEADER = [
  { label: 'HOME', href: '/' },
  { label: 'SHOP', href: '/products', children: [{ label: 'ALL PRODUCTS', href: '/products' }], auto_categories: true },
  { label: 'FAQ', href: '/page/faq' },
];

export const DEFAULT_FOOTER = [
  { title: 'Legal', links: [
    { label: 'Terms and Conditions', href: '/page/terms-and-conditions' },
    { label: 'Privacy Policy', href: '/page/privacy-policy' },
    { label: 'Cookie Policy', href: '/cookie-policy' },
  ] },
  { title: 'Customer Care', links: [
    { label: 'Contact', href: '/contact' },
    { label: 'FAQ', href: '/page/faq' },
    { label: 'Returns', href: '/returns' },
    { label: 'Holiday Returns', href: '/page/holiday-season-2026' },
  ] },
  { title: 'Transparency', links: [{ label: 'AI Disclosure', href: '/page/ai-disclosure' }] },
];

const str = (v, max) => String(v ?? '').trim().slice(0, max);
// Liens acceptés : pages du site (/…), sites externes (https://…), e-mail
export const safeHref = (h) => {
  const s = str(h, 300);
  return /^(\/(?!\/)|https?:\/\/|mailto:)/i.test(s) ? s : '';
};
const link = (l) => ({ label: str(l?.label, 60), href: safeHref(l?.href) });

export function cleanHeader(items) {
  if (!Array.isArray(items)) return null;
  return items.slice(0, 12).map((i) => ({
    ...link(i),
    children: (Array.isArray(i.children) ? i.children : []).slice(0, 30).map(link).filter((c) => c.label && c.href),
    auto_categories: Boolean(i.auto_categories),
  })).filter((i) => i.label);
}

export function cleanFooter(cols) {
  if (!Array.isArray(cols)) return null;
  return cols.slice(0, 6).map((c) => ({
    title: str(c?.title, 60),
    links: (Array.isArray(c?.links) ? c.links : []).slice(0, 20).map(link).filter((l) => l.label && l.href),
  })).filter((c) => c.title || c.links.length);
}

function parse(json, clean, fallback) {
  if (!json) return fallback;
  try { return clean(JSON.parse(json)) || fallback; } catch { return fallback; }
}

// Menu du haut prêt à afficher : les catégories sont ajoutées automatiquement si demandé
export function headerMenu(settings, categories) {
  return parse(settings.menu_header, cleanHeader, DEFAULT_HEADER).map((i) => {
    const children = [...(i.children || [])];
    if (i.auto_categories) for (const c of categories) children.push({ label: c.name, href: `/category/${c.slug}` });
    // Carte cadeau en fin de menu Shop (si elle est en vente et que l'option est cochée)
    if (i.auto_categories && settings.gift_cards_on === '1' && settings.gift_in_menu !== '0' && !children.some((ch) => ch.href === '/gift-card')) {
      children.push({ label: 'GIFT CARD', href: '/gift-card' });
    }
    return { ...i, children };
  });
}

export function footerMenu(settings) {
  const cols = parse(settings.menu_footer, cleanFooter, DEFAULT_FOOTER);
  // Ancien réglage « cacher Holiday Returns » (gardé pour ne rien casser)
  if (!settings.menu_footer && settings.holiday_link_visible === '0') {
    return cols.map((c) => ({ ...c, links: c.links.filter((l) => l.href !== '/page/holiday-season-2026') }));
  }
  return cols;
}

// L'élément de menu correspond-il à la page affichée ?
export function isCurrent(href, path) {
  if (!href || /^https?:|^mailto:/i.test(href)) return false;
  const h = href.split('?')[0];
  if (h === '/') return path === '/';
  return path === h || path.startsWith(h + '/');
}
