// Équipe : profils, rôles et droits, codes à 4 chiffres, appareils de confiance, historique.
// Utilisé par l'admin (src/admin/…) et par Postmark (src/postmark.js).
import { AsyncLocalStorage } from 'node:async_hooks';
import { orderNumber } from './orders.js';

// ---------- Qui agit en ce moment (pour signer l'historique des commandes) ----------
export const actorStore = new AsyncLocalStorage();
// « (Lina) » ajouté aux lignes d'historique, seulement quand il y a plusieurs personnes dans l'équipe
export const actorSuffix = () => { const a = actorStore.getStore(); return a?.multi && a.name ? ` (${a.name})` : ''; };

// ---------- Photos de profil : icônes au trait (pas d'emoji, pas d'image importée) ----------
export const AVATARS = {
  smile: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2c.9 1.3 2.1 2 3.5 2s2.6-.7 3.5-2"/><path d="M9 9.6v.6M15 9.6v.6"/>',
  cat: '<path d="M5 9V4l4 3h6l4-3v5c0 5.5-3 9-7 9s-7-3.5-7-9Z"/><path d="M9.5 11.5v.5M14.5 11.5v.5M11 14.5h2l-1 1-1-1Z"/><path d="M4 14l3 .3M4 16.5l3-.8M20 14l-3 .3M20 16.5l-3-.8"/>',
  dog: '<path d="M7 6c3-2 7-2 10 0l1 7c0 4-2.7 6.5-6 6.5S6 17 6 13l1-7Z"/><path d="M7 6 3.5 9.5 5 14M17 6l3.5 3.5L19 14"/><path d="M10 11v.5M14 11v.5M10.5 15h3l-1.5 1.5L10.5 15Z"/>',
  bear: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="6.5" r="2.5"/><circle cx="12" cy="13" r="7"/><ellipse cx="12" cy="15.5" rx="2.8" ry="2.2"/><path d="M9.5 11v.5M14.5 11v.5M12 14.8v.6"/>',
  rabbit: '<path d="M9.5 9.5C8 6 8 2.5 9.5 2.5S11.5 6 11 9.5M14.5 9.5C16 6 16 2.5 14.5 2.5S12.5 6 13 9.5"/><circle cx="12" cy="15" r="6"/><path d="M10 14v.5M14 14v.5M11 17h2"/>',
  ghost: '<path d="M5 20V11a7 7 0 0 1 14 0v9l-2.3-1.7L14.3 20 12 18.3 9.7 20l-2.4-1.7L5 20Z"/><path d="M9.5 10.5v1M14.5 10.5v1"/>',
  robot: '<rect x="5" y="8" width="14" height="11" rx="2.5"/><path d="M12 8V5M12 4.2v.1M3 12v3M21 12v3"/><circle cx="9.5" cy="12.5" r="1"/><circle cx="14.5" cy="12.5" r="1"/><path d="M9.5 16h5"/>',
  alien: '<path d="M12 3c4.5 0 7.5 3 7.5 7 0 5-4.5 11-7.5 11s-7.5-6-7.5-11c0-4 3-7 7.5-7Z"/><path d="M7.5 11.5c1.5 0 3 1 3 2.5-1.5 0-3-1-3-2.5ZM16.5 11.5c-1.5 0-3 1-3 2.5 1.5 0 3-1 3-2.5Z"/>',
  astro: '<circle cx="12" cy="11" r="8"/><rect x="7" y="7.5" width="10" height="7" rx="3.5"/><path d="M9.5 10c.5-.7 1.2-1 2-1"/><path d="M7 19.5 8 18M17 19.5 16 18"/>',
  skull: '<path d="M12 3a7.5 7.5 0 0 0-4.5 13.5V20h9v-3.5A7.5 7.5 0 0 0 12 3Z"/><circle cx="9.2" cy="11.5" r="1.6"/><circle cx="14.8" cy="11.5" r="1.6"/><path d="M11.4 15.2 12 14l.6 1.2M10 20v-2M14 20v-2M12 20v-2"/>',
  hoodie: '<path d="M8.5 5.5C9 3.8 10.4 3 12 3s3 .8 3.5 2.5"/><path d="M8.5 5.5 4.5 8 3 17h3l.5-5V21h11v-9l.5 5h3l-1.5-9-4-2.5"/><path d="M8.5 5.5c.7 2 2 3 3.5 3s2.8-1 3.5-3M11 8.5v3M13 8.5v3M9 16h6v3H9z"/>',
  tshirt: '<path d="M9 4c.5 1.4 1.6 2.2 3 2.2S14.5 5.4 15 4l5 2.5-1.8 4-2.2-1V20H8V9.5l-2.2 1L4 6.5 9 4Z"/>',
  cap: '<path d="M4 15c0-5 3.5-8.5 8-8.5s8 3.5 8 8.5"/><path d="M4 15h16M12 6.5V5M12 15c3.5 0 7.5 1.5 8.5 3.5H12"/><path d="M9 9c-.8 1.5-1 3.5-1 6"/>',
  ring: '<circle cx="12" cy="15" r="6"/><circle cx="12" cy="15" r="4"/><path d="m9.5 7 1-3h3l1 3-2.5 2-2.5-2Z"/>',
  chain: '<path d="M4 4c0 7 3.5 11 8 11s8-4 8-11"/><path d="M12 15v1.5"/><path d="M12 16.5 9.5 19l2.5 2.5 2.5-2.5-2.5-2.5Z"/>',
  shoe: '<path d="M3 17V8l4 1c1 2 2.5 3 5 3.5l6 1.5c1.7.4 3 1.8 3 3.5H3Z"/><path d="M3 17v1.5h18V17M9 10.5l1-1M11 12l1-1.2"/>',
  box: '<path d="m12 3 8 4v10l-8 4-8-4V7l8-4Z"/><path d="m4 7 8 4 8-4M12 11v10M8 5l8 4"/>',
  bolt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8Z"/>',
  moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z"/><path d="M17 4v3M15.5 5.5h3"/>',
  crown: '<path d="M4 8l4 4 4-6 4 6 4-4-1.5 10h-13L4 8Z"/><path d="M5.5 20.5h13"/>',
  cactus: '<path d="M10 21V5.5a2 2 0 0 1 4 0V21"/><path d="M10 14H7.5A2.5 2.5 0 0 1 5 11.5V9M14 12h2.5A2.5 2.5 0 0 0 19 9.5V7.5M7 21h10"/>',
};
export const COLORS = { dark: 'Noir', light: 'Blanc', grey: 'Gris foncé', pale: 'Gris clair' };

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
export const initialsOf = (s) => (String(s.initials || '').trim() || `${(s.first_name || '?')[0]}${(s.last_name || '')[0] || ''}`).toUpperCase().slice(0, 2);
export const fullName = (s) => `${s.first_name || ''} ${s.last_name || ''}`.trim();
// Rond de profil (HTML), taille : xs / sm / md / lg / xl
// Petit décalage de chaque dessin pour qu'il soit exactement au centre du rond (mesuré sur le dessin)
const NUDGE = {"cat":[0,-1],"rabbit":[0,-0.25],"robot":[0,-0.4],"astro":[0,-0.75],"skull":[0,-0.5],"cap":[0.25,-0.25],"ring":[0,0.5],"chain":[0,0.75],"shoe":[0,1.25],"bolt":[-0.5,0],"moon":[-0.32,0.07],"crown":[0,1.25],"cactus":[0,0.25]};
export function avatarSvg(k) {
  if (!AVATARS[k]) return '';
  const [x, y] = NUDGE[k] || [0, 0];
  return `<svg viewBox="${x} ${y} 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AVATARS[k]}</svg>`;
}
export function avatarHtml(s, size = 'md') {
  const color = COLORS[s.color] ? s.color : 'dark';
  const inner = AVATARS[s.avatar]
    ? avatarSvg(s.avatar)
    : escHtml(initialsOf(s));
  return `<span class="av av-${size} av-${color}${AVATARS[s.avatar] ? '' : ' av-ini'}" aria-hidden="true">${inner}</span>`;
}

