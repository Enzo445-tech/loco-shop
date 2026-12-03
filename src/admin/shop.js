// Admin : onglet « Boutique » — apparence, diaporama, pages, codes promo, livraison, sauvegardes
import { RETURN_WINDOW_DAYS, TRANSIT_DAYS, returnExtension } from '../legal.js';
import { html, raw } from 'hono/html';
import { media } from '../views/layout.js';
import { boxtalConfigured, boxtalReasonFr, GRID_WEIGHTS, quote, quoteGrid, REF_CITIES, relayPoints } from '../boxtal.js';
import { cleanProfile, COUNTRIES, countriesOfZone, shippingProfile, ZONES } from '../shipping.js';
import { cleanCode } from '../promos.js';
import { offersTabs } from './offers.js';
import { createBackup, listBackups } from '../backup.js';
import { eur, icon } from './views.js';
import { logoutEverywhere, securityInfo } from './auth.js';
import { frDate, isFuture, parisInputToUtc, sanitizeHtml, slugify } from './sanitize.js';

const TITLES = { general: ['Paramètres', 'Informations générales sur ton entreprise.'], look: ['Apparence', 'Logo, bandeau, citation, réseaux sociaux et référencement.'], slides: ['Diaporama', "Le grand bandeau défilant en haut de l'accueil."], pages: ['Pages', 'FAQ, conditions de vente, pages légales et tes propres pages.'], promos: ['Codes promo', 'Réductions que tes clients tapent au moment de payer.'], shipping: ['Livraison', 'Où tu livres et combien ça coûte au client.'], backups: ['Sauvegardes', 'Copies de sécurité de toute la boutique.'] };
const head = (tab, _t, actions = '') => html`
  <header class="ph"><div><h1>${TITLES[tab][0]}</h1><p class="muted">${TITLES[tab][1]}</p></div>${actions}</header>`;

const euros = (cents) => (cents === '' || cents == null ? '' : (Number(cents) / 100).toFixed(2).replace('.', ','));
const toCents = (v) => {
  const s = String(v ?? '').replace(/\s|€/g, '').replace(',', '.');
  if (s === '') return null;
  const n = Math.round(parseFloat(s) * 100);
  return Number.isFinite(n) && n >= 0 ? n : NaN;
};
const checked = (b) => (b ? raw('checked') : '');
const arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const validKey = (k) => (typeof k === 'string' && /^[\w./-]{1,200}$/.test(k) ? k : '');
const validLink = (u) => { const s = String(u || '').trim().slice(0, 300); return /^(https?:\/\/|\/|mailto:)/i.test(s) ? s : ''; };

// Choix d'une image (envoyée tout de suite, la clé est gardée dans un champ caché)
const imagePicker = (name, key, dir, { max = 1600, wide = false, hint = '' } = {}) => html`
  <div class="imgpick ${wide ? 'wide' : ''}" data-imgpick data-dir="${dir}" data-max="${max}">
    <div class="imgpick-preview" data-preview>${key ? html`<img src="${media(key)}" alt="">` : html`<span>Aucune image</span>`}</div>
    <input type="hidden" name="${name}" value="${key || ''}">
    <div class="imgpick-actions">
      <label class="btn small">Choisir une image<input type="file" accept="image/*" hidden></label>
      <button type="button" class="link" data-imgpick-clear ${key ? '' : raw('hidden')}>Retirer</button>
      ${hint ? html`<p class="hint">${hint}</p>` : ''}
    </div>
  </div>`;

