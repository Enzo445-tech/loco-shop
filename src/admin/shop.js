// Admin : Paramètres (TVA, délai de retour, sécurité), codes promo, livraison, sauvegardes
// (l'apparence, le diaporama, les menus et les pages se modifient dans l'éditeur visuel : src/admin/editor.js)
import { SELLER_KEYS } from '../invoices.js';
import { holidayActive, RETURN_WINDOW_DAYS, TRANSIT_DAYS, returnExtension, usDate } from '../legal.js';
import { html, raw } from 'hono/html';
import { GRID_WEIGHTS, quote, quoteGrid, sendcloudConfigured, sendcloudReasonFr } from '../sendcloud.js';
import { cleanProfile, COUNTRIES, countriesOfZone, shippingProfile, testShippingOn, ZONES } from '../shipping.js';
import { cleanCode } from '../promos.js';
import { offersTabs } from './offers.js';
import { createBackup, listBackups } from '../backup.js';
import { eur, icon } from './views.js';
import { logoutEverywhere, securityInfo } from './auth.js';
import { dangerCard, goLiveRoutes, testInfo } from './golive.js';
import { frDate, isFuture, parisInputToUtc } from './sanitize.js';

const TITLES = { general: ['Paramètres', 'Informations générales sur ton entreprise.'], promos: ['Codes promo', 'Réductions que tes clients tapent au moment de payer.'], shipping: ['Livraison', 'Où tu livres et combien ça coûte au client.'], backups: ['Sauvegardes', 'Copies de sécurité de toute la boutique.'] };
const head = (tab, _t, actions = '') => html`
  <header class="ph"><div><h1>${TITLES[tab][0]}</h1><p class="muted">${TITLES[tab][1]}</p></div>${actions}</header>`;

