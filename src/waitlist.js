// Liste d'attente des drops : sous un compte à rebours, le visiteur laisse son e-mail ; à l'heure de la sortie,
// la tâche de chaque minute lui envoie l'e-mail « drop_live » (« shop_reopened » pour la réouverture), une seule fois.
// Trois sortes de drops :
//   p:<id>   un produit programmé (mise en ligne / ouverture des ventes) ;
//   s:<id>   une section « Compte à rebours » de l'accueil (sa date) ;
//   reopen   la réouverture programmée de la boutique fermée.
import { getSettings } from './db.js';
import { getHomeSections } from './theme.js';
import { getClosed, isClosed, parisToDate, reopenAt } from './special.js';
import { notify, siteUrl } from './email.js';

const PER_RUN = 40; // e-mails par minute au plus (limite d'appels sortants d'un Worker gratuit)
export const EMAIL_RE = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,190}\.[a-z]{2,24}$/i;
const utc = (v) => (v ? new Date(String(v).replace(' ', 'T') + 'Z') : null);
const later = (...d) => d.filter(Boolean).sort((a, b) => b - a)[0] || null;

// Ce qu'est un drop : nom, date d'ouverture, lien, photo
export async function resolveDrop(db, key, s) {
  let m;
  if ((m = /^p:(\d{1,9})$/.exec(key))) {
    const p = await db.prepare(`SELECT id, name, slug, price_cents, publish_at, sales_at, active,
        (SELECT image_key FROM product_images i WHERE i.product_id = products.id ORDER BY i.position, i.id LIMIT 1) image_key
      FROM products WHERE id = ?`).bind(Number(m[1])).first();
    if (!p) return null;
    return { key, kind: 'product', name: p.name, at: later(utc(p.publish_at), utc(p.sales_at)), path: `/product/${p.slug}`, active: Boolean(p.active),
      image_key: p.image_key, price_cents: p.price_cents, productId: p.id };
  }
  if ((m = /^s:([\w-]{1,40})$/.exec(key))) {
    const sec = getHomeSections(s).find((x) => x.id === m[1] && x.type === 'countdown');
    if (!sec) return null;
    return { key, kind: 'section', name: sec.title || 'New drop', at: parisToDate(sec.at), path: sec.button_link || '/products', active: !sec.hidden };
  }
  if (key === 'reopen') {
    // Rouverte (date passée, ou rouverte à la main avant la date) : c'est l'heure d'envoyer
    const at = reopenAt(getClosed(s));
    const open = !isClosed(s);
    const now = new Date();
    return { key, kind: 'reopen', name: s.site_title || 'LOCO Clothings', at: open ? (at && at <= now ? at : now) : at, path: '/', active: true };
  }
  return null;
}

// Inscription (formulaire public) : seulement tant que le drop n'est pas sorti
export async function subscribe(env, { key, email }) {
  const db = env.DB;
  const s = await getSettings(db);
  email = String(email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  const drop = await resolveDrop(db, String(key || '').slice(0, 50), s);
  if (!drop || !drop.at || !drop.active) return { ok: false, error: 'This drop is not available.' };
  if (drop.at <= new Date()) return { ok: false, error: 'It is already available: refresh the page.', live: true };
  await db.prepare('INSERT OR IGNORE INTO waitlist (drop_key, email) VALUES (?, ?)').bind(drop.key, email).run();
  return { ok: true };
}

// Tâche de chaque minute : les drops sortis reçoivent leur e-mail
export async function processWaitlist(env) {
  const db = env.DB;
  const { results: keys } = await db.prepare('SELECT DISTINCT drop_key FROM waitlist WHERE notified_at IS NULL LIMIT 50').all();
  if (!keys.length) return 0;
  const s = await getSettings(db);
  const base = siteUrl(s);
  let left = PER_RUN;
  for (const { drop_key: key } of keys) {
    if (left <= 0) break;
    const drop = await resolveDrop(db, key, s);
    if (!drop || !drop.at || !drop.active || drop.at > new Date()) continue;
    // Réserve les lignes avant d'envoyer : deux tâches en même temps n'envoient jamais deux fois
    const { results: rows } = await db.prepare(`UPDATE waitlist SET notified_at = datetime('now'), status = 'sending'
      WHERE id IN (SELECT id FROM waitlist WHERE drop_key = ? AND notified_at IS NULL ORDER BY id LIMIT ?) RETURNING id, email`).bind(key, left).all();
    left -= rows.length;
    const vars = dropVars(s, drop, base);
    for (const r of rows) {
      const st = await notify(env, drop.kind === 'reopen' ? 'shop_reopened' : 'drop_live', vars, { to: r.email, settings: s });
      await db.prepare('UPDATE waitlist SET status = ? WHERE id = ?').bind(st || 'sent', r.id).run();
    }
  }
  return PER_RUN - left;
}

export function dropVars(s, drop, base = siteUrl(s)) {
  const img = drop.image_key ? `${base}/media/${String(drop.image_key).split('/').map(encodeURIComponent).join('/')}` : '';
  const url = /^https?:/i.test(drop.path) ? drop.path : `${base}${drop.path}`;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  return {
    shop_name: s.site_title || 'LOCO Clothings', shop_url: base, drop_name: drop.name,
    items_html: img ? `<div style="margin:6px 0 18px"><a href="${esc(url)}"><img src="${esc(img)}" alt="${esc(drop.name)}" width="504" style="display:block;width:100%;max-width:504px;height:auto;border:0;background:#f3f3f3"></a></div>` : '',
    items_text: '', _drop_url: url,
  };
}

// Résumé pour l'admin : un bloc par drop (inscrits, envoyés, erreurs)
export async function waitlistSummary(db, s) {
  const { results } = await db.prepare(`SELECT drop_key, count(*) n, sum(notified_at IS NOT NULL) done, sum(status = 'sent') sent,
      sum(status IN ('failed', 'not_configured')) failed, max(created_at) last FROM waitlist GROUP BY drop_key ORDER BY max(id) DESC`).all();
  const out = [];
  for (const r of results) out.push({ ...r, drop: await resolveDrop(db, r.drop_key, s) });
  return out;
}

// Clés des drops proposés sur le site (pour vérifier côté serveur qu'un formulaire affiché est légitime)
export const dropKey = { product: (id) => `p:${id}`, section: (id) => `s:${id}`, reopen: 'reopen' };