// ---------- Apparence ----------
const lookView = (s) => html`
  ${head('look', '', html`<a class="btn" href="/" target="_blank" rel="noopener">${icon('external')}Voir le site</a>`)}
  <form method="post" action="/admin/shop/settings" class="settings">
    <input type="hidden" name="section" value="look">
    <div class="cols wide">
      <div>
        <section class="card">
          <h2>Bandeau en haut du site</h2>
          <label class="check"><input type="checkbox" name="banner_enabled" value="1" ${checked(s.banner_enabled === '1')}> Afficher le bandeau</label>
          <label class="fld"><span>Texte</span><input name="banner_text" value="${s.banner_text || ''}" maxlength="200" placeholder="ex. Free shipping in the EU."></label>
          <div class="grid2">
            <label class="fld"><span>Texte du lien (facultatif)</span><input name="banner_link_text" value="${s.banner_link_text || ''}" maxlength="40" placeholder="ex. Learn more"></label>
            <label class="fld"><span>Adresse du lien</span><input name="banner_link" value="${s.banner_link || ''}" maxlength="300" placeholder="ex. /page/faq ou https://…"></label>
          </div>
        </section>
        <section class="card">
          <h2>Citation de l'accueil</h2>
          <label class="fld"><span>Texte affiché sous les produits (vide = pas de citation)</span><textarea name="quote" rows="2" maxlength="300">${s.quote || ''}</textarea></label>
        </section>
        <section class="card">
          <h2>Réseaux sociaux (pied de page)</h2>
          <div class="grid2">
            <label class="fld"><span>Instagram</span><input name="instagram_url" value="${s.instagram_url || ''}" placeholder="https://instagram.com/…" maxlength="300"></label>
            <label class="fld"><span>TikTok</span><input name="tiktok_url" value="${s.tiktok_url || ''}" placeholder="https://tiktok.com/@…" maxlength="300"></label>
          </div>
          <p class="hint">Laisse vide pour cacher l'icône.</p>
          <p class="hint">Les liens du pied de page se modifient dans <a href="/admin/menus">Menus</a>.</p>
        </section>
        <section class="card">
          <h2>Référencement Google</h2>
          <label class="fld"><span>Nom du site (onglet du navigateur)</span><input name="site_title" value="${s.site_title || ''}" maxlength="80"></label>
          <label class="fld"><span>Description du site</span><textarea name="seo_description" rows="3" maxlength="300">${s.seo_description || ''}</textarea></label>
        </section>
      </div>
      <div>
        <section class="card">
          <h2>Logo</h2>
          ${imagePicker('logo_key', s.logo_key, 'site', { max: 800, hint: 'GIF animé accepté (gardé tel quel). Fond transparent conseillé.' })}
        </section>
        <section class="card">
          <h2>Icône d'onglet</h2>
          ${imagePicker('favicon_key', s.favicon_key, 'site', { max: 256, hint: 'Image carrée, petite (ex. 256 × 256).' })}
        </section>
      </div>
    </div>
    <div class="savebar"><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>`;

// ---------- Livraison : liste de transporteurs ; chacun = nom, description, zone, règles poids → prix ----------
// Tout est construit dans le navigateur (public/js/admin.js, [data-ship]) à partir du JSON du profil
const shippingView = (s, { boxtal }) => {
  const profile = shippingProfile(s);
  const countries = ZONES.map((z) => ({ id: z.id, name: z.name, list: countriesOfZone(z.id).map((code) => [code, COUNTRIES[code]]) }));
  return html`
  <header class="ph"><div><h1>Livraison</h1><p class="muted">Les transporteurs que tes clients peuvent choisir au paiement.</p></div>
    <button type="button" class="btn primary" data-ship-add>${icon('plus')}Ajouter un transporteur</button></header>
  <form method="post" action="/admin/shop/settings" class="settings" data-ship-form>
    <input type="hidden" name="section" value="shipping">
    <input type="hidden" name="shipping_profile" value="${JSON.stringify(profile)}">
    <div data-ship data-countries="${JSON.stringify(countries)}" data-boxtal="${boxtal ? 1 : 0}" data-ref="${Object.keys(REF_CITIES).join(',')}" data-from="${s.ship_from_postal && s.ship_from_city ? 1 : 0}"></div>
  </form>`;
};

