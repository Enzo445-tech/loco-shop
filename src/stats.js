// Mesure d'audience maison, sans cookie et sans rien stocker sur l'appareil du visiteur.
// Chaque page vue envoie un petit signal (/api/hit). Le visiteur est reconnu par une empreinte anonyme
// (date du jour + adresse IP + navigateur + clé secrète, passées dans un hachage) qui change chaque jour :
// on ne peut pas le suivre d'un jour à l'autre, et l'adresse IP n'est jamais enregistrée.
const BOTS = /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|lighthouse|headless|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch/i;

export const parisDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

export function pageKind(path) {
  if (path === '/') return ['home', ''];
  let m = path.match(/^\/product\/([a-z0-9-]{1,120})$/);
  if (m) return ['product', m[1]];
  if (path.startsWith('/category/')) return ['category', ''];
  if (path === '/products' || path === '/search') return ['products', ''];
  if (path === '/cart') return ['cart', ''];
  if (path === '/checkout') return ['checkout', ''];
  if (path.startsWith('/order/')) return ['order', ''];
  m = path.match(/^\/(page\/|contact|returns|cookie-policy)/);
  return [m ? 'page' : 'other', ''];
}

const cleanRef = (ref, host) => {
  try {
    const h = new URL(ref).hostname.replace(/^(www|m|l|lm)\./, '');
    return h && h !== host.replace(/^www\./, '') ? h.slice(0, 80) : '';
  } catch { return ''; }
};

async function hash(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function isBot(ua) { return !ua || BOTS.test(ua); }

// Réseaux de serveurs (hébergeurs, centres de données) : aucun vrai client ne navigue depuis ces adresses.
// Google, Amazon, Microsoft, Meta, OVH, Hetzner, DigitalOcean, Linode, Oracle, Alibaba, Tencent, Scaleway, Vultr, Contabo…
// Volontairement absents : Cloudflare, Fastly, Akamai et Apple (le relais privé d'iCloud des iPhone passe par eux) et les VPN.
const DATACENTER_ASN = new Set([15169, 396982, 19527, 16509, 14618, 8075, 32934, 63293, 16276, 24940, 14061, 63949, 31898, 45102, 37963, 132203, 12876, 20473, 51167, 36352, 55286, 46606, 8100]);
export const isDatacenter = (cf) => DATACENTER_ASN.has(Number(cf?.asn));

// type « view » : page vue (compte une visite) ; « ping » : la page est toujours ouverte (globe en direct)
export async function recordHit(env, req, body) {
  const url = new URL(req.url);
  const ua = req.headers.get('user-agent') || '';
  const ip = req.headers.get('cf-connecting-ip') || '';
  const cf = req.cf || {};
  if (isDatacenter(cf)) return; // robot qui imite un navigateur depuis un centre de données
  const day = parisDay();
  // Le sel secret empêche de retrouver une adresse IP à partir du code visiteur
  const visitor = await hash(`${day}|${ip}|${ua}|${env.SESSION_SECRET || `stats:${env.ADMIN_PASSWORD || ''}`}`);
  const path = String(body.p || '/').split(/[?#]/)[0].slice(0, 200) || '/';
  if (path.startsWith('/admin') || path.startsWith('/__')) return;
  const [kind, product] = pageKind(path);
  const country = String(cf.country || '').slice(0, 2).toUpperCase();
  const num = (v) => (v == null || v === '' || Number.isNaN(Number(v)) ? null : Math.round(Number(v) * 10) / 10);
  const db = env.DB;
  const stmts = [
    db.prepare(`INSERT INTO stats_live (visitor, last_seen, lat, lon, city, country, path) VALUES (?, datetime('now'), ?, ?, ?, ?, ?)
      ON CONFLICT(visitor) DO UPDATE SET last_seen = excluded.last_seen, path = excluded.path`)
      .bind(visitor, num(cf.latitude), num(cf.longitude), String(cf.city || '').slice(0, 80), country, path),
  ];
  if (body.t !== 'ping') {
    stmts.push(db.prepare('INSERT INTO stats_hits (day, visitor, path, kind, product, country, referrer, device) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(day, visitor, path, kind, product, country, cleanRef(body.r, url.hostname), /Mobi|Android|iPhone|iPad/i.test(ua) ? 'mobile' : 'desktop'));
    // Ménage léger : les positions de plus de 24 h sont effacées
    if (Math.random() < 0.05) stmts.push(db.prepare("DELETE FROM stats_live WHERE last_seen < datetime('now', '-1 day')"));
  }
  await db.batch(stmts);
}

// Tâche de nuit : on garde 13 mois de pages vues
export async function pruneStats(env) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM stats_hits WHERE day < date('now', '-400 days')"),
    env.DB.prepare("DELETE FROM stats_live WHERE last_seen < datetime('now', '-1 day')"),
  ]);
}
