// Comptabilité : livre des recettes (obligatoire en micro-entreprise), montants à déclarer par mois / trimestre,
// factures et avoirs (PDF). Tout vient de la table « invoices » (une facture par paiement, un avoir par remboursement).
import { html } from 'hono/html';
import { documentsPdf, pdfResponse, sellerMissing, syncInvoices, vatFree, vatPart } from '../invoices.js';
import { eur, icon } from './views.js';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const utc = (d) => new Date(String(d).replace(' ', 'T') + 'Z');
const parisParts = (d) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(utc(d)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day) };
};
const frDay = (d) => { const p = parisParts(d); return `${String(p.d).padStart(2, '0')}/${String(p.m).padStart(2, '0')}/${p.y}`; };
const showTest = (s) => s.payment_test_mode === '1';

// Documents d'une année (heure de Paris), avec le nom du client et le moyen de paiement figés dans le document
async function yearDocs(db, year, s) {
  const { results } = await db.prepare(`SELECT id, kind, number, order_id, amount_cents, issued_at, test, data FROM invoices
    WHERE issued_at >= ? AND issued_at < ? ${showTest(s) ? '' : 'AND test = 0'} ORDER BY issued_at, id`)
    .bind(`${year - 1}-12-31 00:00:00`, `${year + 1}-01-02 00:00:00`).all();
  return results.map((r) => {
    const d = JSON.parse(r.data || '{}');
    const p = parisParts(r.issued_at);
    return { ...r, ...p, customer: d.customer?.name || '', payment: d.payment || '', order: d.order || '', vat_free: Boolean(d.vat_free),
      signed: r.kind === 'credit' ? -r.amount_cents : r.amount_cents };
  }).filter((r) => r.y === year);
}

const sum = (rows, f) => rows.reduce((a, r) => a + f(r), 0);
const totals = (rows) => {
  const sales = sum(rows.filter((r) => r.kind === 'invoice'), (r) => r.amount_cents);
  const refunds = sum(rows.filter((r) => r.kind === 'credit'), (r) => r.amount_cents);
  const vat = sum(rows.filter((r) => !r.vat_free), (r) => (r.kind === 'credit' ? -1 : 1) * vatPart(r.amount_cents));
  return { sales, refunds, net: sales - refunds, vat, n: rows.filter((r) => r.kind === 'invoice').length };
};

const docLink = (r) => html`<a href="/admin/invoices/${r.id}/pdf" target="_blank" rel="noopener">${r.number}</a>`;

