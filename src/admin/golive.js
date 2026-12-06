// Zone de danger (Paramètres, tout en bas) : « Supprimer définitivement le mode test » le jour de l'ouverture.
// Une sauvegarde est faite juste avant. Ensuite : commandes de test + démo supprimées (et ce qui y est rattaché),
// produits TEST supprimés, numérotation remise (prochaine commande = #100 s'il n'en reste aucune),
// compteurs des codes promo / offres recalculés, paiements réels (payment_test_mode = 0), iPad Postmark déconnecté.
// Le réglage « test_mode_removed » (date) empêche de recréer des données de démonstration.
import { html } from 'hono/html';
import { createBackup } from '../backup.js';
import { deleteDemo, demoCounts } from '../demo.js';
import { logoutPostmark } from './auth.js';
import { icon } from './views.js';
import { keyMode } from '../stripe.js';

const TEST = "SELECT id FROM orders WHERE test_mode = 1 OR source = 'demo'";
const PHRASE = 'SUPPRIMER';
const dayFr = (iso) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }); };
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

export const testRemoved = (s) => Boolean(s?.test_mode_removed);

export async function testInfo(db, env = {}) {
  const [o, r, v, demo, g] = await Promise.all([
    db.prepare(`SELECT count(*) n FROM orders WHERE id IN (${TEST})`).first(),
    db.prepare(`SELECT count(*) n FROM return_requests WHERE order_id IN (${TEST})`).first(),
    db.prepare('SELECT count(*) n FROM stats_hits').first().catch(() => ({ n: 0 })),
    demoCounts(db),
    db.prepare('SELECT count(*) n FROM gift_cards WHERE test = 1').first().catch(() => ({ n: 0 })),
  ]);
  return { orders: o?.n || 0, returns: r?.n || 0, visits: v?.n || 0, products: demo.products, gifts: g?.n || 0, live: keyMode(env) === 'live' };
}

export async function removeTestMode(c, { stats }) {
  const env = c.env; const db = env.DB;
  const backup = await createBackup(env, 'avant-ouverture');
  const { results } = await db.prepare(TEST).all();
  const ids = results.map((r) => r.id);
  // Photos / vidéos des demandes de retour de ces commandes
  for (const id of ids) {
    let cursor;
    do {
      const l = await env.MEDIA.list({ prefix: `returns/${id}/`, cursor });
      if (l.objects.length) await env.MEDIA.delete(l.objects.map((x) => x.key));
      cursor = l.truncated ? l.cursor : undefined;
    } while (cursor);
  }
  await db.batch([
    db.prepare(`DELETE FROM return_requests WHERE order_id IN (${TEST})`),
    db.prepare(`DELETE FROM invoices WHERE test = 1 OR order_id IN (${TEST})`), // factures et avoirs d'essai (série TEST-…)
    db.prepare(`DELETE FROM email_log WHERE order_id IN (${TEST})`),
    db.prepare(`DELETE FROM order_events WHERE order_id IN (${TEST})`),
    db.prepare(`DELETE FROM order_items WHERE order_id IN (${TEST})`),
    db.prepare("DELETE FROM orders WHERE test_mode = 1 OR source = 'demo'"),
    // Cartes cadeaux d'essai (achetées en mode test)
    db.prepare('DELETE FROM gift_card_events WHERE card_id IN (SELECT id FROM gift_cards WHERE test = 1)'),
    db.prepare('DELETE FROM gift_cards WHERE test = 1'),
  ]);
  await deleteDemo(db); // produits « TEST · … » (plus aucune commande ne les utilise)
  const settings = [['payment_test_mode', '0'], ['test_mode_removed', new Date().toISOString()]];
  await db.batch([
    // Numérotation : la suite part de la dernière commande gardée (aucune → la prochaine sera #100, RET-1001)
    db.prepare("UPDATE sqlite_sequence SET seq = (SELECT coalesce(max(id), 0) FROM orders) WHERE name = 'orders'"),
    db.prepare("UPDATE sqlite_sequence SET seq = (SELECT coalesce(max(id), 0) FROM return_requests) WHERE name = 'return_requests'"),
    // Compteurs d'utilisation recalculés sur les commandes gardées
    db.prepare('UPDATE promo_codes SET uses = (SELECT count(*) FROM orders o WHERE o.promo_code = promo_codes.code AND o.paid_at IS NOT NULL)'),
    db.prepare(`UPDATE offers SET uses = (SELECT count(*) FROM orders o, json_each(CASE WHEN json_valid(o.offers) THEN o.offers ELSE '[]' END) j
      WHERE o.paid_at IS NOT NULL AND CAST(json_extract(j.value, '$.id') AS INTEGER) = offers.id)`),
    db.prepare('DELETE FROM undo_actions'),
    // Ancien code marchand SumUp (plus utilisé depuis le passage à Stripe)
    db.prepare("DELETE FROM settings WHERE key = 'sumup_merchant_code'"),
    ...settings.map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v)),
    ...(stats ? [db.prepare('DELETE FROM stats_hits'), db.prepare('DELETE FROM stats_live')] : []),
  ]);
  await logoutPostmark(c); // l'iPad se reconnecte et repart des vraies commandes
  return { orders: ids.length, backup };
}

