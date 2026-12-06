// Étiquettes Sendcloud, expédition et statuts d'une commande : une seule façon de faire,
// utilisée par l'admin (fiche commande) et par Postmark (préparation des colis)
import { actorSuffix } from './team.js';
import { orderNumber } from './orders.js';
import { demoLabelPdf } from './demolabel.js';
import { cancelParcel, createParcel, getParcel, intlPhone, labelPdf, pickMethod, relayPoints, sendcloudConfigured, sendcloudReasonFr, serviceCode, shippingMethods } from './sendcloud.js';
import { pickupOf, shippingProfile } from './shipping.js';
import { getSettings } from './db.js';
import { notifyOrder } from './email.js';

// Erreur à montrer telle quelle (en français)
export class LabelError extends Error {}

export const STATUS_FR = {
  pending: 'Non payée', paid: 'Payée', preparing: 'En préparation', shipped: 'Expédiée',
  delivered: 'Livrée', cancelled: 'Annulée', refunded: 'Remboursée',
};

export async function loadOrder(db, id) {
  const order = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(Number(id) || 0).first();
  if (!order) return null;
  const { results } = await db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(order.id).all();
  order.items = results;
  return order;
}

export async function addEvent(db, orderId, type, detail) {
  // « (Lina) » : qui l'a fait, quand l'équipe compte plusieurs personnes
  await db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)').bind(orderId, type, `${detail}${actorSuffix()}`).run();
}

export async function restock(db, orderId) {
  const { results } = await db.prepare('SELECT variant_id, quantity FROM order_items WHERE order_id = ? AND variant_id IS NOT NULL').bind(orderId).all();
  if (results.length) await db.batch(results.map((i) => db.prepare('UPDATE variants SET stock = stock + ? WHERE id = ?').bind(i.quantity, i.variant_id)));
}

export function trackingUrl(carrier, number, postal = '') {
  if (!number) return null;
  if (carrier === 'laposte' || carrier === 'colissimo') return `https://www.laposte.fr/outils/suivre-vos-envois?code=${encodeURIComponent(number)}`;
  if (carrier === 'mondialrelay') return `https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=${encodeURIComponent(number)}&codePostal=${encodeURIComponent(postal)}`;
  return null;
}
export const carrierOf = (code) => ({ MR: 'mondialrelay', MONR: 'mondialrelay', COL: 'colissimo', POFR: 'colissimo' }[String(code || '').split('-')[0]] || 'other');

