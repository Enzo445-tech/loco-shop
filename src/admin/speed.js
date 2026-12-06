// Accueil de l'admin : « À faire aujourd'hui » + note de rapidité d'envoi (sur 100) + temps de préparation (Postmark)
import { html } from 'hono/html';
import { icon } from './views.js';

const utc = (s) => (s ? new Date(String(s).replace(' ', 'T') + (String(s).endsWith('Z') ? '' : 'Z')) : null);
const H = 3600e3;
const plural = (n, one, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

// Les dimanches (heure de Paris) ne comptent pas dans les délais : on ne peut pas expédier ce jour-là
const parisWeekday = (d) => new Date(d.toLocaleString('en-US', { timeZone: 'Europe/Paris' })).getDay();
function workHours(from, to) {
  if (!from || !to || to <= from) return 0;
  let ms = 0;
  // pas d'une heure : assez précis pour une note, et jamais plus de quelques centaines de tours
  for (let t = from.getTime(); t < to.getTime(); t += H) {
    const step = Math.min(H, to.getTime() - t);
    if (parisWeekday(new Date(t)) !== 0) ms += step;
  }
  return ms / H;
}

// Points d'une commande selon son délai (heures ouvrées)
const points = (h) => (h <= 24 ? 100 : h <= 48 ? 80 : h <= 72 ? 50 : h <= 120 ? 20 : 0);
const LEVELS = [[85, 'Excellent', 'green'], [70, 'Bien', 'green'], [50, 'Moyen', 'orange'], [0, 'À améliorer', 'red']];
const level = (n) => LEVELS.find(([min]) => n >= min);

function fmtHours(h) {
  if (h == null) return '—';
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} min`;
  if (h < 48) return `${Math.round(h)} h`;
  return `${(h / 24).toFixed(1).replace('.', ',')} jours`;
}
const median = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export async function speedData(db, s) {
  const testOk = s.payment_test_mode === '1';
  const where = `source != 'demo' ${testOk ? '' : 'AND test_mode = 0'}`;
  const [orders, waiting, demo, prep] = await Promise.all([
    // Commandes payées depuis 60 jours, expédiées ou encore à expédier
    db.prepare(`SELECT paid_at, created_at, shipped_at, status FROM orders WHERE ${where}
      AND coalesce(paid_at, created_at) >= datetime('now', '-60 days')
      AND (shipped_at IS NOT NULL OR status IN ('paid','preparing'))`).all(),
    db.prepare(`SELECT paid_at, created_at FROM orders WHERE ${where} AND status IN ('paid','preparing')`).all(),
    db.prepare("SELECT count(*) n FROM orders WHERE source = 'demo' AND status IN ('paid','preparing')").first(),
    // Début de préparation (passage en « En préparation ») → « Expédiée », sur 30 jours
    db.prepare(`SELECT o.shipped_at, min(e.created_at) started FROM orders o JOIN order_events e ON e.order_id = o.id
      WHERE ${where.replace(/(source|test_mode)/g, 'o.$1')} AND o.shipped_at >= datetime('now', '-30 days')
      AND e.type = 'status' AND e.detail LIKE '%→ En préparation%' GROUP BY o.id`).all(),
  ]);
  const now = new Date();
  const cut = now.getTime() - 30 * 864e5;
  const cur = []; const prev = [];
  for (const o of orders.results) {
    const paid = utc(o.paid_at || o.created_at);
    if (!paid) continue;
    let h;
    if (o.shipped_at) {
      const sh = utc(o.shipped_at);
      if (sh < paid) continue; // date incohérente (commande saisie après coup)
      h = workHours(paid, sh);
    }
    else {
      h = workHours(paid, now);
      if (h <= 24) continue; // encore dans les temps : pas encore jugée
    }
    (paid.getTime() >= cut ? cur : prev).push({ h, sent: !!o.shipped_at });
  }
  const score = (a) => (a.length ? Math.round(a.reduce((t, x) => t + points(x.h), 0) / a.length) : null);
  const prepMin = prep.results
    .map((r) => (utc(r.shipped_at) - utc(r.started)) / 60000)
    .filter((m) => m > 0 && m <= 180); // au-delà de 3 h : préparation laissée en pause, pas comptée
  const waits = waiting.results.map((o) => workHours(utc(o.paid_at || o.created_at), now));
  return {
    score: score(cur), prevScore: score(prev), n: cur.length,
    in24: cur.filter((x) => x.sent && x.h <= 24).length, in48: cur.filter((x) => x.sent && x.h <= 48).length,
    avg: (() => { const s = cur.filter((x) => x.sent); return s.length ? s.reduce((a, x) => a + x.h, 0) / s.length : null; })(),
    prep: median(prepMin), prepN: prepMin.length,
    todo: waits.length, late: waits.filter((h) => h > 48).length,
    oldest: waits.length ? Math.max(...waits) : 0, demo: demo?.n || 0,
  };
}

// ---------- « À faire aujourd'hui » ----------
export const todayBar = (d) => html`
  <section class="card sp-today ${d.late ? 'is-late' : d.todo ? '' : 'is-done'}">
    <span class="sp-today-ic">${icon(d.todo ? (d.late ? 'clock' : 'tablet') : 'check')}</span>
    <p>${d.todo
      ? html`<b>${plural(d.todo, 'colis à préparer', 'colis à préparer')}</b>${d.late
        ? html`, dont <b class="sp-late">${d.late} qui ${d.late > 1 ? 'attendent' : 'attend'} depuis plus de 2 jours</b>`
        : html`, le plus ancien attend depuis ${fmtHours(d.oldest)}`}.`
      : html`<b>Rien à préparer.</b> Toutes les commandes sont parties.`}
      ${d.demo ? html`<span class="muted">(+ ${d.demo} de démonstration)</span>` : ''}</p>
    <div class="sp-today-act">
      <a class="btn" href="/admin/postmark">Voir la file</a>
      <a class="btn primary" href="/postmark/" target="_blank" rel="noopener">${icon('external')}Ouvrir Postmark</a>
    </div>
  </section>`;

// ---------- Note de rapidité d'envoi ----------
export function speedCard(d) {
  if (d.score == null) {
    return html`<section class="card sp-card"><h2>Rapidité d'envoi</h2>
      <p class="empty">La note apparaîtra dès les premières commandes expédiées (calculée sur 30 jours).</p></section>`;
  }
  const [, label, color] = level(d.score);
  const diff = d.prevScore == null ? null : d.score - d.prevScore;
  const R = 52; const C = 2 * Math.PI * R;
  return html`<section class="card sp-card">
    <h2>Rapidité d'envoi <span class="muted">(30 jours)</span></h2>
    <div class="sp-body">
      <div class="sp-ring sp-${color}" role="img" aria-label="Note de rapidité : ${d.score} sur 100">
        <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${R}" class="sp-track"/>
          <circle cx="60" cy="60" r="${R}" class="sp-val" stroke-dasharray="${(C * d.score) / 100} ${C}" transform="rotate(-90 60 60)"/></svg>
        <div><b>${d.score}</b><small>/ 100</small></div>
      </div>
      <div class="sp-info">
        <p class="sp-label"><span class="badge b-${color}">${label}</span>
          ${diff == null ? '' : diff === 0 ? html`<span class="muted">comme le mois d'avant</span>`
            : html`<span class="sp-trend ${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '↑' : '↓'} ${Math.abs(diff)} pts</span> <span class="muted">par rapport au mois d'avant</span>`}</p>
        <p class="sp-sentence"><b>${d.in48} ${d.in48 > 1 ? 'commandes' : 'commande'} sur ${d.n}</b> ${d.in48 > 1 ? 'parties' : 'partie'} en moins de 48 h${d.in24 ? html`, dont ${d.in24} en moins de 24 h` : ''}.</p>
        <dl class="sp-facts">
          <div><dt>Délai moyen</dt><dd>${fmtHours(d.avg)}</dd><small>du paiement à l'expédition</small></div>
          <div><dt>Préparation d'un colis</dt><dd>${d.prep == null ? '—' : fmtHours(d.prep / 60)}</dd>
            <small>${d.prepN ? `temps habituel dans Postmark (${plural(d.prepN, 'colis', 'colis')})` : 'apparaîtra après tes colis préparés dans Postmark'}</small></div>
        </dl>
        <details class="sp-how"><summary>Comment la note est calculée</summary>
          <p>Chaque commande des 30 derniers jours rapporte des points selon le temps entre le paiement et l'expédition : moins de 24 h = 100, moins de 48 h = 80, moins de 3 jours = 50, moins de 5 jours = 20, au-delà = 0. Une commande pas encore partie compte dès qu'elle attend plus de 24 h. Les dimanches ne comptent pas. La note est la moyenne.</p>
        </details>
      </div>
    </div>
  </section>`;
}
