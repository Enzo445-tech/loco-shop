// Commandes : actions groupées (plusieurs commandes cochées à la fois)
// Passer en préparation, acheter les étiquettes, imprimer les étiquettes (un seul PDF), marquer expédiées, exporter.
import { PDFDocument } from 'pdf-lib';
import { carrierOf, changeStatus, createLabel, hasLabel, labelPdfResponse, LabelError, loadOrder, refreshTracking, shipOrder } from '../labels.js';
import { MAIL_DELAY_MS, saveUndo } from './tools.js';

const MAX = 50;
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const idsOf = (v) => [...new Set((Array.isArray(v) ? v : String(v || '').split(',')).map((x) => Number(x)).filter((n) => Number.isInteger(n) && n > 0))].slice(0, MAX);

export function bulkRoutes(admin, { later, ordersCsv }) {
  // Retour à la liste, sur le même onglet / la même page
  const backUrl = (f) => {
    const b = String(f.back || '');
    return /^\/admin\/orders(\?[\w=&%.-]*)?$/.test(b) ? b : '/admin/orders';
  };
  const go = (c, f, params) => {
    const u = new URL(backUrl(f), 'http://x');
    for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
    return c.redirect(u.pathname + u.search, 303);
  };

  admin.post('/orders/bulk', async (c) => {
    const f = await c.req.parseBody({ all: true });
    const action = String(f.action || '');
    const ids = idsOf(f.ids);
    if (!ids.length) return go(c, f, { err: 'Coche au moins une commande.' });
    const orders = (await Promise.all(ids.map((id) => loadOrder(c.env.DB, id)))).filter(Boolean);
    const errors = [];
    let done = 0;

    if (action === 'preparing') {
      const changed = [];
      for (const o of orders) {
        if (o.status !== 'paid') continue;
        try { later(c, await changeStatus(c.env, o, 'preparing', 'action groupée', { delayMs: MAIL_DELAY_MS })); changed.push({ id: o.id, from: 'paid', to: 'preparing' }); done += 1; } catch (e) { errors.push(`${o.number} : ${e.message}`); }
      }
      const skipped = orders.length - done - errors.length;
      const undo = done ? await saveUndo(c.env.DB, 'status', { orders: changed }, `${plural(done, 'commande passée', 'commandes passées')} en préparation.`) : '';
      return go(c, f, { undo, err: errors.join(' · ') || (!done ? `Aucune commande à passer en préparation${skipped ? ' (seules les commandes « Payée » peuvent l\'être)' : ''}.` : '') });
    }

    if (action === 'labels') {
      for (const o of orders) {
        if (!['paid', 'preparing'].includes(o.status) || hasLabel(o) || !o.shipping_carrier) continue;
        try { await createLabel(c.env, o, {}); done += 1; } catch (e) { errors.push(`${o.number} : ${e instanceof LabelError ? e.message : 'erreur inattendue'}`); }
      }
      const msg = done ? `${plural(done, 'étiquette achetée', 'étiquettes achetées')}.` : '';
      return go(c, f, { okt: msg, err: errors.join(' · ') || (!done ? 'Aucune étiquette à acheter (déjà faites, ou commandes sans transporteur Sendcloud).' : '') });
    }

    if (action === 'ship') {
      const changed = [];
      for (const o0 of orders) {
        if (!['paid', 'preparing'].includes(o0.status)) continue;
        if (!hasLabel(o0)) { errors.push(`${o0.number} : pas d'étiquette (à expédier depuis sa fiche)`); continue; }
        try {
          let o = o0;
          if (!o.tracking_number) { await refreshTracking(c.env, o).catch(() => {}); o = await loadOrder(c.env.DB, o.id); }
          const before = { id: o.id, from: o.status, carrier: o.carrier, tracking_number: o.tracking_number, tracking_url: o.tracking_url };
          later(c, await shipOrder(c.env, o, { carrier: carrierOf(o.shipping_carrier), tracking: o.tracking_number, from: 'action groupée', delayMs: MAIL_DELAY_MS }));
          changed.push(before); done += 1;
        } catch (e) { errors.push(`${o0.number} : ${e instanceof LabelError ? e.message : 'erreur inattendue'}`); }
      }
      const undo = done ? await saveUndo(c.env.DB, 'ship', { orders: changed }, `${plural(done, 'commande marquée expédiée', 'commandes marquées expédiées')} (e-mail au client dans quelques secondes).`) : '';
      return go(c, f, { undo, err: errors.join(' · ') || (!done ? 'Aucune commande à expédier.' : '') });
    }

    return go(c, f, { err: 'Action inconnue.' });
  });

  // Toutes les étiquettes cochées dans un seul PDF (à imprimer d'un coup)
  admin.get('/orders/labels.pdf', async (c) => {
    const ids = idsOf(c.req.queries('ids') || []);
    const format = c.req.query('format') === 'a4' ? 'a4' : 'a6';
    const orders = (await Promise.all(ids.map((id) => c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first()))).filter((o) => hasLabel(o));
    if (!orders.length) return c.text('Aucune des commandes cochées n\'a d\'étiquette. Achète-les d\'abord (bouton « Acheter les étiquettes »).', 404);
    const out = await PDFDocument.create();
    const missing = [];
    for (const o of orders) {
      try {
        const res = await labelPdfResponse(c.env, o, format);
        const src = await PDFDocument.load(await res.arrayBuffer(), { ignoreEncryption: true });
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      } catch { missing.push(o.number); }
    }
    if (!out.getPageCount()) return c.text(`Les étiquettes ne sont pas encore prêtes chez Sendcloud (${missing.join(', ')}). Réessaie dans une minute.`, 503);
    const bytes = await out.save();
    return c.body(bytes, 200, {
      'content-type': 'application/pdf', 'cache-control': 'no-store',
      'content-disposition': `inline; filename="etiquettes-${orders.length}.pdf"`,
      ...(missing.length ? { 'x-missing': missing.join(',') } : {}),
    });
  });

  // Export des commandes cochées
  admin.get('/orders/selection.csv', async (c) => {
    const ids = idsOf(c.req.queries('ids') || []);
    if (!ids.length) return c.text('Aucune commande cochée.', 400);
    const { results } = await c.env.DB.prepare(`SELECT * FROM orders WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY id`).bind(...ids).all();
    return c.body(ordersCsv(results), 200, {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="loco-commandes-selection.csv"`,
    });
  });
}