// Poids du colis, toujours tiré des fiches produit (rien à peser) :
// somme des « Poids du produit dans son emballage » + le plus lourd des « Poids de l'emballage d'expédition ».
// products : Map id → { name, weight_g, ship_pack_g }. Produit supprimé : poids gardé dans la commande.
export function weighItems(items, products) {
  let grams = 0; let pack = 0; const missing = [];
  for (const i of items) {
    const p = products.get(i.product_id);
    const w = p ? p.weight_g || 0 : i.weight_g || 0;
    if (!w && !missing.includes(i.name)) missing.push(i.name);
    grams += w * i.quantity;
    if (p) pack = Math.max(pack, p.ship_pack_g || 0);
  }
  return { grams: grams + pack, missing, noPack: !pack };
}
export async function productWeights(db, items) {
  const ids = [...new Set(items.map((i) => i.product_id).filter(Boolean))];
  const map = new Map();
  if (ids.length) {
    (await db.prepare(`SELECT id, name, weight_g, ship_pack_g FROM products WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all())
      .results.forEach((p) => map.set(p.id, p));
  }
  return map;
}
export async function parcelWeight(db, o) {
  return weighItems(o.items, await productWeights(db, o.items));
}
// Ce qui manque sur les fiches produit pour connaître le poids (phrases françaises)
export const weightGaps = (w) => [
  ...(w.missing.length ? [`le poids du produit (${w.missing.join(', ')})`] : []),
  ...(w.noPack ? ['le poids de l\'emballage d\'expédition'] : []),
];

// Ce qu'il faut pour l'étiquette (null = pas d'étiquette Sendcloud pour cette commande)
export async function labelInfo(env, o) {
  if (!o.shipping_carrier || o.source === 'manual' || ['pending', 'cancelled', 'refunded'].includes(o.status)) return null;
  const s = await getSettings(env.DB);
  const w = await parcelWeight(env.DB, o);
  const missing = [];
  if (!sendcloudConfigured(env) && o.source !== 'demo') missing.push('les clés Sendcloud');
  if (!serviceCode(o.shipping_carrier)) missing.push('un transporteur Sendcloud pour ce mode de livraison');
  const gaps = weightGaps(w);
  if (gaps.length) missing.push(`sur la fiche produit dans Produits : ${gaps.join(' et ')}`);
  return { weight: w.grams, weightGaps: gaps, box: shippingProfile(s).box, missing, phone: o.phone || '', carrierLabel: o.shipping_method, cost: o.label_cost_cents };
}

// Numéro Sendcloud du point relais choisi (les commandes d'avant Sendcloud n'ont que le code Mondial Relay)
async function servicePoint(env, o, pp) {
  if (pp.id) return { id: pp.id, locker: !!pp.locker };
  const points = await relayPoints(env, { country: pp.country || o.country, postalCode: pp.postalCode, city: pp.city, street: pp.address, code: o.shipping_carrier });
  const p = points.find((x) => x.code === pp.code);
  return { id: p?.id || '', locker: !!p?.locker };
}

// Achète l'étiquette chez Sendcloud, au poids calculé depuis les fiches produit. opts : { phone, l, w, h } (facultatifs)
export async function createLabel(env, o, opts = {}) {
  const db = env.DB;
  if (o.label_id === 'pending') throw new LabelError('Une étiquette est déjà en cours d\'achat pour cette commande. Patiente une minute puis recharge.');
  if (o.label_id) throw new LabelError('Cette commande a déjà une étiquette.');
  if (!['paid', 'preparing'].includes(o.status)) throw new LabelError('Cette commande ne peut plus recevoir d\'étiquette.');
  const info = await labelInfo(env, o);
  if (!info) throw new LabelError('Pas d\'étiquette Sendcloud pour cette commande.');
  if (info.missing.length) throw new LabelError(`Il manque : ${info.missing.join(', ')}.`);
  const num = (v, d, max) => Math.min(max, Math.max(1, parseInt(v, 10) || d));
  const weightG = Math.min(30000, Math.max(1, info.weight));
  const phone = intlPhone(opts.phone || o.phone, o.country);
  if (!phone) throw new LabelError('Le téléphone du client est obligatoire pour l\'étiquette (format 06…, ou +32…).');
  if (opts.phone && phone !== intlPhone(o.phone, o.country)) await db.prepare('UPDATE orders SET phone = ? WHERE id = ?').bind(String(opts.phone).slice(0, 40), o.id).run();
  // Verrou : une seule étiquette achetée même si deux demandes arrivent en même temps (iPad + admin, double appui)
  const lock = await db.prepare(`UPDATE orders SET label_id = 'pending', updated_at = datetime('now') WHERE id = ?
      AND (label_id = '' OR (label_id = 'pending' AND updated_at < datetime('now', '-3 minutes')))`).bind(o.id).run();
  if (lock.meta.changes !== 1) throw new LabelError('Une étiquette est déjà en cours d\'achat pour cette commande. Patiente une minute puis recharge.');
  try {
    return await buyLabel(env, o, opts, info, weightG, phone, num);
  } finally {
    await db.prepare("UPDATE orders SET label_id = '' WHERE id = ? AND label_id = 'pending'").bind(o.id).run();
  }
}

const isDemo = (o) => o.source === 'demo';
// Étiquette réellement présente (pas l'achat en cours)
export const hasLabel = (o) => Boolean(o?.label_id) && o.label_id !== 'pending';
const isDemoLabel = (o) => String(o.label_id || '').startsWith('DEMO-');

async function buyLabel(env, o, opts, info, weightG, phone, num) {
  const db = env.DB;
  if (isDemo(o)) return demoLabel(env, o, weightG, opts);
  let method; let spId = '';
  try {
    const list = await shippingMethods(env);
    method = pickMethod(list, o.shipping_carrier, o.country, weightG);
    const pp = pickupOf(o);
    if (pp) {
      const sp = await servicePoint(env, o, pp);
      spId = sp.id;
      if (!spId) throw new LabelError('Le point relais choisi par le client n\'existe plus chez Sendcloud. Contacte le client pour en choisir un autre.');
      // Casier Mondial Relay : tarif « Locker Delivery » (sinon le tarif point relais)
      if (sp.locker && serviceCode(o.shipping_carrier).startsWith('MR-')) method = pickMethod(list, 'MR-locker', o.country, weightG) || method;
    }
  } catch (e) {
    if (e instanceof LabelError) throw e;
    throw new LabelError(sendcloudReasonFr(e.message));
  }
  if (!method) throw new LabelError(`Sendcloud ne propose pas ce transporteur vers ce pays pour un colis de ${weightG} g.`);
  const parcel = {
    name: `${o.first_name} ${o.last_name}`.trim().slice(0, 70),
    address: [o.address1, o.address2].filter(Boolean).join(', ').slice(0, 140),
    house_number: '',
    city: o.city,
    postal_code: o.postal_code,
    country: o.country,
    telephone: phone,
    email: o.email,
    weight: (Math.round(weightG) / 1000).toFixed(3),
    length: String(num(opts.l, info.box.l, 150)), width: String(num(opts.w, info.box.w, 150)), height: String(num(opts.h, info.box.h, 150)),
    order_number: orderNumber(o.id),
    total_order_value: ((o.subtotal_cents - (o.discount_cents || 0)) / 100).toFixed(2),
    total_order_value_currency: 'EUR',
    shipment: { id: method.id },
    apply_shipping_rules: false,
    quantity: 1,
    ...(spId ? { to_service_point: Number(spId) } : {}),
  };
  let res;
  try {
    res = await createParcel(env, parcel);
  } catch (e) {
    await addEvent(db, o.id, 'note', `Étiquette Sendcloud refusée${e.code ? ` (${e.code.slice(0, 120)})` : ''}`);
    throw new LabelError(e.message === 'error'
      ? `Sendcloud a refusé l'étiquette${e.status ? ` (code ${e.status})` : ''}${e.code ? ` : ${e.code}` : ''}. Vérifie ton adresse d'expédition et ton moyen de paiement dans Sendcloud.`
      : sendcloudReasonFr(e.message));
  }
  const url = res.trackingUrl || trackingUrl(carrierOf(o.shipping_carrier), res.tracking, o.postal_code) || '';
  await db.prepare("UPDATE orders SET label_id = ?, label_cost_cents = ?, carrier = ?, tracking_number = ?, tracking_url = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(res.id, method.ht, carrierOf(o.shipping_carrier), res.tracking.slice(0, 40), res.tracking ? url : '', o.id).run();
  await addEvent(db, o.id, 'note', `Étiquette Sendcloud créée : ${method.name} (${(method.ht / 100).toFixed(2).replace('.', ',')} € HT)${res.tracking ? `, suivi ${res.tracking}` : ''}${opts.from ? ` (${opts.from})` : ''}`);
  return { id: res.id, tracking: res.tracking, method: method.name, cost: method.ht };
}

// Commande de démonstration : étiquette simulée (prix Sendcloud indicatif si disponible), rien n'est acheté
async function demoLabel(env, o, weightG, opts) {
  let method = null;
  try {
    const list = await shippingMethods(env);
    const pp = pickupOf(o);
    method = (pp?.locker && serviceCode(o.shipping_carrier).startsWith('MR-') && pickMethod(list, 'MR-locker', o.country, weightG))
      || pickMethod(list, o.shipping_carrier, o.country, weightG);
  } catch { /* Sendcloud injoignable : pas de prix indicatif */ }
  const tracking = `DEMO${o.id}${String(Date.now()).slice(-5)}`;
  await env.DB.prepare("UPDATE orders SET label_id = ?, label_cost_cents = ?, carrier = ?, tracking_number = ?, tracking_url = '', updated_at = datetime('now') WHERE id = ?")
    .bind(`DEMO-${o.id}-${Date.now()}`, method?.ht ?? null, carrierOf(o.shipping_carrier), tracking, o.id).run();
  await addEvent(env.DB, o.id, 'note', `Étiquette de démonstration (rien d'acheté chez Sendcloud) : ${method?.name || o.shipping_method}${opts.from ? ` (${opts.from})` : ''}`);
  return { id: 'demo', tracking, method: method?.name || o.shipping_method, cost: method?.ht ?? null, demo: true };
}

// PDF de l'étiquette (redemandé à Sendcloud à chaque fois)
export async function labelPdfResponse(env, o, format) {
  if (isDemoLabel(o)) {
    const pp = pickupOf(o);
    const lines = [[16, orderNumber(o.id)], [11, o.shipping_method || ''], [9, ' '],
      [14, `${o.first_name} ${o.last_name}`.trim()],
      ...(pp ? [[11, `Point relais : ${pp.name}`], [11, pp.address], [11, `${pp.postalCode} ${pp.city}`]]
        : [[11, o.address1], ...(o.address2 ? [[11, o.address2]] : []), [11, `${o.postal_code} ${o.city}`]]),
      [11, o.country], [9, ' '], [11, `Suivi : ${o.tracking_number}`]];
    return new Response(demoLabelPdf(lines), { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="etiquette-demo-${orderNumber(o.id).replace('#', '')}.pdf"`, 'cache-control': 'no-store' } });
  }
  try {
    const res = await labelPdf(env, o.label_id, format === 'a6' ? 'a6' : 'a4');
    return new Response(res.body, { headers: { 'content-type': 'application/pdf', 'content-disposition': `inline; filename="etiquette-${orderNumber(o.id).replace('#', '')}.pdf"`, 'cache-control': 'no-store' } });
  } catch (e) {
    throw new LabelError(e.message === 'error' ? 'L\'étiquette est encore en préparation chez Sendcloud. Réessaie dans une minute.' : sendcloudReasonFr(e.message));
  }
}

// Numéro de suivi demandé à Sendcloud
export async function refreshTracking(env, o) {
  if (isDemoLabel(o)) return o.tracking_number;
  let t;
  try { t = await getParcel(env, o.label_id); } catch (e) { throw new LabelError(sendcloudReasonFr(e.message)); }
  if (!t.tracking) throw new LabelError('Pas encore de numéro de suivi chez Sendcloud. Il arrive en général peu après la création de l\'étiquette.');
  const url = t.trackingUrl || trackingUrl(carrierOf(o.shipping_carrier), t.tracking, o.postal_code);
  await env.DB.prepare("UPDATE orders SET tracking_number = ?, tracking_url = ?, updated_at = datetime('now') WHERE id = ?").bind(t.tracking.slice(0, 40), url || '', o.id).run();
  if (t.tracking !== o.tracking_number) await addEvent(env.DB, o.id, 'note', `Numéro de suivi : ${t.tracking}`);
  return t.tracking;
}

export async function cancelLabel(env, o) {
  // « Expédiée » est accepté (marquée trop tôt, colis pas encore déposé) : Sendcloud refuse de lui-même si le transporteur l'a déjà pris en charge
  if (!['paid', 'preparing', 'shipped'].includes(o.status)) throw new LabelError('Le colis est déjà livré : l\'étiquette ne peut plus être annulée.');
  if (!isDemoLabel(o)) try { await cancelParcel(env, o.label_id); } catch (e) {
    throw new LabelError(e.message === 'error' ? `Sendcloud refuse l'annulation${e.code ? ` (${e.code})` : ''} : le colis est peut-être déjà pris en charge.` : sendcloudReasonFr(e.message));
  }
  const back = o.status === 'shipped'; // la commande redevient « à expédier »
  await env.DB.prepare(`UPDATE orders SET label_id = '', label_cost_cents = NULL, tracking_number = '', tracking_url = ''${back ? ", status = 'paid', shipped_at = NULL" : ''}, updated_at = datetime('now') WHERE id = ?`).bind(o.id).run();
  await addEvent(env.DB, o.id, 'note', isDemoLabel(o) ? 'Étiquette de démonstration annulée' : 'Étiquette Sendcloud annulée (remboursée par Sendcloud si le colis n\'a pas été pris en charge)');
  if (back) await addEvent(env.DB, o.id, 'status', 'Statut : Expédiée → Payée (étiquette annulée, colis pas parti)');
  // Le client avait reçu « expédiée » : on lui envoie le modèle « Commande annulée » (choix de la propriétaire)
  if (back && o.source !== 'demo') {
    await notifyOrder(env, 'order_cancelled', o.id);
    await addEvent(env.DB, o.id, 'note', 'E-mail « Commande annulée » envoyé au client (étiquette annulée)');
  }
}

// Changement de statut (+ e-mail au client). Renvoie { wait: promesse de l'e-mail } (à passer à waitUntil)
const ALLOWED = { paid: ['preparing', 'cancelled'], preparing: ['paid', 'cancelled'], shipped: ['delivered'] };
// E-mail parti seulement si, après le délai (fenêtre « Annuler » de l'admin), la commande est toujours dans ce statut
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
// Renvoyé dans une « boîte » : sinon `await changeStatus()` attendrait aussi le délai de l'e-mail
const box = (p) => ({ wait: p });
async function mailIfStill(env, orderId, status, key, delayMs) {
  if (delayMs) await sleep(delayMs);
  const o = await env.DB.prepare('SELECT status FROM orders WHERE id = ?').bind(orderId).first();
  if (o?.status === status) await notifyOrder(env, key, orderId);
}

export async function changeStatus(env, order, to, from = '', { delayMs = 0 } = {}) {
  const db = env.DB;
  if (!(ALLOWED[order.status] || []).includes(to)) throw new LabelError('Ce changement de statut n\'est pas possible.');
  const upd = await db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now')${to === 'delivered' ? ", delivered_at = datetime('now')" : ''} WHERE id = ? AND status = ?`)
    .bind(to, order.id, order.status).run();
  if (upd.meta.changes !== 1) throw new LabelError('La commande a changé entre-temps, recharge la page.');
  if (to === 'cancelled') await restock(db, order.id);
  await addEvent(db, order.id, 'status', `Statut : ${STATUS_FR[order.status]} → ${STATUS_FR[to]}${to === 'cancelled' ? ' (stock remis)' : ''}${from ? ` (${from})` : ''}`);
  const mail = { preparing: 'order_preparing', delivered: 'order_delivered', cancelled: 'order_cancelled' }[to];
  return mail ? box(mailIfStill(env, order.id, to, mail, delayMs)) : null;
}

// Marquer expédiée (+ e-mail « expédiée »). Renvoie la promesse d'e-mail
export async function shipOrder(env, order, { carrier, tracking = '', from = '', delayMs = 0 } = {}) {
  const db = env.DB;
  if (!['paid', 'preparing'].includes(order.status)) throw new LabelError('Cette commande ne peut pas être expédiée.');
  const c = ['mondialrelay', 'colissimo', 'other'].includes(carrier) ? carrier : 'other';
  const t = String(tracking || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40); // lettres, chiffres, tirets seulement
  // Numéro venu de Sendcloud : on garde son lien de suivi
  const url = t && t === order.tracking_number && order.tracking_url ? order.tracking_url : trackingUrl(c, t, order.postal_code);
  const upd = await db.prepare(`UPDATE orders SET status = 'shipped', shipped_at = datetime('now'), updated_at = datetime('now'),
                    carrier = ?, tracking_number = ?, tracking_url = ? WHERE id = ? AND status IN ('paid','preparing')`)
    .bind(c, t || '', url || '', order.id).run();
  if (upd.meta.changes !== 1) throw new LabelError('La commande a changé entre-temps, recharge la page.');
  await addEvent(db, order.id, 'shipped', `Expédiée${t ? ` — suivi ${t}` : ' (sans numéro de suivi)'}${from ? ` (${from})` : ''}`);
  return box(mailIfStill(env, order.id, 'shipped', 'order_shipped', delayMs));
}
