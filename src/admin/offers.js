// Admin : menu « Offres » — offres automatiques (produit offert, remise, livraison offerte) + codes promo
import { html, raw } from 'hono/html';
import { eur, icon } from './views.js';
import { frDate, isFuture, parisInputToUtc, utcToParisInput } from './sanitize.js';

export const TYPES = {
  gift: ['Produit offert', 'Un article précis est ajouté gratuitement au panier quand la condition est remplie.', 'bag'],
  discount: ['Remise automatique', 'Une réduction en % ou en € appliquée toute seule, sans code.', 'promos'],
  free_shipping: ['Livraison offerte', 'La livraison devient gratuite quand la condition est remplie.', 'shipping'],
};
const PH = {
  gift: 'ex. Free silver ring from 2 items',
  discount: 'ex. 10% off from 3 items',
  free_shipping: 'ex. Free shipping from €80',
};

// Onglets communs aux deux pages du menu Offres
export const offersTabs = (on) => html`
  <nav class="tabs">
    <a href="/admin/offers" class="${on === 'auto' ? 'on' : ''}">Offres automatiques</a>
    <a href="/admin/shop/promos" class="${on === 'codes' ? 'on' : ''}">Codes promo</a>
  </nav>`;

const euros = (c) => (c ? (c / 100).toFixed(2).replace('.', ',') : '');
const toCents = (v) => { const s = String(v ?? '').replace(/\s|€/g, '').replace(',', '.'); if (!s) return 0; const n = Math.round(parseFloat(s) * 100); return Number.isFinite(n) && n >= 0 ? n : NaN; };

const state = (o) => {
  if (!o.active) return html`<span class="badge b-grey">Désactivée</span>`;
  if (isFuture(o.starts_at)) return html`<span class="badge b-blue">À partir du ${frDate(o.starts_at)}</span>`;
  if (o.ends_at && !isFuture(o.ends_at)) return html`<span class="badge b-grey">Terminée</span>`;
  if (o.type === 'gift' && o.gift_stock != null && o.gift_stock < (o.gift_qty || 1)) return html`<span class="badge b-orange" title="Le cadeau n'a plus de stock : l'offre ne s'applique plus">Cadeau épuisé</span>`;
  return html`<span class="badge b-green">Active</span>`;
};
const what = (o) => (o.type === 'gift' ? `${o.gift_qty > 1 ? `${o.gift_qty} × ` : ''}${o.gift_name || 'article supprimé'}${o.gift_label ? ` (${o.gift_label})` : ''} offert`
  : o.type === 'discount' ? (o.value_type === 'percent' ? `−${o.value} %` : `−${eur(o.value)}`) : 'Livraison offerte');
const when = (o) => [o.min_qty ? `dès ${o.min_qty} article${o.min_qty > 1 ? 's' : ''}` : '', o.min_subtotal_cents ? `dès ${eur(o.min_subtotal_cents)}` : '',
  o.cat_name ? `dans « ${o.cat_name} »` : '', o.ends_at ? `jusqu'au ${frDate(o.ends_at)}` : ''].filter(Boolean).join(' · ') || 'Toutes les commandes';