export const dangerCard = (s, info) => testRemoved(s)
  ? html`<section class="card danger-card done">
      <h2>${icon('check')}Mode test supprimé</h2>
      <p class="hint">Supprimé le ${dayFr(s.test_mode_removed)}. La boutique encaisse de vrais paiements. Une sauvegarde de tout ce qui existait avant est dans Réglages → Sauvegardes (nom « avant-ouverture »).</p>
    </section>`
  : html`<section class="card danger-card">
      <h2>${icon('alert')}Zone de danger</h2>
      <div class="danger-row">
        <div>
          <b>Supprimer définitivement le mode test</b>
          <p>Le jour où tu ouvres la boutique. Tout ce qui a servi aux essais disparaît et la boutique encaisse de vrais paiements. <b>Impossible de revenir en arrière.</b></p>
        </div>
        <button class="btn danger" type="button" data-golive-open>${icon('trash')}Supprimer le mode test</button>
      </div>
      <dialog class="dlg danger-dlg" data-golive>
        <form method="post" action="/admin/shop/go-live">
          <header><h2>Supprimer définitivement le mode test</h2><button class="iconbtn" type="button" data-golive-close aria-label="Fermer">${icon('x')}</button></header>
          <div class="danger-warn">${icon('alert')}<span>Cette action est <b>définitive</b>. Une sauvegarde complète est faite juste avant, au cas où.</span></div>
          <p><b>Ce qui va être supprimé :</b></p>
          <ul class="danger-list">
            <li>${plural(info.orders, 'commande de test', 'commandes de test')} (paiements d'essai, commandes manuelles d'essai et commandes de démonstration Postmark), avec leur historique, leurs e-mails et leurs factures d'essai (TEST-…)${info.returns ? `, et ${plural(info.returns, 'demande de retour', 'demandes de retour')}` : ''}</li>
            <li>${plural(info.products, 'produit TEST', 'produits TEST')} de démonstration</li>
            ${info.gifts ? html`<li>${plural(info.gifts, 'carte cadeau d\'essai', 'cartes cadeaux d\'essai')}</li>` : ''}
            <li>Le mode test lui-même : la boutique passe aux <b>vrais paiements</b></li>
          </ul>
          <p><b>Ce qui se passe ensuite :</b></p>
          <ul class="danger-list">
            <li>La numérotation repart : ta prochaine commande sera <b>#100</b> (ou la suite de tes vraies commandes manuelles, gardées).</li>
            <li>L'iPad Postmark est déconnecté : reconnecte-toi avec ton mot de passe habituel.</li>
            <li>Tes produits, ton stock, tes clients réels, tes messages et tes réglages ne sont pas touchés.</li>
          </ul>
          ${info.visits ? html`<label class="check"><input type="checkbox" name="stats" value="1" checked><span>Remettre aussi les statistiques de visites à zéro (${plural(info.visits, 'visite enregistrée', 'visites enregistrées')} pendant les essais)</span></label>` : ''}
          ${info.live ? '' : html`<div class="danger-warn">${icon('alert')}<span>La <b>clé Stripe réelle</b> n'est pas encore en place : c'est encore la clé de test. Mets d'abord la clé « live » dans Cloudflare (Secret STRIPE_SECRET_KEY, sk_live_…), sinon les clients ne pourront pas payer.</span></div>`}
          <label class="check"><input type="checkbox" name="live" value="1" required data-golive-check><span>Mes <b>clés Stripe réelles</b> (live) sont en place dans Cloudflare : STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY et le webhook réel STRIPE_WEBHOOK_SECRET.</span></label>
          <label class="danger-type">Pour confirmer, écris <b>${PHRASE}</b> :
            <input name="confirm" autocomplete="off" autocapitalize="characters" spellcheck="false" data-golive-input></label>
          <footer>
            <button class="btn" type="button" data-golive-close>Annuler</button>
            <button class="btn danger" type="submit" disabled data-golive-go>${icon('trash')}Supprimer définitivement</button>
          </footer>
        </form>
      </dialog>
    </section>`;

export function goLiveRoutes(admin) {
  admin.post('/shop/go-live', async (c) => {
    const s = c.get('settings') || {};
    const f = await c.req.parseBody();
    if (testRemoved(s)) return c.redirect('/admin/shop/general', 303);
    if (String(f.confirm || '').trim().toUpperCase() !== PHRASE || !f.live) {
      return c.redirect(`/admin/shop/general?err=${encodeURIComponent(`Rien n'a été supprimé : il faut cocher la case Stripe et écrire ${PHRASE}.`)}`, 303);
    }
    if (keyMode(c.env) !== 'live') {
      return c.redirect(`/admin/shop/general?err=${encodeURIComponent('Rien n\'a été supprimé : la clé Stripe en place est encore la clé de test. Mets d\'abord la clé réelle (sk_live_…) dans Cloudflare.')}`, 303);
    }
    try {
      const r = await removeTestMode(c, { stats: Boolean(f.stats) });
      return c.redirect(`/admin?okt=${encodeURIComponent(`Mode test supprimé (${plural(r.orders, 'commande de test effacée', 'commandes de test effacées')}). La boutique encaisse maintenant de vrais paiements.`)}`, 303);
    } catch (e) {
      console.error('go-live', e);
      return c.redirect(`/admin/shop/general?err=${encodeURIComponent('Une erreur est survenue. La sauvegarde « avant-ouverture » est dans Réglages → Sauvegardes. Préviens Claude avant de réessayer.')}`, 303);
    }
  });
}
