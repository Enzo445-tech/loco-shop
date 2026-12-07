// Outils de l'admin : cloche (alertes), notifications sur les appareils, recherche partout (Cmd + K), « Annuler » après une action
import { html, raw } from 'hono/html';
import { icon } from './views.js';
import { returnsCount } from './returns.js';
import { healthIssues } from './health.js';
import { customerUrl } from './customers.js';
import { addEvent, STATUS_FR } from '../labels.js';
import { PUSH_KINDS, pushAll, pushPrefs, vapidKeys } from '../push.js';
import { allowed, can } from '../team.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
const eur = (c) => (c / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

// ---------- « Annuler » (quelques secondes après une action) ----------
export const UNDO_MS = 10000; // fenêtre affichée à l'écran
export const MAIL_DELAY_MS = 12000; // les e-mails clients liés partent après ce délai, si rien n'a été annulé
const UNDO_LIMIT_MS = 11500; // côté serveur : un peu de marge, mais toujours avant le départ de l'e-mail

export async function saveUndo(db, kind, data, label) {
  const token = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
  await db.batch([
    db.prepare('DELETE FROM undo_actions WHERE created_at < ?').bind(Date.now() - 3600e3),
    db.prepare('INSERT INTO undo_actions (token, kind, data, label, created_at) VALUES (?, ?, ?, ?, ?)').bind(token, kind, JSON.stringify(data), label, Date.now()),
  ]);
  return token;
}
export async function undoInfo(db, token) {
  if (!/^[a-f0-9]{24}$/.test(token || '')) return null;
  const u = await db.prepare('SELECT token, label, created_at FROM undo_actions WHERE token = ?').bind(token).first();
  if (!u) return null;
  const left = UNDO_LIMIT_MS - 1500 - (Date.now() - u.created_at);
  return left > 1000 ? { token: u.token, label: u.label, left: Math.min(left, UNDO_MS) } : null;
}

async function runUndo(db, u) {
  const d = JSON.parse(u.data);
  if (u.kind === 'status') {
    let n = 0;
    for (const o of d.orders) {
      const r = await db.prepare(`UPDATE orders SET status = ?, updated_at = datetime('now')${o.to === 'delivered' ? ', delivered_at = ?' : ''} WHERE id = ? AND status = ?`)
        .bind(o.from, ...(o.to === 'delivered' ? [o.delivered_at ?? null] : []), o.id, o.to).run();
      if (r.meta.changes) { n += 1; await addEvent(db, o.id, 'status', `Annulé : retour à « ${STATUS_FR[o.from]} »`); }
    }
    return n;
  }
  if (u.kind === 'ship') {
    let n = 0;
    for (const o of d.orders) {
      const r = await db.prepare(`UPDATE orders SET status = ?, shipped_at = NULL, carrier = ?, tracking_number = ?, tracking_url = ?, updated_at = datetime('now')
        WHERE id = ? AND status = 'shipped'`).bind(o.from, o.carrier ?? '', o.tracking_number ?? '', o.tracking_url ?? '', o.id).run();
      if (r.meta.changes) { n += 1; await addEvent(db, o.id, 'status', `Expédition annulée : retour à « ${STATUS_FR[o.from]} » (e-mail non envoyé)`); }
    }
    return n;
  }
  if (u.kind === 'message') {
    const m = d.message;
    const cols = Object.keys(m);
    await db.batch([
      db.prepare(`INSERT OR IGNORE INTO messages (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`).bind(...cols.map((k) => m[k])),
      ...d.replies.map((r) => { const rc = Object.keys(r); return db.prepare(`INSERT OR IGNORE INTO message_replies (${rc.join(',')}) VALUES (${rc.map(() => '?').join(',')})`).bind(...rc.map((k) => r[k])); }),
    ]);
    return 1;
  }
  return 0;
}

// Suppression d'un message, annulable (copie gardée quelques secondes)
export async function deleteMessageUndoable(db, id) {
  const m = await db.prepare('SELECT * FROM messages WHERE id = ?').bind(id).first();
  if (!m) return null;
  const { results: replies } = await db.prepare('SELECT * FROM message_replies WHERE message_id = ?').bind(id).all();
  const token = await saveUndo(db, 'message', { message: m, replies }, `Message de ${m.name || m.email} supprimé.`);
  await db.batch([db.prepare('DELETE FROM message_replies WHERE message_id = ?').bind(id), db.prepare('DELETE FROM messages WHERE id = ?').bind(id)]);
  return token;
}

// ---------- Cloche : ce qui demande ton attention ----------
async function alertsData(c) {
  const db = c.env.DB;
  const s = c.get('settings') || {};
  const testOk = s.payment_test_mode === '1';
  const real = `source != 'demo' ${testOk ? '' : 'AND test_mode = 0'}`;
  const threshold = parseInt(s.low_stock_threshold || '3', 10) || 0;
  const [todo, late, unread, returns, low, stuck, last, health] = await Promise.all([
    db.prepare(`SELECT count(*) n FROM orders WHERE status IN ('paid','preparing') AND ${real}`).first(),
    db.prepare(`SELECT count(*) n FROM orders WHERE status IN ('paid','preparing') AND ${real} AND coalesce(paid_at, created_at) < datetime('now', '-2 days')`).first(),
    db.prepare('SELECT count(*) n FROM messages WHERE read = 0').first(),
    returnsCount(db),
    db.prepare('SELECT count(*) n FROM variants v JOIN products p ON p.id = v.product_id WHERE p.active = 1 AND v.stock <= ?').bind(threshold).first(),
    db.prepare("SELECT count(*) n FROM orders WHERE label_id = 'pending' AND updated_at < datetime('now', '-3 minutes')").first(),
    db.prepare("SELECT id, number, total_cents, first_name, last_name FROM orders WHERE paid_at IS NOT NULL AND source = 'web' ORDER BY id DESC LIMIT 1").first(),
    healthIssues(c),
  ]);
  const me = c.get('me');
  // urgent = sécurité ou problème : la pastille reste tant que ce n'est pas réglé (les autres s'effacent une fois la cloche ouverte)
  const items = [];
  const devices = me?.isAdmin ? (await db.prepare("SELECT id, label, place, pair_code FROM staff_devices WHERE status = 'pending' AND created_at > datetime('now', '-15 minutes') ORDER BY id DESC LIMIT 3").all()).results : [];
  for (const d of devices) items.push({ key: `device-${d.id}`, n: 1, urgent: true, icon: 'desktop', level: 'warn', url: '/admin/team/devices', text: `${d.label} demande l'accès (code ${d.pair_code.slice(0, 2)} ${d.pair_code.slice(2)})` });
  if (todo?.n) items.push({ key: 'orders', n: todo.n, icon: 'orders', level: late?.n ? 'warn' : '', url: '/admin/orders', text: `${plural(todo.n, 'colis à préparer', 'colis à préparer')}${late?.n ? `, dont ${late.n} en retard` : ''}` });
  if (unread?.n) items.push({ key: 'messages', n: unread.n, icon: 'messages', url: '/admin/messages', text: plural(unread.n, 'message non lu', 'messages non lus') });
  if (returns?.n) items.push({ key: 'returns', n: returns.n, icon: 'returns', url: '/admin/returns', text: plural(returns.n, 'demande de retour à traiter', 'demandes de retour à traiter') });
  if (low?.n) items.push({ key: 'stock', n: low.n, icon: 'products', url: '/admin/stock', text: `${plural(low.n, 'article', 'articles')} en stock bas` });
  if (stuck?.n) items.push({ key: 'labels', n: stuck.n, urgent: true, icon: 'label', level: 'bad', url: '/admin/postmark', text: plural(stuck.n, 'étiquette bloquée', 'étiquettes bloquées') });
  if (health?.n) items.push({ key: 'health', n: health.n, urgent: health.bad > 0, icon: 'pulse', level: health.bad ? 'bad' : 'warn', url: '/admin/health', text: `Santé de la boutique : ${plural(health.n, 'point', 'points')} ${health.bad ? 'à corriger' : 'à vérifier'}` });
  const keep = { orders: can(me, 'orders'), messages: can(me, 'messages'), returns: can(me, 'returns'), products: can(me, 'products'), label: can(me, 'postmark', 2), pulse: Boolean(me?.isAdmin), desktop: true };
  const shown = items.filter((it) => keep[it.icon]);
  return {
    count: shown.length, items: shown, devices: devices.map((d) => ({ id: d.id, label: d.label, place: d.place, code: d.pair_code })),
    last: last && can(me, 'orders') ? { id: last.id, number: last.number, total: eur(last.total_cents), name: `${last.first_name} ${last.last_name}`.trim() } : null,
  };
}

// ---------- Recherche partout (Cmd + K) ----------
const PLACES = [
  ['Accueil', '/admin', 'home', 'tableau de bord'],
  ['Commandes', '/admin/orders', 'orders', 'ventes'],
  ['Créer une commande', '/admin/orders/new', 'plus', 'commande manuelle'],
  ['Commandes non payées', '/admin/orders?tab=pending', 'orders', 'abandon panier'],
  ['Produits', '/admin/products', 'products', 'catalogue'],
  ['Nouveau produit', '/admin/products/new', 'plus', 'ajouter produit'],
  ['Stock rapide', '/admin/stock', 'products', 'stock inventaire seuil stock bas'],
  ['Clients', '/admin/customers', 'customers', 'acheteurs'],
  ['Statistiques', '/admin/stats', 'chart', 'visites ventes globe'],
  ['Mes Wrapped', '/admin/wrapped/all', 'star', 'wrapped bilan annee année recap'],
  ['Offres', '/admin/offers', 'promos', 'remise cadeau livraison offerte'],
  ['Codes promo', '/admin/shop/promos', 'promos', 'réduction code'],
  ['Retours', '/admin/returns', 'returns', 'remboursement échange'],
  ['Messages', '/admin/messages', 'messages', 'contact'],
  ['Notifications (e-mails)', '/admin/notifications', 'notifications', 'email modèles brevo'],
  ['Notifications sur tes appareils', '/admin/notifications/devices', 'notifications', 'téléphone iphone son cloche push'],
  ['Historique des e-mails', '/admin/notifications/log', 'mail', 'envoi'],
  ['Postmark', '/admin/postmark', 'tablet', 'ipad préparation colis'],
  ['Codes-barres', '/admin/postmark/barcodes', 'tablet', 'ean étiquettes'],
  ['Atelier', '/admin/atelier', 'atelier', 'story stories instagram canva visuel image'],
  ['Modifier le site', '/admin/editor', 'look', 'éditeur apparence couleurs polices bandeau menu pied de page accueil'],
  ['Paramètres', '/admin/shop/general', 'settings', 'tva franchise délai de retour fêtes'],
  ['Sécurité', '/admin/shop/general#security', 'shield', 'mot de passe déconnecter appareils'],
  ['Domaine', '/admin/domain', 'globe', 'nom de domaine dns'],
  ['Livraison', '/admin/shop/shipping', 'shipping', 'transporteurs mondial relay colissimo sendcloud tarifs'],
  ['Sauvegardes', '/admin/shop/backups', 'backups', 'backup'],
  ['Santé de la boutique', '/admin/health', 'pulse', 'vérification'],
  ['Équipe', '/admin/team', 'team', 'employés profils rôles personnes'],
  ['Appareils autorisés', '/admin/team/devices', 'desktop', 'appareil iPad téléphone ordinateur accès'],
  ['Historique de l\'équipe', '/admin/team/log', 'history', 'qui a fait quoi journal'],
  ['Mon profil et mon code', '/admin/team/me', 'user', 'code pin profil'],
];
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

async function search(c, q) {
  const db = c.env.DB;
  q = String(q || '').trim().slice(0, 40); // la base refuse les recherches de plus de 50 caractères
  const like = `%${q.replace(/[%_]/g, '')}%`;
  const digits = q.replace(/^#|^n°\s*/i, '');
  const groups = [];
  const [orders, customers, products, messages] = await Promise.all([
    db.prepare(`SELECT id, number, status, first_name, last_name, email, total_cents, source FROM orders
      WHERE status != 'pending' AND (number LIKE ? OR number = ? OR email LIKE ? OR (first_name || ' ' || last_name) LIKE ? OR tracking_number LIKE ?)
      ORDER BY id DESC LIMIT 6`).bind(like, `#${digits}`, like, like, like).all(),
    db.prepare(`SELECT lower(trim(email)) email, max(first_name || ' ' || last_name) name, count(*) n FROM orders
      WHERE status != 'pending' AND email != '' AND (email LIKE ? OR (first_name || ' ' || last_name) LIKE ? OR phone LIKE ? OR city LIKE ?)
      GROUP BY lower(trim(email)) ORDER BY max(id) DESC LIMIT 4`).bind(like, like, like, like).all(),
    db.prepare(`SELECT DISTINCT p.id, p.name, p.active FROM products p LEFT JOIN variants v ON v.product_id = p.id
      WHERE p.name LIKE ? OR v.sku LIKE ? OR v.barcode = ? ORDER BY p.active DESC, p.name LIMIT 5`).bind(like, like, q).all(),
    db.prepare(`SELECT id, name, email, subject FROM messages WHERE name LIKE ? OR email LIKE ? OR subject LIKE ? ORDER BY id DESC LIMIT 3`).bind(like, like, like).all(),
  ]);
  const me = c.get('me');
  if (!can(me, 'orders')) orders.results = [];
  if (!can(me, 'customers')) customers.results = [];
  if (!can(me, 'products')) products.results = [];
  if (!can(me, 'messages')) messages.results = [];
  if (orders.results.length) groups.push({ title: 'Commandes', items: orders.results.map((o) => ({ icon: 'orders', label: `${o.number} · ${o.first_name} ${o.last_name}`, sub: `${STATUS_FR[o.status] || o.status} · ${eur(o.total_cents)}${o.source === 'demo' ? ' · démo' : ''}`, url: `/admin/orders/${o.id}` })) });
  if (customers.results.length) groups.push({ title: 'Clients', items: customers.results.map((r) => ({ icon: 'user', label: r.name, sub: `${r.email} · ${plural(r.n, 'commande', 'commandes')}`, url: customerUrl(r.email) })) });
  if (products.results.length) groups.push({ title: 'Produits', items: products.results.map((p) => ({ icon: 'products', label: p.name, sub: p.active ? 'En ligne' : 'Masqué', url: `/admin/products/${p.id}` })) });
  if (messages.results.length) groups.push({ title: 'Messages', items: messages.results.map((m) => ({ icon: 'messages', label: m.name || m.email, sub: m.subject || '(sans sujet)', url: `/admin/messages/${m.id}` })) });
  const nq = norm(q);
  const places = PLACES.filter(([label, url, , kw]) => norm(`${label} ${kw}`).includes(nq) && allowed(me, 'GET', url.split(/[?#]/)[0])).slice(0, 5);
  if (places.length) groups.push({ title: 'Pages de l\'admin', items: places.map(([label, url, ic]) => ({ icon: ic, label, sub: '', url })) });
  return groups;
}

// ---------- Notifications sur tes appareils ----------
const deviceName = (ua) => {
  const u = String(ua || '');
  if (/iPhone/.test(u)) return 'iPhone';
  if (/iPad/.test(u) || (/Macintosh/.test(u) && /Mobile/.test(u))) return 'iPad';
  if (/Android/.test(u)) return 'Téléphone Android';
  const br = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Navigateur';
  return `${/Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC' : 'Ordinateur'} (${br})`;
};
const ago = (s) => {
  if (!s) return 'jamais';
  const h = (Date.now() - new Date(String(s).replace(' ', 'T') + 'Z').getTime()) / 3600e3;
  return h < 1 ? 'il y a moins d\'une heure' : h < 48 ? `il y a ${Math.round(h)} h` : `il y a ${Math.round(h / 24)} jours`;
};

export const devicesView = ({ tabs, header, devices, prefs, pub }) => html`
  ${header}${tabs}
  <div class="cols wide">
    <div>
      <section class="card" data-push data-key="${pub}">
        <h2>Cet appareil</h2>
        <p class="hint">Reçois une notification à chaque commande, même quand l'admin est fermée.</p>
        <div class="push-state" data-push-state><p class="muted">Vérification…</p></div>
        <details class="push-help"><summary>Sur iPhone ou iPad</summary>
          <ol>
            <li>Ouvre l'admin dans <b>Safari</b>, touche <b>Partager</b> puis <b>Sur l'écran d'accueil</b> (si l'icône « LOCO Admin » n'y est pas déjà).</li>
            <li>Ouvre l'admin <b>depuis cette icône</b>, puis reviens sur cette page et touche « Activer les notifications ».</li>
            <li>Accepte la demande d'autorisation. Le son est celui des notifications de ton iPhone (Réglages → Notifications → LOCO Admin).</li>
          </ol></details>
      </section>
      <section class="card">
        <h2>Appareils qui reçoivent les notifications <span class="muted">(${devices.length})</span></h2>
        ${devices.length ? html`<ul class="dev-list">${devices.map((d) => html`<li>
          <span class="dev-ic">${icon(/iPhone|Android|iPad/.test(d.label) ? 'mobile' : 'desktop')}</span>
          <div><b>${d.label || 'Appareil'}</b><small>Ajouté ${ago(d.created_at)} · dernière notification reçue ${ago(d.last_ok_at)}</small></div>
          <form method="post" action="/admin/push/remove" data-confirm="Ne plus envoyer de notifications à cet appareil ?"><input type="hidden" name="id" value="${d.id}"><button class="btn small" type="submit">Retirer</button></form></li>`)}</ul>
          <form method="post" action="/admin/push/test" class="push-test"><button class="btn" type="submit">${icon('notifications')}Envoyer une notification de test</button></form>`
          : html`<p class="empty">Aucun appareil pour le moment.</p>`}
      </section>
    </div>
    <div>
      <section class="card">
        <h2>Quand te prévenir</h2>
        <form method="post" action="/admin/push/prefs">
          ${Object.entries(PUSH_KINDS).map(([k, label]) => html`<label class="check"><input type="checkbox" name="${k}" ${prefs[k] ? raw('checked') : ''}><span>${label}</span></label>`)}
          <div class="row-end"><button class="btn primary" type="submit">Enregistrer</button></div>
        </form>
      </section>
      <section class="card">
        <h2>Son de caisse</h2>
        <p class="hint">Quand l'admin est ouverte (ordinateur ou téléphone), un petit son de caisse retentit à chaque nouvelle commande. Réglage propre à cet appareil.</p>
        <label class="check"><input type="checkbox" data-sound-toggle><span>Jouer le son à chaque commande</span></label>
        <button class="btn" type="button" data-sound-test>${icon('notifications')}Écouter le son</button>
      </section>
    </div>
  </div>`;

export function toolsRoutes(admin, page, { tabs, header }) {
  // Cloche
  admin.get('/alerts', async (c) => c.json(await alertsData(c)));

  // Recherche
  admin.get('/search', async (c) => {
    const q = String(c.req.query('q') || '').trim().slice(0, 80);
    if (q.length < 2) return c.json({ groups: [] });
    return c.json({ groups: await search(c, q) });
  });

  // Annuler
  admin.post('/undo/:token{[a-f0-9]{24}}', async (c) => {
    const db = c.env.DB;
    const u = await db.prepare('SELECT * FROM undo_actions WHERE token = ?').bind(c.req.param('token')).first();
    let back = '/admin';
    try { const p = new URL(c.req.header('referer') || '').pathname; if (/^\/admin(\/[\w\/-]*)?$/.test(p)) back = p; } catch { /* Referer absent ou cassé */ }
    if (!u || Date.now() - u.created_at > UNDO_LIMIT_MS) return c.redirect(`${back}?err=${encodeURIComponent('Trop tard pour annuler : l\'action est déjà faite (et l\'e-mail au client est peut-être parti).')}`, 303);
    await db.prepare('DELETE FROM undo_actions WHERE token = ?').bind(u.token).run();
    const n = await runUndo(db, u);
    const where = u.kind === 'message' ? '/admin/messages' : back;
    return c.redirect(`${where}?okt=${encodeURIComponent(n ? 'Action annulée.' : 'Rien à annuler : la commande a changé entre-temps.')}`, 303);
  });

  // Notifications sur les appareils
  admin.get('/notifications/devices', async (c) => {
    const s = c.get('settings') || {};
    const { results } = await c.env.DB.prepare('SELECT id, label, created_at, last_ok_at FROM push_subscriptions ORDER BY id').all();
    const { pub } = await vapidKeys(c.env.DB);
    return page(c, { title: 'Notifications', active: 'notifications', body: devicesView({ tabs: tabs('devices'), header, devices: results, prefs: pushPrefs(s), pub }) });
  });
  admin.post('/push/subscribe', async (c) => {
    const b = await c.req.json().catch(() => ({}));
    const endpoint = String(b.endpoint || '').trim();
    // Safari peut envoyer les clés en base64 classique (+ / =) : on les remet en base64url
    const norm = (v) => String(v || '').trim().replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const p256dh = norm(b.keys?.p256dh); const auth = norm(b.keys?.auth);
    let host = '';
    try { host = new URL(endpoint).hostname; } catch { /* invalide */ }
    // Seulement les services de notification d'Apple, Google, Mozilla et Microsoft (la boutique n'envoie rien ailleurs)
    const PUSH_HOSTS = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|android\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
    if (!/^https:\/\/\S{10,2000}$/.test(endpoint) || !PUSH_HOSTS.test(host)) return c.json({ ok: false, error: 'adresse de l\'appareil invalide' }, 400);
    if (!/^[\w-]{40,200}$/.test(p256dh) || !/^[\w-]{10,60}$/.test(auth)) return c.json({ ok: false, error: 'clés de l\'appareil invalides' }, 400);
    const known = await c.env.DB.prepare('SELECT id FROM push_subscriptions WHERE endpoint = ?').bind(endpoint).first();
    await c.env.DB.prepare(`INSERT INTO push_subscriptions (endpoint, p256dh, auth, label) VALUES (?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, label = excluded.label`).bind(endpoint, p256dh, auth, deviceName(c.req.header('user-agent'))).run();
    return c.json({ ok: true, created: !known });
  });
  admin.post('/push/unsubscribe', async (c) => {
    const b = await c.req.json().catch(() => ({}));
    await c.env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').bind(String(b.endpoint || '')).run();
    return c.json({ ok: true });
  });
  admin.post('/push/remove', async (c) => {
    await c.env.DB.prepare('DELETE FROM push_subscriptions WHERE id = ?').bind(Number((await c.req.parseBody()).id) || 0).run();
    return c.redirect('/admin/notifications/devices?ok=settings', 303);
  });
  admin.post('/push/test', async (c) => {
    const r = await pushAll(c.env, null, { title: 'LOCO Admin', body: 'Les notifications fonctionnent. Tu seras prévenue à chaque commande.', url: '/admin', tag: 'test', sound: 'cash' });
    const msg = r.sent ? `Notification envoyée à ${plural(r.sent, 'appareil', 'appareils')}.`
      : !r.devices ? 'Aucun appareil enregistré. Active d\'abord les notifications sur ton téléphone.'
        : r.gone ? 'Ton appareil n\'accepte plus les notifications (il a été retiré). Réactive-les sur ton téléphone.'
          : `L'envoi a été refusé${r.error ? ` (${r.error})` : ''}.`;
    return c.redirect(`/admin/notifications/devices?${r.sent ? 'okt' : 'err'}=${encodeURIComponent(msg)}`, 303);
  });
  admin.post('/push/prefs', async (c) => {
    const f = await c.req.parseBody();
    const prefs = Object.fromEntries(Object.keys(PUSH_KINDS).map((k) => [k, Boolean(f[k])]));
    await c.env.DB.prepare("INSERT OR REPLACE INTO settings (key, value) VALUES ('push_prefs', ?)").bind(JSON.stringify(prefs)).run();
    return c.redirect('/admin/notifications/devices?ok=settings', 303);
  });
}
