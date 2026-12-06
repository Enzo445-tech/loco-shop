// Admin : menu « Cartes cadeaux » — liste, fiche d'une carte, création à la main, réglages de la vente sur le site
import { html, raw } from 'hono/html';
import { icon } from './views.js';
import { isTestMode } from '../stripe.js';
import {
  AMOUNTS, cardCode, cardEvent, cleanDay, createManualCard, dayText, GiftError, giftSettings, parisDate, refundPurchase, resendGift, tierOf,
} from '../giftcards.js';
import { giftCard } from '../views/gift.js';

const eur = (c) => `${((c || 0) / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
const dt = (d) => (d ? new Date(String(d).replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : '—');
const day = (d) => (d ? new Date(String(d).replace(' ', 'T') + 'Z').toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Paris' }) : '—');
const nowSql = () => new Date().toISOString().slice(0, 19).replace('T', ' ');
const toCents = (v) => { const s = String(v ?? '').replace(/\s|€/g, '').replace(',', '.'); const n = Math.round(parseFloat(s) * 100); return Number.isFinite(n) ? n : NaN; };
const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TIER_FR = { outline: 'contour', solid: 'blanc plein', black: 'noir sur noir' };
const KIND_FR = { purchase: 'Achat', create: 'Création', use: 'Utilisée', release: 'Rendue', refund: 'Remboursement', adjust: 'Solde modifié', disable: 'Désactivée', enable: 'Réactivée', sent: 'Envoi', edit: 'Modification' };

export const cardState = (k) => {
  if (k.status === 'pending') return html`<span class="badge b-grey">Pas payée</span>`;
  if (k.status === 'disabled') return html`<span class="badge b-grey">Désactivée</span>`;
  if (k.expires_at && k.expires_at <= nowSql()) return html`<span class="badge b-grey">Expirée</span>`;
  if (k.balance_cents <= 0) return html`<span class="badge b-grey">Utilisée</span>`;
  if (!k.sent_at && k.send_at) return html`<span class="badge b-yellow">Envoi le ${day(k.send_at)}</span>`;
  if (k.balance_cents < k.amount_cents) return html`<span class="badge b-blue">Entamée</span>`;
  return html`<span class="badge b-green">Active</span>`;
};
const sendInfo = (k) => (k.send_status === 'none' ? 'Pas d\'envoi (remise à la main)'
  : k.sent_at && k.send_status === 'sent' ? `Envoyée le ${dt(k.sent_at)}${k.revealed_at ? `, ouverte le ${dt(k.revealed_at)}` : ', pas encore ouverte'}`
  : k.send_status && !['sent', 'disabled'].includes(k.send_status) ? `Pas encore partie (${k.send_status === 'not_configured' ? 'Brevo non relié' : 'erreur d\'envoi'}, ${k.send_tries} essai${k.send_tries > 1 ? 's' : ''})`
  : k.send_at ? `Prévue le ${dt(k.send_at)}` : '—');

const listView = ({ cards, k, g, q, f, test, cats = [] }) => html`
  <header class="ph"><div><h1>Cartes cadeaux</h1><p class="muted">Vendues sur le site ou créées par toi.</p></div>
    <div class="ph-actions"><a class="btn" href="/gift-card?_preview=1" target="_blank" rel="noopener">${icon('external')}Voir la page</a><a class="btn primary" href="/admin/gift-cards/new">${icon('plus')}Créer une carte</a></div></header>
  <section class="kpis pm-k4">
    <div class="kpi"><span>Vendues sur le site</span><b>${eur(k.sold)}</b><small class="muted">${k.sold_n} carte${k.sold_n > 1 ? 's' : ''}</small></div>
    <div class="kpi"><span>Dépensé avec</span><b>${eur(k.used)}</b></div>
    <div class="kpi"><span>Reste à dépenser</span><b>${eur(k.left)}</b><small class="muted">${k.left_n} carte${k.left_n > 1 ? 's' : ''} en cours</small></div>
    <div class="kpi"><span>Envois prévus</span><b>${k.scheduled}</b></div>
  </section>
  <section class="card">
    <h2>Vente sur le site</h2>
    <form method="post" action="/admin/gift-cards/settings" class="gcs-form">
      <label class="switch-row"><input type="checkbox" name="on" value="1" data-submit-on-change ${g.on ? raw('checked') : ''}><span><b>Proposer les cartes cadeaux sur le site</b><small>S'applique dès le clic. Décoché : la carte cadeau disparaît entièrement du site (boutique, menu, accueil, recherche, page /gift-card). Les cartes déjà vendues restent utilisables au paiement.</small></span></label>
      <label class="fld gcs-months"><span>Durée de validité</span><select name="months">${[6, 12, 24, 36].map((m) => html`<option value="${m}" ${m === g.months ? raw('selected') : ''}>${m} mois</option>`)}</select></label>
      <div class="gcs-where">
        <p class="gcs-wt">Où elle apparaît, comme un article</p>
        <label class="check"><input type="checkbox" name="in_all" value="1" ${g.in_all ? raw('checked') : ''}><span>Dans la boutique (« Explore Products », en dernier)</span></label>
        <label class="check"><input type="checkbox" name="in_menu" value="1" ${g.in_menu ? raw('checked') : ''}><span>Dans le menu déroulant « Shop » (« GIFT CARD », sous les catégories)</span></label>
        ${cats.length ? html`<p class="gcs-wt sub">Aussi dans ces catégories</p>
        <div class="gcs-cats">${cats.map((ct) => html`<label class="check"><input type="checkbox" name="cat" value="${ct.slug}" ${g.cats.includes(ct.slug) ? raw('checked') : ''}><span>${ct.name}</span></label>`)}</div>` : ''}
        <p class="hint">Sur l'accueil : dans l'éditeur, ouvre une section « Produits » et coche « Ajouter la carte cadeau à la fin ». Tu peux aussi ajouter le lien « Carte cadeau » n'importe où dans tes menus.</p>
      </div>
      <button class="btn primary" type="submit">Enregistrer</button>
    </form>
  </section>
  <section class="card">
    <form class="search gc-filter" method="get" action="/admin/gift-cards">
      <input type="search" name="q" value="${q}" placeholder="Rechercher un nom, un e-mail ou les 4 derniers signes du code" aria-label="Rechercher" maxlength="40">
      <select name="f" aria-label="Filtrer" onchange="this.form.submit()">${[['', 'Toutes'], ['active', 'Avec du solde'], ['scheduled', 'Envoi à venir'], ['used', 'Utilisées ou expirées'], ['disabled', 'Désactivées']].map(([v, l]) => html`<option value="${v}" ${v === f ? raw('selected') : ''}>${l}</option>`)}</select>
    </form>
    ${cards.length ? html`<div class="tbl-wrap"><table class="tbl">
      <thead><tr><th>Carte</th><th>Pour</th><th class="m-hide">De</th><th class="r">Solde</th><th class="m-hide">Envoi</th><th class="m-hide">État</th></tr></thead>
      <tbody>${cards.map((c) => html`<tr data-href="/admin/gift-cards/${c.id}">
        <td><a href="/admin/gift-cards/${c.id}"><b>${eur(c.amount_cents)}</b></a><br><small class="muted">•••• ${c.last4 || '----'}${c.test ? ' · essai' : ''}${c.source === 'manual' ? ' · créée par toi' : ''}</small><span class="m-only"><br>${cardState(c)}</span></td>
        <td>${c.to_name || '—'}<br><small class="muted">${c.to_email || ''}</small></td>
        <td class="m-hide">${c.buyer_name}<br><small class="muted">${c.buyer_email || ''}</small></td>
        <td class="r">${eur(c.balance_cents)}</td>
        <td class="m-hide small muted">${sendInfo(c)}</td>
        <td class="m-hide">${cardState(c)}</td>
      </tr>`)}</tbody></table></div>`
      : html`<p class="empty">${q || f ? 'Aucune carte ne correspond.' : 'Aucune carte pour l\'instant.'}</p>`}
    ${test ? html`<p class="hint">Mode test : les cartes achetées maintenant sont des cartes d'essai, supprimées avec « Supprimer le mode test ».</p>` : ''}
  </section>
  <p class="hint">Sécurité : les codes ne sont jamais enregistrés en clair (seulement une empreinte, et une copie chiffrée pour la page du cadeau). Seuls les 4 derniers signes sont affichés ici. Au-delà de 10 mauvais codes en une heure, une même connexion est bloquée.</p>`;

const detailView = ({ card, events, code, orders }) => {
  const editable = card.status === 'active' && !card.sent_at && card.send_status !== 'none';
  return html`
  <header class="ph"><div><a class="back" href="/admin/gift-cards">${icon('back')}Cartes cadeaux</a><h1>Carte de ${eur(card.amount_cents)} ${cardState(card)}</h1>
    <p class="muted">•••• ${card.last4 || '----'} · design ${TIER_FR[tierOf(card.amount_cents)]}${card.test ? ' · carte d\'essai' : ''}</p></div></header>
  <div class="cols wide">
    <div>
      <section class="card">
        <h2>Solde</h2>
        <p class="gc-bal"><b>${eur(card.balance_cents)}</b> sur ${eur(card.amount_cents)}</p>
        <dl class="dl">
          <dt>Valable jusqu'au</dt><dd>${day(card.expires_at)}</dd>
          <dt>${card.source === 'manual' ? 'Créée' : 'Payée'} le</dt><dd>${dt(card.paid_at || card.created_at)}</dd>
          ${card.refunded_cents ? html`<dt>Achat remboursé</dt><dd>${eur(card.refunded_cents)}</dd>` : ''}
          ${card.note ? html`<dt>Note</dt><dd>${card.note}</dd>` : ''}
        </dl>
        ${card.status !== 'pending' ? html`<details class="gc-adjust"><summary>Modifier le solde</summary>
          <form method="post" action="/admin/gift-cards/${card.id}/balance" class="inline-form">
            <label class="fld"><span>Nouveau solde (€)</span><input name="balance" inputmode="decimal" required value="${(card.balance_cents / 100).toFixed(2).replace('.', ',')}"></label>
            <label class="fld"><span>Raison</span><input name="note" maxlength="120" placeholder="ex. geste commercial"></label>
            <button class="btn" type="submit">Enregistrer</button></form></details>` : ''}
      </section>
      <section class="card">
        <h2>Historique</h2>
        ${events.length ? html`<ul class="hist">${events.map((e) => html`<li><b>${KIND_FR[e.kind] || e.kind}</b>${e.amount_cents ? html` <span class="${e.amount_cents < 0 ? 'neg' : 'pos'}">${e.amount_cents > 0 ? '+' : '−'}${eur(Math.abs(e.amount_cents))}</span>` : ''}
          ${e.order_id ? html` · <a href="/admin/orders/${e.order_id}">commande</a>` : ''}<br><small class="muted">${dt(e.created_at)}${e.detail ? ` · ${e.detail}` : ''}${e.balance_after != null ? ` · solde ${eur(e.balance_after)}` : ''}</small></li>`)}</ul>`
          : html`<p class="muted">Rien pour l'instant.</p>`}
        ${orders.length ? html`<p class="hint">Commandes payées avec cette carte : ${orders.map((o, i) => html`${i ? ', ' : ''}<a href="/admin/orders/${o.id}">${o.number}</a> (${eur(o.gift_cents)})`)}</p>` : ''}
      </section>
    </div>
    <div>
      <section class="card gc-adm-vis">${giftCard({ cents: card.amount_cents, last4: card.last4, until: card.expires_at?.slice(0, 10) || '' })}
        ${code ? html`<details class="gc-code"><summary>Afficher le code</summary><code>${code}</code><p class="hint">À ne donner qu'à la personne qui reçoit la carte.</p></details>` : ''}
        ${card.status !== 'pending' ? html`<p><a class="btn" href="/gift/${card.reveal_token}" target="_blank" rel="noopener">${icon('external')}Page du cadeau</a></p>
          <p class="hint">C'est la page que reçoit le destinataire (avec le code et « Save as PDF »). Pour une carte remise à la main : ouvre-la et imprime-la.</p>` : ''}
      </section>
      <section class="card">
        <h2>Destinataire et envoi</h2>
        <dl class="dl"><dt>De</dt><dd>${card.buyer_name}${card.buyer_email ? html`<br><small class="muted">${card.buyer_email}</small>` : ''}</dd>
          <dt>Pour</dt><dd>${card.to_name || '—'}${card.to_email ? html`<br><small class="muted">${card.to_email}</small>` : ''}</dd>
          ${card.message ? html`<dt>Message</dt><dd class="pre">${card.message}</dd>` : ''}
          <dt>Envoi</dt><dd>${sendInfo(card)}</dd></dl>
        ${editable ? html`<details><summary>Modifier le destinataire ou la date</summary>
          <form method="post" action="/admin/gift-cards/${card.id}/edit" class="inline-form">
            <label class="fld"><span>Prénom</span><input name="to_name" maxlength="60" required value="${card.to_name}"></label>
            <label class="fld"><span>E-mail</span><input name="to_email" type="email" maxlength="200" required value="${card.to_email}"></label>
            <label class="fld"><span>Date d'envoi</span><input name="send_on" type="date" min="${parisDate()}" value="${card.send_on || parisDate()}"></label>
            <button class="btn" type="submit">Enregistrer</button></form></details>` : ''}
        ${card.status === 'active' && card.to_email ? html`<form method="post" action="/admin/gift-cards/${card.id}/resend" data-confirm="Envoyer maintenant l'e-mail du cadeau à ${card.to_email} ?"><button class="btn" type="submit">${icon('send')}${card.sent_at ? 'Renvoyer l\'e-mail maintenant' : 'Envoyer maintenant'}</button></form>` : ''}
      </section>
      ${card.status !== 'pending' ? html`<section class="card">
        <h2>Actions</h2>
        <form method="post" action="/admin/gift-cards/${card.id}/toggle" data-confirm="${card.status === 'active' ? 'Désactiver cette carte ? Elle ne marchera plus au paiement (tu pourras la réactiver).' : 'Réactiver cette carte ?'}">
          <button class="btn" type="submit">${card.status === 'active' ? 'Désactiver la carte' : 'Réactiver la carte'}</button></form>
        ${card.source === 'web' && !card.refunded_cents && card.status === 'active' && card.balance_cents === card.amount_cents ? html`
          <form method="post" action="/admin/gift-cards/${card.id}/refund" data-confirm="Rembourser ${eur(card.amount_cents)} à ${card.buyer_name} avec Stripe ? La carte sera désactivée.">
            <button class="btn danger" type="submit">Rembourser l'achat</button></form>
          <p class="hint">Possible tant que la carte n'a pas servi. L'argent retourne sur la carte bancaire de l'acheteur.</p>` : ''}
      </section>` : ''}
    </div>
  </div>`;
};

