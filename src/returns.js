// Demandes de retour (page /returns) : recherche de la commande, envoi des photos / vidéo, enregistrement
import { notifyReturn } from './email.js';
import { readToken, signToken } from './admin/auth.js';
import { getSettings } from './db.js';
import { holidayActive, longDate, RETURN_WINDOW_DAYS, returnDeadline, returnExtension } from './legal.js';

export const REASONS = [
  'Too small', 'Too big', 'Not as pictured or described', 'Damaged or defective',
  'Wrong item received', 'Changed my mind', 'Other',
];
export const MAX_PHOTOS = 6;
export const MAX_VIDEO = 50 * 1024 * 1024;
const MAX_PHOTO = 8 * 1024 * 1024;
const PHOTO_TYPES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };
const VIDEO_TYPES = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm' };
const TOKEN_HOURS = 3;

export class ReturnError extends Error {}

// « 101 », « #101 », « # 101 » → « #101 » (anciens numéros LOCO-1001 encore acceptés)
const cleanNumber = (v) => {
  const s = String(v || '').trim().toUpperCase().replace(/\s+/g, '');
  const m = s.match(/^(?:NO\.?|N°)?#?(\d{1,9})$/);
  if (m) return `#${m[1]}`;
  return s.replace(/^LOCO(\d)/, 'LOCO-$1');
};

// Articles encore retournables : quantité commandée – remboursée – déjà demandée (hors demandes refusées)
async function returnableItems(db, orderId) {
  const [{ results: items }, { results: reqs }] = await Promise.all([
    db.prepare('SELECT id, name, variant_label, image_key, quantity, refunded_qty FROM order_items WHERE order_id = ? ORDER BY id').bind(orderId).all(),
    db.prepare("SELECT items FROM return_requests WHERE order_id = ? AND status != 'rejected'").bind(orderId).all(),
  ]);
  const asked = new Map();
  for (const r of reqs) {
    try { for (const it of JSON.parse(r.items)) asked.set(it.id, (asked.get(it.id) || 0) + (it.qty || 0)); } catch { /* ignoré */ }
  }
  return items.map((i) => ({
    id: i.id, name: i.name, variant_label: i.variant_label || '', image_key: i.image_key || '',
    max: Math.max(0, i.quantity - (i.refunded_qty || 0) - (asked.get(i.id) || 0)),
  }));
}

export async function lookupOrder(env, body) {
  const number = cleanNumber(body.number);
  const email = String(body.email || '').trim().toLowerCase();
  if (!number || !email) throw new ReturnError('Please enter your order number and email address.');
  const order = await env.DB.prepare(`SELECT id, number, email, first_name, last_name, status, created_at, shipped_at, delivered_at
    FROM orders WHERE number = ? AND lower(email) = ?`).bind(number, email).first();
  if (!order) throw new ReturnError('We could not find an order with this number and email address. Please check both and try again.');
  if (!['paid', 'preparing', 'shipped', 'delivered'].includes(order.status)) {
    throw new ReturnError('This order cannot be returned online. Please contact us and we will help you.');
  }
  // Délai dépassé : pas de jeton, le formulaire affiche un encadré qui explique pourquoi
  const settings = await getSettings(env.DB);
  const dl = returnDeadline(order, settings);
  // Prolongation des fêtes en cours mais commande hors période : on dit pourquoi elle ne s'applique pas
  const ext = returnExtension(settings);
  const holiday = holidayActive(settings) && !dl.eligible
    ? { from: longDate(ext.from), ordersUntil: longDate(ext.ordersUntil), until: longDate(ext.until), page: `/page/${ext.page}` } : null;
  if (dl.expired) {
    return { expired: {
      number: order.number, name: order.first_name, days: RETURN_WINDOW_DAYS, basis: dl.basis,
      since: longDate(dl.since), deadline: longDate(dl.deadline), extended: dl.extended, holiday,
    } };
  }
  const items = await returnableItems(env.DB, order.id);
  if (!items.some((i) => i.max > 0)) throw new ReturnError('A return has already been requested for every item of this order. Please contact us if you need help.');
  const token = await signToken(env, 'returns', String(order.id), Date.now() + TOKEN_HOURS * 3600e3);
  return { token, order: { number: order.number, name: order.first_name, deadline: dl.deadline ? longDate(dl.deadline) : '', extended: dl.extended }, items };
}

const orderFromToken = async (env, token) => {
  const id = Number(await readToken(env, 'returns', token));
  if (!id) throw new ReturnError('Your session has expired. Please reload the page and find your order again.');
  return id;
};

// Envoi d'un fichier (photo réduite par le navigateur, ou vidéo) vers le stockage privé returns/<commande>/
export async function uploadReturnFile(env, token, contentType, length, body) {
  const orderId = await orderFromToken(env, token);
  const type = String(contentType || '').split(';')[0].trim().toLowerCase();
  const ext = PHOTO_TYPES[type] || VIDEO_TYPES[type];
  if (!ext) throw new ReturnError('This file type is not supported. Please use a photo (JPG, PNG, WebP) or a video (MP4, MOV, WebM).');
  const size = Number(length) || 0;
  const max = VIDEO_TYPES[type] ? MAX_VIDEO : MAX_PHOTO;
  if (!size) throw new ReturnError('The file is empty.');
  if (size > max) throw new ReturnError(VIDEO_TYPES[type] ? 'The video is too large (50 MB maximum).' : 'The photo is too large.');
  const prefix = `returns/${orderId}/`;
  const listed = await env.MEDIA.list({ prefix, limit: 60 });
  if (listed.objects.length >= 50) throw new ReturnError('Too many files were sent for this order. Please contact us.');
  const rand = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const key = `${prefix}${rand}.${ext}`;
  await env.MEDIA.put(key, body, { httpMetadata: { contentType: type } });
  return { key, type: VIDEO_TYPES[type] ? 'video' : 'photo', size };
}

const str = (v, n) => String(v ?? '').trim().slice(0, n);

export async function createReturn(env, body) {
  const db = env.DB;
  const orderId = await orderFromToken(env, body.token);
  const order = await db.prepare('SELECT id, number, email, first_name, last_name, created_at, shipped_at, delivered_at FROM orders WHERE id = ?').bind(orderId).first();
  if (!order) throw new ReturnError('Order not found.');
  if (returnDeadline(order, await getSettings(db)).expired) {
    throw new ReturnError(`The ${RETURN_WINDOW_DAYS}-day return period for this order is over, so we can no longer accept a return request online.`);
  }

  const available = new Map((await returnableItems(db, orderId)).map((i) => [i.id, i]));
  const items = [];
  for (const it of Array.isArray(body.items) ? body.items.slice(0, 50) : []) {
    const a = available.get(Number(it.id));
    const qty = Math.floor(Number(it.qty)) || 0;
    if (!a || qty <= 0) continue;
    if (qty > a.max) throw new ReturnError(`You can return at most ${a.max} × ${a.name}.`);
    items.push({ id: a.id, name: a.name, variant_label: a.variant_label, image_key: a.image_key, qty });
  }
  if (!items.length) throw new ReturnError('Please select at least one item to return.');

  const type = body.type === 'exchange' ? 'exchange' : body.type === 'refund' ? 'refund' : '';
  if (!type) throw new ReturnError('Please choose a refund or an exchange.');
  const reason = REASONS.includes(body.reason) ? body.reason : '';
  if (!reason) throw new ReturnError('Please choose a reason.');
  const description = str(body.description, 3000);
  if (description.length < 5) throw new ReturnError('Please describe the problem in a few words.');
  const exchangeNote = type === 'exchange' ? str(body.exchange_note, 500) : '';
  if (type === 'exchange' && !exchangeNote) throw new ReturnError('Please tell us what you would like instead (size, colour…).');

  // Seuls les fichiers envoyés pour CETTE commande sont acceptés
  const prefix = `returns/${orderId}/`;
  const files = [];
  for (const f of Array.isArray(body.files) ? body.files.slice(0, MAX_PHOTOS + 1) : []) {
    const key = String(f?.key || '');
    if (!key.startsWith(prefix) || key.includes('..') || !/^[a-z0-9/.-]+$/i.test(key)) continue;
    const head = await env.MEDIA.head(key);
    if (!head) continue;
    const isVideo = head.httpMetadata?.contentType?.startsWith('video/');
    files.push({ key, type: isVideo ? 'video' : 'photo', size: head.size });
  }
  if (files.filter((f) => f.type === 'photo').length > MAX_PHOTOS || files.filter((f) => f.type === 'video').length > 1) {
    throw new ReturnError(`You can add up to ${MAX_PHOTOS} photos and 1 video.`);
  }
  if (!files.some((f) => f.type === 'video')) {
    throw new ReturnError('Please add a video of the item: turn it slowly all the way around and show the problem clearly.');
  }

  const res = await db.prepare(`INSERT INTO return_requests (order_id, email, name, type, reason, exchange_note, description, items, files)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(order.id, order.email, `${order.first_name} ${order.last_name}`.trim(), type, reason,
    exchangeNote, description, JSON.stringify(items), JSON.stringify(files)).run();
  const id = res.meta.last_row_id;
  await db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)')
    .bind(order.id, 'return', `Demande de retour ${returnNumber(id)} reçue (${type === 'refund' ? 'remboursement' : 'échange'})`).run();
  await notifyReturn(env, 'return_received', id);
  await notifyReturn(env, 'admin_new_return', id);
  return { number: returnNumber(id), order: order.number };
}

export const returnNumber = (id) => `RET-${1000 + Number(id)}`;