// ---------- Rôles et droits ----------
// Niveaux : 0 = masqué, 1 = voir, 2 = modifier. `opt` = case en plus.
export const AREAS = [
  { group: 'Au quotidien' },
  { key: 'postmark', label: 'Postmark (préparer les colis, étiquettes)', levels: [0, 2] },
  { key: 'orders', label: 'Commandes', levels: [0, 1, 2], opt: ['prices', 'Voir les prix et totaux'] },
  { key: 'refunds', label: 'Remboursements', levels: [0, 2] },
  { key: 'products', label: 'Produits et stock', levels: [0, 1, 2], opt: ['stock', 'Peut changer le stock'] },
  { key: 'messages', label: 'Messages', levels: [0, 1, 2] },
  { key: 'returns', label: 'Retours', levels: [0, 1, 2] },
  { key: 'customers', label: 'Clients (et listes d\'attente, pop-up de bienvenue)', levels: [0, 1, 2] },
  { group: 'Chiffres (réservés à l\'administrateur par défaut)' },
  { key: 'stats', label: 'Chiffre d\'affaires de l\'accueil, Statistiques et Wrapped', levels: [0, 1] },
  { key: 'accounting', label: 'Comptabilité et factures', levels: [0, 1] },
  { group: 'Boutique' },
  { key: 'offers', label: 'Offres, codes promo, cartes cadeaux', levels: [0, 1, 2] },
  { key: 'editor', label: 'Modifier le site (éditeur visuel)', levels: [0, 2] },
];
export const LEVEL_NAMES = ['Masqué', 'Voir', 'Modifier'];

