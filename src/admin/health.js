// Admin : « Santé de la boutique » — tout ce qui doit fonctionner, en coches vertes / orange / rouges,
// + la liste de la vraie mise en ligne (certains points se vérifient tout seuls, les autres se cochent à la main)
import { sellerMissing } from '../invoices.js';
import { html } from 'hono/html';
import { icon } from './views.js';
import { securityInfo } from './auth.js';
import { listBackups } from '../backup.js';
import { isConfigured, keyMode } from '../stripe.js';
import { sendcloudConfigured } from '../sendcloud.js';
import { emailSettings, getTemplate, isEmailConfigured } from '../email.js';
import { getWelcome } from '../welcome.js';
import { shippingProfile } from '../shipping.js';
import { turnstileKey } from '../turnstile.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const names = (rows) => rows.slice(0, 4).map((r) => r.name).join(', ') + (rows.length > 4 ? ` et ${rows.length - 4} autre${rows.length > 5 ? 's' : ''}` : '');

export async function healthData(c) {
  const env = c.env; const db = env.DB;
  const s = c.get('settings') || {};
  const es = emailSettings(s);
  const testOk = s.payment_test_mode === '1';
  const [noPhoto, noWeight, noPack, noDesc, soldOut, mailFail, push, sec, backups] = await Promise.all([
    db.prepare('SELECT p.name FROM products p WHERE p.active = 1 AND NOT EXISTS (SELECT 1 FROM product_images i WHERE i.product_id = p.id) ORDER BY p.name').all(),
    db.prepare('SELECT name FROM products WHERE active = 1 AND coalesce(weight_g, 0) = 0 ORDER BY name').all(),
    db.prepare('SELECT name FROM products WHERE active = 1 AND coalesce(ship_pack_g, 0) = 0 ORDER BY name').all(),
    db.prepare("SELECT name FROM products WHERE active = 1 AND trim(coalesce(description_html, '')) = '' ORDER BY name").all(),
    db.prepare('SELECT p.name FROM products p WHERE p.active = 1 AND NOT EXISTS (SELECT 1 FROM variants v WHERE v.product_id = p.id AND v.stock > 0) ORDER BY p.name').all(),
    db.prepare("SELECT count(*) n FROM email_log WHERE status = 'failed' AND created_at >= datetime('now', '-7 days')").first().catch(() => ({ n: 0 })),
    db.prepare('SELECT count(*) n FROM push_subscriptions').first().catch(() => ({ n: 0 })),
    securityInfo(c),
    listBackups(env).catch(() => null),
  ]);
  const profile = shippingProfile(s);
  const carriers = new Set(profile.zones.flatMap((z) => z.rates.map((r) => `${z.id}|${r.name}`))).size;
  const freeOnly = profile.zones.every((z) => z.rates.every((r) => !r.auto && !r.price_cents));
  const lastBackup = backups?.find((b) => b.key.includes('auto')) || backups?.[0];
  const backupAge = lastBackup ? (Date.now() - new Date(lastBackup.uploaded).getTime()) / 3600e3 : null;

  const item = (state, label, detail = '', href = '') => ({ state, label, detail, href });
  const groups = [
    { title: 'Paiements', items: [
      isConfigured(env) ? item('ok', `Stripe est relié (clé ${keyMode(env) === 'live' ? 'réelle' : 'de test'})`) : item('bad', 'Stripe n\'est pas relié', 'Sans les clés Stripe (Secrets STRIPE_SECRET_KEY et STRIPE_PUBLISHABLE_KEY dans Cloudflare), personne ne peut payer.'),
      env.STRIPE_WEBHOOK_SECRET ? item('ok', 'Webhook Stripe en place') : item('warn', 'Webhook Stripe manquant', 'Sans lui, un paiement terminé après la fermeture de la page n\'est confirmé que quand le client revient sur sa commande (Secret STRIPE_WEBHOOK_SECRET).'),
      keyMode(env) === 'live' && testOk ? item('warn', 'Clé réelle en place mais mode test encore actif', 'Les vrais paiements arrivent, mais les commandes sont marquées « test ». Supprime le mode test (Paramètres, en bas).', '/admin/shop/general')
        : keyMode(env) === 'test' && !testOk ? item('bad', 'Clé de test alors que le mode test est supprimé', 'Les clients ne peuvent pas vraiment payer : mets la clé réelle (sk_live_…) dans Cloudflare.')
          : testOk ? item('info', 'Mode test actif', 'Les paiements passent par la clé de test Stripe : aucun argent réel. Normal tant que la boutique n\'est pas lancée.') : item('ok', 'Paiements réels activés'),
      sellerMissing(s).length ? item('warn', 'Identité du vendeur incomplète', `Elle figure sur tes factures. Manque : ${sellerMissing(s).join(', ')}.`, '/admin/shop/general#seller') : item('ok', 'Identité du vendeur sur les factures'),
    ] },
    { title: 'E-mails', items: [
      isEmailConfigured(env) ? item('ok', 'Brevo est relié') : item('bad', 'Les e-mails ne partent pas', 'La clé Brevo manque dans Cloudflare.', '/admin/notifications/settings'),
      es.sender_email && es.admin_email ? item('ok', 'Adresses d\'envoi et de réception saisies') : item('warn', 'Adresse manquante', 'Saisis l\'adresse d\'expédition et ton adresse de réception des alertes.', '/admin/notifications/settings'),
      ...(() => { // pop-up de bienvenue : son code part par e-mail
        const w = getWelcome(s);
        if (!w.on) return [];
        const keys = w.mode === 'confirm' ? ['welcome_confirm', 'welcome_code'] : ['welcome_code'];
        const off = keys.filter((k) => !getTemplate(s, k).enabled);
        if (w.mode !== 'screen' && (off.length || !isEmailConfigured(env))) return [item('bad', 'La pop-up de bienvenue ne peut pas envoyer les codes', off.length ? 'Un e-mail de la pop-up est désactivé dans Notifications : les visiteurs voient une erreur.' : 'Brevo n\'est pas relié : les visiteurs voient une erreur.', '/admin/notifications')];
        return [item('ok', 'Pop-up de bienvenue : les codes partent par e-mail')];
      })(),
      mailFail?.n ? item('warn', `${plural(mailFail.n, 'e-mail raté', 'e-mails ratés')} ces 7 derniers jours`, 'Regarde l\'historique d\'envoi pour voir pourquoi.', '/admin/notifications/log') : item('ok', 'Aucun e-mail raté cette semaine'),
    ] },
    { title: 'Livraison', items: [
      sendcloudConfigured(env) ? item('ok', 'Sendcloud est relié') : item('bad', 'Sendcloud n\'est pas relié', 'Sans Sendcloud, pas de prix automatiques, de points relais ni d\'étiquettes.'),
      carriers ? item(freeOnly ? 'warn' : 'ok', `${plural(carriers, 'transporteur', 'transporteurs')} en place`, freeOnly ? 'Tous tes transporteurs sont à 0 € : mets tes vrais prix.' : '', '/admin/shop/shipping') : item('bad', 'Aucun transporteur', 'Les clients ne peuvent pas commander.', '/admin/shop/shipping'),
      noWeight.results.length ? item('warn', `${plural(noWeight.results.length, 'produit en ligne', 'produits en ligne')} sans poids`, `${names(noWeight.results)} : impossible d'acheter l'étiquette.`, '/admin/products') : item('ok', 'Tous les produits en ligne ont un poids'),
      noPack.results.length ? item('warn', `${plural(noPack.results.length, 'produit en ligne', 'produits en ligne')} sans poids d'emballage d'expédition`, names(noPack.results), '/admin/products') : item('ok', 'Emballage d\'expédition renseigné partout'),
    ] },
    { title: 'Catalogue', items: [
      noPhoto.results.length ? item('warn', `${plural(noPhoto.results.length, 'produit en ligne', 'produits en ligne')} sans photo`, names(noPhoto.results), '/admin/products') : item('ok', 'Tous les produits en ligne ont une photo'),
      noDesc.results.length ? item('info', `${plural(noDesc.results.length, 'produit', 'produits')} sans description`, names(noDesc.results), '/admin/products') : item('ok', 'Tous les produits ont une description'),
      soldOut.results.length ? item('info', `${plural(soldOut.results.length, 'produit en ligne épuisé', 'produits en ligne épuisés')}`, names(soldOut.results), '/admin/stock') : item('ok', 'Aucun produit en ligne épuisé'),
    ] },
    { title: 'Sécurité et sauvegardes', items: [
      sec.strong ? item('ok', 'Mot de passe assez long') : item('bad', 'Mot de passe trop court', 'Remplace le secret ADMIN_PASSWORD dans Cloudflare par une phrase de 12 caractères ou plus.', '/admin/shop/general'),
      sec.failed > 10 ? item('warn', `${sec.failed} essais de connexion ratés en 24 h`, 'Quelqu\'un essaie peut-être de deviner ton mot de passe. Les essais sont bloqués après 5 erreurs.', '/admin/shop/general') : item('ok', 'Pas d\'essais de connexion suspects'),
      turnstileKey(env) ? item('ok', 'Protection anti-robots active (contact, retours)') : item('warn', 'Protection anti-robots inactive', 'Les formulaires de contact et de retour ne sont pas protégés.'),
      backupAge == null ? item('bad', 'Aucune sauvegarde trouvée', '', '/admin/shop/backups')
        : backupAge > 48 ? item('bad', 'Dernière sauvegarde trop ancienne', `Il y a ${Math.round(backupAge / 24)} jours : la sauvegarde de nuit ne tourne peut-être plus.`, '/admin/shop/backups')
          : item('ok', 'Sauvegarde de nuit à jour', `Dernière il y a ${Math.max(1, Math.round(backupAge))} h.`, '/admin/shop/backups'),
    ] },
    { title: 'Notifications', items: [
      push?.n ? item('ok', `${plural(push.n, 'appareil reçoit', 'appareils reçoivent')} les notifications`, '', '/admin/notifications/devices') : item('info', 'Aucun appareil ne reçoit de notification', 'Active-les sur ton téléphone pour être prévenue à chaque commande.', '/admin/notifications/devices'),
    ] },
  ];
  const all = groups.flatMap((g) => g.items);
  return { groups, bad: all.filter((i) => i.state === 'bad').length, warn: all.filter((i) => i.state === 'warn').length };
}

