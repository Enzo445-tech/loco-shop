// Admin : demandes de retour (liste, fiche avec photos / vidéo, statut, note)
import { html } from 'hono/html';
import { media } from '../views/layout.js';
import { icon } from './views.js';
import { returnNumber } from '../returns.js';
import { notifyReturn } from '../email.js';
import { REJECT_REASONS } from '../legal.js';

export const RET_STATUS = {
  new: ['Nouvelle', 'orange'],
  accepted: ['Acceptée', 'blue'],
  received: ['Colis reçu', 'violet'],
  refunded: ['Remboursée', 'green'],
  exchanged: ['Échangée', 'green'],
  rejected: ['Refusée', 'grey'],
};
const TABS = {
  todo: ['À traiter', "status IN ('new','accepted','received')"],
  done: ['Terminées', "status IN ('refunded','exchanged','rejected')"],
  all: ['Toutes', '1 = 1'],
};
// Étapes proposées selon le statut : [statut visé, libellé, style]
const NEXT = {
  new: [['accepted', 'Accepter le retour', 'primary'], ['rejected', 'Refuser', '']],
  accepted: [['received', 'Colis reçu', 'primary'], ['rejected', 'Refuser', '']],
  received: [['refunded', 'Marquer remboursée', 'primary'], ['exchanged', 'Marquer échangée', 'primary']],
  refunded: [['received', 'Revenir à « Colis reçu »', '']],
  exchanged: [['received', 'Revenir à « Colis reçu »', '']],
  rejected: [['new', 'Rouvrir la demande', '']],
};
const HELP = {
  new: 'Regarde les photos et la description, puis accepte ou refuse. Réponds au client par e-mail avec l\'adresse de retour.',
  accepted: 'Tu attends le colis du client. Quand il arrive, vérifie les articles puis clique « Colis reçu ».',
  received: 'Rembourse depuis la commande (bouton « Rembourser… ») ou envoie l\'échange, puis marque la demande comme terminée.',
};

