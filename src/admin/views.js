// Pages de l'admin (pensées pour l'ordinateur, utilisables sur téléphone)
import { html, raw } from 'hono/html';
import { media } from '../views/layout.js';
import { isClosed } from '../special.js';
import { COUNTRIES, pickupOf } from '../shipping.js';
import { avatarHtml, can, fullName } from '../team.js';

export const eur = (cents) => (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const dt = (s) => (s ? new Date(s.replace(' ', 'T') + (s.includes('Z') ? '' : 'Z')).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');

export const STATUS = {
  pending: ['Non payée', 'grey'],
  paid: ['Payée', 'blue'],
  preparing: ['En préparation', 'orange'],
  shipped: ['Expédiée', 'violet'],
  delivered: ['Livrée', 'green'],
  cancelled: ['Annulée', 'grey'],
  refunded: ['Remboursée', 'red'],
};
export const badge = (status) => { const [l, c] = STATUS[status] || [status, 'grey']; return html`<span class="badge b-${c}">${l}</span>`; };

export const ICONS = {
  snow: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="m9.5 4 2.5 2 2.5-2M9.5 20l2.5-2 2.5 2M4 10.6l3.1-.5-1.1-3M20 13.4l-3.1.5 1.1 3M4 13.4l3.1.5-1.1 3M20 10.6l-3.1-.5 1.1-3"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
  marquee: '<path d="M3 7h18M3 17h18"/><path d="M6 12h8M16.5 9.5 19 12l-2.5 2.5"/>',
  spacer: '<path d="M4 4h16M4 20h16"/><path d="M12 7.5v9M9.5 10 12 7.5 14.5 10M9.5 14 12 16.5 14.5 14"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8.5h14V12M12 8v12.5"/><path d="M12 8c-1.5-3.5-5.5-4-5.5-1.5S10 8 12 8zM12 8c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8z"/>',
  ledger: '<path d="M5 3.5h11.5a2 2 0 0 1 2 2v15H7a2 2 0 0 1-2-2v-15z"/><path d="M5 18.5a2 2 0 0 1 2-2h11.5M9 8h6M9 11.5h4"/>',
  receipt: '<path d="M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.5V3z"/><path d="M9 8h6M9 11.5h6M9 15h3"/>',
  atelier: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M12 8.2c.4 1.7 1 2.3 2.7 2.8-1.7.5-2.3 1.1-2.7 2.8-.4-1.7-1-2.3-2.7-2.8 1.7-.5 2.3-1.1 2.7-2.8z"/>',
  tablet: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  chart: '<path d="M4 20V11M10 20V5M16 20v-6M21 20H3"/>',
  notifications: '<path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  send: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  minus: '<path d="M5 12h14"/>',
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M7 8v8M10 8v8M13 8v8M16 8v8"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  mute: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  orders: '<path d="M4 7l8-4 8 4v10l-8 4-8-4z"/><path d="M4 7l8 4 8-4M12 11v10"/>',
  products: '<path d="M8 3l-5 3 2 5 3-1v11h8V10l3 1 2-5-5-3a4 4 0 0 1-8 0z"/>',
  shop: '<path d="M4 20h16M5 20V9M19 20V9M3 9l2-5h14l2 5zM9 20v-5h6v5"/>',
  messages: '<path d="M4 5h16v11H8l-4 4z"/>',
  returns: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3"/>',
  promos: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
  look: '<path d="M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.6 0-1.2-1-1.4-1-2.4 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4-4-7.5-9-7.5z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
  menus: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  slides: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 16l5-5 4 4 3-3 6 6"/>',
  pages: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>',
  shipping: '<path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  backups: '<path d="M4 7c0-2 3.6-3 8-3s8 1 8 3-3.6 3-8 3-8-1-8-3zM4 7v10c0 2 3.6 3 8 3s8-1 8-3V7M4 12c0 2 3.6 3 8 3s8-1 8-3"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
  logout: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10"/>',
  back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  next: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.9M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  desktop: '<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  mobile: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/>',
  banner: '<path d="M4 10v4h3l6 4V6L7 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  header: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M6.5 6.5h3"/>',
  footer: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18M6.5 17.5h5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  label: '<path d="M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  printer: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="7"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  bag: '<path d="M5 8h14l-1 12H6zM9 8a3 3 0 0 1 6 0"/>',
  cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  quote: '<path d="M10 7H6a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3v1a3 3 0 0 1-3 3M19 7h-4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3v1a3 3 0 0 1-3 3"/>',
  imagetext: '<rect x="3" y="5" width="8" height="14" rx="1.5"/><path d="M14 8h7M14 12h7M14 16h4"/>',
  text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  upload: '<path d="M12 15V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  anim: '<path d="M4 12h3M4 7h5M4 17h5"/><circle cx="15.5" cy="12" r="5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  alert: '<path d="M12 3 2 20h20zM12 10v4M12 17h.01"/>',
  dropdown: '<path d="M4 6h16M4 12h9M4 18h9M16 14l2.5 3 2.5-3"/>',
  customers: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M15.5 4.7a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
  clear: '<path d="M7 20h10M5 15l6-11h6l-3.5 6.5M8.5 14l5 5"/><path d="m4 4 16 16"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  team: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><circle cx="16.5" cy="9" r="2.5"/><path d="M16 14.3c2.3 0 4 1.5 4.5 4"/>',
  swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8.5-8.5M16 6l2.5 2.5M14 8l2 2"/>',
  history: '<path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v4h4M12 8v4.5l3 2"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  group: '<path d="M3 7V4.5A1.5 1.5 0 0 1 4.5 3H7M17 3h2.5A1.5 1.5 0 0 1 21 4.5V7M21 17v2.5a1.5 1.5 0 0 1-1.5 1.5H17M7 21H4.5A1.5 1.5 0 0 1 3 19.5V17"/><rect x="7" y="7" width="6" height="6" rx="1"/><rect x="11" y="11" width="6" height="6" rx="1"/>',
  ungroup: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  alignl: '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  alignc: '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  alignr: '<path d="M4 6h16M10 10h10M4 14h16M10 18h10"/>',
  opacity: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M12 7h4.5M12 10.5h7.5M12 14h7.5M12 17.5h4.5"/>',
  layers: '<path d="m12 3.5 9 4.5-9 4.5-9-4.5z"/><path d="m3 12.5 9 4.5 9-4.5M3 16.5l9 4.5 9-4.5"/>',
  more: '<circle cx="5.5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="18.5" cy="12" r="1.2"/>',
  position: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 12h16M12 4v16"/>',
  textcase: '<path d="M3 18 7.5 6 12 18M4.7 14h5.6"/><path d="M15 12.5a2.8 2.8 0 0 1 5 1.7V18M20 15.2c-3.5-.6-5.5.3-5.5 1.6 0 1.6 2.6 2 5.5-.4"/>',
  front: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  back2: '<rect x="4" y="4" width="12" height="12" rx="2"/><path d="M8 16v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-3"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.7-1.5"/>',
  wand: '<path d="M4 20 15 9"/><path d="m13.5 7.5 3 3"/><path d="M18 3v3M16.5 4.5h3"/><path d="M20 10v2M19 11h2"/><path d="M9 3.5v2M8 4.5h2"/>',
  cutout: '<path d="M5 3h3M16 3h3M21 5v3M21 16v3M3 16v3M3 5v3M5 21h3M16 21h3"/><path d="M8.5 16.5c0-2.5 1.6-4 3.5-4s3.5 1.5 3.5 4"/><circle cx="12" cy="9" r="2.2"/>',
  drag: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
};
// Pour le JavaScript de l'admin (mêmes icônes côté navigateur)
export const iconScript = raw(`<script>window.ADMIN_ICONS=${JSON.stringify(ICONS)}</script>`);
export const icon = (n, cls = 'ic') => raw(`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`);

export function adminLayout({ title, active, body, settings = {}, counts = {}, flash, flashErr, me = null, ro = false }) {
  const A = (area, lvl = 1) => !me || can(me, area, lvl);
  const ADMIN = !me || me.isAdmin;
  const tab = (href, key, label, n) => html`<a href="${href}" class="${active === key ? 'on' : ''}">${icon(key)}<span>${label}</span>${n ? html`<b class="count">${n > 99 ? '99+' : n}</b>` : ''}</a>`;
  const nav = (href, key, label, extra = '') => html`<a href="${href}" class="${active === key ? 'on' : ''}">${icon(key)}<span>${label}</span>${extra}</a>`;
  return html`<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#1a1a1a">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="LOCO Admin">
<link rel="apple-touch-icon" href="/admin-assets/icon-180.png"><link rel="manifest" href="/admin-assets/manifest.webmanifest">
<title>${title} · Admin LOCO</title>
${settings.favicon_key ? html`<link rel="icon" href="${media(settings.favicon_key)}">` : ''}
<link rel="stylesheet" href="/admin-assets/admin.css?v=77">
<script src="/admin-assets/admin.js?v=39" defer></script>
${me ? raw(`<script>try{if(!sessionStorage.getItem('loco_admin_boot')&&self===top&&!/[?&]ecran=1/.test(location.search))document.documentElement.classList.add('boot-on')}catch(e){}</script>`) : ''}
</head>
<body>
${iconScript}
${me ? html`<div class="aboot" data-boot role="status" aria-live="polite" aria-label="Démarrage de l'admin"
  data-first="${me.first_name}" data-admin="${me.isAdmin ? '1' : ''}" data-notif="${A('orders') || A('messages') ? '1' : ''}">
  <div class="aboot-center">
    <div class="aboot-brand"><img src="/admin-assets/icon-192.png" alt=""><span><b>LOCO Clothings</b><small>Admin</small></span></div>
    <div class="aboot-bar" aria-hidden="true"><i data-boot-fill></i></div>
    <p class="aboot-step" data-boot-step>Démarrage…</p>
    <ul class="aboot-log" data-boot-log></ul>
  </div>
  <div class="aboot-me">${raw(avatarHtml(me, 'sm'))}<span>${fullName(me)}<small>${me.roleName || ''}</small></span></div>
</div>` : ''}
<header class="topbar">
  <a class="brand" href="/admin">${settings.favicon_key ? html`<img src="${media(settings.favicon_key)}" alt="">` : ''}<span>LOCO Clothings</span></a>
  ${settings.payment_test_mode === '1' ? html`<span class="top-test" title="Boutique en mode test : les commandes sont marquées « test ». Avec la clé de test Stripe, aucun argent réel.">${icon('info')}Mode test</span>` : ''}
  ${isClosed(settings) ? html`<a class="top-closed" href="/admin/editor" title="Tes clients voient la page « boutique fermée ». Pour rouvrir : Modifier le site, Boutique fermée.">${icon('clock')}Boutique fermée</a>` : ''}
  <button type="button" class="top-search" data-cmdk-open aria-label="Rechercher (Cmd + K)">${icon('search')}<span>Rechercher</span><kbd>⌘K</kbd></button>
  <div class="top-actions">
    <div class="bell" data-bell>
      <button type="button" class="top-btn bell-btn" data-bell-btn aria-label="Alertes" aria-expanded="false">${icon('notifications')}<b class="bell-n" data-bell-n hidden></b></button>
      <div class="bell-pop" data-bell-pop hidden>
        <div class="bell-head"><b>À voir</b>${ADMIN ? html`<a href="/admin/notifications/devices">Réglages</a>` : ''}</div>
        <ul class="bell-list" data-bell-list><li class="bell-empty">Chargement…</li></ul>
        <div class="bell-push" data-bell-push hidden><span>Être prévenue sur cet appareil</span><a class="btn small" href="/admin/notifications/devices">Activer</a></div>
      </div>
    </div>
    <a class="top-btn" href="/" target="_blank" rel="noopener">${icon('external')}<span>Voir la boutique</span></a>
    ${me ? html`<div class="me" data-me>
      <button type="button" class="me-btn" data-me-btn aria-expanded="false" aria-label="Mon profil">${raw(avatarHtml(me, 'sm'))}<span>${me.first_name}</span></button>
      <div class="me-pop" data-me-pop hidden>
        <div class="me-head">${raw(avatarHtml(me, 'md'))}<div><b>${fullName(me)}</b><small>${me.roleName}</small></div></div>
        <a href="/admin/team/me">${icon('user')}Mon profil et mon code</a>
        ${me.multi ? html`<form method="post" action="/admin/logout"><button type="submit">${icon('swap')}Changer de profil</button></form>
        <form method="post" action="/admin/logout"><button type="submit">${icon('logout')}Se déconnecter</button></form>` : ''}
      </div>
    </div>` : ''}
  </div>
</header>
<div class="shell">
  <aside class="side" id="side" data-side>
    <div class="side-head"><b>Menu</b><button type="button" class="iconbtn" data-side-close aria-label="Fermer le menu">${icon('x')}</button></div>
    <nav>
      ${nav('/admin', 'home', 'Accueil')}
      ${A('orders') ? nav('/admin/orders', 'orders', 'Commandes', counts.todo ? html`<b class="count">${counts.todo}</b>` : '') : ''}
      ${A('products') ? nav('/admin/products', 'products', 'Produits') : ''}
      ${A('customers') ? nav('/admin/customers', 'customers', 'Clients') : ''}
      ${A('stats') ? nav('/admin/stats', 'chart', 'Statistiques') : ''}
      ${A('offers') ? nav('/admin/offers', 'promos', 'Offres') : ''}
      ${A('offers') ? nav('/admin/gift-cards', 'gift', 'Cartes cadeaux') : ''}
      ${A('accounting') ? nav('/admin/accounting', 'ledger', 'Comptabilité') : ''}
      ${A('returns') ? nav('/admin/returns', 'returns', 'Retours', counts.returns ? html`<b class="count">${counts.returns}</b>` : '') : ''}
      ${A('messages') ? nav('/admin/messages', 'messages', 'Messages', counts.unread ? html`<b class="count">${counts.unread}</b>` : '') : ''}
      ${ADMIN ? nav('/admin/notifications', 'notifications', 'Notifications') : ''}
      ${A('postmark', 2) ? nav('/admin/postmark', 'tablet', 'Postmark') : ''}
      ${A('editor', 2) ? html`<p class="side-title">Boutique en ligne</p>${nav('/admin/editor', 'look', 'Modifier le site')}` : ''}
      ${ADMIN ? nav('/admin/atelier', 'atelier', 'Atelier') : ''}
      ${ADMIN ? html`<p class="side-title">Réglages</p>
      ${nav('/admin/shop/general', 'settings', 'Paramètres')}
      ${nav('/admin/team', 'team', 'Équipe')}
      ${nav('/admin/domain', 'globe', 'Domaine')}
      ${nav('/admin/shop/shipping', 'shipping', 'Livraison')}
      ${nav('/admin/shop/backups', 'backups', 'Sauvegardes')}
      ${nav('/admin/health', 'pulse', 'Santé de la boutique')}` : ''}
    </nav>
  </aside>
  <main class="main" ${ro ? raw('data-ro') : ''}>
    ${flashErr ? html`<div class="flash err" role="alert">${icon('alert')}<span>${flashErr.text}</span></div>` : ''}
    ${flash ? html`<div class="flash ok ${flash.undo ? 'has-undo' : ''}" role="status" ${flash.undo ? raw(`data-undo-left="${Number(flash.undo.left) || 0}"`) : ''}>${icon('check')}<span>${flash.text}</span>${flash.undo ? html`
      <form method="post" action="/admin/undo/${flash.undo.token}"><button type="submit" class="flash-undo">${icon('undo')}Annuler<i data-undo-count></i></button></form>` : ''}</div>` : ''}
    ${body}
  </main>
</div>
<div class="side-shade" data-side-close hidden></div>
<nav class="tabbar" aria-label="Accès rapide">
  ${tab('/admin', 'home', 'Accueil')}
  ${A('orders') ? tab('/admin/orders', 'orders', 'Commandes', counts.todo) : ''}
  ${A('products') ? tab('/admin/products', 'products', 'Produits') : ''}
  ${A('messages') ? tab('/admin/messages', 'messages', 'Messages', counts.unread) : ''}
  <button type="button" class="${['home', 'orders', 'products', 'messages'].includes(active) ? '' : 'on'}" data-side-open aria-controls="side" aria-expanded="false">${icon('menus')}<span>Plus</span>${counts.returns ? html`<b class="dot" aria-label="${counts.returns} retour(s) à traiter"></b>` : ''}</button>
</nav>
</body>
</html>`;
}

// ---------- Accueil ----------
export const dashboardView = ({ stats, todo, lowStock, threshold, best, unread, chart, today, speed, wrapped, see = { money: true, orders: true, products: true, messages: true } }) => {
  const max = Math.max(1, ...chart.map((d) => d.cents));
  return html`
  <header class="ph"><h1>Accueil</h1></header>
  ${see.money ? wrapped || '' : ''}
  ${see.orders ? today || '' : ''}
  ${see.money ? html`<section class="kpis pm-k4">
    <div class="kpi"><span>Aujourd'hui</span><b>${eur(stats.today)}</b><small>${stats.todayCount} commande${stats.todayCount > 1 ? 's' : ''}</small></div>
    <div class="kpi"><span>Ce mois-ci</span><b>${eur(stats.month)}</b><small>${stats.monthCount} commande${stats.monthCount > 1 ? 's' : ''}</small></div>
    <div class="kpi"><span>Panier moyen (mois)</span><b>${stats.monthCount ? eur(Math.round(stats.month / stats.monthCount)) : '—'}</b><small>par commande</small></div>
    <div class="kpi"><span>Mois dernier</span><b>${eur(stats.lastMonth)}</b><small>${stats.lastMonthCount} commande${stats.lastMonthCount > 1 ? 's' : ''}</small></div>
  </section>` : ''}

  ${see.orders ? speed || '' : ''}

  ${see.money ? html`<section class="card">
    <h2>Ventes des 30 derniers jours</h2>
    <div class="bars" role="img" aria-label="Chiffre d'affaires par jour sur 30 jours">
      ${chart.map((d) => html`<div class="bar" title="${d.label} : ${eur(d.cents)}"><i style="height:${Math.round((d.cents / max) * 100)}%"></i></div>`)}
    </div>
    <div class="bars-axis"><span>${chart[0]?.label}</span><span>${chart[chart.length - 1]?.label}</span></div>
  </section>` : ''}

  <div class="cols">
    ${see.orders ? html`<section class="card">
      <h2>À préparer <span class="muted">(${todo.length})</span></h2>
      ${todo.length ? html`<table class="tbl"><tbody>${todo.map((o) => html`<tr data-href="/admin/orders/${o.id}">
        <td><a href="/admin/orders/${o.id}"><b>${o.number}</b></a></td><td>${o.first_name} ${o.last_name}</td><td>${badge(o.status)}</td><td class="r">${eur(o.total_cents)}</td></tr>`)}</tbody></table>`
        : html`<p class="empty">Rien à préparer pour le moment.</p>`}
    </section>` : ''}
    ${see.products ? html`<section class="card">
      <h2>Stock bas <span class="muted">(seuil : ${threshold})</span></h2>
      ${lowStock.length ? html`<table class="tbl"><tbody>${lowStock.map((v) => html`<tr>
        <td><a href="/admin/products/${v.product_id}">${v.name}</a>${v.label ? html` <span class="muted">${v.label}</span>` : ''}</td>
        <td class="r"><span class="badge ${v.stock <= 0 ? 'b-red' : 'b-orange'}">${v.stock <= 0 ? 'Épuisé' : `${v.stock} restant${v.stock > 1 ? 's' : ''}`}</span></td></tr>`)}</tbody></table>`
        : html`<p class="empty">Tous les stocks sont bons.</p>`}
    </section>` : ''}
  </div>

  <div class="cols">
    ${see.money ? html`<section class="card">
      <h2>Meilleures ventes <span class="muted">(30 jours)</span></h2>
      ${best.length ? html`<table class="tbl"><tbody>${best.map((b) => html`<tr><td>${b.name}</td><td class="r">${b.qty} vendu${b.qty > 1 ? 's' : ''}</td><td class="r">${eur(b.cents)}</td></tr>`)}</tbody></table>`
        : html`<p class="empty">Pas encore de ventes sur la période.</p>`}
    </section>` : ''}
    ${see.messages ? html`<section class="card">
      <h2>Messages</h2>
      <p>${unread ? html`<a href="/admin/messages"><b>${unread} message${unread > 1 ? 's' : ''} non lu${unread > 1 ? 's' : ''}</b></a>` : html`<span class="empty">Aucun nouveau message.</span>`}</p>
    </section>` : ''}
  </div>`;
};

// ---------- Liste des commandes ----------
export const ORDER_TABS = {
  todo: ['À traiter', "status IN ('paid','preparing')"],
  shipped: ['Expédiées', "status = 'shipped'"],
  delivered: ['Livrées', "status = 'delivered'"],
  closed: ['Annulées / remboursées', "status IN ('cancelled','refunded')"],
  all: ['Toutes', "status != 'pending'"],
  pending: ['Non payées', "status = 'pending'"],
};

export const ordersView = ({ orders, tab, q, counts, months, pager = { page: 1, pages: 1, total: 0 } }) => html`
  <header class="ph">
    <h1>Commandes</h1>
    <div class="ph-actions">
    <form class="ph-actions m-hide" method="get" action="/admin/orders/export.csv">
      <label class="export"><span>Export compta</span>
        <select name="month">${months.map((m) => html`<option value="${m.value}">${m.label}</option>`)}</select></label>
      <button class="btn" type="submit">${icon('download')}Télécharger</button>
    </form>
    <a class="btn primary" href="/admin/orders/new">${icon('plus')}Créer une commande</a>
    </div>
  </header>
  <nav class="tabs">
    ${Object.entries(ORDER_TABS).map(([k, [label]]) => html`<a href="/admin/orders?tab=${k}" class="${tab === k ? 'on' : ''}">${label}${counts[k] ? html` <b>${counts[k]}</b>` : ''}</a>`)}
  </nav>
  <form class="search" method="get" action="/admin/orders">
    <input type="hidden" name="tab" value="${tab}">
    <input type="search" name="q" value="${q}" placeholder="Rechercher : numéro, nom, e-mail…" aria-label="Rechercher une commande">
  </form>
  ${tab === 'pending' ? html`<p class="hint">Commandes commencées mais jamais payées (client parti avant de payer). Elles ne comptent pas dans les ventes et le stock n'a pas bougé.</p>` : ''}
  <form method="post" action="/admin/orders/bulk" data-bulk>
  <input type="hidden" name="back" value="/admin/orders?tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ''}${pager.page > 1 ? `&page=${pager.page}` : ''}">
  <section class="card flush">
    ${orders.length ? html`<table class="tbl big">
      <thead><tr><th class="sel"><label class="cb" title="Tout cocher"><input type="checkbox" data-bulk-all aria-label="Tout cocher"></label></th><th>Commande</th><th class="m-hide">Date</th><th>Client</th><th class="m-hide">Pays</th><th class="r m-hide">Articles</th><th class="r">Total</th><th class="m-hide">Statut</th></tr></thead>
      <tbody>${orders.map((o) => html`<tr data-href="/admin/orders/${o.id}">
        <td class="sel"><label class="cb"><input type="checkbox" name="ids" value="${o.id}" data-status="${o.status}" data-label="${o.label_id && o.label_id !== 'pending' ? '1' : ''}" data-carrier="${o.shipping_carrier ? '1' : ''}" aria-label="Choisir ${o.number}"></label></td>
        <td><a href="/admin/orders/${o.id}"><b>${o.number}</b></a>${o.source === 'manual' ? html` <span class="badge b-grey" title="Commande créée dans l'admin, payée hors site">manuelle</span>` : ''}${o.source === 'demo' ? html` <span class="badge b-grey" title="Commande de démonstration pour tester Postmark : étiquettes simulées, rien n'est acheté">démo</span>` : ''}${o.test_mode ? html` <span class="badge b-yellow">test</span>` : ''}${o.stock_issue ? html` <span class="badge b-red" title="Un article n'était plus en stock au moment du paiement">stock</span>` : ''}<small class="m-only muted">${dt(o.paid_at || o.created_at)}</small></td>
        <td class="m-hide">${dt(o.paid_at || o.created_at)}</td>
        <td>${o.first_name} ${o.last_name}<br><small class="muted">${o.email}</small></td>
        <td class="m-hide">${o.country || '—'}</td>
        <td class="r m-hide">${o.qty}</td>
        <td class="r">${eur(o.total_cents)}${o.refunded_cents ? html`<br><small class="neg">−${eur(o.refunded_cents)}</small>` : ''}<span class="m-only">${badge(o.status)}</span></td>
        <td class="m-hide">${badge(o.status)}</td></tr>`)}</tbody></table>`
      : html`<p class="empty pad">Aucune commande ici.</p>`}
  </section>
  ${pager.pages > 1 ? html`<nav class="pager">
    ${pager.page > 1 ? html`<a class="btn" href="/admin/orders?tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ''}&page=${pager.page - 1}">${icon('left')}Plus récentes</a>` : html`<span></span>`}
    <span class="muted">Page ${pager.page} sur ${pager.pages} · ${pager.total} commandes</span>
    ${pager.page < pager.pages ? html`<a class="btn" href="/admin/orders?tab=${tab}${q ? `&q=${encodeURIComponent(q)}` : ''}&page=${pager.page + 1}">Plus anciennes${icon('right')}</a>` : html`<span></span>`}
  </nav>` : ''}
  <div class="bulkbar" data-bulkbar hidden>
    <b data-bulk-n>0 commande</b>
    <div class="bulkbar-acts">
      <button class="btn" type="submit" name="action" value="preparing" data-need="paid">${icon('orders')}Passer en préparation</button>
      <button class="btn" type="submit" name="action" value="labels" data-need="buy">${icon('label')}Acheter les étiquettes</button>
      <button class="btn" type="submit" formmethod="get" formaction="/admin/orders/labels.pdf" formtarget="_blank" data-need="label" data-print>${icon('printer')}Imprimer les étiquettes</button>
      <button class="btn" type="submit" name="action" value="ship" data-need="label">${icon('send')}Marquer expédiées</button>
      <button class="btn" type="submit" formmethod="get" formaction="/admin/orders/selection.csv" data-export>${icon('download')}Exporter</button>
      <button class="iconbtn" type="button" data-bulk-clear aria-label="Tout décocher">${icon('x')}</button>
    </div>
  </div>
  </form>`;

// ---------- Détail d'une commande ----------
const NEXT = {
  paid: [['preparing', 'Passer en préparation']],
  preparing: [['paid', 'Revenir à « Payée »']],
  shipped: [['delivered', 'Marquer livrée']],
  delivered: [],
};

export const orderDetailView = ({ order: o, events, returnsCard = '', docsCard = '', countryName, canRefund, label = null }) => {
  const refundable = o.total_cents - (o.refunded_cents || 0);
  const manual = o.source === 'manual';
  const addr = o.address1 ? [`${o.first_name} ${o.last_name}`, o.address1, o.address2, `${o.postal_code} ${o.city}`, countryName].filter(Boolean).join('\n') : '';
  const pp = pickupOf(o);
  const ppText = pp ? [pp.name, pp.address, `${pp.postalCode} ${pp.city}`, COUNTRIES[pp.country] || pp.country].filter(Boolean).join('\n') : '';
  return html`
  <header class="ph">
    <div><a class="back" href="/admin/orders">${icon('back')}Commandes</a>
      <h1>${o.number} ${badge(o.status)} ${manual ? html`<span class="badge b-grey">Commande manuelle</span>` : ''} ${o.test_mode ? html`<span class="badge b-yellow">test</span>` : ''}</h1>
      <p class="muted">${o.paid_at ? html`Payée le ${dt(o.paid_at)}${manual ? ` — hors site (${o.payment_method})` : ''}` : html`Créée le ${dt(o.created_at)} — jamais payée`}</p></div>
  </header>
  ${o.stock_issue ? html`<div class="flash err">Attention : un article n'était plus en stock au moment du paiement. Vérifie le stock ou contacte le client.</div>` : ''}
  <div class="cols wide order-cols">
    <div>
      <section class="card">
        <h2>Articles</h2>
        <table class="tbl"><tbody>${o.items.map((i) => html`<tr>
          <td class="thumb">${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="48" height="48">` : ''}</td>
          <td><b>${i.name}</b>${i.variant_label ? html`<br><small class="muted">${i.variant_label}</small>` : ''}${i.sku ? html`<br><small class="muted">Réf. ${i.sku}</small>` : ''}${i.is_gift ? html`<br><span class="badge b-green">Cadeau offert</span>` : ''}${i.refunded_qty ? html`<br><span class="badge b-red">${i.refunded_qty} remboursé${i.refunded_qty > 1 ? 's' : ''}</span>` : ''}</td>
          <td class="r">${i.quantity} × ${eur(i.unit_price_cents)}</td><td class="r"><b>${eur(i.unit_price_cents * i.quantity)}</b></td></tr>`)}</tbody></table>
        <dl class="totals">
          <dt>Sous-total</dt><dd>${eur(o.subtotal_cents)}</dd>
          ${o.discount_cents ? html`<dt>Remise ${o.promo_code ? `(${o.promo_code})` : ''}</dt><dd>−${eur(o.discount_cents)}</dd>` : ''}
          ${offersOf(o).length ? html`<dt>Offres appliquées</dt><dd>${offersOf(o).join(', ')}</dd>` : ''}
          <dt>Livraison${o.shipping_method ? ` (${o.shipping_method})` : ''}</dt><dd>${o.shipping_cents ? eur(o.shipping_cents) : 'Gratuite'}</dd>
          <dt class="t">Total</dt><dd class="t">${eur(o.total_cents)}</dd>
          ${o.gift_cents ? html`<dt>Payé avec la <a href="/admin/gift-cards/${o.gift_card_id}">carte cadeau</a></dt><dd>${eur(o.gift_cents)}${o.gift_refunded_cents ? html`<br><small class="muted">dont ${eur(o.gift_refunded_cents)} remis sur la carte</small>` : ''}</dd>
            <dt>Payé par carte bancaire</dt><dd>${eur(o.total_cents - o.gift_cents)}</dd>` : ''}
          ${o.refunded_cents ? html`<dt class="neg">Remboursé</dt><dd class="neg">−${eur(o.refunded_cents)}</dd>` : ''}
        </dl>
      </section>

      <section class="card hist">
        <h2>Historique</h2>
        <ul class="timeline">
          ${events.map((e) => html`<li><time>${dt(e.created_at)}</time><span>${e.detail}</span></li>`)}
          ${o.paid_at && !manual ? html`<li><time>${dt(o.paid_at)}</time><span>Paiement reçu (${o.stripe_intent_id ? `Stripe · ${o.stripe_intent_id}` : o.sumup_transaction_code ? `SumUp · ${o.sumup_transaction_code}` : o.payment_method || 'en ligne'})</span></li>` : ''}
          ${manual ? '' : html`<li><time>${dt(o.created_at)}</time><span>Commande créée sur le site</span></li>`}
        </ul>
        <form method="post" action="/admin/orders/${o.id}/note" class="row-form">
          <input name="note" maxlength="500" placeholder="Ajouter une note interne (visible seulement ici)…" aria-label="Note interne">
          <button class="btn" type="submit">Ajouter</button>
        </form>
      </section>
    </div>

    <div>
      <section class="card">
        <h2>Client</h2>
        <p><b>${o.first_name} ${o.last_name}</b>${o.email ? html`<br><a href="mailto:${o.email}">${o.email}</a>` : html`<br><span class="muted">Pas d'e-mail</span>`}${o.phone ? html`<br>${o.phone}` : ''}</p>
        ${pp ? html`<h3>Point relais choisi</h3>
        <pre class="addr">${ppText}</pre><p class="muted small">Code du point : ${pp.code}</p>` : ''}
        ${addr ? html`<h3>${pp ? 'Adresse du client' : 'Adresse de livraison'}</h3>
        <pre class="addr">${addr}</pre>` : html`<p class="muted">${o.shipping_method || "Pas d'adresse de livraison"}</p>`}
        <div class="row-actions">${addr ? html`<button type="button" class="btn small" data-copy="${addr}">Copier l'adresse</button>` : ''}
          ${o.status !== 'pending' && o.email ? html`<a class="btn small" href="/admin/customers/view?email=${encodeURIComponent(o.email.trim().toLowerCase())}">${icon('customers')}Fiche client</a>` : ''}</div>
        ${o.weight_g ? html`<p class="muted">Poids des articles (sans emballage ni cadeau) : ${o.weight_g} g</p>` : ''}
      </section>

      ${returnsCard}
      ${docsCard}

      ${label ? labelCard(o, label) : ''}

      ${o.status !== 'pending' && o.status !== 'cancelled' && o.status !== 'refunded' && ((NEXT[o.status] || []).length || o.tracking_number) ? html`
      <section class="card">
        <h2>Statut</h2>
        <div class="btn-col">
          ${(NEXT[o.status] || []).map(([s, label]) => html`<form method="post" action="/admin/orders/${o.id}/status"><input type="hidden" name="status" value="${s}"><button class="btn ${s === 'paid' ? '' : 'primary'}" type="submit">${label}</button></form>`)}
        </div>
        ${o.status === 'paid' || o.status === 'preparing' ? html`
        <form method="post" action="/admin/orders/${o.id}/ship" class="ship">
          <h3>Expédier</h3>
          <label class="fld"><span>Transporteur</span><select name="carrier">
            ${[['mondialrelay', 'Mondial Relay'], ['colissimo', 'Colissimo'], ['other', 'Autre']].map(([v, n]) => html`<option value="${v}" ${(o.carrier || ((o.shipping_carrier || '').startsWith('MONR') ? 'mondialrelay' : (o.shipping_carrier || '').startsWith('POFR') ? 'colissimo' : '')) === v ? raw('selected') : ''}>${n}</option>`)}</select></label>
          <label class="fld"><span>Numéro de suivi</span><input name="tracking_number" value="${o.tracking_number || ''}" maxlength="40" placeholder="ex. 12345678" autocomplete="off"></label>
          <button class="btn primary" type="submit">Marquer expédiée</button>
          <p class="hint">Une fois le colis déposé. Le client reçoit l'e-mail « expédiée » avec son lien de suivi.</p>
        </form>` : ''}
        ${o.tracking_number ? html`<p>Suivi : <a href="${o.tracking_url}" target="_blank" rel="noopener">${o.tracking_number}</a></p>` : ''}
      </section>` : ''}

      ${canRefund && refundable > 0 && (o.stripe_intent_id || o.gift_cents || manual) && o.status !== 'cancelled' ? html`
      <section class="card">
        <h2>Remboursement</h2>
        <p class="hint">Tu choisis les articles à rembourser dans la fenêtre qui s'ouvre. Reste remboursable : <b>${eur(refundable)}</b>.${manual ? " Commande payée hors site : le remboursement est seulement enregistré ici, tu rends l'argent toi-même au client." : ''}</p>
        <button type="button" class="btn danger" data-open="refund-dlg">Rembourser…</button>
      </section>
      ${refundDialog(o, refundable)}` : ''}

      ${o.status === 'paid' || o.status === 'preparing' ? html`
      <form method="post" action="/admin/orders/${o.id}/status" data-confirm="Annuler cette commande sans la rembourser ?">
        <input type="hidden" name="status" value="cancelled"><button class="link danger" type="submit">Annuler la commande (sans remboursement)</button></form>` : ''}
    </div>
  </div>`;
};

// Carte « Étiquette » (Sendcloud) : créer (payant), télécharger, suivi, annuler
function labelCard(o, l) {
  const done = Boolean(o.label_id) && o.label_id !== 'pending';
  return html`
      <section class="card label-card">
        <h2>${icon('label')}Étiquette</h2>
        <p class="muted">${l.carrierLabel}${o.shipping_carrier ? html` · <small>${o.shipping_carrier}</small>` : ''}</p>
        ${o.source === 'demo' ? html`<p class="hint">Commande de démonstration : l'étiquette est simulée, rien n'est acheté chez Sendcloud.</p>` : ''}
        ${done ? html`
          <p><span class="badge b-green">Étiquette créée</span>${o.label_cost_cents != null ? html` <span class="muted">${eur(o.label_cost_cents)} HT</span>` : ''}</p>
          <div class="btn-col">
            <a class="btn primary" href="/admin/orders/${o.id}/label.pdf" target="_blank" rel="noopener">${icon('printer')}Étiquette sur feuille A4</a>
            <a class="btn" href="/admin/orders/${o.id}/label.pdf?format=a6" target="_blank" rel="noopener">${icon('printer')}Étiquette 10 × 15 cm</a>
            ${o.tracking_number ? '' : html`<form method="post" action="/admin/orders/${o.id}/label/refresh"><button class="btn" type="submit">Récupérer le numéro de suivi</button></form>`}
          </div>
          ${['paid', 'preparing', 'shipped'].includes(o.status) ? html`<form method="post" action="/admin/orders/${o.id}/label/cancel" class="label-cancel" data-confirm="${o.status === 'shipped' ? "Annuler cette étiquette chez Sendcloud ? À faire seulement si le colis n'a pas été déposé. La commande repassera « Payée » (à expédier). Le client recevra l'e-mail « Commande annulée »." : "Annuler cette étiquette chez Sendcloud ? À faire seulement si le colis n'a pas été déposé."} Sendcloud la rembourse si le transporteur ne l'a pas prise en charge.">
            <button class="btn danger" type="submit">${icon('x')}Annuler l'étiquette</button>
            <p class="hint">Étiquette pas utilisée ? Annule-la ici : Sendcloud te la rembourse tant que le colis n'a pas été déposé.${o.status === 'shipped' ? " La commande redeviendra « Payée » et le client recevra l'e-mail « Commande annulée »." : ''}</p>
          </form>` : ''}`
        : l.missing.length ? html`
          <p class="hint">Pour créer l'étiquette, il manque : <b>${l.missing.join(', ')}</b>.</p>
`
        : html`
          <form method="post" action="/admin/orders/${o.id}/label" class="label-form" data-confirm="Créer l'étiquette ? Sendcloud te facture l'envoi.">
            <p>Poids du colis : <b>${l.weight} g</b> <span class="muted">(fiches produit : produits + emballage d'expédition)</span></p>
            <label class="fld"><span>Téléphone du client</span><input name="phone" value="${l.phone}" maxlength="40" type="tel" placeholder="obligatoire"></label>
            <div class="fld"><span>Taille du colis (cm)</span><div class="dims">
              <input name="l" value="${l.box.l}" inputmode="numeric" aria-label="Longueur"><em>×</em><input name="w" value="${l.box.w}" inputmode="numeric" aria-label="Largeur"><em>×</em><input name="h" value="${l.box.h}" inputmode="numeric" aria-label="Hauteur"></div></div>
            <button class="btn primary" type="submit">${icon('label')}Créer l'étiquette</button>
          </form>`}
      </section>`;
}

const offersOf = (o) => { try { return JSON.parse(o.offers || '[]').map((x) => x.text).filter(Boolean); } catch { return []; } };

// Fenêtre « Rembourser » : choix des articles, montant calculé (modifiable)
function refundDialog(o, refundable) {
  const shipped = ['shipped', 'delivered'].includes(o.status);
  const lines = o.items.map((i) => ({ ...i, left: i.quantity - (i.refunded_qty || 0) }));
  // Une remise éventuelle est répartie sur les articles au prorata
  const ratio = o.subtotal_cents ? (o.subtotal_cents - (o.discount_cents || 0)) / o.subtotal_cents : 1;
  return html`
  <dialog id="refund-dlg" class="dlg">
    <form method="post" action="/admin/orders/${o.id}/refund" data-refund data-ratio="${ratio}" data-max="${refundable}" ${['manual', 'demo'].includes(o.source) ? raw('data-manual') : ''}
      data-confirm="${['manual', 'demo'].includes(o.source) ? "Enregistrer ce remboursement ? (commande payée hors site : rien n'est envoyé à Stripe)" : "Confirmer le remboursement ? L'argent sera renvoyé sur la carte du client."}">
      <header><h2>Rembourser ${o.number}</h2><button type="button" class="x" data-close aria-label="Fermer">${icon('x')}</button></header>
      <table class="tbl">
        <thead><tr><th></th><th>Article</th><th class="r">Prix</th><th class="r">Quantité à rembourser</th></tr></thead>
        <tbody>${lines.map((i) => html`<tr class="${i.left ? '' : 'off'}">
          <td class="thumb">${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="44" height="44">` : ''}</td>
          <td><b>${i.name}</b>${i.variant_label ? html`<br><small class="muted">${i.variant_label}</small>` : ''}
            ${i.refunded_qty ? html`<br><small class="neg">déjà remboursé : ${i.refunded_qty}</small>` : ''}</td>
          <td class="r">${eur(i.unit_price_cents)}</td>
          <td class="r">${i.left ? html`<select name="qty_${i.id}" data-price="${i.unit_price_cents}" aria-label="Quantité à rembourser">
              ${Array.from({ length: i.left + 1 }, (_, n) => html`<option value="${n}">${n} / ${i.left}</option>`)}</select>` : html`<span class="muted">—</span>`}</td>
        </tr>`)}</tbody>
      </table>
      ${o.shipping_cents && !o.shipping_refunded ? html`<label class="check"><input type="checkbox" name="shipping" value="1" data-price="${o.shipping_cents}"> Rembourser aussi la livraison (${eur(o.shipping_cents)})</label>` : ''}
      <label class="check"><input type="checkbox" name="restock" value="1" ${shipped ? '' : raw('checked')}> Remettre ces articles en stock ${shipped ? html`<span class="muted">(coche seulement si le client te les a renvoyés)</span>` : ''}</label>
      <div class="refund-total">
        <label class="fld"><span>Montant remboursé (€) — calculé automatiquement, modifiable</span>
          <input name="amount" inputmode="decimal" value="0,00" required data-amount></label>
        <p class="hint">Maximum : ${eur(refundable)}</p>
      </div>
      <footer><button type="button" class="btn" data-close>Annuler</button><button class="btn danger" type="submit" data-submit disabled>${['manual', 'demo'].includes(o.source) ? 'Enregistrer le remboursement' : 'Rembourser via Stripe'}</button></footer>
    </form>
  </dialog>`;
}

// ---------- Messages ----------
const cut = (t, n) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

export const messagesView = ({ messages }) => html`
  <header class="ph"><h1>Messages</h1></header>
  <p class="hint">Messages envoyés par le formulaire de contact du site. Clique sur un message pour lire la conversation et répondre.</p>
  ${messages.length ? html`<section class="card flush"><ul class="mlist">${messages.map((m) => {
    const last = m.last_body || m.body;
    return html`<li><a class="mrow ${m.read ? '' : 'unread'}" href="/admin/messages/${m.id}">
      <span class="mrow-main"><span class="mrow-top"><b>${m.name}</b>${m.subject ? html`<span class="mrow-subj"> · ${m.subject}</span>` : ''}</span>
        <small class="muted">${m.last_author === 'shop' ? 'Toi : ' : ''}${cut(last, 140)}</small></span>
      <span class="mrow-side">${m.n ? html`<span class="badge b-grey">${m.n + 1} messages</span>` : ''}${m.read ? '' : html`<span class="badge b-blue">Nouveau</span>`}
        <time class="muted">${dt(m.last_at || m.created_at)}</time></span>
      ${icon('right')}</a></li>`;
  })}</ul></section>` : html`<p class="empty">Aucun message.</p>`}`;

// Une conversation : fil (client à gauche, toi à droite) + réponse
export const conversationView = ({ m, orders, mailReady }) => html`
  <header class="ph"><div><a class="back" href="/admin/messages">${icon('back')}Messages</a>
    <h1>${m.subject || 'Message'}</h1><p class="muted">${m.name} · ${m.email}</p></div>
    <div class="row-actions">
      <form method="post" action="/admin/messages/${m.id}/unread"><button class="btn small" type="submit">Marquer non lu</button></form>
      <form method="post" action="/admin/messages/${m.id}/delete" data-confirm="Supprimer cette conversation ?"><button class="btn small danger" type="submit">${icon('trash')}Supprimer</button></form>
    </div></header>
  ${orders.length ? html`<p class="conv-links">${icon('customers')}<a href="/admin/customers/view?email=${encodeURIComponent(m.email.trim().toLowerCase())}">Fiche client</a>
    <span class="muted">· Commandes :</span> ${orders.map((o, i) => html`${i ? ', ' : ''}<a href="/admin/orders/${o.id}">${o.number}</a>`)}</p>` : ''}
  <section class="card conv">
    ${m.thread.map((x) => html`<div class="bubble ${x.author === 'shop' ? 'me' : 'them'}">
      <p class="bubble-who">${x.author === 'shop' ? 'Toi' : m.name} · <time>${dt(x.created_at)}</time></p>
      <p class="bubble-body">${x.body}</p></div>`)}
  </section>
  <form method="post" action="/admin/messages/${m.id}/reply" class="card conv-reply">
    <label class="fld"><span>Ta réponse (en anglais pour les clients étrangers)</span><textarea name="body" rows="6" maxlength="5000" required></textarea></label>
    <div class="conv-send"><p class="hint">${mailReady ? `Le client reçoit ta réponse par e-mail à ${m.email}, avec un bouton « Reply » pour te répondre. Sa réponse arrivera ici.` : html`<b>Brevo n'est pas relié</b> : la réponse sera enregistrée, mais aucun e-mail ne partira.`}</p>
      <button class="btn primary" type="submit">${icon('send')}Envoyer la réponse</button></div>
  </form>`;

export const placeholderView = (title, text) => html`<header class="ph"><h1>${title}</h1></header><section class="card"><p>${text}</p></section>`;