export function cleanPerms(input) {
  const out = {};
  for (const a of AREAS) {
    if (!a.key) continue;
    const v = Number(input?.[a.key]);
    out[a.key] = a.levels.includes(v) ? v : 0;
    if (a.opt) out[a.opt[0]] = out[a.key] > 0 && Boolean(input?.[a.opt[0]]) && input[a.opt[0]] !== '0' ? 1 : 0;
  }
  // Rembourser suppose de voir les commandes et leurs prix
  if (out.refunds) { out.orders = Math.max(out.orders, 1); out.prices = 1; }
  return out;
}
export const parsePerms = (s) => { try { return cleanPerms(JSON.parse(s || '{}')); } catch { return cleanPerms({}); } };

// me = { staff, isAdmin, perms, … } (voir currentStaff dans src/admin/auth.js)
export const can = (me, area, level = 1) => Boolean(me) && (me.isAdmin || (me.perms?.[area] || 0) >= level);
export const hasOpt = (me, key) => Boolean(me) && (me.isAdmin || Boolean(me.perms?.[key]));

// Ce qu'une adresse de l'admin demande (path sans /admin). Tout ce qui n'est pas listé : administrateur seulement.
export function allowed(me, method, path) {
  if (!me) return false;
  if (me.isAdmin) return true;
  const p = path.replace(/^\/admin/, '') || '/';
  const W = method !== 'GET' && method !== 'HEAD';
  const lvl = W ? 2 : 1;
  if (p === '/' || /^\/(search|alerts|undo|logout|gate)(\/|$)/.test(p) || /^\/team\/me(\/|$)/.test(p)) return true;
  if (/^\/orders\/\d+\/refund$/.test(p)) return can(me, 'refunds', 2);
  if (/^\/orders\/(export|selection)\.csv$/.test(p)) return can(me, 'orders', 1) && hasOpt(me, 'prices');
  if (/^\/orders\/new(\/|$)/.test(p)) return can(me, 'orders', 2) && hasOpt(me, 'prices');
  if (/^\/orders(\/|$)/.test(p)) return can(me, 'orders', lvl);
  if (/^\/invoices(\/|$)/.test(p)) return can(me, 'accounting', 1) || (can(me, 'orders', 1) && hasOpt(me, 'prices'));
  if ((p === '/stock' || p === '/stock/scan') && W) return can(me, 'products', 2) || (can(me, 'products', 1) && hasOpt(me, 'stock'));
  if (/^\/(products|stock|categories)(\/|$)/.test(p)) return can(me, 'products', lvl);
  if (p === '/upload') return can(me, 'products', 2) || can(me, 'editor', 2);
  if (/^\/customers(\/|$)/.test(p)) return can(me, 'customers', lvl);
  if (/^\/(stats|wrapped)(\/|$)/.test(p)) return can(me, 'stats', 1);
  if (/^\/(offers|gift-cards|shop\/promos)(\/|$)/.test(p)) return can(me, 'offers', lvl);
  if (/^\/accounting(\/|$)/.test(p)) return can(me, 'accounting', 1);
  if (/^\/returns(\/|$)/.test(p)) return can(me, 'returns', lvl);
  if (/^\/messages(\/|$)/.test(p)) return can(me, 'messages', lvl);
  if (/^\/editor(\/|$)/.test(p)) return can(me, 'editor', 2);
  if (/^\/postmark(\/|$)/.test(p)) return can(me, 'postmark', 2);
  return false;
}