const rbadge = (s) => { const [l, c] = RET_STATUS[s] || [s, 'grey']; return html`<span class="badge b-${c}">${l}</span>`; };
const dt = (s) => (s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');
const parse = (s) => { try { return JSON.parse(s) || []; } catch { return []; } };
const mb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round(n / 1024))} Ko`);

export const returnsCount = (db) => db.prepare("SELECT count(*) n FROM return_requests WHERE status = 'new'").first();

// Petit encart pour la fiche commande
export const orderReturnsCard = (returns) => (returns.length ? html`
  <section class="card">
    <h2>Retours</h2>
    <table class="tbl"><tbody>${returns.map((r) => html`<tr data-href="/admin/returns/${r.id}">
      <td><a href="/admin/returns/${r.id}"><b>${returnNumber(r.id)}</b></a><br><small class="muted">${dt(r.created_at)}</small></td>
      <td>${r.type === 'refund' ? 'Remboursement' : 'Échange'}</td><td class="r">${rbadge(r.status)}</td></tr>`)}</tbody></table>
  </section>` : '');

const listView = ({ rows, tab, counts }) => html`
  <header class="ph"><h1>Retours</h1></header>
  <p class="hint">Demandes envoyées par tes clients depuis la page « Returns » du site (lien dans le pied de page, rubrique Customer Care).</p>
  <nav class="tabs">
    ${Object.entries(TABS).map(([k, [label]]) => html`<a href="/admin/returns?tab=${k}" class="${tab === k ? 'on' : ''}">${label}${counts[k] ? html` <b>${counts[k]}</b>` : ''}</a>`)}
  </nav>
  <section class="card flush">
    ${rows.length ? html`<table class="tbl big">
      <thead><tr><th>Demande</th><th>Date</th><th>Client</th><th>Commande</th><th>Choix</th><th>Motif</th><th class="r">Articles</th><th>Statut</th></tr></thead>
      <tbody>${rows.map((r) => {
        const items = parse(r.items); const files = parse(r.files);
        return html`<tr data-href="/admin/returns/${r.id}">
        <td><a href="/admin/returns/${r.id}"><b>${returnNumber(r.id)}</b></a>${files.length ? html` <span class="muted ret-clip" title="${files.length} fichier(s) joint(s)">${icon(files.some((f) => f.type === 'video') ? 'video' : 'image')}${files.length}</span>` : ''}</td>
        <td>${dt(r.created_at)}</td>
        <td>${r.name}<br><small class="muted">${r.email}</small></td>
        <td>${r.order_number}</td>
        <td>${r.type === 'refund' ? 'Remboursement' : 'Échange'}</td>
        <td>${r.reason}</td>
        <td class="r">${items.reduce((s, i) => s + (i.qty || 0), 0)}</td>
        <td>${rbadge(r.status)}</td></tr>`;
      })}</tbody></table>`
      : html`<p class="empty pad">Aucune demande de retour ici.</p>`}
  </section>`;

const detailView = (r) => {
  const items = parse(r.items); const files = parse(r.files);
  const photos = files.map((f, n) => ({ ...f, n })).filter((f) => f.type === 'photo');
  const videos = files.map((f, n) => ({ ...f, n })).filter((f) => f.type === 'video');
  const fileUrl = (n) => `/admin/returns/${r.id}/file/${n}`;
  return html`
  <header class="ph">
    <div><a class="back" href="/admin/returns">${icon('back')}Retours</a>
      <h1>${returnNumber(r.id)} ${rbadge(r.status)}</h1>
      <p class="muted">Reçue le ${dt(r.created_at)}${r.updated_at ? html` · modifiée le ${dt(r.updated_at)}` : ''}</p></div>
  </header>
  <div class="cols wide">
    <div>
      <section class="card">
        <h2>Articles à retourner</h2>
        <table class="tbl"><tbody>${items.map((i) => html`<tr>
          <td class="thumb">${i.image_key ? html`<img src="${media(i.image_key)}" alt="" width="48" height="48">` : ''}</td>
          <td><b>${i.name}</b>${i.variant_label ? html`<br><small class="muted">${i.variant_label}</small>` : ''}</td>
          <td class="r">Quantité : <b>${i.qty}</b></td></tr>`)}</tbody></table>
      </section>

      <section class="card">
        <h2>Demande du client</h2>
        <dl class="ret-dl">
          <dt>Souhait</dt><dd><b>${r.type === 'refund' ? 'Remboursement' : 'Échange'}</b></dd>
          ${r.type === 'exchange' ? html`<dt>À la place</dt><dd>${r.exchange_note}</dd>` : ''}
          <dt>Motif</dt><dd>${r.reason}</dd>
          <dt>Description</dt><dd class="ret-desc">${r.description}</dd>
        </dl>
      </section>

      <section class="card">
        <h2>Photos et vidéo</h2>
        ${files.length ? '' : html`<p class="muted">Le client n'a joint aucun fichier.</p>`}
        ${photos.length ? html`<div class="ret-gallery">${photos.map((f) => html`
          <a href="${fileUrl(f.n)}" target="_blank" rel="noopener" title="Ouvrir en grand"><img src="${fileUrl(f.n)}" alt="Photo jointe par le client" loading="lazy"></a>`)}</div>` : ''}
        ${videos.map((f) => html`<video class="ret-video" src="${fileUrl(f.n)}" controls playsinline preload="metadata"></video>
          <p class="muted">${icon('video')} Vidéo, ${mb(f.size || 0)} · <a href="${fileUrl(f.n)}?download=1">Télécharger</a></p>`)}
      </section>
    </div>

    <div>
      <section class="card">
        <h2>Client</h2>
        <p><b>${r.name}</b><br><a href="mailto:${r.email}?subject=${encodeURIComponent(`Your return ${returnNumber(r.id)} (order ${r.order_number})`)}">${r.email}</a></p>
        <p><a class="btn small" href="/admin/orders/${r.order_id}">${icon('orders')}Voir la commande ${r.order_number}</a></p>
      </section>

      <section class="card">
        <h2>Statut</h2>
        ${HELP[r.status] ? html`<p class="hint">${HELP[r.status]}</p>` : ''}
        ${r.status === 'rejected' && (r.reject_reason || r.reject_note) ? html`<div class="ret-reject">
          <b>Motif du refus</b>
          ${REJECT_REASONS[r.reject_reason] ? html`<p>${REJECT_REASONS[r.reject_reason][0]}</p>` : ''}
          ${r.reject_note ? html`<p class="muted">« ${r.reject_note} »</p>` : ''}</div>` : ''}
        <div class="btn-col">
          ${(NEXT[r.status] || []).map(([s, label, cls]) => s === 'rejected'
            ? html`<button class="btn ${cls}" type="button" data-open="reject-dlg">${label}</button>`
            : html`<form method="post" action="/admin/returns/${r.id}/status"><input type="hidden" name="status" value="${s}">
            <button class="btn ${cls}" type="submit">${label}</button></form>`)}
        </div>
      </section>
      ${(NEXT[r.status] || []).some(([s]) => s === 'rejected') ? rejectDialog(r) : ''}

      <section class="card">
        <h2>Note interne</h2>
        <form method="post" action="/admin/returns/${r.id}/note" class="ret-note">
          <textarea name="admin_note" rows="4" maxlength="2000" placeholder="Visible seulement ici (ex. colis reçu abîmé, échange envoyé le…)">${r.admin_note}</textarea>
          <button class="btn" type="submit">Enregistrer la note</button>
        </form>
      </section>

      <form method="post" action="/admin/returns/${r.id}/delete" data-confirm="Supprimer définitivement cette demande et ses photos / vidéo ?">
        <button class="link danger" type="submit">${icon('trash')}Supprimer la demande</button></form>
    </div>
  </div>`;
};

// Fenêtre « Refuser » : motif (phrase toute prête en anglais) + message libre, repris dans l'e-mail
const rejectDialog = (r) => html`
  <dialog id="reject-dlg" class="dlg narrow">
    <form method="post" action="/admin/returns/${r.id}/status" data-reject>
      <input type="hidden" name="status" value="rejected">
      <header><h2>Refuser ${returnNumber(r.id)}</h2><button type="button" class="x" data-close aria-label="Fermer">${icon('x')}</button></header>
      <label class="fld"><span>Motif du refus</span>
        <select name="reject_reason" required data-reason>
          <option value="">Choisir un motif…</option>
          ${Object.entries(REJECT_REASONS).map(([k, [fr, en]]) => html`<option value="${k}" data-en="${en}">${fr}</option>`)}
        </select></label>
      <p class="reject-en" data-reason-en hidden></p>
      <label class="fld"><span>Ton message au client <small class="muted">(facultatif, en anglais)</small></span>
        <textarea name="reject_note" rows="4" maxlength="1500" data-note placeholder="Ex. : The necklace shows marks of wear on the clasp, visible at 0:12 in your video."></textarea></label>
      <p class="hint">${icon('notifications')}Le client reçoit un e-mail avec ce motif, ton message et un lien vers les conditions de retour.</p>
      <footer><button type="button" class="btn" data-close>Annuler</button><button class="btn danger" type="submit" data-submit disabled>Refuser le retour</button></footer>
    </form>
  </dialog>`;

export function returnRoutes(admin, page) {
  const load = (db, id) => db.prepare('SELECT r.*, o.number order_number FROM return_requests r JOIN orders o ON o.id = r.order_id WHERE r.id = ?').bind(id).first();

  admin.get('/returns', async (c) => {
    const db = c.env.DB;
    const tab = TABS[c.req.query('tab')] ? c.req.query('tab') : 'todo';
    const [{ results: rows }, ...n] = await Promise.all([
      db.prepare(`SELECT r.*, o.number order_number FROM return_requests r JOIN orders o ON o.id = r.order_id WHERE r.${TABS[tab][1]} ORDER BY r.id DESC LIMIT 300`).all(),
      ...Object.values(TABS).map(([, w]) => db.prepare(`SELECT count(*) n FROM return_requests WHERE ${w}`).first()),
    ]);
    const counts = Object.fromEntries(Object.keys(TABS).map((k, i) => [k, k === 'all' ? 0 : n[i]?.n]));
    return page(c, { title: 'Retours', active: 'returns', body: listView({ rows, tab, counts }) });
  });

  admin.get('/returns/:id{[0-9]+}', async (c) => {
    const r = await load(c.env.DB, c.req.param('id'));
    if (!r) return c.redirect('/admin/returns', 303);
    return page(c, { title: returnNumber(r.id), active: 'returns', body: detailView(r) });
  });

  // Fichier joint (privé) : servi seulement à l'admin, avec prise en charge de la lecture vidéo par morceaux
  admin.get('/returns/:id{[0-9]+}/file/:n{[0-9]+}', async (c) => {
    const r = await load(c.env.DB, c.req.param('id'));
    const f = r && parse(r.files)[Number(c.req.param('n'))];
    if (!f || !String(f.key).startsWith(`returns/${r.order_id}/`)) return c.notFound();
    const range = /^bytes=(\d*)-(\d*)$/.exec(c.req.header('range') || '');
    let obj;
    if (range && (range[1] || range[2])) {
      const opt = range[1] ? { offset: Number(range[1]), ...(range[2] ? { length: Number(range[2]) - Number(range[1]) + 1 } : {}) } : { suffix: Number(range[2]) };
      obj = await c.env.MEDIA.get(f.key, { range: opt });
    } else obj = await c.env.MEDIA.get(f.key);
    if (!obj) return c.notFound();
    const h = new Headers({
      'content-type': obj.httpMetadata?.contentType || 'application/octet-stream',
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
      'content-security-policy': "default-src 'none'; sandbox",
    });
    if (c.req.query('download')) h.set('content-disposition', `attachment; filename="${returnNumber(r.id)}-${Number(c.req.param('n')) + 1}.${f.key.split('.').pop()}"`);
    if (range && obj.range) {
      const off = obj.range.offset ?? (obj.size - obj.range.suffix);
      const len = obj.range.length ?? (obj.size - off);
      h.set('content-range', `bytes ${off}-${off + len - 1}/${obj.size}`);
      h.set('content-length', String(len));
      return new Response(obj.body, { status: 206, headers: h });
    }
    h.set('content-length', String(obj.size));
    return new Response(obj.body, { headers: h });
  });

  admin.post('/returns/:id{[0-9]+}/status', async (c) => {
    const db = c.env.DB;
    const r = await load(db, c.req.param('id'));
    if (!r) return c.notFound();
    const body = await c.req.parseBody();
    const to = String(body.status || '');
    if (!(NEXT[r.status] || []).some(([s]) => s === to)) return c.redirect(`/admin/returns/${r.id}`, 303);
    // Refus : motif obligatoire (« Autre » demande un message), gardé pour l'e-mail et la fiche
    let reason = '', note = '';
    if (to === 'rejected') {
      reason = REJECT_REASONS[body.reject_reason] ? String(body.reject_reason) : '';
      note = String(body.reject_note || '').trim().slice(0, 1500);
      if (!reason || (reason === 'other' && !note)) return c.redirect(`/admin/returns/${r.id}?err=${encodeURIComponent('Choisis un motif de refus (pour « Autre », écris ton message).')}`, 303);
    }
    await db.batch([
      db.prepare("UPDATE return_requests SET status = ?, reject_reason = ?, reject_note = ?, updated_at = datetime('now') WHERE id = ? AND status = ?").bind(to, reason, note, r.id, r.status),
      db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)')
        .bind(r.order_id, 'return', `Retour ${returnNumber(r.id)} : ${RET_STATUS[r.status][0]} → ${RET_STATUS[to][0]}${reason ? ` (${REJECT_REASONS[reason][0]})` : ''}`),
    ]);
    const mail = { accepted: 'return_accepted', rejected: 'return_rejected', refunded: 'return_completed', exchanged: 'return_completed' }[to];
    if (to === 'new') await db.prepare("UPDATE return_requests SET reject_reason = '', reject_note = '' WHERE id = ?").bind(r.id).run();
    if (mail) { const p = notifyReturn(c.env, mail, r.id); try { c.executionCtx.waitUntil(p); } catch { await p; } }
    return c.redirect(`/admin/returns/${r.id}?ok=ret_status`, 303);
  });

  admin.post('/returns/:id{[0-9]+}/note', async (c) => {
    const id = c.req.param('id');
    const note = String((await c.req.parseBody()).admin_note || '').trim().slice(0, 2000);
    await c.env.DB.prepare("UPDATE return_requests SET admin_note = ?, updated_at = datetime('now') WHERE id = ?").bind(note, id).run();
    return c.redirect(`/admin/returns/${id}?ok=ret_note`, 303);
  });

  admin.post('/returns/:id{[0-9]+}/delete', async (c) => {
    const db = c.env.DB;
    const r = await load(db, c.req.param('id'));
    if (!r) return c.redirect('/admin/returns', 303);
    const keys = parse(r.files).map((f) => f.key).filter((k) => String(k).startsWith(`returns/${r.order_id}/`));
    if (keys.length) await c.env.MEDIA.delete(keys);
    await db.batch([
      db.prepare('DELETE FROM return_requests WHERE id = ?').bind(r.id),
      db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)').bind(r.order_id, 'return', `Demande de retour ${returnNumber(r.id)} supprimée`),
    ]);
    return c.redirect('/admin/returns?ok=ret_deleted', 303);
  });
}
