// Factures, avoirs et livre des recettes.
// - Une facture est créée pour chaque commande payée (date = date du paiement), un avoir pour chaque remboursement.
// - Numérotation continue par année et sans trou : F-2026-0001, AV-2026-0001. Les commandes de test / démo ont leur
//   propre série (TEST-F-…), supprimée avec le mode test à l'ouverture : la vraie série commence donc à 0001.
// - Chaque document garde une copie figée de son contenu (articles, prix, client, régime de TVA) au moment où il est
//   créé ; seule l'identité du vendeur (Paramètres) est relue, pour qu'elle apparaisse aussi sur les documents
//   créés avant qu'elle soit remplie.
// - syncInvoices() rattrape tout ce qui manque : appelée après un paiement, un remboursement, la nuit, et à
//   l'ouverture de la comptabilité. Deux appels en même temps ne créent jamais de doublon (index uniques).
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { orderNumber } from './orders.js';
import { COUNTRIES } from './shipping.js';

const VAT = 0.2;
const isTest = (o) => Number(o.test_mode) === 1 || o.source === 'demo';
const utc = (d) => (d ? new Date(String(d).replace(' ', 'T') + (String(d).endsWith('Z') ? '' : 'Z')) : new Date());
export const vatFree = (s) => s?.vat_mode === 'franchise';
// Part de TVA comprise dans un montant TTC (arrondie au centime)
export const vatPart = (ttc) => ttc - Math.round(ttc / (1 + VAT));