// Sans « Voir les prix » : les montants en euros sont remplacés par • • • (pages et réponses JSON de l'admin)
const MONEY = /-?\d{1,3}(?:[   .]\d{3})*,\d{2}[   ]?€/g;
const MONEY_FREE = /^\/admin\/(products|stock|categories|editor|offers|gift-cards|shop\/promos|team)(\/|$)/;
export function needsMask(me, path) {
  if (!me || me.isAdmin || hasOpt(me, 'prices')) return false;
  if (MONEY_FREE.test(path)) return false;
  if ((path === '/admin' || path === '/admin/') && can(me, 'stats', 1)) return false;
  return true;
}
export const maskMoney = (text) => text.replace(MONEY, '• • •');

// ---------- Codes à 4 chiffres ----------
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
export const randomHex = (n = 16) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function hashPin(pin, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(pin)), 'PBKDF2', false, ['deriveBits']);
  return b64(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256));
}
export const sha256 = async (s) => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
const WEAK = new Set(['0000', '1111', '2222', '3333', '4444', '5555', '6666', '7777', '8888', '9999', '1234', '4321', '0123', '9876']);
export function pinProblem(pin) {
  if (!/^\d{4}$/.test(String(pin || ''))) return 'Le code doit faire exactement 4 chiffres.';
  if (WEAK.has(pin)) return 'Ce code est trop facile à deviner (1234, 0000…). Choisis-en un autre.';
  return '';
}
export async function pinFields(pin) {
  const salt = randomHex(16);
  return { pin_salt: salt, pin_hash: await hashPin(pin, salt) };
}

export const LOCK_AFTER = 5;
export const LOCK_MINUTES = 15;
// Vérifie un code. { ok } ou { error, left, locked }
export async function checkPin(db, staff, pin) {
  if (staff.locked_until && new Date(staff.locked_until.replace(' ', 'T') + 'Z') > new Date()) {
    return { locked: true, error: `Profil bloqué après ${LOCK_AFTER} codes faux. Réessaie dans quelques minutes.` };
  }
  if (!staff.pin_hash) return { ok: true };
  const ok = /^\d{4}$/.test(String(pin || '')) && (await sha256(await hashPin(pin, staff.pin_salt))) === (await sha256(staff.pin_hash));
  if (ok) {
    if (staff.failed) await db.prepare('UPDATE staff SET failed = 0, locked_until = NULL WHERE id = ?').bind(staff.id).run();
    return { ok: true };
  }
  const failed = (staff.failed || 0) + 1;
  if (failed >= LOCK_AFTER) {
    await db.prepare(`UPDATE staff SET failed = 0, locked_until = datetime('now', '+${LOCK_MINUTES} minutes') WHERE id = ?`).bind(staff.id).run();
    return { locked: true, justLocked: true, error: `${LOCK_AFTER} codes faux : profil bloqué ${LOCK_MINUTES} minutes. L'administrateur est prévenu.` };
  }
  await db.prepare('UPDATE staff SET failed = ? WHERE id = ?').bind(failed, staff.id).run();
  const left = LOCK_AFTER - failed;
  return { error: `Code incorrect. Encore ${left} essai${left > 1 ? 's' : ''}.`, left };
}

