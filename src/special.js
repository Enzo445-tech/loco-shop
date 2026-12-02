// Pages spéciales réglables dans l'éditeur : page introuvable (404) et boutique fermée
export const DEFAULT_404 = {
  title: 'Page not found',
  text: "The page you're looking for doesn't exist or has moved.",
  button_text: 'Explore Products',
  button_link: '/products',
  image_key: '',
};
export const DEFAULT_CLOSED = {
  title: "We'll be back",
  text: 'The shop is taking a short break. Follow us to know when we reopen.',
  image_key: '',
  show_socials: true,
};

const s = (v, max) => String(v ?? '').slice(0, max);
const key = (k) => (typeof k === 'string' && /^[\w./-]{0,200}$/.test(k) ? k : '');
const link = (u) => { const v = s(u, 300).trim(); return /^(\/(?!\/)|https?:\/\/|mailto:)/i.test(v) ? v : ''; };

export const clean404 = (x = {}) => ({
  title: s(x.title, 120), text: s(x.text, 1000), button_text: s(x.button_text, 40), button_link: link(x.button_link), image_key: key(x.image_key),
});
export const cleanClosed = (x = {}) => ({
  title: s(x.title, 120), text: s(x.text, 1500), image_key: key(x.image_key), show_socials: x.show_socials !== false,
});

const read = (raw, def, clean) => { try { return raw ? { ...def, ...clean(JSON.parse(raw)) } : { ...def }; } catch { return { ...def }; } };
export const get404 = (settings) => read(settings.page_404, DEFAULT_404, clean404);
export const getClosed = (settings) => read(settings.closed_page, DEFAULT_CLOSED, cleanClosed);
export const isClosed = (settings) => settings.shop_closed === '1';