const toCents = (v) => {
  const s = String(v ?? '').replace(/\s|€/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Math.round(parseFloat(s) * 100);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};
const checked = (b) => (b ? raw('checked') : '');
const arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

const shippingView = (s, { api }) => {
  const profile = shippingProfile(s);
  const countries = ZONES.map((z) => ({ id: z.id, name: z.name, list: countriesOfZone(z.id).map((code) => [code, COUNTRIES[code]]) }));
  return html`
  <header class="ph"><div><h1>Livraison</h1><p class="muted">Les transporteurs que tes clients peuvent choisir au paiement.</p></div>
    <button type="button" class="btn primary" data-ship-add>${icon('plus')}Ajouter un transporteur</button></header>
  ${testShippingOn(s) ? html`<div class="flash warn ship-test">${icon('info')}<span><b>Livraison de test (sans étiquette)</b> : tant que le mode test est actif, tes clients voient aussi « Test delivery (no label) » à 0 € au paiement. Parfait pour passer des commandes d'essai sans acheter d'étiquette : tu les expédies à la main (« Marquer expédiée »). Elle disparaîtra toute seule quand tu cliqueras sur « Supprimer le mode test ».</span></div>` : ''}
  <form method="post" action="/admin/shop/settings" class="settings" data-ship-form>
    <input type="hidden" name="section" value="shipping">
    <input type="hidden" name="shipping_profile" value="${JSON.stringify(profile)}">
    <div data-ship data-countries="${JSON.stringify(countries)}" data-api="${api ? 1 : 0}"></div>
  </form>`;
};

// ---------- Diaporama ----------
export const CORE_PAGES = { faq: 'FAQ (menu + pied de page)', 'terms-and-conditions': 'Pied de page', 'privacy-policy': 'Pied de page', 'cookie-policy': 'Pied de page', 'ai-disclosure': 'Pied de page' };
const promoLabel = (p) => (p.type === 'percent' ? `−${p.value} %` : p.type === 'amount' ? `−${eur(p.value)}` : 'Livraison offerte');
const promoState = (p) => {
  if (!p.active) return html`<span class="badge b-grey">Désactivé</span>`;
  if (isFuture(p.starts_at)) return html`<span class="badge b-blue">À partir du ${frDate(p.starts_at)}</span>`;
  if (p.ends_at && !isFuture(p.ends_at)) return html`<span class="badge b-grey">Expiré</span>`;
  if (p.max_uses != null && p.uses >= p.max_uses) return html`<span class="badge b-grey">Épuisé</span>`;
  return html`<span class="badge b-green">Actif</span>`;
};

const promosView = (promos, error) => html`
  <header class="ph"><div><h1>Offres</h1><p class="muted">Promotions automatiques et codes promo.</p></div></header>
  ${offersTabs('codes')}
  <p class="hint">Un code promo est une réduction que le client tape lui-même au moment de payer.</p>
  ${error ? html`<div class="flash err">${error}</div>` : ''}
  <div class="cols wide">
    <section class="card flush">
      ${promos.length ? html`<table class="tbl big">
        <thead><tr><th>Code</th><th>Réduction</th><th>Conditions</th><th class="r">Utilisé</th><th>État</th><th></th></tr></thead>
        <tbody>${promos.map((p) => html`<tr>
          <td><b class="mono">${p.code}</b></td>
          <td>${promoLabel(p)}</td>
          <td class="muted small">${[p.min_subtotal_cents ? `dès ${eur(p.min_subtotal_cents)}` : '', p.ends_at ? `jusqu'au ${frDate(p.ends_at)}` : '', p.max_uses != null ? `${p.max_uses} fois max` : ''].filter(Boolean).join(' · ') || '—'}</td>
          <td class="r">${p.uses}</td>
          <td>${promoState(p)}</td>
          <td class="r nowrap">
            <form method="post" action="/admin/shop/promos/${p.id}/toggle" class="inline"><button class="btn small" type="submit">${p.active ? 'Désactiver' : 'Activer'}</button></form>
            <form method="post" action="/admin/shop/promos/${p.id}/delete" class="inline" data-confirm="Supprimer le code ${p.code} ?"><button class="link danger" type="submit">Supprimer</button></form>
          </td></tr>`)}</tbody></table>` : html`<p class="empty pad">Aucun code promo pour l'instant.</p>`}
    </section>
    <section class="card">
      <h2>Nouveau code</h2>
      <form method="post" action="/admin/shop/promos/new">
        <label class="fld"><span>Code (ce que le client tape)</span><input name="code" required maxlength="40" placeholder="ex. LOCO10" class="mono upper"></label>
        <label class="fld"><span>Type de réduction</span><select name="type" data-promo-type>
          <option value="percent">Pourcentage (%)</option><option value="amount">Montant fixe (€)</option><option value="shipping">Livraison offerte</option></select></label>
        <label class="fld" data-promo-value><span>Valeur</span><input name="value" inputmode="decimal" placeholder="ex. 10"></label>
        <label class="fld"><span>Commande minimum (€, facultatif)</span><input name="min" inputmode="decimal" placeholder="ex. 30,00"></label>
        <div class="grid2">
          <label class="fld"><span>Début (facultatif)</span><input type="datetime-local" name="starts_at"></label>
          <label class="fld"><span>Fin (facultatif)</span><input type="datetime-local" name="ends_at"></label>
        </div>
        <label class="fld"><span>Nombre d'utilisations max (facultatif)</span><input name="max_uses" type="number" min="1" class="num"></label>
        <button class="btn primary" type="submit">Créer le code</button>
        <p class="hint">Le client tape le code dans le récapitulatif, sur la page de paiement. Heures de Paris.</p>
      </form>
    </section>
  </div>`;

// ---------- Sauvegardes ----------
const size = (b) => (b > 1e6 ? `${(b / 1e6).toFixed(1).replace('.', ',')} Mo` : `${Math.max(1, Math.round(b / 1e3))} Ko`);
const backupsView = (list) => html`
  ${head('backups', 'Boutique', html`<form method="post" action="/admin/shop/backups/new"><button class="btn primary" type="submit">Sauvegarder maintenant</button></form>`)}
  <p class="hint">Chaque nuit, le site enregistre une copie complète de la base : produits, stock, commandes, clients, pages, réglages. Les 30 dernières sont gardées. Les photos, elles, sont déjà rangées à part dans le stockage. Tu peux télécharger une copie pour la garder sur ton Mac.</p>
  <section class="card flush">
    ${list.length ? html`<table class="tbl big">
      <thead><tr><th>Date</th><th>Type</th><th class="r">Taille</th><th></th></tr></thead>
      <tbody>${list.map((b) => html`<tr>
        <td>${new Date(b.uploaded).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'full', timeStyle: 'short' })}</td>
        <td>${b.key.endsWith('-manual.json') ? 'Manuelle' : 'Automatique'}</td>
        <td class="r">${size(b.size)}</td>
        <td class="r"><a class="btn small" href="/admin/shop/backups/${encodeURIComponent(b.key.slice('backups/'.length))}">Télécharger</a></td></tr>`)}</tbody></table>`
      : html`<p class="empty pad">Pas encore de sauvegarde. La première sera faite cette nuit, ou maintenant avec le bouton.</p>`}
  </section>`;

// ---------- Routes ----------

// Paramètres : statut de l'entreprise pour la TVA
export const isVatFree = (s) => s?.vat_mode === 'franchise';
const securityCard = (sec) => html`
  <section class="card">
    <h2>Sécurité</h2>
    <ul class="seclist">
      <li>${icon(sec.strong ? 'check' : 'alert')}<span>${sec.strong
        ? html`<b>Clé de secours solide.</b> Le mot de passe ADMIN_PASSWORD (utilisé seulement en secours, si tu perds tes appareils ou ton code) fait au moins 12 caractères.`
        : html`<b>Clé de secours trop courte.</b> Le mot de passe ADMIN_PASSWORD ne sert plus qu'en secours, mais il doit rester solide : choisis-en un d'au moins 12 caractères (une petite phrase, par exemple), puis remplace le secret <code>ADMIN_PASSWORD</code> dans Cloudflare.`}</span></li>
      <li>${icon(sec.failed >= 20 ? 'alert' : 'shield')}<span>${sec.failed
        ? html`<b>${sec.failed} essai${sec.failed > 1 ? 's' : ''} de connexion raté${sec.failed > 1 ? 's' : ''}</b> ces dernières 24 h, depuis ${sec.ips} adresse${sec.ips > 1 ? 's' : ''}. Après 5 erreurs, une adresse est bloquée 15 minutes.${sec.failed >= 20 ? ' C\'est beaucoup : si ce n\'est pas toi, change ton mot de passe.' : ''}`
        : html`<b>Aucun essai de connexion raté</b> ces dernières 24 h.`}</span></li>
    </ul>
    <form method="post" action="/admin/security/logout-all" data-confirm="Déconnecter tous les appareils ? Seul celui-ci reste autorisé : les autres devront refaire une demande d'accès.">
      <button class="btn" type="submit">${icon('logout')}Déconnecter tous les appareils</button></form>
    <p class="hint">Utile si tu as perdu ton téléphone ou ton iPad. Pour gérer les appareils un par un : <a href="/admin/team/devices">Équipe → Appareils</a>.</p>
  </section>`;

// Carte « Prolongation des fêtes » : dates + page Holiday Returns (affichée sur le site seulement pendant la période)
const holidayCard = (s, pages) => {
  const e = returnExtension(s);
  const live = holidayActive(s);
  const pg = pages.find((p) => p.slug === e.page);
  const fr = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return html`
      <div class="hol">
        <label class="check"><input type="checkbox" name="return_ext_on" value="1" ${checked(e.on)}> <b>Prolongation des retours (fêtes de fin d'année)</b></label>
        <div class="grid3">
          <label class="fld"><span>Commandes passées à partir du</span><input type="date" name="return_ext_from" value="${e.from}"></label>
          <label class="fld"><span>jusqu'au (inclus)</span><input type="date" name="return_ext_orders_until" value="${e.ordersUntil}"></label>
          <label class="fld"><span>Retour possible jusqu'au</span><input type="date" name="return_ext_until" value="${e.until}"></label>
        </div>
        <p class="hint">Exemple avec ces dates : une commande passée entre le ${fr(e.from)} et le ${fr(e.ordersUntil)} peut être retournée jusqu'au <b>${fr(e.until)}</b>, ou plus tard si ses ${RETURN_WINDOW_DAYS} jours normaux finissent après. Une commande passée avant ou après garde ses ${RETURN_WINDOW_DAYS} jours normaux.</p>
        <label class="fld"><span>Page qui explique la prolongation</span><select name="return_ext_page">
          ${pages.map((p) => html`<option value="${p.slug}" ${p.slug === e.page ? 'selected' : ''}>${p.title}</option>`)}
          ${pg ? '' : html`<option value="${e.page}" selected>(page introuvable : ${e.page})</option>`}
        </select></label>
        <p class="hint">${live
          ? html`<span class="badge b-green">Visible sur le site</span> La page${pg ? html` « ${pg.title} »` : ''}, son lien dans le pied de page et le message du bandeau qui y renvoie sont affichés jusqu'au ${fr(e.until)} inclus. <a href="/page/${e.page}" target="_blank" rel="noopener">Voir la page</a>`
          : html`<span class="badge b-grey">Masquée sur le site</span> ${e.on ? `La période est terminée (${fr(e.until)}) :` : 'Prolongation désactivée :'} la page, son lien dans le pied de page et le message du bandeau qui y renvoie sont cachés aux visiteurs (toi, connectée, tu vois encore la page).`}</p>
        <p class="hint">Dates automatiques dans le texte de la page et du bandeau : écris <code>{{holiday_from}}</code>, <code>{{holiday_orders_until}}</code> ou <code>{{holiday_until}}</code>, le site affiche à la place la date en anglais (ex. ${usDate(e.until)}) et la change toute seule quand tu modifies les dates ici.</p>
      </div>`;
};

const generalView = (s, sec, pages = [], test = {}) => html`
  ${head('general', 'Réglages')}
  <form method="post" action="/admin/shop/settings" class="settings">
    <input type="hidden" name="section" value="general">
    <section class="card">
      <h2>TVA</h2>
      <p class="hint">Les prix que tu saisis sont toujours les prix payés par le client. Ce réglage change seulement ce qui est affiché à propos de la TVA.</p>
      <div class="offer-types two">
        <label class="offer-type"><input type="radio" name="vat_mode" value="vat" ${checked(!isVatFree(s))}><span>${icon('promos')}<b>Entreprise soumise à la TVA</b>
          <small>Tu factures la TVA à 20 %. La fiche produit montre la part de TVA et le prix hors taxes. Le client voit « Prices include VAT ».</small></span></label>
        <label class="offer-type"><input type="radio" name="vat_mode" value="franchise" ${checked(isVatFree(s))}><span>${icon('user')}<b>Micro-entreprise (franchise en base de TVA)</b>
          <small>Tu ne factures pas de TVA. Le client voit la mention obligatoire « VAT not applicable, article 293 B of the French General Tax Code ».</small></span></label>
      </div>
      <p class="hint">Les <b>conditions générales de vente</b> suivent ce choix toutes seules (phrase sur les prix, à l'endroit du code <code>{{vat_prices}}</code> dans leur texte), ainsi que la page de commande du client.</p>
      <p class="hint">En cas de doute, regarde ton dernier avis de situation ou demande à ton comptable : la franchise s'arrête si ton chiffre d'affaires dépasse le seuil légal.</p>
    </section>
    <section class="card" id="seller">
      <h2>Identité du vendeur</h2>
      <p class="hint">Imprimée sur tes <b>factures</b> et tes avoirs (obligatoire). Rien n'est affiché sur le site pour l'instant.</p>
      <div class="grid2">
        <label class="fld"><span>Nom commercial</span><input name="seller_trade" maxlength="80" value="${s.seller_trade || ''}" placeholder="LOCO Clothings"></label>
        <label class="fld"><span>Ton nom (ou celui de la société)</span><input name="seller_name" maxlength="80" value="${s.seller_name || ''}" placeholder="Prénom Nom"></label>
        <label class="fld"><span>Statut</span><input name="seller_status" maxlength="80" value="${s.seller_status || ''}" placeholder="EI (micro-entreprise)" list="seller-status"></label>
        <datalist id="seller-status"><option value="EI (micro-entreprise)"><option value="EI"><option value="EURL"><option value="SASU"><option value="SAS"><option value="SARL"></datalist>
        <label class="fld"><span>SIRET</span><input name="seller_siret" maxlength="20" inputmode="numeric" value="${s.seller_siret || ''}" placeholder="14 chiffres"></label>
        <label class="fld"><span>Adresse (une ligne par ligne)</span><textarea name="seller_address" rows="3" maxlength="300" placeholder="12 rue Exemple&#10;75011 Paris&#10;France">${s.seller_address || ''}</textarea></label>
        <div>
          <label class="fld"><span>E-mail affiché</span><input name="seller_email" type="email" maxlength="120" value="${s.seller_email || ''}" placeholder="contact@lococlothings.com"></label>
          ${isVatFree(s) ? '' : html`<label class="fld"><span>N° de TVA intracommunautaire</span><input name="seller_vat_number" maxlength="20" value="${s.seller_vat_number || ''}" placeholder="FR00123456789"></label>`}
        </div>
      </div>
      <label class="fld"><span>Autres mentions (facultatif)</span><input name="seller_extra" maxlength="200" value="${s.seller_extra || ''}" placeholder="Ex. société : capital social, RCS, ville"></label>
      <p class="hint">En micro-entreprise, le statut s'écrit « EI » (entrepreneur individuel) à côté de ton nom. Les mentions « TVA non applicable, art. 293 B du CGI » et « facture acquittée » sont ajoutées toutes seules.</p>
    </section>
    <section class="card">
      <h2>Adresse d'expédition</h2>
      <p class="hint">Ton adresse d'expédition se règle dans <b>Sendcloud</b> (Paramètres → Adresses) : c'est elle qui est imprimée sur les étiquettes. Les prix des transporteurs viennent aussi de ton compte Sendcloud.</p>
    </section>
    <section class="card">
      <h2>Délai de retour</h2>
      <p class="hint">Le client a <b>${RETURN_WINDOW_DAYS} jours à partir de la réception</b> pour demander un retour. La réception = la date où tu passes la commande « Livrée » ; sinon, la date d'expédition + ${TRANSIT_DAYS} jours d'acheminement. Une fois le délai passé, le formulaire de retour affiche un encadré qui explique que ce n'est plus possible.</p>
      ${holidayCard(s, pages)}
    </section>
    <div class="savebar"><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>
  ${securityCard(sec)}
  ${dangerCard(s, test)}`;

export function shopRoutes(admin, page) {
  const settings = (c) => c.get('settings') || {};

  admin.get('/shop/general', async (c) => page(c, { title: 'Paramètres', active: 'settings', body: generalView(settings(c), await securityInfo(c),
    (await c.env.DB.prepare('SELECT slug, title FROM pages ORDER BY title').all()).results, await testInfo(c.env.DB, c.env)) }));
  goLiveRoutes(admin);
  admin.post('/security/logout-all', async (c) => {
    await logoutEverywhere(c);
    return c.redirect('/admin/login', 303);
  });
  admin.get('/shop/shipping', async (c) => {
    // Produits en ligne sans poids : utile seulement si des tarifs dépendent du poids (affiché par le navigateur)
    return page(c, { title: 'Livraison', active: 'shipping', body: shippingView(settings(c), { api: sendcloudConfigured(c.env) }) });
  });

  // Sendcloud : grille de prix (ce que coûte l'envoi) vers un pays — lecture seule, rien n'est acheté
  admin.get('/shop/shipping/grid', async (c) => {
    const to = String(c.req.query('to') || '').slice(0, 2).toUpperCase();
    if (!COUNTRIES[to]) return c.json({ ok: false, message: 'Pays inconnu.' });
    try {
      const offers = await quoteGrid(c.env, { to });
      return c.json({ ok: true, dest: COUNTRIES[to], weights: GRID_WEIGHTS, offers });
    } catch (e) {
      return c.json({ ok: false, message: `${sendcloudReasonFr(e.message)}${e.status ? ` (code ${e.status})` : ''}${e.code ? ` : ${e.code}` : ''}` });
    }
  });

  // Offres Sendcloud vers un pays (colis de 250 g) : sert à savoir quels pays chaque transporteur dessert
  admin.get('/shop/shipping/offers', async (c) => {
    const to = String(c.req.query('to') || '').slice(0, 2).toUpperCase();
    if (!COUNTRIES[to]) return c.json({ ok: false, unknown: true });
    if (!sendcloudConfigured(c.env)) return c.json({ ok: false });
    try {
      const offers = await quote(c.env, { to, weightG: 250 });
      return c.json({ ok: true, offers: offers.map((o) => ({ code: o.code, pickup: o.pickup, ttc: o.ttc })) });
    } catch (e) { return c.json({ ok: false, message: sendcloudReasonFr(e.message) }); }
  });

  admin.post('/shop/settings', async (c) => {
    const f = await c.req.parseBody({ all: true });
    const one = (k) => String(arr(f[k])[0] ?? '');
    const section = one('section');
    const out = {};
    if (section === 'general') {
      out.vat_mode = one('vat_mode') === 'franchise' ? 'franchise' : 'vat';
      for (const k of SELLER_KEYS) {
        if (!(k in f)) continue;
        const v = k === 'seller_address' ? one(k).replace(/\r\n?/g, '\n').split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 5).join('\n')
          : one(k).replace(/\s+/g, ' ').trim();
        out[k] = (k === 'seller_siret' ? v.replace(/[^\d ]/g, '') : v).slice(0, k === 'seller_address' ? 300 : 200);
      }
      const day = (k) => (/^\d{4}-\d{2}-\d{2}$/.test(one(k)) ? one(k) : '');
      out.return_ext_on = f.return_ext_on ? '1' : '0';
      if (day('return_ext_from')) out.return_ext_from = day('return_ext_from');
      if (day('return_ext_until')) out.return_ext_until = day('return_ext_until');
      if (day('return_ext_orders_until')) out.return_ext_orders_until = day('return_ext_orders_until');
      if (/^[a-z0-9-]{1,80}$/.test(one('return_ext_page'))) out.return_ext_page = one('return_ext_page');
    } else if (section === 'shipping') {
      const back = (msg) => c.redirect('/admin/shop/shipping?err=' + encodeURIComponent(msg), 303);
      let profile;
      try { profile = cleanProfile(JSON.parse(one('shipping_profile') || '{}')); } catch { return back('Réglages illisibles, recharge la page.'); }
      const zones = profile.zones.filter((z) => z.countries.length && z.rates.length);
      out.shipping_profile = JSON.stringify(profile);
      out.shipping_countries = zones.flatMap((z) => z.countries).join(','); // gardé pour les anciennes sauvegardes
    } else return c.redirect('/admin/shop/general', 303);
    const db = c.env.DB;
    await db.batch(Object.entries(out).map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v)));
    return c.redirect(`${section === 'shipping' ? '/admin/shop/shipping' : '/admin/shop/general'}?ok=settings`, 303);
  });

  // Codes promo
  const promosOf = (db) => db.prepare("SELECT * FROM promo_codes WHERE source != 'welcome' ORDER BY active DESC, id DESC").all().then((r) => r.results);
  admin.get('/shop/promos', async (c) => page(c, { title: 'Codes promo', active: 'promos', body: promosView(await promosOf(c.env.DB)) }));
  admin.post('/shop/promos/new', async (c) => {
    const db = c.env.DB;
    const f = await c.req.parseBody();
    const code = cleanCode(f.code).replace(/[^A-Z0-9_-]/g, '');
    const type = ['percent', 'amount', 'shipping'].includes(f.type) ? f.type : 'percent';
    let value = 0;
    let error = null;
    if (!code) error = 'Le code est obligatoire (lettres et chiffres).';
    else if (type === 'percent') { value = parseInt(String(f.value).replace(',', '.'), 10); if (!(value >= 1 && value <= 90)) error = 'Le pourcentage doit être entre 1 et 90.'; }
    else if (type === 'amount') { value = toCents(f.value); if (!(value > 0)) error = 'Le montant de la réduction est invalide.'; }
    const min = toCents(f.min);
    if (Number.isNaN(min)) error = 'La commande minimum est invalide.';
    const starts = f.starts_at ? parisInputToUtc(f.starts_at) : null;
    const ends = f.ends_at ? parisInputToUtc(f.ends_at) : null;
    if (starts && ends && ends <= starts) error = 'La date de fin doit être après la date de début.';
    if (!error && await db.prepare('SELECT 1 FROM promo_codes WHERE code = ?').bind(code).first()) error = `Le code ${code} existe déjà.`;
    if (error) return page(c, { title: 'Codes promo', active: 'promos', status: 400, body: promosView(await promosOf(db), error) });
    const maxUses = parseInt(f.max_uses, 10) > 0 ? parseInt(f.max_uses, 10) : null;
    await db.prepare('INSERT INTO promo_codes (code, type, value, min_subtotal_cents, starts_at, ends_at, max_uses) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .bind(code, type, value || 0, min || 0, starts, ends, maxUses).run();
    return c.redirect('/admin/shop/promos?ok=promo', 303);
  });
  admin.post('/shop/promos/:id{[0-9]+}/toggle', async (c) => {
    await c.env.DB.prepare('UPDATE promo_codes SET active = 1 - active WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/shop/promos', 303);
  });
  admin.post('/shop/promos/:id{[0-9]+}/delete', async (c) => {
    await c.env.DB.prepare('DELETE FROM promo_codes WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/shop/promos?ok=deleted_item', 303);
  });

  // Sauvegardes
  admin.get('/shop/backups', async (c) => page(c, { title: 'Sauvegardes', active: 'backups', body: backupsView(await listBackups(c.env)) }));
  admin.post('/shop/backups/new', async (c) => {
    await createBackup(c.env, 'manual');
    return c.redirect('/admin/shop/backups?ok=backup', 303);
  });
  admin.get('/shop/backups/:name{[\\w.-]+\\.json}', async (c) => {
    const name = c.req.param('name');
    const obj = await c.env.MEDIA.get(`backups/${name}`);
    if (!obj) return c.redirect('/admin/shop/backups', 303);
    return new Response(obj.body, { headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
  });
}