// ---------- Équipe ----------
export async function loadTeam(db) {
  const { results } = await db.prepare(`SELECT s.*, r.name role_name, r.is_admin role_admin, r.perms role_perms
    FROM staff s LEFT JOIN staff_roles r ON r.id = s.role_id ORDER BY s.is_owner DESC, s.first_name, s.id`).all();
  return results.map(withRights);
}
export function withRights(s) {
  const isAdmin = Boolean(s.is_owner || s.role_admin);
  return { ...s, isAdmin, perms: isAdmin ? {} : parsePerms(s.role_perms), roleName: s.is_owner ? 'Administrateur' : (s.role_name || 'Sans rôle') };
}
// La propriétaire existe toujours (créée à la première connexion)
export async function ensureOwner(db, settings = {}) {
  const o = await db.prepare('SELECT id FROM staff WHERE is_owner = 1').first();
  if (o) return o.id;
  const name = String(settings.seller_name || '').trim().split(/\s+/);
  const r = await db.prepare("INSERT INTO staff (first_name, last_name, avatar, color, role_id, is_owner) VALUES (?, ?, 'crown', 'light', 1, 1) RETURNING id")
    .bind(name[0] || 'Moi', name.slice(1).join(' ')).first();
  return r.id;
}

// ---------- Appareils ----------
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const pairCode = () => [...crypto.getRandomValues(new Uint8Array(4))].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
export function deviceLabel(ua = '') {
  const kind = /iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua)) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? (/Mobile/.test(ua) ? 'Téléphone Android' : 'Tablette Android')
    : /Macintosh|Mac OS X/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'PC Windows' : /Linux/.test(ua) ? 'Ordinateur Linux' : 'Appareil';
  const br = /Edg\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : '';
  return br ? `${kind} · ${br}` : kind;
}

