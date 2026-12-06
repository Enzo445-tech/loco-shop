// Rapport du lundi : e-mail à la propriétaire avec sa semaine (lundi → dimanche, heure de Paris).
// Envoyé par la tâche de nuit du lundi (src/index.js, scheduled) ; modèle « admin_weekly » modifiable dans Notifications.
import { getSettings } from './db.js';
import { notify } from './email.js';
import { parisOffset } from './admin/sanitize.js';
import { speedData } from './admin/speed.js';

const SOLD = "status IN ('paid','preparing','shipped','delivered','refunded')";
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
const eur = (c) => `${((c || 0) / 100).toFixed(2).replace('.', ',')} €`;
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const frDay = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]}`; };
const parisDay = (ms) => new Date(ms + parisOffset(new Date(ms)) * 60000).toISOString().slice(0, 10);
const diff = (a, b) => (b ? `${a >= b ? '+' : '−'}${Math.abs(Math.round(((a - b) / b) * 100))} %` : '');

// Semaine terminée la plus récente (lundi → dimanche)
export function lastWeek(now = Date.now()) {
  const today = parisDay(now);
  const wd = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lundi
  const monday = new Date(`${today}T12:00:00Z`); monday.setUTCDate(monday.getUTCDate() - wd - 7);
  const day = (n) => { const d = new Date(monday); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  return { from: day(0), to: day(6), prevFrom: day(-7), prevTo: day(-1) };
}

export async function weeklyVars(db, s) {
  const w = lastWeek();
  const mod = `${parisOffset() >= 0 ? '+' : ''}${parisOffset()} minutes`;
  const real = `source != 'demo' ${s.payment_test_mode === '1' ? '' : 'AND test_mode = 0'}`;
  const threshold = parseInt(s.low_stock_threshold || '3', 10) || 0;
  const sales = (a, b) => db.prepare(`SELECT count(*) n, coalesce(sum(total_cents - coalesce(refunded_cents, 0)), 0) s FROM orders
    WHERE ${SOLD} AND ${real} AND date(paid_at, ?) BETWEEN ? AND ?`).bind(mod, a, b).first();
  const [cur, prev, top, low, visits, shipped, todo, unread, returns, speed] = await Promise.all([
    sales(w.from, w.to), sales(w.prevFrom, w.prevTo),
    db.prepare(`SELECT i.name, sum(i.quantity) qty, sum(i.quantity * i.unit_price_cents) cents FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE o.${SOLD} AND o.${real.replace(/AND test_mode/, 'AND o.test_mode')} AND i.is_gift = 0 AND date(o.paid_at, ?) BETWEEN ? AND ? GROUP BY i.name ORDER BY qty DESC LIMIT 5`).bind(mod, w.from, w.to).all(),
    db.prepare(`SELECT p.name, trim(coalesce(v.size, '') || ' ' || coalesce(v.color, '')) label, v.stock FROM variants v JOIN products p ON p.id = v.product_id
      WHERE p.active = 1 AND v.stock <= ? ORDER BY v.stock, p.name LIMIT 8`).bind(threshold).all(),
    db.prepare('SELECT count(DISTINCT day || visitor) n FROM stats_hits WHERE day BETWEEN ? AND ?').bind(w.from, w.to).first().catch(() => ({ n: 0 })),
    db.prepare(`SELECT count(*) n FROM orders WHERE ${real} AND date(shipped_at, ?) BETWEEN ? AND ?`).bind(mod, w.from, w.to).first(),
    db.prepare(`SELECT count(*) n FROM orders WHERE status IN ('paid','preparing') AND ${real}`).first(),
    db.prepare('SELECT count(*) n FROM messages WHERE read = 0').first(),
    db.prepare("SELECT count(*) n FROM return_requests WHERE status = 'new'").first(),
    speedData(db, s),
  ]);
  const basket = cur.n ? Math.round(cur.s / cur.n) : 0;
  const kpi = (label, value, sub = '') => `<td style="padding:12px;border:1px solid #eee;border-radius:6px;vertical-align:top;width:33%"><div style="font-size:12px;color:#777">${esc(label)}</div><div style="font-size:20px;font-weight:700;color:#111;margin:2px 0">${esc(value)}</div><div style="font-size:12px;color:#777">${esc(sub)}</div></td>`;
  const h = (t) => `<h3 style="font-size:14px;margin:22px 0 6px;color:#111">${esc(t)}</h3>`;
  const list = (rows) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows.map(([a, b]) => `<tr><td style="padding:7px 0;border-bottom:1px solid #eee;font-size:14px;color:#111">${a}</td><td style="padding:7px 0;border-bottom:1px solid #eee;font-size:14px;color:#111;text-align:right;white-space:nowrap">${b}</td></tr>`).join('')}</table>`;
  const todoRows = [
    todo?.n ? [`Colis à préparer`, String(todo.n)] : null,
    unread?.n ? ['Messages non lus', String(unread.n)] : null,
    returns?.n ? ['Demandes de retour à traiter', String(returns.n)] : null,
  ].filter(Boolean);
  const html = [
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="6" style="border-collapse:separate;margin:6px -6px 0"><tr>
      ${kpi('Ventes', eur(cur.s), prev.s || cur.s ? `${diff(cur.s, prev.s) || 'nouveau'} vs semaine d'avant` : '')}
      ${kpi('Commandes', String(cur.n), `panier moyen ${eur(basket)}`)}
      ${kpi('Visiteurs', String(visits?.n || 0), `${shipped?.n || 0} colis expédiés`)}
    </tr></table>`,
    speed.score != null ? `<p style="font-size:14px;color:#111;margin:14px 0 0">Note de rapidité d'envoi : <strong>${speed.score} / 100</strong> (30 derniers jours)${speed.prep != null ? ` · préparation d'un colis : <strong>${Math.max(1, Math.round(speed.prep))} min</strong>` : ''}.</p>` : '',
    top.results.length ? h('Les plus vendus') + list(top.results.map((r) => [esc(r.name), `${r.qty} vendu${r.qty > 1 ? 's' : ''} · ${eur(r.cents)}`])) : '',
    low.results.length ? h(`Stock à surveiller (seuil : ${threshold})`) + list(low.results.map((r) => [`${esc(r.name)}${r.label ? ` <span style="color:#777">${esc(r.label)}</span>` : ''}`, r.stock <= 0 ? '<strong style="color:#b00020">épuisé</strong>' : `reste ${r.stock}`])) : '',
    todoRows.length ? h('Ce qui t\'attend') + list(todoRows.map(([a, b]) => [esc(a), `<strong>${b}</strong>`])) : '',
  ].join('');
  const text = [
    `Ventes : ${eur(cur.s)} (${cur.n} commandes)`, `Visiteurs : ${visits?.n || 0}`,
    speed.score != null ? `Note de rapidité : ${speed.score}/100` : '',
    ...top.results.map((r) => `- ${r.name} : ${r.qty}`),
  ].filter(Boolean).join('\n');
  return {
    week_range: `du lundi ${frDay(w.from)} au dimanche ${frDay(w.to)}`, week_sales: eur(cur.s), week_orders: String(cur.n),
    shop_name: s.site_title || 'LOCO Clothings', items_html: html, items_text: text,
  };
}

export async function sendWeekly(env) {
  const s = await getSettings(env.DB);
  await notify(env, 'admin_weekly', await weeklyVars(env.DB, s), { settings: s });
}

// La tâche de nuit tourne tous les jours : le rapport part seulement le lundi (heure de Paris)
export const isParisMonday = (now = Date.now()) => new Date(`${parisDay(now)}T12:00:00Z`).getUTCDay() === 1;