function accountingView({ s, year, month, rows, years, gift }) {
  const franchise = vatFree(s);
  const missing = sellerMissing(s);
  const period = month ? rows.filter((r) => r.m === month) : rows;
  const t = totals(period);
  const byMonth = MONTHS.map((name, i) => ({ name, m: i + 1, ...totals(rows.filter((r) => r.m === i + 1)) }));
  const quarters = [0, 1, 2, 3].map((q) => ({ q: q + 1, ...totals(rows.filter((r) => Math.ceil(r.m / 3) === q + 1)) }));
  const yt = totals(rows);
  const qs = `year=${year}${month ? `&month=${month}` : ''}`;
  const label = month ? `${MONTHS[month - 1].toLowerCase()} ${year}` : `l'année ${year}`;
  return html`
  <header class="ph">
    <div><h1>Comptabilité</h1><p class="muted">Ton livre des recettes, ce que tu as encaissé chaque mois et toutes tes factures.</p></div>
    <div class="ph-actions">
      <a class="btn" href="/admin/accounting/book.csv?${qs}">${icon('download')}Livre des recettes (Excel)</a>
      <a class="btn" href="/admin/accounting/documents.pdf?${qs}" target="_blank" rel="noopener">${icon('printer')}Factures en PDF</a>
    </div>
  </header>
  ${missing.length ? html`<div class="flash err" role="alert">${icon('alert')}<span>Ton identité de vendeur est incomplète (${missing.join(', ')}) : elle doit figurer sur tes factures. Remplis-la dans <a href="/admin/shop/general#seller">Paramètres → Identité du vendeur</a>. Les factures déjà créées l'afficheront aussi.</span></div>` : ''}
  ${showTest(s) ? html`<div class="flash" role="status">${icon('info')}<span>Mode test actif : les factures des commandes d'essai (numéros <b>TEST-…</b>) sont affichées ici. Elles seront supprimées avec le mode test ; ta vraie numérotation commencera alors à F-${year}-0001.</span></div>` : ''}

  <form class="card acc-filter" method="get" action="/admin/accounting">
    <label class="fld"><span>Année</span><select name="year" onchange="this.form.submit()">${years.map((y) => html`<option value="${y}" ${y === year ? 'selected' : ''}>${y}</option>`)}</select></label>
    <label class="fld"><span>Période</span><select name="month" onchange="this.form.submit()">
      <option value="">Toute l'année</option>
      ${MONTHS.map((m, i) => html`<option value="${i + 1}" ${i + 1 === month ? 'selected' : ''}>${m}</option>`)}
    </select></label>
    <noscript><button class="btn" type="submit">Afficher</button></noscript>
  </form>

  <section class="kpis pm-k4">
    <div class="kpi"><span>Encaissé</span><b>${eur(t.sales)}</b><small>${t.n} vente${t.n > 1 ? 's' : ''}, ${label}</small></div>
    <div class="kpi"><span>Remboursé</span><b>${eur(t.refunds)}</b><small>avoirs</small></div>
    <div class="kpi"><span>Chiffre d'affaires net</span><b>${eur(t.net)}</b><small>${franchise ? 'à déclarer à l\'URSSAF' : 'TTC'}</small></div>
    <div class="kpi"><span>${franchise ? 'TVA' : 'Dont TVA collectée'}</span><b>${franchise ? 'Non applicable' : eur(t.vat)}</b><small>${franchise ? 'franchise en base' : 'à reverser'}</small></div>
  </section>

  <div class="cols wide">
    <section class="card">
      <h2>Livre des recettes${month ? ` — ${MONTHS[month - 1]} ${year}` : ` — ${year}`}</h2>
      <p class="hint">Chaque encaissement et chaque remboursement, dans l'ordre. C'est le registre que la loi demande en micro-entreprise : garde l'export Excel chaque année.</p>
      ${period.length ? html`<div class="tbl-wrap"><table class="tbl acc-book">
        <thead><tr><th>Date</th><th>Pièce</th><th class="m-hide">Client</th><th class="m-hide">Nature</th><th class="m-hide">Paiement</th><th class="r">Montant</th></tr></thead>
        <tbody>${period.map((r) => html`<tr>
          <td>${frDay(r.issued_at)}</td>
          <td class="nowrap">${docLink(r)}<span class="m-only muted"><br>${r.customer}</span></td>
          <td class="m-hide">${r.customer}<br><a class="muted" href="/admin/orders/${r.order_id}">${r.order}</a></td>
          <td class="m-hide">${r.kind === 'credit' ? 'Remboursement' : 'Vente'}</td>
          <td class="m-hide">${r.payment}</td>
          <td class="r ${r.kind === 'credit' ? 'neg' : ''}"><b>${r.kind === 'credit' ? '−' : ''}${eur(r.amount_cents)}</b></td>
        </tr>`)}</tbody>
        <tfoot><tr><td colspan="5" class="m-hide"><b>Total net</b></td><td colspan="2" class="m-only"><b>Total net</b></td><td class="r"><b>${eur(t.net)}</b></td></tr></tfoot>
      </table></div>` : html`<p class="empty">Aucun encaissement sur cette période.</p>`}
    </section>

    <div>
      <section class="card">
        <h2>À déclarer à l'URSSAF</h2>
        <p class="hint">${franchise
          ? html`Montant <b>net encaissé</b> (ventes − remboursements, livraison comprise), catégorie <b>vente de marchandises</b>. Selon ton choix, tu déclares chaque mois ou chaque trimestre.`
          : html`Montants TTC encaissés. Ton comptable en déduit le hors taxes et la TVA à reverser.`}</p>
        <table class="tbl acc-months">
          <thead><tr><th>Mois</th><th class="r">Net</th></tr></thead>
          <tbody>${byMonth.map((m) => html`<tr class="${m.m === month ? 'on' : ''}">
            <td><a href="/admin/accounting?year=${year}&month=${m.m}">${m.name}</a>${m.refunds ? html`<br><small class="muted">${eur(m.sales)} − ${eur(m.refunds)}</small>` : ''}</td>
            <td class="r">${m.sales || m.refunds ? eur(m.net) : html`<span class="muted">—</span>`}</td></tr>
            ${m.m % 3 === 0 ? html`<tr class="acc-q"><td>${quarters[m.m / 3 - 1].q}${quarters[m.m / 3 - 1].q === 1 ? 'er' : 'e'} trimestre</td><td class="r">${eur(quarters[m.m / 3 - 1].net)}</td></tr>` : ''}`)}
          </tbody>
          <tfoot><tr><td><b>Année ${year}</b></td><td class="r"><b>${eur(yt.net)}</b></td></tr></tfoot>
        </table>
      </section>
      <section class="card">
        <h2>Factures</h2>
        <p class="hint">Une facture est créée toute seule à chaque paiement (numéros <b>F-${year}-0001</b>, <b>F-${year}-0002</b>…, sans trou), et un <b>avoir</b> (AV-…) à chaque remboursement. Le client télécharge la sienne depuis la page de sa commande.</p>
        <p class="hint">Identité du vendeur, SIRET, adresse : <a href="/admin/shop/general#seller">Paramètres</a>. Régime de TVA : ${franchise ? 'franchise (TVA non applicable)' : 'TVA à 20 %'}.</p>
      </section>
      ${gift && (gift.sold || gift.used || gift.left) ? html`<section class="card">
        <h2>Cartes cadeaux (${label})</h2>
        <dl class="dl"><dt>Vendues</dt><dd>${eur(gift.sold)}</dd><dt>Dépensées dans des commandes</dt><dd>${eur(gift.used)}</dd><dt>Reste à dépenser (toutes cartes)</dt><dd>${eur(gift.left)}</dd></dl>
        <p class="hint">Une carte cadeau vendue n'est pas une vente : ce n'est pas encore une facture. La vente (et sa facture) a lieu quand la carte est utilisée, et elle est déjà comptée dans les montants ci-dessus. Pour savoir si l'argent des cartes vendues se déclare à l'URSSAF au moment de la vente ou de l'utilisation, demande à ton comptable ou à l'URSSAF.</p>
      </section>` : ''}
    </div>
  </div>`;
}

export function accountingRoutes(admin, page) {
  const params = (c) => {
    const now = new Date().getFullYear();
    const year = Math.min(now + 1, Math.max(2020, parseInt(c.req.query('year'), 10) || now));
    const m = parseInt(c.req.query('month'), 10);
    return { year, month: m >= 1 && m <= 12 ? m : 0 };
  };

  admin.get('/accounting', async (c) => {
    const s = c.get('settings') || {};
    await syncInvoices(c.env).catch((e) => console.error('invoices', e));
    const { year, month } = params(c);
    const rows = await yearDocs(c.env.DB, year, s);
    const first = await c.env.DB.prepare('SELECT min(year) y FROM invoices').first();
    const now = new Date().getFullYear();
    const years = []; for (let y = now; y >= Math.min(first?.y || now, year); y -= 1) years.push(y);
    const span = month ? `${year}-${String(month).padStart(2, '0')}` : String(year);
    const test = showTest(s) ? '' : ' AND test = 0';
    const gift = await c.env.DB.prepare(`SELECT
        (SELECT coalesce(sum(amount_cents - refunded_cents), 0) FROM gift_cards WHERE source = 'web' AND paid_at IS NOT NULL AND substr(paid_at, 1, ?2) = ?1${test}) sold,
        (SELECT coalesce(sum(gift_cents - gift_refunded_cents), 0) FROM orders WHERE gift_cents > 0 AND paid_at IS NOT NULL AND substr(paid_at, 1, ?2) = ?1${test.replace('test', 'test_mode')}) used,
        (SELECT coalesce(sum(balance_cents), 0) FROM gift_cards WHERE status = 'active' AND expires_at > datetime('now')${test}) "left"`).bind(span, span.length).first().catch(() => null);
    return page(c, { title: 'Comptabilité', active: 'ledger', body: accountingView({ s, year, month, rows, years, gift }) });
  });

  // Livre des recettes (Excel / CSV)
  admin.get('/accounting/book.csv', async (c) => {
    const s = c.get('settings') || {};
    const { year, month } = params(c);
    const rows = (await yearDocs(c.env.DB, year, s)).filter((r) => !month || r.m === month);
    const cell = (v) => { let x = String(v ?? ''); if (/^[=+@\t\r]|^-[^0-9]/.test(x)) x = `'${x}`; return /[;"\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const num = (cents) => (cents / 100).toFixed(2).replace('.', ',');
    const out = [['Date', 'Pièce', 'Commande', 'Client', 'Nature', 'Mode de paiement', 'Montant TTC', ...(vatFree(s) ? [] : ['Dont TVA'])]];
    for (const r of rows) {
      out.push([frDay(r.issued_at), r.number, r.order, r.customer, r.kind === 'credit' ? 'Remboursement' : 'Vente de marchandises', r.payment,
        num(r.signed), ...(vatFree(s) ? [] : [num((r.kind === 'credit' ? -1 : 1) * (r.vat_free ? 0 : vatPart(r.amount_cents)))])]);
    }
    out.push(['', '', '', '', '', 'Total net', num(rows.reduce((a, r) => a + r.signed, 0))]);
    const name = `livre-des-recettes-${year}${month ? `-${String(month).padStart(2, '0')}` : ''}.csv`;
    return c.body('﻿' + out.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n', 200, {
      'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' });
  });

  // Toutes les factures et avoirs de la période, en un seul PDF
  admin.get('/accounting/documents.pdf', async (c) => {
    const s = c.get('settings') || {};
    const { year, month } = params(c);
    const rows = (await yearDocs(c.env.DB, year, s)).filter((r) => !month || r.m === month).slice(0, 400);
    if (!rows.length) return c.redirect(`/admin/accounting?year=${year}${month ? `&month=${month}` : ''}&err=${encodeURIComponent('Aucune facture sur cette période.')}`, 303);
    return pdfResponse(await documentsPdf(rows, s), `factures-${year}${month ? `-${String(month).padStart(2, '0')}` : ''}.pdf`);
  });

  // Un document
  admin.get('/invoices/:id{[0-9]+}/pdf', async (c) => {
    const doc = await c.env.DB.prepare('SELECT * FROM invoices WHERE id = ?').bind(Number(c.req.param('id'))).first();
    if (!doc) return c.notFound();
    return pdfResponse(await documentsPdf([doc], c.get('settings') || {}), `${doc.number}.pdf`);
  });
}

// Encart « Factures » de la fiche commande
export const orderDocsCard = (docs) => (docs.length ? html`<section class="card">
    <h2>Factures</h2>
    <ul class="doc-list">${docs.map((d) => html`<li>${icon(d.kind === 'credit' ? 'undo' : 'receipt')}
      <a href="/admin/invoices/${d.id}/pdf" target="_blank" rel="noopener"><b>${d.kind === 'credit' ? 'Avoir' : 'Facture'} ${d.number}</b></a>
      <span class="muted">${d.kind === 'credit' ? '−' : ''}${eur(d.amount_cents)}</span></li>`)}</ul>
    <p class="hint">Le client télécharge aussi ${docs.length > 1 ? 'ces documents' : 'sa facture'} depuis la page de sa commande.</p>
  </section>` : '');