// ---------- Historique ----------
export async function logAction(db, { staffId = null, app = 'admin', kind = 'action', text, orderId = null, deviceId = null }) {
  try {
    await db.prepare('INSERT INTO staff_log (staff_id, app, kind, text, order_id, device_id) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(staffId, app, kind, String(text).slice(0, 300), orderId, deviceId).run();
  } catch (e) { console.error('staff_log', e); }
}

// Phrase de l'historique pour une action réussie (admin : formulaires ; Postmark : API)
const STATUS_FR = { paid: 'Payée', preparing: 'En préparation', shipped: 'Expédiée', delivered: 'Livrée', cancelled: 'Annulée', refunded: 'Remboursée', pending: 'Non payée' };
const N = (id) => orderNumber(Number(id));
const euros = (v) => { const n = parseFloat(String(v || '').replace(/\s|€/g, '').replace(',', '.')); return Number.isFinite(n) ? `${n.toFixed(2).replace('.', ',')} €` : ''; };
export async function describeAction(db, app, method, path, body = {}) {
  if (method === 'GET' || method === 'HEAD') return null;
  let m;
  const p = app === 'postmark' ? path.replace(/^\/postmark\/api/, '') : path.replace(/^\/admin/, '');
  if (app === 'postmark') {
    if ((m = p.match(/^\/orders\/(\d+)\/start$/))) return { text: `a commencé la préparation de la commande ${N(m[1])}`, orderId: +m[1] };
    if ((m = p.match(/^\/orders\/(\d+)\/label$/))) return { text: `a acheté l'étiquette de la commande ${N(m[1])}`, orderId: +m[1] };
    if ((m = p.match(/^\/orders\/(\d+)\/label\/cancel$/))) return { text: `a annulé l'étiquette de la commande ${N(m[1])}`, orderId: +m[1] };
    if ((m = p.match(/^\/orders\/(\d+)\/ship$/))) return { text: `a expédié la commande ${N(m[1])}`, orderId: +m[1] };
    if (p === '/settings') return { text: 'a modifié les éléments à ajouter dans les colis' };
    return null;
  }
  if ((m = p.match(/^\/orders\/(\d+)\/status$/))) return { text: `a passé la commande ${N(m[1])} en « ${STATUS_FR[body.status] || body.status} »`, orderId: +m[1] };
  if ((m = p.match(/^\/orders\/(\d+)\/label$/))) return { text: `a acheté l'étiquette de la commande ${N(m[1])}`, orderId: +m[1] };
  if ((m = p.match(/^\/orders\/(\d+)\/label\/cancel$/))) return { text: `a annulé l'étiquette de la commande ${N(m[1])}`, orderId: +m[1] };
  if ((m = p.match(/^\/orders\/(\d+)\/ship$/))) return { text: `a expédié la commande ${N(m[1])}`, orderId: +m[1] };
  if ((m = p.match(/^\/orders\/(\d+)\/note$/))) return { text: `a ajouté une note sur la commande ${N(m[1])}`, orderId: +m[1] };
  if ((m = p.match(/^\/orders\/(\d+)\/refund$/))) return { text: `a remboursé ${euros(body.amount)} sur la commande ${N(m[1])}`, orderId: +m[1] };
  if (p === '/orders/bulk') return { text: `a fait une action groupée sur ${String(body.ids || '').split(',').filter(Boolean).length || 'des'} commandes` };
  if (p === '/orders/new') return { text: 'a créé une commande manuelle' };
  if ((m = p.match(/^\/products\/(\d+|new)$/))) {
    const name = String(body.name || '').slice(0, 80) || (m[1] !== 'new' ? (await db.prepare('SELECT name FROM products WHERE id = ?').bind(+m[1]).first())?.name : '');
    return { text: m[1] === 'new' ? `a créé le produit « ${name || 'sans nom'} »` : `a modifié le produit « ${name || `n°${m[1]}`} »` };
  }
  if ((m = p.match(/^\/products\/(\d+)\/(delete|duplicate|toggle)$/))) {
    const name = (await db.prepare('SELECT name FROM products WHERE id = ?').bind(+m[1]).first())?.name || `n°${m[1]}`;
    return { text: { delete: `a supprimé le produit « ${name} »`, duplicate: `a dupliqué le produit « ${name} »`, toggle: `a mis en ligne / masqué le produit « ${name} »` }[m[2]] };
  }
  if (p === '/stock') return { text: 'a mis à jour le stock' };
  if (p === '/stock/scan') return null; // un scan par ligne serait trop : rien dans l'historique
  if (p.startsWith('/categories')) return { text: 'a modifié les catégories' };
  if ((m = p.match(/^\/messages\/(\d+)\/reply$/))) {
    const r = await db.prepare('SELECT name FROM messages WHERE id = ?').bind(+m[1]).first();
    return { text: `a répondu au message de ${r?.name || 'un client'}` };
  }
  if ((m = p.match(/^\/messages\/(\d+)\/delete$/))) return { text: 'a supprimé un message' };
  if ((m = p.match(/^\/returns\/(\d+)\/status$/))) return { text: `a mis à jour la demande de retour RET-${1000 + Number(m[1])}` };
  if ((m = p.match(/^\/returns\/(\d+)\/delete$/))) return { text: `a supprimé la demande de retour RET-${1000 + Number(m[1])}` };
  if (p.startsWith('/offers') || p.startsWith('/shop/promos')) return { text: 'a modifié les offres ou codes promo' };
  if (p.startsWith('/gift-cards')) return { text: 'a modifié les cartes cadeaux' };
  if (p === '/editor/publish') return { text: 'a publié les modifications du site' };
  if (p.startsWith('/shop/shipping')) return { text: 'a modifié la livraison' };
  if (p.startsWith('/shop/go-live')) return { text: 'a supprimé le mode test' };
  if (p.startsWith('/shop/backups') || p.startsWith('/shop/backup')) return { text: 'a fait une action sur les sauvegardes' };
  if (p.startsWith('/shop/')) return { text: 'a modifié les paramètres' };
  if (p.startsWith('/notifications')) return { text: 'a modifié les notifications' };
  if (p.startsWith('/domain')) return { text: 'a fait une action sur le domaine' };
  if (p.startsWith('/security')) return { text: 'a déconnecté tous les appareils' };
  if (p.startsWith('/undo/')) return { text: 'a annulé sa dernière action' };
  if (p.startsWith('/postmark/')) return { text: 'a modifié les réglages de Postmark' };
  if (p.startsWith('/customers')) return { text: 'a modifié des données clients' };
  return null;
}