const newView = ({ error, v, test }) => html`
  <header class="ph"><div><a class="back" href="/admin/gift-cards">${icon('back')}Cartes cadeaux</a><h1>Créer une carte cadeau</h1>
    <p class="muted">Pour un concours, un geste commercial, une collaboration… Rien n'est payé : la carte est offerte par toi.</p></div></header>
  ${error ? html`<div class="flash err">${icon('alert')}<span>${error}</span></div>` : ''}
  <form method="post" action="/admin/gift-cards/new" class="settings" data-gc-new>
    <div class="cols wide"><div>
      <section class="card">
        <h2>Montant</h2>
        <div class="gc-amounts">${AMOUNTS.map((a) => html`<label class="chip-radio"><input type="radio" name="preset" value="${a / 100}" ${Number(v.amount) === a / 100 ? raw('checked') : ''}><span>${a / 100} €</span></label>`)}</div>
        <label class="fld"><span>Montant (€)</span><input name="amount" inputmode="decimal" required value="${v.amount || ''}" placeholder="ex. 50" data-gc-amount></label>
        <p class="hint">De 1 € à 1 000 €. Le design suit le montant : moins de 50 € en contour, de 50 à 99 € en blanc plein, 100 € et plus en noir sur noir.</p>
        <label class="fld"><span>Note (pour toi)</span><input name="note" maxlength="120" value="${v.note || ''}" placeholder="ex. Concours Instagram de décembre"></label>
        ${test ? html`<label class="switch-row"><input type="checkbox" name="test" value="1" ${v.test !== '0' ? raw('checked') : ''}><span><b>Carte d'essai</b><small>Supprimée avec « Supprimer le mode test ». Décoche pour une vraie carte.</small></span></label>` : ''}
      </section>
    </div><div>
      <section class="card">
        <h2>Destinataire</h2>
        <label class="fld"><span>Prénom</span><input name="to_name" maxlength="60" value="${v.to_name || ''}"></label>
        <label class="switch-row"><input type="checkbox" name="send" value="1" ${v.send ? raw('checked') : ''} data-gc-send><span><b>Envoyer la carte par e-mail</b><small>Sinon, tu la remets toi-même : ouvre sa « Page du cadeau » et imprime-la.</small></span></label>
        <div data-gc-sendbox>
          <label class="fld"><span>E-mail</span><input name="to_email" type="email" maxlength="200" value="${v.to_email || ''}"></label>
          <label class="fld"><span>Date d'envoi</span><input name="send_on" type="date" min="${parisDate()}" value="${v.send_on || parisDate()}"></label>
        </div>
        <label class="fld"><span>Message (anglais, facultatif)</span><textarea name="message" rows="3" maxlength="300">${v.message || ''}</textarea></label>
      </section>
      <button class="btn primary" type="submit">${icon('gift')}Créer la carte</button>
    </div></div>
  </form>`;

export function giftCardRoutes(admin, page) {
  const back = (c, id, msg, err = false) => c.redirect(`/admin/gift-cards/${id}?${err ? 'err' : 'okt'}=${encodeURIComponent(msg)}`, 303);

  admin.get('/gift-cards', async (c) => {
    const db = c.env.DB;
    const s = c.get('settings') || {};
    const test = isTestMode(s);
    const q = String(c.req.query('q') || '').trim().toLowerCase().slice(0, 40);
    const f = ['active', 'scheduled', 'used', 'disabled'].includes(c.req.query('f')) ? c.req.query('f') : '';
    const where = ["status != 'pending'"];
    const args = [];
    if (!test) where.push('test = 0');
    if (q) { const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`; where.push("(lower(to_name) LIKE ?1 ESCAPE '\\' OR lower(to_email) LIKE ?1 ESCAPE '\\' OR lower(buyer_name) LIKE ?1 ESCAPE '\\' OR lower(buyer_email) LIKE ?1 ESCAPE '\\' OR lower(last4) = ?2)"); args.push(like, q.replace(/[^a-z0-9]/g, '').slice(-4)); }
    if (f === 'active') where.push("status = 'active' AND balance_cents > 0 AND expires_at > datetime('now')");
    if (f === 'scheduled') where.push("status = 'active' AND sent_at IS NULL AND send_at IS NOT NULL");
    if (f === 'used') where.push("status = 'active' AND (balance_cents <= 0 OR expires_at <= datetime('now'))");
    if (f === 'disabled') where.push("status = 'disabled'");
    const { results: cards } = await db.prepare(`SELECT * FROM gift_cards WHERE ${where.join(' AND ')} ORDER BY id DESC LIMIT 300`).bind(...args).all();
    const t = test ? '' : ' AND test = 0';
    const k = await db.prepare(`SELECT
        coalesce(sum(CASE WHEN source = 'web' THEN amount_cents - refunded_cents END), 0) sold, count(CASE WHEN source = 'web' THEN 1 END) sold_n,
        coalesce(sum(CASE WHEN status = 'active' AND expires_at > datetime('now') THEN balance_cents END), 0) "left",
        count(CASE WHEN status = 'active' AND expires_at > datetime('now') AND balance_cents > 0 THEN 1 END) left_n,
        count(CASE WHEN status = 'active' AND sent_at IS NULL AND send_at IS NOT NULL THEN 1 END) scheduled
      FROM gift_cards WHERE status != 'pending'${t}`).first();
    k.used = (await db.prepare(`SELECT coalesce(-sum(e.amount_cents), 0) n FROM gift_card_events e JOIN gift_cards g ON g.id = e.card_id
      WHERE (e.kind IN ('use', 'release') OR (e.kind = 'refund' AND e.order_id IS NOT NULL))${t.replace('test', 'g.test')}`).first()).n;
    return page(c, { title: 'Cartes cadeaux', active: 'gift', body: listView({ cards, k, g: giftSettings(s), q, f, test, cats: (await c.env.DB.prepare('SELECT slug, name FROM categories ORDER BY position, name').all()).results }) });
  });

  admin.post('/gift-cards/settings', async (c) => {
    const f = await c.req.parseBody({ all: true });
    const known = (await c.env.DB.prepare('SELECT slug FROM categories').all()).results.map((r) => r.slug);
    const cats = [].concat(f.cat || []).filter((x) => known.includes(x)).slice(0, 50);
    const set = (k, v) => c.env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(k, v);
    const months = [6, 12, 24, 36].includes(Number(f.months)) ? String(Number(f.months)) : '12';
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO settings (key, value) VALUES ('gift_cards_on', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(f.on ? '1' : '0'),
      c.env.DB.prepare("INSERT INTO settings (key, value) VALUES ('gift_validity_months', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(months),
      set('gift_in_all', f.in_all ? '1' : '0'), set('gift_in_menu', f.in_menu ? '1' : '0'), set('gift_in_categories', JSON.stringify(cats)),
    ]);
    return c.redirect(`/admin/gift-cards?okt=${encodeURIComponent(f.on ? 'Enregistré : les cartes cadeaux sont en vente sur le site.' : 'Enregistré : la page des cartes cadeaux est masquée.')}`, 303);
  });

  const newPage = (c, v = {}, error = '') => page(c, { title: 'Créer une carte cadeau', active: 'gift', body: newView({ error, v, test: isTestMode(c.get('settings') || {}) }) });
  admin.get('/gift-cards/new', (c) => newPage(c, { amount: '50', send: false }));
  admin.post('/gift-cards/new', async (c) => {
    const v = await c.req.parseBody();
    const amount = toCents(v.amount);
    const send = Boolean(v.send);
    const fields = { to_name: clean(v.to_name, 60), to_email: clean(v.to_email, 200).toLowerCase(), message: String(v.message || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f<>]/g, ' ').trim().slice(0, 300), note: clean(v.note, 120) };
    if (!Number.isFinite(amount) || amount < 100 || amount > 100000) return newPage(c, v, 'Montant invalide (de 1 € à 1 000 €).');
    const send_on = send ? cleanDay(v.send_on || parisDate()) : null;
    if (send && (!fields.to_name || !EMAIL.test(fields.to_email))) return newPage(c, v, 'Pour envoyer la carte, indique le prénom et l\'e-mail du destinataire.');
    if (send && !send_on) return newPage(c, v, 'Date d\'envoi invalide (dans les 12 prochains mois).');
    const test = isTestMode(c.get('settings') || {}) && Boolean(v.test);
    const id = await createManualCard(c.env, { amount, ...fields, send_on, test, send });
    return back(c, id, send ? 'Carte créée. Elle partira par e-mail à la date choisie.' : 'Carte créée. Ouvre sa « Page du cadeau » pour l\'imprimer ou la partager.');
  });

  const load = (c) => c.env.DB.prepare("SELECT * FROM gift_cards WHERE id = ? AND status != 'pending'").bind(Number(c.req.param('id')) || 0).first();

  admin.get('/gift-cards/:id{[0-9]+}', async (c) => {
    const card = await load(c);
    if (!card) return c.notFound();
    const db = c.env.DB;
    const [{ results: events }, { results: orders }] = await db.batch([
      db.prepare('SELECT * FROM gift_card_events WHERE card_id = ? ORDER BY id DESC').bind(card.id),
      db.prepare("SELECT id, number, gift_cents FROM orders WHERE gift_card_id = ? AND paid_at IS NOT NULL ORDER BY id").bind(card.id),
    ]);
    return page(c, { title: `Carte cadeau ${eur(card.amount_cents)}`, active: 'gift', body: detailView({ card, events, orders, code: await cardCode(db, card) }) });
  });

  admin.post('/gift-cards/:id{[0-9]+}/toggle', async (c) => {
    const card = await load(c);
    if (!card) return c.notFound();
    const to = card.status === 'active' ? 'disabled' : 'active';
    await c.env.DB.prepare("UPDATE gift_cards SET status = ?, updated_at = datetime('now') WHERE id = ?").bind(to, card.id).run();
    await cardEvent(c.env.DB, card.id, to === 'active' ? 'enable' : 'disable', { balance: card.balance_cents });
    return back(c, card.id, to === 'active' ? 'Carte réactivée.' : 'Carte désactivée : elle ne marche plus au paiement.');
  });

  admin.post('/gift-cards/:id{[0-9]+}/balance', async (c) => {
    const card = await load(c);
    if (!card) return c.notFound();
    const f = await c.req.parseBody();
    const to = toCents(f.balance);
    if (!Number.isFinite(to) || to < 0 || to > 100000) return back(c, card.id, 'Solde invalide.', true);
    // Mise à jour seulement si le solde n'a pas bougé entre-temps (paiement en cours)
    const res = await c.env.DB.prepare("UPDATE gift_cards SET balance_cents = ?, updated_at = datetime('now') WHERE id = ? AND balance_cents = ?").bind(to, card.id, card.balance_cents).run();
    if (res.meta.changes !== 1) return back(c, card.id, 'Le solde vient de changer (paiement en cours ?). Recharge la page et recommence.', true);
    await cardEvent(c.env.DB, card.id, 'adjust', { amount: to - card.balance_cents, balance: to, detail: clean(f.note, 120) });
    return back(c, card.id, 'Solde modifié.');
  });

  admin.post('/gift-cards/:id{[0-9]+}/edit', async (c) => {
    const card = await load(c);
    if (!card) return c.notFound();
    if (card.sent_at) return back(c, card.id, 'La carte est déjà partie : utilise « Renvoyer l\'e-mail ».', true);
    const f = await c.req.parseBody();
    const toName = clean(f.to_name, 60); const toEmail = clean(f.to_email, 200).toLowerCase();
    const sendOn = cleanDay(f.send_on || parisDate());
    if (!toName || !EMAIL.test(toEmail) || !sendOn) return back(c, card.id, 'Prénom, e-mail ou date invalide.', true);
    const { sendMoment } = await import('../giftcards.js');
    await c.env.DB.prepare("UPDATE gift_cards SET to_name = ?, to_email = ?, send_on = ?, send_at = ?, send_tries = 0, send_status = '', updated_at = datetime('now') WHERE id = ? AND sent_at IS NULL")
      .bind(toName, toEmail, sendOn, sendMoment(sendOn), card.id).run();
    await cardEvent(c.env.DB, card.id, 'edit', { detail: `Pour ${toName} (${toEmail}), envoi le ${dayText(sendOn, true)}` });
    return back(c, card.id, 'Enregistré.');
  });

  admin.post('/gift-cards/:id{[0-9]+}/resend', async (c) => {
    const card = await load(c);
    if (!card || card.status !== 'active' || !card.to_email) return c.notFound();
    await c.env.DB.prepare("UPDATE gift_cards SET send_status = '' WHERE id = ? AND send_status = 'none'").bind(card.id).run();
    await resendGift(c.env, card.id);
    const after = await load(c);
    return after.send_status === 'sent' ? back(c, card.id, `E-mail envoyé à ${card.to_email}.`)
      : back(c, card.id, 'L\'e-mail n\'est pas parti (voir Notifications, Historique). Nouvel essai automatique dans une minute.', true);
  });

  admin.post('/gift-cards/:id{[0-9]+}/refund', async (c) => {
    const card = await load(c);
    if (!card) return c.notFound();
    try { await refundPurchase(c.env, card); } catch (e) {
      if (e instanceof GiftError) return back(c, card.id, e.message, true);
      throw e;
    }
    return back(c, card.id, 'Achat remboursé avec Stripe, carte désactivée.');
  });
}