// ---------- Diaporama ----------
const slidesView = (slides) => html`
  ${head('slides', 'Boutique', html`<form method="post" action="/admin/shop/slides/new"><button class="btn primary" type="submit">+ Ajouter une diapositive</button></form>`)}
  <p class="hint">Sans image, le texte s'affiche sur fond noir.</p>
  ${slides.length ? slides.map((sl, i) => html`
  <section class="card slide-card ${sl.active ? '' : 'dim'}">
    <form method="post" action="/admin/shop/slides/${sl.id}" class="slide-form" id="slide-${sl.id}">
      ${imagePicker('image_key', sl.image_key, 'slides', { max: 2400, wide: true })}
      <div>
        <label class="fld"><span>Titre</span><input name="title" value="${sl.title}" maxlength="120"></label>
        <label class="fld"><span>Sous-titre</span><input name="subtitle" value="${sl.subtitle}" maxlength="160"></label>
        <div class="grid2">
          <label class="fld"><span>Texte du bouton (facultatif)</span><input name="button_text" value="${sl.button_text}" maxlength="40" placeholder="ex. Shop now"></label>
          <label class="fld"><span>Lien du bouton</span><input name="button_link" value="${sl.button_link}" maxlength="300" placeholder="ex. /category/necklaces"></label>
        </div>
        <label class="check"><input type="checkbox" name="active" value="1" ${checked(sl.active)}> Affichée sur le site</label>
      </div>
    </form>
    <div class="slide-actions">
      <button class="btn primary small" type="submit" form="slide-${sl.id}">Enregistrer</button>
      <form method="post" action="/admin/shop/slides/${sl.id}/move"><input type="hidden" name="dir" value="up"><button class="iconbtn" ${i === 0 ? raw('disabled') : ''} aria-label="Monter" title="Monter">${icon('up')}</button></form>
      <form method="post" action="/admin/shop/slides/${sl.id}/move"><input type="hidden" name="dir" value="down"><button class="iconbtn" ${i === slides.length - 1 ? raw('disabled') : ''} aria-label="Descendre" title="Descendre">${icon('down')}</button></form>
      <form method="post" action="/admin/shop/slides/${sl.id}/delete" data-confirm="Supprimer cette diapositive ?"><button class="link danger" type="submit">Supprimer</button></form>
    </div>
  </section>`) : html`<section class="card"><p class="empty">Aucune diapositive.</p></section>`}`;

// ---------- Pages ----------
export const CORE_PAGES = { faq: 'FAQ (menu + pied de page)', 'terms-and-conditions': 'Pied de page', 'privacy-policy': 'Pied de page', 'cookie-policy': 'Pied de page', 'ai-disclosure': 'Pied de page' };
const pageUrl = (slug) => (slug === 'cookie-policy' ? '/cookie-policy' : `/page/${slug}`);

const pagesView = (pages) => html`
  ${head('pages', 'Boutique', html`<a class="btn primary" href="/admin/shop/pages/new">${icon('plus')}Nouvelle page</a>`)}
  <section class="card flush">
    <table class="tbl big">
      <thead><tr><th>Page</th><th>Adresse</th><th>Où elle apparaît</th><th>Modifiée le</th></tr></thead>
      <tbody>${pages.map((p) => html`<tr data-href="/admin/shop/pages/${p.slug}">
        <td><a href="/admin/shop/pages/${p.slug}"><b>${p.title}</b></a></td>
        <td class="muted">${pageUrl(p.slug)}</td>
        <td>${CORE_PAGES[p.slug] || html`<span class="muted">Lien à ajouter toi-même (bandeau, diaporama…)</span>`}</td>
        <td class="muted">${p.updated_at ? frDate(p.updated_at) : ''}</td></tr>`)}</tbody>
    </table>
  </section>`;