// Nombre de points à vérifier (pour la cloche), gardé 10 min en mémoire
let cache = { at: 0, n: 0, bad: 0 };
export async function healthIssues(c) {
  if (Date.now() - cache.at < 10 * 60e3) return cache;
  try { const d = await healthData(c); cache = { at: Date.now(), n: d.bad + d.warn, bad: d.bad }; } catch { /* ignoré */ }
  return cache;
}

const STATE = { ok: ['check', 'Bon'], warn: ['alert', 'À vérifier'], bad: ['x', 'À corriger'], info: ['info', 'Pour info'] };
const row = (i) => html`<li class="hl-row hl-${i.state}">
  <span class="hl-ic" title="${STATE[i.state][1]}">${icon(STATE[i.state][0])}</span>
  <div><b>${i.label}</b>${i.detail ? html`<small>${i.detail}</small>` : ''}</div>
  ${i.href ? html`<a class="btn small" href="${i.href}">Voir</a>` : ''}</li>`;

export const healthView = (d) => html`
  <header class="ph"><div><h1>Santé de la boutique</h1><p class="muted">Tout ce qui doit fonctionner, vérifié à l'ouverture de cette page.</p></div></header>
  <section class="card hl-sum ${d.bad ? 'is-bad' : d.warn ? 'is-warn' : 'is-ok'}">
    <span class="hl-sum-ic">${icon(d.bad ? 'x' : d.warn ? 'alert' : 'check')}</span>
    <div><b>${d.bad ? `${plural(d.bad, 'point à corriger', 'points à corriger')}` : d.warn ? `${plural(d.warn, 'point à vérifier', 'points à vérifier')}` : 'Tout va bien'}</b>
      <small>${d.bad && d.warn ? `et ${plural(d.warn, 'point à vérifier', 'points à vérifier')}` : d.bad || d.warn ? 'Le détail est juste en dessous.' : 'Rien à faire pour le moment.'}</small></div>
  </section>
  <div class="hl-grid">
    ${d.groups.map((g) => html`<section class="card"><h2>${g.title}</h2><ul class="hl-list">${g.items.map(row)}</ul></section>`)}
  </div>`;

export function healthRoutes(admin, page) {
  admin.get('/health', async (c) => {
    const d = await healthData(c);
    cache = { at: Date.now(), n: d.bad + d.warn };
    return page(c, { title: 'Santé de la boutique', active: 'pulse', body: healthView(d) });
  });
}

