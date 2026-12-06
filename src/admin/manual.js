// Admin : commande manuelle (vente faite hors du site : en main propre, salon, message Instagram…)
// Le client, les articles, la livraison et le moyen de paiement sont saisis ici ; la commande est
// enregistrée comme payée et le stock baisse tout de suite.
import { html, raw } from 'hono/html';
import { icon } from './views.js';
import { COUNTRIES, orderNumber } from '../orders.js';
import { isTestMode } from '../stripe.js';
import { parisOffset } from './sanitize.js';
import { onOrderPaid } from '../email.js';

export const PAYMENT_METHODS = ['Espèces', 'Carte bancaire (terminal SumUp)', 'Virement', 'PayPal', 'Wero / Lydia', 'Autre'];

const randomToken = () => {
  const b = new Uint8Array(18);
  crypto.getRandomValues(b);
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const parisToday = () => { const d = new Date(); return new Date(d.getTime() + parisOffset(d) * 60000).toISOString().slice(0, 10); };

const manualView = ({ test, countries }) => html`
  <header class="ph">
    <div><a class="back" href="/admin/orders">${icon('back')}Commandes</a>
      <h1>Nouvelle commande manuelle</h1>
      <p class="muted">Pour une vente faite hors du site. Elle est enregistrée comme payée et le stock baisse tout de suite.</p></div>
  </header>
  <div class="flash err" data-mo-error role="alert" hidden></div>
  <form class="mo" data-manual-order novalidate>
    <div class="cols wide">
      <div>
        <section class="card">
          <h2>Articles</h2>
          <div class="mo-pick">
            <span class="mo-pick-ic">${icon('search')}</span>
            <input type="search" placeholder="Rechercher un produit, une taille, une couleur, une référence…" autocomplete="off"
              aria-label="Ajouter un article" data-mo-search>
            <ul class="mo-results" data-mo-results hidden></ul>
          </div>
          <table class="tbl mo-lines" data-mo-lines hidden>
            <thead><tr><th></th><th>Article</th><th class="r">Quantité</th><th class="r">Prix unitaire</th><th class="r">Total</th><th></th></tr></thead>
            <tbody></tbody>
          </table>
          <p class="empty pad" data-mo-empty>Aucun article pour l'instant. Tape le nom d'un produit ci-dessus pour l'ajouter.</p>
          <p class="hint">Le prix unitaire est celui du site ; tu peux le changer pour cette vente seulement.</p>
        </section>

        <section class="card">
          <h2>Livraison</h2>
          <div class="seg-choice">
            <label class="check"><input type="radio" name="delivery" value="ship" checked> Envoyer par colis</label>
            <label class="check"><input type="radio" name="delivery" value="hand"> Remise en main propre</label>
          </div>
          <div data-mo-ship>
            <div class="grid2">
              <label class="fld"><span>Mode d'envoi</span><input name="shipping_method" maxlength="60" placeholder="ex. Mondial Relay, Colissimo…"></label>
              <label class="fld"><span>Prix de la livraison payé par le client (€)</span><input name="shipping" inputmode="decimal" placeholder="0,00" data-mo-money></label>
            </div>
            <p class="hint">La commande arrive dans « À traiter » : tu l'expédies ensuite comme une commande du site.</p>
          </div>
          <p class="hint" data-mo-hand hidden>La commande est enregistrée directement comme « Livrée ».</p>
        </section>

        <section class="card">
          <h2>Paiement</h2>
          <div class="grid2">
            <label class="fld"><span>Payée par</span><select name="payment_method">
              ${PAYMENT_METHODS.map((m) => html`<option>${m}</option>`)}</select></label>
            <label class="fld"><span>Date du paiement</span><input type="date" name="paid_on" value="${parisToday()}" max="${parisToday()}"></label>
          </div>
          <label class="fld"><span>Remise (€)</span><input name="discount" inputmode="decimal" placeholder="0,00" data-mo-money></label>
          <dl class="totals">
            <dt>Sous-total</dt><dd data-mo-subtotal>0,00 €</dd>
            <dt>Remise</dt><dd data-mo-discount>—</dd>
            <dt>Livraison</dt><dd data-mo-shipping>—</dd>
            <dt class="t">Total payé</dt><dd class="t" data-mo-total>0,00 €</dd>
          </dl>
        </section>
      </div>

      <div>
        <section class="card">
          <h2>Client</h2>
          <label class="fld"><span>Client existant (facultatif)</span>
            <input list="mo-customers" placeholder="Rechercher par nom ou e-mail…" autocomplete="off" data-mo-customer>
            <datalist id="mo-customers" data-mo-customer-list></datalist></label>
          <div class="grid2">
            <label class="fld"><span>Prénom</span><input name="first_name" maxlength="80" required></label>
            <label class="fld"><span>Nom</span><input name="last_name" maxlength="80" required></label>
          </div>
          <label class="fld"><span>E-mail</span><input type="email" name="email" maxlength="200" autocomplete="off"></label>
          <p class="hint">Conseillé : sans e-mail, le client n'apparaît pas dans « Clients » et ne pourra pas faire de demande de retour.</p>
          <label class="check"><input type="checkbox" name="send_confirmation" value="1" checked> Envoyer la confirmation de commande par e-mail</label>
          <label class="fld"><span>Téléphone</span><input name="phone" maxlength="40"></label>
          <div data-mo-address>
            <h3>Adresse de livraison</h3>
            <label class="fld"><span>Adresse</span><input name="address1" maxlength="150"></label>
            <label class="fld"><span>Complément (facultatif)</span><input name="address2" maxlength="150"></label>
            <div class="grid2">
              <label class="fld"><span>Code postal</span><input name="postal_code" maxlength="20"></label>
              <label class="fld"><span>Ville</span><input name="city" maxlength="100"></label>
            </div>
            <label class="fld"><span>Pays</span><select name="country">
              ${countries.map(([code, name]) => html`<option value="${code}" ${code === 'FR' ? raw('selected') : ''}>${name}</option>`)}</select></label>
          </div>
        </section>

        <section class="card">
          <h2>Note interne</h2>
          <textarea name="note" rows="3" maxlength="500" placeholder="ex. Vendu au pop-up store du 14 décembre" aria-label="Note interne"></textarea>
          <p class="hint">Visible seulement dans l'admin, dans l'historique de la commande.</p>
        </section>

        ${test ? html`<label class="check card"><input type="checkbox" name="test" value="1" checked>
          <span>Commande d'essai<br><small class="muted">La boutique est en mode test. Décoche si c'est une vraie vente : elle sera gardée au moment de la mise en ligne.</small></span></label>` : ''}

        <button class="btn primary big-btn" type="submit" data-mo-submit>${icon('check')}Créer la commande</button>
      </div>
    </div>
  </form>`;

export function manualOrderRoutes(admin, page) {
  admin.get('/orders/new', async (c) => {
    const countries = Object.entries(COUNTRIES).sort((a, b) => a[1].localeCompare(b[1], 'fr'));
    const body = manualView({ test: isTestMode(c.get('settings')), countries });
    return page(c, { title: 'Nouvelle commande', active: 'orders', body });
  });

  // Catalogue (variantes) et clients existants, chargés par la page
  admin.get('/orders/new/data', async (c) => {
    const db = c.env.DB;
    const [variants, customers] = await db.batch([
      db.prepare(`SELECT v.id, v.size, v.color, v.sku, v.stock, coalesce(v.price_cents, p.price_cents) price, p.name, p.active,
          (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) image_key
        FROM variants v JOIN products p ON p.id = v.product_id
        ORDER BY p.active DESC, p.name COLLATE NOCASE, v.position, v.id`),
      // Dernières coordonnées connues de chaque client (commande la plus récente)
      db.prepare(`SELECT lower(email) email, first_name, last_name, phone, address1, address2, postal_code, city, country, max(id) last_id
        FROM orders WHERE status != 'pending' AND email != '' GROUP BY lower(email) ORDER BY last_id DESC LIMIT 1000`),
    ]);
    return c.json({ variants: variants.results, customers: customers.results.map(({ last_id, ...r }) => r) });
  });

  admin.post('/orders/new', async (c) => {
    const db = c.env.DB;
    const fail = (error) => c.json({ error }, 400);
    let b;
    try { b = await c.req.json(); } catch { return fail('Données illisibles, recharge la page.'); }
    const hand = b.delivery === 'hand';
    const cu = {
      first_name: clean(b.first_name, 80), last_name: clean(b.last_name, 80),
      email: clean(b.email, 200).toLowerCase(), phone: clean(b.phone, 40),
      address1: hand ? '' : clean(b.address1, 150), address2: hand ? '' : clean(b.address2, 150),
      postal_code: hand ? '' : clean(b.postal_code, 20), city: hand ? '' : clean(b.city, 100),
      country: clean(b.country, 2).toUpperCase(),
    };
    if (!cu.first_name || !cu.last_name) return fail('Indique le prénom et le nom du client.');
    if (cu.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cu.email)) return fail("L'adresse e-mail n'est pas valide.");
    if (!COUNTRIES[cu.country]) cu.country = hand ? 'FR' : '';
    if (!hand && (!cu.address1 || !cu.postal_code || !cu.city || !cu.country)) return fail("Complète l'adresse de livraison (adresse, code postal, ville, pays), ou choisis « Remise en main propre ».");

    // Articles : regroupés par variante, prix et stock relus en base
    const wanted = new Map();
    for (const it of Array.isArray(b.items) ? b.items.slice(0, 100) : []) {
      const v = Number(it.v); const q = Math.floor(Number(it.q));
      if (!Number.isInteger(v) || v <= 0 || !(q >= 1 && q <= 999)) return fail('Quantité invalide.');
      const p = Math.round(Number(it.p));
      if (!Number.isFinite(p) || p < 0 || p > 10_000_000) return fail('Prix invalide.');
      const prev = wanted.get(v);
      wanted.set(v, { q: (prev?.q || 0) + q, p });
    }
    if (!wanted.size) return fail('Ajoute au moins un article.');
    const ids = [...wanted.keys()];
    const { results: rows } = await db.prepare(`SELECT v.id, v.product_id, v.size, v.color, v.sku, v.stock, p.name, p.weight_g, p.ship_pack_g,
        (SELECT image_key FROM product_images i WHERE i.product_id = p.id ORDER BY i.position, i.id LIMIT 1) image_key
      FROM variants v JOIN products p ON p.id = v.product_id WHERE v.id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all();
    if (rows.length !== ids.length) return fail("Un des articles n'existe plus. Recharge la page.");
    const lines = rows.map((r) => ({ ...r, quantity: wanted.get(r.id).q, price: wanted.get(r.id).p, label: [r.size, r.color].filter(Boolean).join(' / ') }));
    for (const l of lines) {
      if (l.stock < l.quantity) return fail(`Stock insuffisant pour ${l.name}${l.label ? ` (${l.label})` : ''} : il en reste ${Math.max(0, l.stock)}. Ajuste le stock dans « Stock rapide » si besoin.`);
    }

    const money = (v) => { const n = Math.round(parseFloat(String(v ?? '').replace(/\s|€/g, '').replace(',', '.')) * 100); return Number.isFinite(n) && n > 0 ? Math.min(n, 10_000_000) : 0; };
    const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0);
    const shipping = hand ? 0 : money(b.shipping);
    const discount = Math.min(money(b.discount), subtotal);
    const total = subtotal - discount + shipping;
    const weight = lines.reduce((s, l) => s + (l.weight_g || 0) * l.quantity, 0) + Math.max(0, ...lines.map((l) => l.ship_pack_g || 0));
    const method = (PAYMENT_METHODS.includes(b.payment_method) ? b.payment_method : 'Autre');
    const shipMethod = hand ? 'Remise en main propre' : clean(b.shipping_method, 60);
    const test = isTestMode(c.get('settings')) && b.test ? 1 : 0;

    // Date du paiement : aujourd'hui = maintenant ; un autre jour = midi (heure de Paris), jamais dans le futur
    let paidAt = null;
    const day = /^\d{4}-\d{2}-\d{2}$/.test(b.paid_on || '') ? b.paid_on : '';
    if (day && day < parisToday()) {
      const noonParis = new Date(`${day}T12:00:00Z`);
      paidAt = new Date(noonParis.getTime() - parisOffset(noonParis) * 60000).toISOString().slice(0, 19).replace('T', ' ');
    }
    const status = hand ? 'delivered' : 'paid';

    const ins = await db.prepare(
      `INSERT INTO orders (token, status, email, first_name, last_name, phone, address1, address2, postal_code, city, country,
         subtotal_cents, shipping_cents, discount_cents, total_cents, weight_g, test_mode, shipping_method, source, payment_method,
         paid_at, delivered_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, coalesce(?, datetime('now')), ?, coalesce(?, datetime('now')))`,
    ).bind(randomToken(), status, cu.email, cu.first_name, cu.last_name, cu.phone, cu.address1, cu.address2, cu.postal_code, cu.city, cu.country,
      subtotal, shipping, discount, total, weight, test, shipMethod, method, paidAt, hand ? (paidAt || new Date().toISOString().slice(0, 19).replace('T', ' ')) : null, paidAt).run();
    const orderId = ins.meta.last_row_id;
    const note = clean(b.note, 500);
    const res = await db.batch([
      db.prepare('UPDATE orders SET number = ? WHERE id = ?').bind(orderNumber(orderId), orderId),
      ...lines.map((l) => db.prepare(
        `INSERT INTO order_items (order_id, product_id, variant_id, name, variant_label, sku, image_key, unit_price_cents, quantity, weight_g)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(orderId, l.product_id, l.id, l.name, l.label, l.sku || '', l.image_key, l.price, l.quantity, l.weight_g || 0)),
      db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)').bind(orderId, 'manual',
        `Commande manuelle créée dans l'admin — payée hors site (${method})${hand ? ', remise en main propre' : ''}`),
      ...(note ? [db.prepare('INSERT INTO order_events (order_id, type, detail) VALUES (?, ?, ?)').bind(orderId, 'note', `Note : ${note}`)] : []),
      // Le stock baisse tout de suite (jamais en dessous de zéro)
      ...lines.map((l) => db.prepare('UPDATE variants SET stock = stock - ? WHERE id = ? AND stock >= ?').bind(l.quantity, l.id, l.quantity)),
    ]);
    if (res.slice(-lines.length).some((r) => r.meta.changes !== 1)) {
      await db.prepare('UPDATE orders SET stock_issue = 1 WHERE id = ?').bind(orderId).run();
    }
    // E-mail de confirmation (si demandé et si le client a une adresse) et alerte de stock bas
    const p = onOrderPaid(c.env, orderId, { customer: Boolean(b.send_confirmation && cu.email), admin: false });
    try { c.executionCtx.waitUntil(p); } catch { await p; }
    return c.json({ ok: true, url: `/admin/orders/${orderId}?ok=manual` });
  });
}