const pageEditView = (p, error) => html`
  <form method="post" action="/admin/shop/pages/${p.slug || 'new'}" class="pform" data-rte-form>
    <header class="ph">
      <div><a class="back" href="/admin/shop/pages">${icon('back')}Pages</a><h1>${p.slug ? p.title : 'Nouvelle page'}</h1></div>
      <div class="ph-actions">
        ${p.slug ? html`<a class="btn" href="${pageUrl(p.slug)}" target="_blank" rel="noopener">${icon('external')}Voir sur le site</a>` : ''}
        <button class="btn primary" type="submit">Enregistrer</button>
      </div>
    </header>
    ${error ? html`<div class="flash err">${error}</div>` : ''}
    <section class="card">
      <label class="fld"><span>Titre</span><input name="title" value="${p.title || ''}" required maxlength="120"></label>
      <div class="fld"><span>Contenu</span>
        <div class="rte">
          <div class="rte-bar" role="toolbar" aria-label="Mise en forme">
            <button type="button" data-cmd="bold" title="Gras"><b>G</b></button>
            <button type="button" data-cmd="italic" title="Italique"><i>I</i></button>
            <button type="button" data-cmd="formatBlock" data-val="h3" title="Petit titre">Titre</button>
            <button type="button" data-cmd="formatBlock" data-val="p" title="Texte normal">Texte</button>
            <button type="button" data-cmd="insertUnorderedList" title="Liste à puces" aria-label="Liste à puces">${icon('list')}</button>
            <button type="button" data-cmd="createLink" title="Lien" aria-label="Lien">${icon('link')}</button>
            <button type="button" data-cmd="removeFormat" title="Enlever la mise en forme" aria-label="Enlever la mise en forme">${icon('clear')}</button>
          </div>
          <div class="rte-body tall" contenteditable="true" data-rte="body_html">${raw(p.body_html || '<p></p>')}</div>
        </div>
        <input type="hidden" name="body_html" value="">
      </div>
    </section>
    ${p.slug && !CORE_PAGES[p.slug] ? html`<button class="link danger" type="submit" form="del-page">Supprimer cette page</button>` : ''}
  </form>
  ${p.slug && !CORE_PAGES[p.slug] ? html`<form id="del-page" method="post" action="/admin/shop/pages/${p.slug}/delete" data-confirm="Supprimer la page « ${p.title} » ?"></form>` : ''}`;

// ---------- Codes promo ----------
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
const SECTIONS = {
  look: ['banner_text', 'banner_link_text', 'quote', 'site_title', 'seo_description'],
  shipping: [],
};