const PREFIX = { invoice: 'F', credit: 'AV' };
const parisYear = (d) => Number(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric' }).format(utc(d)));

// Crée un document (numéro suivant de sa série, calculé dans la même requête : pas de trou ni de doublon)
async function issue(db, { kind, order, amount, cover = 0, at, data }) {
  const test = isTest(order) ? 1 : 0;
  const year = parisYear(at);
  const prefix = `${test ? 'TEST-' : ''}${PREFIX[kind]}-${year}-`;
  const issued = utc(at).toISOString().slice(0, 19).replace('T', ' ');
  await db.prepare(`INSERT OR IGNORE INTO invoices (kind, test, year, seq, number, order_id, amount_cents, cover_cents, issued_at, data)
    SELECT ?1, ?2, ?3, n, ?4 || printf('%04d', n), ?5, ?6, ?7, ?8, ?9
    FROM (SELECT coalesce(max(seq), 0) + 1 AS n FROM invoices WHERE kind = ?1 AND test = ?2 AND year = ?3)`)
    .bind(kind, test, year, prefix, order.id, amount, cover, issued, JSON.stringify(data)).run();
}

const customerOf = (o) => ({
  name: `${o.first_name || ''} ${o.last_name || ''}`.trim(),
  email: o.email || '',
  lines: [o.address1, o.address2, `${o.postal_code || ''} ${o.city || ''}`.trim(), o.address1 ? COUNTRIES[o.country] || o.country : '']
    .map((x) => String(x || '').trim()).filter(Boolean),
});

const cardOf = (o) => (o.sumup_transaction_id && !o.stripe_intent_id ? 'Carte bancaire (SumUp)' : 'Carte bancaire (Stripe)');

async function invoiceData(db, o, s) {
  const { results: items } = await db.prepare('SELECT name, variant_label, sku, unit_price_cents, quantity, is_gift FROM order_items WHERE order_id = ? ORDER BY id').bind(o.id).all();
  return {
    order: orderNumber(o.id),
    customer: customerOf(o),
    lines: items.map((i) => ({ name: i.name, variant: i.variant_label || '', qty: i.quantity, unit: i.is_gift ? 0 : i.unit_price_cents, gift: Boolean(i.is_gift) })),
    subtotal: o.subtotal_cents,
    discount: o.discount_cents || 0,
    promo: o.promo_code || '',
    shipping: o.shipping_cents || 0,
    shipping_name: o.shipping_method || '',
    total: o.total_cents,
    vat_free: vatFree(s),
    payment: paymentOf(o),
  };
}

// Moyen de paiement écrit sur la facture (carte cadeau : montant de chaque part)
const paymentOf = (o) => {
  if (o.source === 'manual') return o.payment_method || 'Autre';
  if (!o.gift_cents) return cardOf(o);
  const rest = o.total_cents - o.gift_cents;
  return rest > 0 ? `${cardOf(o)} ${eur(rest)} + carte cadeau ${eur(o.gift_cents)}` : `Carte cadeau ${eur(o.gift_cents)}`;
};

// Description du dernier remboursement (texte de l'historique : « Remboursement de 12,00 € (partiel) — 1 × Collier »)
async function refundInfo(db, orderId) {
  const ev = await db.prepare("SELECT detail, created_at FROM order_events WHERE order_id = ? AND type = 'refund' ORDER BY id DESC LIMIT 1").bind(orderId).first();
  const what = ev?.detail?.split(' — ')[1]?.replace(/, remis en stock$/, '') || '';
  return { what, at: ev?.created_at };
}

export async function syncInvoices(env, orderId = null) {
  const db = env.DB;
  const only = orderId ? ' AND o.id = ?' : '';
  const bind = (st) => (orderId ? st.bind(Number(orderId)) : st);
  const s = Object.fromEntries((await db.prepare("SELECT key, value FROM settings WHERE key = 'vat_mode'").all()).results.map((r) => [r.key, r.value]));
  // Factures manquantes (dans l'ordre des paiements)
  const { results: toInvoice } = await bind(db.prepare(`SELECT o.* FROM orders o WHERE o.paid_at IS NOT NULL AND o.status != 'pending'${only}
    AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.order_id = o.id AND i.kind = 'invoice') ORDER BY o.paid_at, o.id LIMIT 200`)).all();
  for (const o of toInvoice) {
    await issue(db, { kind: 'invoice', order: o, amount: o.total_cents, at: o.paid_at, data: await invoiceData(db, o, s) });
  }
  // Avoirs manquants : tout ce qui a été remboursé et n'est pas encore couvert par un avoir
  const { results: toCredit } = await bind(db.prepare(`SELECT o.*, coalesce((SELECT max(cover_cents) FROM invoices i WHERE i.order_id = o.id AND i.kind = 'credit'), 0) AS credited,
      (SELECT number FROM invoices i WHERE i.order_id = o.id AND i.kind = 'invoice') AS invoice_number
    FROM orders o WHERE o.refunded_cents > 0${only}
      AND o.refunded_cents > coalesce((SELECT max(cover_cents) FROM invoices i WHERE i.order_id = o.id AND i.kind = 'credit'), 0)
      AND EXISTS (SELECT 1 FROM invoices i WHERE i.order_id = o.id AND i.kind = 'invoice') LIMIT 200`)).all();
  for (const o of toCredit) {
    const amount = o.refunded_cents - o.credited;
    const r = await refundInfo(db, o.id);
    await issue(db, { kind: 'credit', order: o, amount, cover: o.refunded_cents, at: r.at || new Date(),
      data: { order: orderNumber(o.id), invoice: o.invoice_number, customer: customerOf(o), what: r.what, total: amount, vat_free: vatFree(s),
        payment: paymentOf(o) } });
  }
  return toInvoice.length + toCredit.length;
}

export const documentsOf = (db, orderId) =>
  db.prepare('SELECT id, kind, number, amount_cents, issued_at, test FROM invoices WHERE order_id = ? ORDER BY id').bind(orderId).all().then((r) => r.results);

// ---------- Identité du vendeur (Paramètres) ----------
export const SELLER_KEYS = ['seller_trade', 'seller_name', 'seller_status', 'seller_siret', 'seller_address', 'seller_email', 'seller_vat_number', 'seller_extra'];
export const sellerOf = (s) => ({
  trade: s.seller_trade || s.site_title?.replace(/®/g, '') || 'LOCO Clothings',
  name: s.seller_name || '', status: s.seller_status || '', siret: s.seller_siret || '',
  address: String(s.seller_address || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean),
  email: s.seller_email || '', vatNumber: s.seller_vat_number || '', extra: s.seller_extra || '',
});
export const sellerMissing = (s) => {
  const v = sellerOf(s);
  return [!v.name && 'nom', !v.siret && 'SIRET', !v.address.length && 'adresse'].filter(Boolean);
};

// ---------- PDF ----------
// Polices standard du PDF (WinAnsi) : on garde les accents français, le reste est simplifié (ł → l, etc.)
const EXTRA = new Set('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ'.split(''));
const okChar = (ch) => { const c = ch.codePointAt(0); return (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || EXTRA.has(ch); };
const SPECIAL = { 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D', 'ø': 'o', 'ı': 'i', '’': "'", ' ': ' ', ' ': ' ' };
export const pdfText = (v) => [...String(v ?? '').replace(/[\r\n\t]+/g, ' ')].map((ch) => {
  if (SPECIAL[ch]) return SPECIAL[ch];
  if (okChar(ch)) return ch;
  const base = ch.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return [...base].every(okChar) ? base : '?';
}).join('');

const eur = (c) => `${(Number(c || 0) / 100).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} €`;
const frDate = (d) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' }).format(utc(d));

const INK = rgb(0.07, 0.07, 0.07);
const GREY = rgb(0.42, 0.42, 0.42);
const LINE = rgb(0.85, 0.85, 0.85);

// Ajoute un document (facture ou avoir) au PDF
async function drawDoc(pdf, doc, s) {
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const d = JSON.parse(doc.data);
  const seller = sellerOf(s);
  const credit = doc.kind === 'credit';
  const W = 595.28; const H = 841.89; const M = 48;
  let page = pdf.addPage([W, H]);
  const text = (str, x, y, { size = 9.5, f = font, color = INK, right = false, maxW } = {}) => {
    let t = pdfText(str);
    if (maxW) while (t.length > 1 && f.widthOfTextAtSize(t, size) > maxW) t = `${t.slice(0, -2)}…`;
    page.drawText(t, { x: right ? x - f.widthOfTextAtSize(t, size) : x, y, size, font: f, color });
  };
  const wrap = (str, maxW, size = 9.5, f = font) => {
    const words = pdfText(str).split(' '); const out = []; let cur = '';
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w;
      if (f.widthOfTextAtSize(next, size) > maxW && cur) { out.push(cur); cur = w; } else cur = next;
    }
    if (cur) out.push(cur);
    return out.length ? out : [''];
  };
  const rule = (y) => page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.6, color: LINE });

  // En-tête : marque à gauche, type de document à droite
  text(seller.trade.toUpperCase(), M, H - M - 14, { size: 18, f: bold });
  text(credit ? 'AVOIR / CREDIT NOTE' : 'FACTURE / INVOICE', W - M, H - M - 12, { size: 13, f: bold, right: true });
  let ry = H - M - 30;
  for (const [k, v] of [['N°', doc.number], ['Date', frDate(doc.issued_at)], ['Commande / Order', d.order],
    ...(credit && d.invoice ? [['Facture d\'origine / Original invoice', d.invoice]] : [])]) {
    text(`${k} : ${v}`, W - M, ry, { size: 9, color: k === 'N°' ? INK : GREY, f: k === 'N°' ? bold : font, right: true });
    ry -= 13;
  }
  if (doc.test) {
    page.drawText('TEST - SANS VALEUR', { x: 95, y: 70, size: 50, font: bold, color: rgb(0.93, 0.93, 0.93), rotate: { type: 'degrees', angle: 35 } });
  }

  // Vendeur / client
  let y = H - M - 112;
  text('VENDEUR / SELLER', M, y, { size: 8, f: bold, color: GREY });
  text('CLIENT / BILL TO', W / 2 + 10, y, { size: 8, f: bold, color: GREY });
  y -= 15;
  const sellerLines = [
    seller.name ? `${seller.name}${seller.status ? ` - ${seller.status}` : ''}` : seller.status,
    ...seller.address,
    seller.siret ? `SIRET : ${seller.siret}` : '',
    !d.vat_free && seller.vatNumber ? `TVA intracom. : ${seller.vatNumber}` : '',
    seller.email,
  ].filter(Boolean);
  const custLines = [d.customer.name, ...d.customer.lines, d.customer.email].filter(Boolean);
  text(seller.trade, M, y, { f: bold, maxW: W / 2 - M - 10 });
  text(custLines[0] || '', W / 2 + 10, y, { f: bold, maxW: W / 2 - M - 10 });
  for (let i = 0; i < Math.max(sellerLines.length, custLines.length - 1); i += 1) {
    y -= 13;
    if (sellerLines[i]) text(sellerLines[i], M, y, { maxW: W / 2 - M - 10 });
    if (custLines[i + 1]) text(custLines[i + 1], W / 2 + 10, y, { maxW: W / 2 - M - 10 });
  }

  // Tableau des lignes
  y -= 34;
  const cQty = W - M - 190; const cUnit = W - M - 95; const cTot = W - M;
  text('DÉSIGNATION / DESCRIPTION', M, y, { size: 8, f: bold, color: GREY });
  if (!credit) {
    text('QTÉ / QTY', cQty, y, { size: 8, f: bold, color: GREY, right: true });
    text('PRIX UNIT. TTC', cUnit, y, { size: 8, f: bold, color: GREY, right: true });
  }
  text('TOTAL TTC', cTot, y, { size: 8, f: bold, color: GREY, right: true });
  y -= 8; rule(y); y -= 15;
  const row = (label, sub, qty, unit, total) => {
    const lines = wrap(label, (credit ? cTot - 90 : cQty - 40) - M);
    if (y < 160) { page = pdf.addPage([W, H]); y = H - M - 20; }
    lines.forEach((l, i) => text(l, M, y - i * 12));
    if (qty != null) text(String(qty), cQty, y, { right: true });
    if (unit != null) text(unit, cUnit, y, { right: true });
    text(total, cTot, y, { right: true });
    y -= lines.length * 12;
    if (sub) { text(sub, M, y, { size: 8.5, color: GREY, maxW: cQty - 40 - M }); y -= 12; }
    y -= 7;
  };
  if (credit) {
    row(`Remboursement / Refund${d.what ? ` : ${d.what}` : ''}`, `Commande ${d.order}${d.invoice ? `, facture ${d.invoice}` : ''}`, null, null, `- ${eur(d.total)}`);
  } else {
    for (const l of d.lines) row(l.name, [l.variant, l.gift ? 'Offert / Free gift' : ''].filter(Boolean).join(' - '), l.qty, eur(l.unit), eur(l.unit * l.qty));
    if (d.shipping || d.shipping_name) row(`Livraison / Shipping${d.shipping_name ? ` - ${d.shipping_name}` : ''}`, '', 1, eur(d.shipping), eur(d.shipping));
  }
  rule(y + 4); y -= 14;

  // Totaux
  const total = (label, value, strong = false) => {
    text(label, cUnit - 10, y, { right: true, f: strong ? bold : font, color: strong ? INK : GREY, size: strong ? 10.5 : 9.5 });
    text(value, cTot, y, { right: true, f: strong ? bold : font, size: strong ? 10.5 : 9.5 });
    y -= strong ? 17 : 14;
  };
  const sign = credit ? '- ' : '';
  if (!credit) {
    total('Sous-total articles / Subtotal', eur(d.subtotal));
    if (d.discount) total(`Remise / Discount${d.promo ? ` (${d.promo})` : ''}`, `- ${eur(d.discount)}`);
    if (d.shipping || d.shipping_name) total('Livraison / Shipping', eur(d.shipping));
  }
  if (d.vat_free) {
    total(credit ? 'Total remboursé / Total refunded' : 'Total payé / Total paid', `${sign}${eur(d.total)}`, true);
  } else {
    total('Total HT / Excl. VAT', `${sign}${eur(d.total - vatPart(d.total))}`);
    total('TVA 20 % / VAT 20%', `${sign}${eur(vatPart(d.total))}`);
    total(credit ? 'Total TTC remboursé / Total refunded' : 'Total TTC payé / Total paid', `${sign}${eur(d.total)}`, true);
  }

  // Mentions
  y -= 14;
  const notes = [
    d.vat_free ? 'TVA non applicable, art. 293 B du CGI. / VAT not applicable, article 293 B of the French General Tax Code.' : '',
    credit
      ? `Remboursé le ${frDate(doc.issued_at)} sur le moyen de paiement d'origine (${d.payment}). / Refunded to the original payment method.`
      : `Facture acquittée : payée le ${frDate(doc.issued_at)} - ${d.payment}. / Paid in full.`,
    seller.extra,
  ].filter(Boolean);
  for (const n of notes) for (const l of wrap(n, W - 2 * M, 8.5)) { text(l, M, y, { size: 8.5, color: GREY }); y -= 12; }

  // Pied de page
  const foot = [seller.trade, seller.name && `${seller.name}${seller.status ? ` (${seller.status})` : ''}`, seller.siret && `SIRET ${seller.siret}`].filter(Boolean).join(' - ');
  text(foot, W / 2 - font.widthOfTextAtSize(pdfText(foot), 7.5) / 2, M - 18, { size: 7.5, color: GREY });
}

// Un ou plusieurs documents (dans l'ordre donné) → un seul PDF
export async function documentsPdf(docs, s) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(docs.length === 1 ? pdfText(docs[0].number) : 'Factures');
  pdf.setProducer(pdfText(sellerOf(s).trade));
  for (const doc of docs) await drawDoc(pdf, doc, s);
  return pdf.save();
}

export const pdfResponse = (bytes, name, inline = true) => new Response(bytes, {
  headers: {
    'content-type': 'application/pdf',
    'content-disposition': `${inline ? 'inline' : 'attachment'}; filename="${name.replace(/[^\w.-]/g, '_')}"`,
    'cache-control': 'private, no-store',
    'x-robots-tag': 'noindex, nofollow',
  },
});
