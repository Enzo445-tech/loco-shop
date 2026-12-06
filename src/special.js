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
  reopen_on: false,          // réouverture automatique programmée
  reopen_at: '',             // « 2027-01-08T10:00 », heure de Paris
  show_countdown: true,      // compte à rebours jusqu'à la réouverture
  countdown_label: 'Back in',
  waitlist: true,            // champ e-mail « préviens-moi à la réouverture »
};

// « 2027-01-08T10:00 » (heure de Paris) → Date
export function parisToDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(v || ''))) return null;
  const guess = new Date(`${v}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  const off = (d) => {
    const m = d.toLocaleString('en-US', { timeZone: 'Europe/Paris', timeZoneName: 'shortOffset' }).match(/GMT([+-]\d+)(?::(\d+))?/);
    return m ? Number(m[1]) * 60 + Math.sign(Number(m[1])) * Number(m[2] || 0) : 60;
  };
  return new Date(guess.getTime() - off(guess) * 60000);
}
const parisInput = (v) => (parisToDate(v) ? String(v) : '');

const s = (v, max) => String(v ?? '').slice(0, max);
const key = (k) => (typeof k === 'string' && /^[\w./-]{0,200}$/.test(k) ? k : '');
const link = (u) => { const v = s(u, 300).trim(); return /^(\/(?!\/)|https?:\/\/|mailto:)/i.test(v) ? v : ''; };

export const clean404 = (x = {}) => ({
  title: s(x.title, 120), text: s(x.text, 1000), button_text: s(x.button_text, 40), button_link: link(x.button_link), image_key: key(x.image_key),
});
export const cleanClosed = (x = {}) => ({
  title: s(x.title, 120), text: s(x.text, 1500), image_key: key(x.image_key), show_socials: x.show_socials !== false,
  reopen_on: Boolean(x.reopen_on) && Boolean(parisInput(x.reopen_at)), reopen_at: parisInput(x.reopen_at),
  show_countdown: x.show_countdown !== false, countdown_label: s(x.countdown_label ?? DEFAULT_CLOSED.countdown_label, 60),
  waitlist: x.waitlist !== false,
});

const read = (raw, def, clean) => { try { return raw ? { ...def, ...clean(JSON.parse(raw)) } : { ...def }; } catch { return { ...def }; } };
export const get404 = (settings) => read(settings.page_404, DEFAULT_404, clean404);
export const getClosed = (settings) => read(settings.closed_page, DEFAULT_CLOSED, cleanClosed);
// Boutique fermée, sauf si la date de réouverture programmée est passée
export function isClosed(settings) {
  if (settings.shop_closed !== '1') return false;
  const at = reopenAt(getClosed(settings));
  return !(at && at <= new Date());
}
// Date de réouverture (objet Date) si elle est programmée
export const reopenAt = (p) => (p.reopen_on ? parisToDate(p.reopen_at) : null);