// Paramètres : statut de l'entreprise pour la TVA
export const isVatFree = (s) => s?.vat_mode === 'franchise';
const securityCard = (sec) => html`
  <section class="card">
    <h2>Sécurité</h2>
    <ul class="seclist">
      <li>${icon(sec.strong ? 'check' : 'alert')}<span>${sec.strong
        ? html`<b>Mot de passe solide.</b> Il fait au moins 12 caractères.`
        : html`<b>Mot de passe trop court.</b> Choisis-en un d'au moins 12 caractères (une petite phrase, par exemple), puis remplace le secret <code>ADMIN_PASSWORD</code> dans Cloudflare. Tous les appareils seront déconnectés.`}</span></li>
      <li>${icon(sec.failed >= 20 ? 'alert' : 'shield')}<span>${sec.failed
        ? html`<b>${sec.failed} essai${sec.failed > 1 ? 's' : ''} de connexion raté${sec.failed > 1 ? 's' : ''}</b> ces dernières 24 h, depuis ${sec.ips} adresse${sec.ips > 1 ? 's' : ''}. Après 5 erreurs, une adresse est bloquée 15 minutes.${sec.failed >= 20 ? ' C\'est beaucoup : si ce n\'est pas toi, change ton mot de passe.' : ''}`
        : html`<b>Aucun essai de connexion raté</b> ces dernières 24 h.`}</span></li>
    </ul>
    <form method="post" action="/admin/security/logout-all" data-confirm="Déconnecter tous les appareils ? Tu devras te reconnecter ici aussi.">
      <button class="btn" type="submit">${icon('logout')}Déconnecter tous les appareils</button></form>
    <p class="hint">Utile si tu t'es connectée sur un ordinateur qui n'est pas le tien, ou si tu as perdu ton téléphone.</p>
  </section>`;

const generalView = (s, sec) => html`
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
      <p class="hint">En cas de doute, regarde ton dernier avis de situation ou demande à ton comptable : la franchise s'arrête si ton chiffre d'affaires dépasse le seuil légal.</p>
    </section>
    <section class="card">
      <h2>Adresse d'expédition</h2>
      <p class="hint">D'où partent tes colis. Sert à calculer les prix des transporteurs et à remplir l'expéditeur sur les étiquettes Boxtal.</p>
      <div class="grid2">
        <label class="fld"><span>Prénom</span><input name="ship_from_first" value="${s.ship_from_first || ''}" maxlength="40" autocomplete="given-name"></label>
        <label class="fld"><span>Nom</span><input name="ship_from_last" value="${s.ship_from_last || ''}" maxlength="40" autocomplete="family-name"></label>
      </div>
      <label class="fld"><span>Nom de la boutique sur l'étiquette</span><input name="ship_from_company" value="${s.ship_from_company ?? 'LOCO Clothings'}" maxlength="60"></label>
      <label class="fld"><span>Adresse (numéro et rue)</span><input name="ship_from_street" value="${s.ship_from_street || ''}" maxlength="100" autocomplete="address-line1" placeholder="ex. 12 rue des Lilas"></label>
      <div class="grid2">
        <label class="fld"><span>Code postal</span><input name="ship_from_postal" value="${s.ship_from_postal || ''}" maxlength="10" inputmode="numeric" placeholder="ex. 75011"></label>
        <label class="fld"><span>Ville</span><input name="ship_from_city" value="${s.ship_from_city || ''}" maxlength="60" placeholder="ex. Paris"></label>
      </div>
      <div class="grid2">
        <label class="fld"><span>Téléphone</span><input name="ship_from_phone" value="${s.ship_from_phone || ''}" maxlength="20" type="tel" autocomplete="tel" placeholder="ex. 06 12 34 56 78"></label>
        <label class="fld"><span>E-mail</span><input name="ship_from_email" value="${s.ship_from_email || ''}" maxlength="120" type="email" autocomplete="email"></label>
      </div>
      <div class="fld"><span>Point relais où tu déposes tes colis Mondial Relay</span>
        <input type="hidden" name="ship_dropoff_monr" value="${s.ship_dropoff_monr || ''}" data-dropoff>
        <div class="dropoff" data-dropoff-box></div>
        <p class="hint">Obligatoire pour les étiquettes Mondial Relay : c'est là que tu poses le colis.</p></div>
    </section>
    <section class="card">
      <h2>Délai de retour</h2>
      <p class="hint">Le client a <b>${RETURN_WINDOW_DAYS} jours à partir de la réception</b> pour demander un retour. La réception = la date où tu passes la commande « Livrée » ; sinon, la date d'expédition + ${TRANSIT_DAYS} jours d'acheminement. Une fois le délai passé, le formulaire de retour affiche un encadré qui explique que ce n'est plus possible.</p>
      <label class="check"><input type="checkbox" name="return_ext_on" value="1" ${checked(returnExtension(s).on)}> Prolongation des retours (fêtes de fin d'année)</label>
      <div class="grid2">
        <label class="fld"><span>Pour les commandes passées à partir du</span><input type="date" name="return_ext_from" value="${returnExtension(s).from}"></label>
        <label class="fld"><span>Retour possible jusqu'au</span><input type="date" name="return_ext_until" value="${returnExtension(s).until}"></label>
      </div>
      <p class="hint">Le délai le plus long des deux s'applique. Pense à mettre la page « Holiday Returns » d'accord avec ces dates.</p>
    </section>
    <div class="savebar"><button class="btn primary" type="submit">Enregistrer</button></div>
  </form>
  ${securityCard(sec)}`;

export function shopRoutes(admin, page) {
  const settings = (c) => c.get('settings') || {};

  admin.get('/shop', (c) => page(c, { title: 'Apparence', active: 'look', body: lookView(settings(c)) }));
  admin.get('/shop/general', async (c) => page(c, { title: 'Paramètres', active: 'settings', body: generalView(settings(c), await securityInfo(c)) }));
  admin.post('/security/logout-all', async (c) => {
    await logoutEverywhere(c);
    return c.redirect('/admin/login', 303);
  });
  admin.get('/shop/shipping', async (c) => {
    // Produits en ligne sans poids : utile seulement si des tarifs dépendent du poids (affiché par le navigateur)
    return page(c, { title: 'Livraison', active: 'shipping', body: shippingView(settings(c), { boxtal: boxtalConfigured(c.env) }) });
  });

  // Boxtal : grille de prix (ce que coûte l'envoi) pour un pays de destination — lecture seule, rien n'est acheté
  admin.get('/shop/shipping/grid', async (c) => {
    const q = (k, n) => String(c.req.query(k) || '').slice(0, n);
    const to = q('to', 2).toUpperCase();
    if (!REF_CITIES[to]) return c.json({ ok: false, message: 'Pas de grille Boxtal pour ce pays.' });
    const st = settings(c);
    const fromPc = String(st.ship_from_postal || ''); const fromCity = String(st.ship_from_city || '');
    if (!fromPc || !fromCity) return c.json({ ok: false, message: 'Indique ton adresse d\'expédition dans Paramètres pour voir les prix Boxtal.' });
    const cm = (k, d) => Math.min(150, Math.max(1, parseInt(c.req.query(k), 10) || d));
    try {
      const offers = await quoteGrid(c.env, { fromPc, fromCity, to, box: { l: cm('l', 25), w: cm('w', 18), h: cm('h', 3) } });
      return c.json({ ok: true, dest: REF_CITIES[to][1], weights: GRID_WEIGHTS, offers });
    } catch (e) {
      return c.json({ ok: false, message: `${boxtalReasonFr(e.message)}${e.status ? ` (code ${e.status}${e.code ? `, ${e.code}` : ''})` : e.code ? ` (${e.code})` : ''}` });
    }
  });

  // Points relais Mondial Relay près de l'adresse d'expédition (choix du point de dépôt)
  admin.get('/shop/dropoff-points', async (c) => {
    const pc = String(c.req.query('postal') || '').replace(/[^0-9A-Za-z -]/g, '').slice(0, 10);
    const city = String(c.req.query('city') || '').slice(0, 60);
    if (!pc) return c.json({ ok: false, message: 'Indique le code postal.' });
    try {
      const points = await relayPoints(c.env, { country: 'FR', postalCode: pc, city, op: 'MONR' });
      return c.json({ ok: true, points: points.map((p) => ({ code: p.code, name: p.name, address: `${p.address}, ${p.postalCode} ${p.city}`, distance: p.distance })) });
    } catch (e) { return c.json({ ok: false, message: boxtalReasonFr(e.message) }); }
  });

  // Offres Boxtal vers un pays (colis de 250 g) : sert à savoir quels pays chaque transporteur dessert
  admin.get('/shop/shipping/offers', async (c) => {
    const to = String(c.req.query('to') || '').slice(0, 2).toUpperCase();
    if (!REF_CITIES[to]) return c.json({ ok: false, unknown: true });
    const st = settings(c);
    if (!boxtalConfigured(c.env) || !st.ship_from_postal || !st.ship_from_city) return c.json({ ok: false });
    try {
      const offers = await quote(c.env, { fromPc: st.ship_from_postal, fromCity: st.ship_from_city, to, weightG: 250, box: { l: 25, w: 18, h: 3 } });
      return c.json({ ok: true, offers: offers.map((o) => ({ code: o.code, pickup: o.pickup, ttc: o.ttc })) });
    } catch (e) { return c.json({ ok: false, message: boxtalReasonFr(e.message) }); }
  });

  admin.post('/shop/settings', async (c) => {
    const f = await c.req.parseBody({ all: true });
    const one = (k) => String(arr(f[k])[0] ?? '');
    const section = one('section');
    const out = {};
    if (section === 'look') {
      for (const k of SECTIONS.look) out[k] = one(k).trim().slice(0, 300);
      out.banner_enabled = f.banner_enabled ? '1' : '0';
      out.banner_link = validLink(one('banner_link'));
      out.instagram_url = /^https:\/\//i.test(one('instagram_url').trim()) ? one('instagram_url').trim().slice(0, 300) : '';
      out.tiktok_url = /^https:\/\//i.test(one('tiktok_url').trim()) ? one('tiktok_url').trim().slice(0, 300) : '';
      out.logo_key = validKey(one('logo_key'));
      out.favicon_key = validKey(one('favicon_key'));
    } else if (section === 'general') {
      out.vat_mode = one('vat_mode') === 'franchise' ? 'franchise' : 'vat';
      const day = (k) => (/^\d{4}-\d{2}-\d{2}$/.test(one(k)) ? one(k) : '');
      out.return_ext_on = f.return_ext_on ? '1' : '0';
      if (day('return_ext_from')) out.return_ext_from = day('return_ext_from');
      if (day('return_ext_until')) out.return_ext_until = day('return_ext_until');
      out.ship_from_postal = one('ship_from_postal').replace(/[^0-9A-Za-z -]/g, '').trim().slice(0, 10);
      out.ship_from_city = one('ship_from_city').trim().slice(0, 60);
      for (const [k, n] of [['ship_from_first', 40], ['ship_from_last', 40], ['ship_from_company', 60], ['ship_from_street', 100], ['ship_from_phone', 20], ['ship_from_email', 120]]) out[k] = one(k).replace(/[<>\u0000-\u001f]/g, ' ').trim().slice(0, n);
      try {
        const p = JSON.parse(one('ship_dropoff_monr') || 'null');
        out.ship_dropoff_monr = p && /^[A-Za-z0-9_-]{1,40}$/.test(p.code) ? JSON.stringify({ code: p.code, name: String(p.name || '').slice(0, 80), address: String(p.address || '').slice(0, 160) }) : '';
      } catch { out.ship_dropoff_monr = ''; }
    } else if (section === 'shipping') {
      const back = (msg) => c.redirect('/admin/shop/shipping?err=' + encodeURIComponent(msg), 303);
      let profile;
      try { profile = cleanProfile(JSON.parse(one('shipping_profile') || '{}')); } catch { return back('Réglages illisibles, recharge la page.'); }
      const zones = profile.zones.filter((z) => z.countries.length && z.rates.length);
      out.shipping_profile = JSON.stringify(profile);
      out.shipping_countries = zones.flatMap((z) => z.countries).join(','); // gardé pour les anciennes sauvegardes
    } else return c.redirect('/admin/shop', 303);
    const db = c.env.DB;
    await db.batch(Object.entries(out).map(([k, v]) => db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').bind(k, v)));
    return c.redirect(`${section === 'shipping' ? '/admin/shop/shipping' : section === 'general' ? '/admin/shop/general' : '/admin/shop'}?ok=settings`, 303);
  });

  // Diaporama
  const slidesOf = (db) => db.prepare('SELECT * FROM slides ORDER BY position, id').all().then((r) => r.results);
  admin.get('/shop/slides', async (c) => page(c, { title: 'Diaporama', active: 'slides', body: slidesView(await slidesOf(c.env.DB)) }));
  admin.post('/shop/slides/new', async (c) => {
    const max = await c.env.DB.prepare('SELECT coalesce(max(position), 0) m FROM slides').first();
    await c.env.DB.prepare("INSERT INTO slides (position, title, active) VALUES (?, '', 0)").bind((max?.m || 0) + 1).run();
    return c.redirect('/admin/shop/slides?ok=slide_new', 303);
  });
  admin.post('/shop/slides/:id{[0-9]+}', async (c) => {
    const f = await c.req.parseBody();
    await c.env.DB.prepare('UPDATE slides SET image_key = ?, title = ?, subtitle = ?, button_text = ?, button_link = ?, active = ? WHERE id = ?')
      .bind(validKey(f.image_key) || null, String(f.title || '').trim().slice(0, 120), String(f.subtitle || '').trim().slice(0, 160),
        String(f.button_text || '').trim().slice(0, 40), validLink(f.button_link), f.active ? 1 : 0, Number(c.req.param('id'))).run();
    return c.redirect('/admin/shop/slides?ok=settings', 303);
  });
  admin.post('/shop/slides/:id{[0-9]+}/move', async (c) => {
    const db = c.env.DB;
    const dir = (await c.req.parseBody()).dir === 'up' ? -1 : 1;
    const ids = (await slidesOf(db)).map((x) => x.id);
    const i = ids.indexOf(Number(c.req.param('id')));
    const j = i + dir;
    if (i >= 0 && j >= 0 && j < ids.length) {
      [ids[i], ids[j]] = [ids[j], ids[i]];
      await db.batch(ids.map((id, n) => db.prepare('UPDATE slides SET position = ? WHERE id = ?').bind(n, id)));
    }
    return c.redirect('/admin/shop/slides', 303);
  });
  admin.post('/shop/slides/:id{[0-9]+}/delete', async (c) => {
    await c.env.DB.prepare('DELETE FROM slides WHERE id = ?').bind(Number(c.req.param('id'))).run();
    return c.redirect('/admin/shop/slides?ok=deleted_item', 303);
  });

  // Pages
  admin.get('/shop/pages', async (c) => {
    const { results } = await c.env.DB.prepare('SELECT slug, title, updated_at FROM pages ORDER BY title').all();
    return page(c, { title: 'Pages', active: 'pages', body: pagesView(results) });
  });
  admin.get('/shop/pages/new', (c) => page(c, { title: 'Nouvelle page', active: 'pages', body: pageEditView({}) }));
  admin.get('/shop/pages/:slug{[a-z0-9-]+}', async (c) => {
    const p = await c.env.DB.prepare('SELECT * FROM pages WHERE slug = ?').bind(c.req.param('slug')).first();
    if (!p) return c.redirect('/admin/shop/pages', 303);
    return page(c, { title: p.title, active: 'pages', body: pageEditView(p) });
  });
  admin.post('/shop/pages/:slug{[a-z0-9-]+}', async (c) => {
    const db = c.env.DB;
    const f = await c.req.parseBody();
    const title = String(f.title || '').trim().slice(0, 120);
    const body = sanitizeHtml(f.body_html);
    let slug = c.req.param('slug');
    if (!title) return page(c, { title: 'Page', active: 'pages', status: 400, body: pageEditView({ slug: slug === 'new' ? '' : slug, title, body_html: body }, 'Le titre est obligatoire.') });
    if (slug === 'new') {
      const base = slugify(title);
      slug = base;
      for (let n = 2; ['new', 'cookie-policy'].includes(slug) || await db.prepare('SELECT 1 FROM pages WHERE slug = ?').bind(slug).first(); n++) slug = `${base}-${n}`;
      await db.prepare("INSERT INTO pages (slug, title, body_html, updated_at) VALUES (?, ?, ?, datetime('now'))").bind(slug, title, body).run();
    } else {
      await db.prepare("UPDATE pages SET title = ?, body_html = ?, updated_at = datetime('now') WHERE slug = ?").bind(title, body, slug).run();
    }
    return c.redirect(`/admin/shop/pages/${slug}?ok=page`, 303);
  });
  admin.post('/shop/pages/:slug{[a-z0-9-]+}/delete', async (c) => {
    const slug = c.req.param('slug');
    if (!CORE_PAGES[slug]) await c.env.DB.prepare('DELETE FROM pages WHERE slug = ?').bind(slug).run();
    return c.redirect('/admin/shop/pages?ok=deleted_item', 303);
  });

  // Codes promo
  const promosOf = (db) => db.prepare('SELECT * FROM promo_codes ORDER BY active DESC, id DESC').all().then((r) => r.results);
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