const listView = (offers) => html`
  <header class="ph"><div><h1>Offres</h1><p class="muted">Promotions automatiques et codes promo.</p></div>
    <a class="btn primary" href="/admin/offers/new">${icon('plus')}Créer une offre</a></header>
  ${offersTabs('auto')}
  <p class="hint">Une offre automatique s'applique toute seule dans le panier, sans code. Le client voit aussi ce qu'il lui manque pour en profiter (ex. « Add 1 more item to get… »).
    Un code promo et une remise automatique ne se cumulent pas : la plus avantageuse s'applique. Le produit offert et la livraison offerte se cumulent avec tout.</p>
  <section class="card flush">
    ${offers.length ? html`<table class="tbl big">
      <thead><tr><th>Offre</th><th>Avantage</th><th>Condition</th><th class="r">Utilisée</th><th>État</th><th></th></tr></thead>
      <tbody>${offers.map((o) => html`<tr data-href="/admin/offers/${o.id}">
        <td><a href="/admin/offers/${o.id}"><b>${o.name}</b></a><br><small class="muted">${TYPES[o.type][0]}${o.public_text ? html` · « ${o.public_text} »` : ''}</small></td>
        <td>${what(o)}</td>
        <td class="muted small">${when(o)}</td>
        <td class="r">${o.uses}</td>
        <td>${state(o)}</td>
        <td class="r nowrap">
          <form method="post" action="/admin/offers/${o.id}/toggle" class="inline"><button class="btn small" type="submit">${o.active ? 'Désactiver' : 'Activer'}</button></form>
        </td></tr>`)}</tbody></table>`
      : html`<div class="empty pad"><p>Aucune offre pour l'instant.</p><p><a class="btn primary" href="/admin/offers/new">${icon('plus')}Créer une offre</a></p></div>`}
  </section>`;

const formView = ({ o, variants, categories, error }) => {
  const isNew = !o.id;
  const t = o.type || 'gift';
  return html`
  <header class="ph"><div><a class="back" href="/admin/offers">${icon('back')}Offres</a><h1>${isNew ? 'Nouvelle offre' : o.name}</h1></div></header>
  ${error ? html`<div class="flash err">${icon('alert')}<span>${error}</span></div>` : ''}
  <form method="post" action="/admin/offers/${isNew ? 'new' : o.id}" class="settings" data-offer-form>
    <div class="cols wide">
      <div>
        <section class="card">
          <h2>Type d'offre</h2>
          <div class="offer-types">${Object.entries(TYPES).map(([k, [label, help, ic]]) => html`
            <label class="offer-type"><input type="radio" name="type" value="${k}" ${k === t ? raw('checked') : ''}>
              <span>${icon(ic)}<b>${label}</b><small>${help}</small></span></label>`)}</div>
        </section>

        <section class="card" data-for="gift">
          <h2>Article offert</h2>
          <label class="fld"><span>Produit offert (taille / couleur)</span>
            <select name="gift_variant_id"><option value="">— Choisir —</option>
              ${variants.map((v) => html`<option value="${v.id}" ${v.id === o.gift_variant_id ? raw('selected') : ''}>${v.name}${v.label ? ` — ${v.label}` : ''} (stock : ${v.stock})${v.active ? '' : ' · non visible sur le site'}</option>`)}
            </select></label>
          <label class="fld"><span>Quantité offerte</span><input name="gift_qty" type="number" min="1" max="10" value="${o.gift_qty || 1}" class="num"></label>
          <p class="hint">Le cadeau peut être un produit masqué sur le site (ex. un bijou réservé aux cadeaux). Son stock baisse à chaque commande payée. S'il n'en reste plus, l'offre s'arrête toute seule.</p>
        </section>

        <section class="card" data-for="discount">
          <h2>Remise</h2>
          <div class="grid2">
            <label class="fld"><span>Type</span><select name="value_type">
              <option value="percent" ${o.value_type !== 'amount' ? raw('selected') : ''}>Pourcentage (%)</option>
              <option value="amount" ${o.value_type === 'amount' ? raw('selected') : ''}>Montant fixe (€)</option></select></label>
            <label class="fld"><span>Valeur</span><input name="value" inputmode="decimal" value="${o.value_type === 'amount' ? euros(o.value) : (o.value || '')}" placeholder="ex. 10"></label>
          </div>
          <p class="hint">La remise porte sur les articles concernés par la condition (toute la boutique ou la catégorie choisie).</p>
        </section>

        <section class="card">
          <h2>Condition</h2>
          <div class="grid2">
            <label class="fld"><span>Nombre d'articles minimum</span><input name="min_qty" type="number" min="0" max="99" value="${o.min_qty || ''}" placeholder="ex. 2" class="num"></label>
            <label class="fld"><span>Montant minimum (€)</span><span class="prefix"><em>€</em><input name="min_subtotal" inputmode="decimal" value="${euros(o.min_subtotal_cents)}" placeholder="aucun"></span></label>
          </div>
          <label class="fld"><span>Articles qui comptent</span><select name="category_id">
            <option value="">Toute la boutique</option>
            ${categories.map((k) => html`<option value="${k.id}" ${k.id === o.category_id ? raw('selected') : ''}>Catégorie : ${k.name}</option>`)}
          </select></label>
          <p class="hint">Ex. « 2 articles minimum » : dès que le client a 2 articles dans son panier, l'offre s'applique.</p>
        </section>
      </div>

      <div>
        <section class="card">
          <h2>Nom et message</h2>
          <label class="fld"><span>Nom de l'offre (pour toi)</span><input name="name" required maxlength="80" value="${o.name || ''}" placeholder="ex. Bague offerte dès 2 articles"></label>
          <label class="fld"><span>Message pour le client (anglais)</span><input name="public_text" maxlength="120" value="${o.public_text || ''}" placeholder="${PH[t]}" data-offer-ph='${JSON.stringify(PH)}'></label>
          <p class="hint">Affiché dans le panier et au paiement. Ne mets pas « soon ».</p>
        </section>
        <section class="card">
          <h2>Période</h2>
          <label class="fld"><span>Début (facultatif)</span><input type="datetime-local" name="starts_at" value="${utcToParisInput(o.starts_at)}"></label>
          <label class="fld"><span>Fin (facultatif)</span><input type="datetime-local" name="ends_at" value="${utcToParisInput(o.ends_at)}"></label>
          <p class="hint">Heures de Paris. Vide = tout de suite / sans fin.</p>
          <label class="check"><input type="checkbox" name="active" value="1" ${o.active !== 0 ? raw('checked') : ''}> Offre active</label>
        </section>
        <div class="btn-col">
          <button class="btn primary" type="submit">${isNew ? 'Créer l\'offre' : 'Enregistrer'}</button>
        </div>
      </div>
    </div>
  </form>
  ${isNew ? '' : html`<form method="post" action="/admin/offers/${o.id}/delete" data-confirm="Supprimer l'offre « ${o.name} » ?" class="danger-zone">
    <button class="link danger" type="submit">${icon('trash')}Supprimer l'offre</button></form>`}
  <script>
  (() => {
    const f = document.querySelector('[data-offer-form]');
    const ph = JSON.parse(f.querySelector('[data-offer-ph]').dataset.offerPh);
    const sync = () => {
      const t = f.querySelector('[name=type]:checked').value;
      f.querySelectorAll('[data-for]').forEach((s) => { s.hidden = s.dataset.for !== t; });
      f.querySelector('[name=public_text]').placeholder = ph[t];
    };
    f.addEventListener('change', (e) => { if (e.target.name === 'type') sync(); });
    sync();
  })();
  </script>`;
};

async function formData(db) {
  const [variants, categories] = await Promise.all([
    db.prepare(`SELECT v.id, v.stock, p.name, p.active, trim(coalesce(v.size,'') || ' ' || coalesce(v.color,'')) label
                FROM variants v JOIN products p ON p.id = v.product_id ORDER BY p.name, v.id`).all().then((r) => r.results),
    db.prepare('SELECT id, name FROM categories ORDER BY position, id').all().then((r) => r.results),
  ]);
  return { variants, categories };
}

function readForm(f) {
  const type = TYPES[f.type] ? f.type : 'gift';
  const o = {
    type,
    name: String(f.name || '').trim().slice(0, 80),
    public_text: String(f.public_text || '').trim().slice(0, 120),
    min_qty: Math.max(0, Math.min(99, parseInt(f.min_qty, 10) || 0)),
    min_subtotal_cents: toCents(f.min_subtotal),
    category_id: parseInt(f.category_id, 10) || null,
    gift_variant_id: type === 'gift' ? parseInt(f.gift_variant_id, 10) || null : null,
    gift_qty: Math.max(1, Math.min(10, parseInt(f.gift_qty, 10) || 1)),
    value_type: f.value_type === 'amount' ? 'amount' : 'percent',
    value: 0,
    starts_at: f.starts_at ? parisInputToUtc(f.starts_at) : null,
    ends_at: f.ends_at ? parisInputToUtc(f.ends_at) : null,
    active: f.active ? 1 : 0,
  };
  let error = null;
  if (!o.name) error = 'Donne un nom à l\'offre.';
  else if (Number.isNaN(o.min_subtotal_cents)) error = 'Le montant minimum est invalide.';
  else if (type === 'gift' && !o.gift_variant_id) error = 'Choisis le produit offert.';
  else if (type === 'discount') {
    if (o.value_type === 'percent') { o.value = parseInt(String(f.value).replace(',', '.'), 10); if (!(o.value >= 1 && o.value <= 90)) error = 'Le pourcentage doit être entre 1 et 90.'; }
    else { o.value = toCents(f.value); if (!(o.value > 0)) error = 'Le montant de la remise est invalide.'; }
  }
  if (!error && !o.min_qty && !o.min_subtotal_cents && type !== 'discount') error = 'Indique une condition : un nombre d\'articles ou un montant minimum.';
  if (!error && o.starts_at && o.ends_at && o.ends_at <= o.starts_at) error = 'La date de fin doit être après la date de début.';
  return { o, error };
}

const COLS = ['type', 'name', 'public_text', 'min_qty', 'min_subtotal_cents', 'category_id', 'gift_variant_id', 'gift_qty', 'value_type', 'value', 'starts_at', 'ends_at', 'active'];

export function offerRoutes(admin, page) {
  admin.get('/offers', async (c) => {
    const { results } = await c.env.DB.prepare(`SELECT o.*, p.name gift_name, v.stock gift_stock, trim(coalesce(v.size,'') || ' ' || coalesce(v.color,'')) gift_label, k.name cat_name
      FROM offers o LEFT JOIN variants v ON v.id = o.gift_variant_id LEFT JOIN products p ON p.id = v.product_id LEFT JOIN categories k ON k.id = o.category_id
      ORDER BY o.active DESC, o.id DESC`).all();
    return page(c, { title: 'Offres', active: 'promos', body: listView(results) });
  });

  admin.get('/offers/new', async (c) => page(c, { title: 'Nouvelle offre', active: 'promos', body: formView({ o: { type: 'gift', active: 1 }, ...(await formData(c.env.DB)) }) }));

  admin.get('/offers/:id{[0-9]+}', async (c) => {
    const o = await c.env.DB.prepare('SELECT * FROM offers WHERE id = ?').bind(Number(c.req.param('id'))).first();
    if (!o) return c.redirect('/admin/offers', 303);
    return page(c, { title: o.name, active: 'promos', body: formView({ o, ...(await formData(c.env.DB)) }) });
  });

  admin.post('/offers/:id{(?:new|[0-9]+)}', async (c) => {
    const db = c.env.DB;
    const id = c.req.param('id');
    const { o, error } = readForm(await c.req.parseBody());
    if (error) return page(c, { title: 'Offre', active: 'promos', status: 400, body: formView({ o: { ...o, id: id === 'new' ? null : Number(id) }, ...(await formData(db)), error }) });
    if (id === 'new') {
      await db.prepare(`INSERT INTO offers (${COLS.join(', ')}) VALUES (${COLS.map(() => '?').join(', ')})`).bind(...COLS.map((k) => o[k])).run();
    } else {
      await db.prepare(`UPDATE offers SET ${COLS.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).bind(...COLS.map((k) => o[k]), Number(id)).run();
    }
    return c.redirect('/admin/offers?ok=offer', 303);
  });

  admin.post('/offers/:id{[0-9]+}/toggle', async (c) => {
    await c.env.DB.prepare('UPDATE offers SET active = 1 - active WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/offers', 303);
  });
  admin.post('/offers/:id{[0-9]+}/delete', async (c) => {
    await c.env.DB.prepare('DELETE FROM offers WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/offers?ok=deleted_item', 303);
  });
}
