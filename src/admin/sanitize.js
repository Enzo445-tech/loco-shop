// Nettoie le texte mis en forme des descriptions : seules quelques balises simples sont gardées
const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'h2', 'h3', 'h4', 'blockquote']);
const RENAME = { b: 'strong', i: 'em', div: 'p' };

export function sanitizeHtml(input) {
  let s = String(input || '').slice(0, 50000);
  s = s.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript)[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript)\b[^>]*>/gi, '');
  const kept = [];
  const keep = (t) => { kept.push(t); return `\u0000${kept.length - 1}\u0000`; };
  s = s.replace(/\u0000/g, '');
  s = s.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)(\s[^>]*|\/)?>/g, (_, close, tag, attrs) => keep((() => {
    let t = tag.toLowerCase();
    t = RENAME[t] || t;
    if (!ALLOWED.has(t)) return '';
    if (close) return `</${t}>`;
    if (t === 'a') {
      const m = attrs.match(/href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = (m ? (m[2] ?? m[3] ?? m[4]) : '').replace(/&amp;/g, '&').trim();
      if (!/^(https?:\/\/|mailto:|\/)/i.test(href)) return '<a>';
      const safe = href.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return /^https?:/i.test(href) ? `<a href="${safe}" target="_blank" rel="noopener">` : `<a href="${safe}">`;
    }
    return t === 'br' ? '<br>' : `<${t}>`;
  })()));
  // Restes de balises cassées (ex. « <img onerror=… » sans « > ») : rendus inoffensifs
  s = s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  s = s.replace(/\u0000(\d+)\u0000/g, (_, i) => kept[Number(i)]);
  return s.replace(/(<p>\s*(<br>)?\s*<\/p>\s*)+$/g, '').trim();
}

export const htmlToText = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function slugify(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'produit';
}

// ---------- Heure de Paris ----------
export function parisOffset(d = new Date()) {
  const s = d.toLocaleString('en-US', { timeZone: 'Europe/Paris', timeZoneName: 'shortOffset' });
  const m = s.match(/GMT([+-]\d+)(?::(\d+))?/);
  return m ? Number(m[1]) * 60 + Math.sign(Number(m[1])) * Number(m[2] || 0) : 60;
}
// « 2026-12-12T18:00 » (heure de Paris, champ du formulaire) → « 2026-12-12 17:00:00 » (UTC, en base)
export function parisInputToUtc(v) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(String(v || ''))) return null;
  const guess = new Date(`${v}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  return new Date(guess.getTime() - parisOffset(guess) * 60000).toISOString().slice(0, 19).replace('T', ' ');
}
export function utcToParisInput(sql) {
  if (!sql) return '';
  const d = new Date(sql.replace(' ', 'T') + 'Z');
  return new Date(d.getTime() + parisOffset(d) * 60000).toISOString().slice(0, 16);
}
export const isFuture = (sql) => Boolean(sql) && new Date(sql.replace(' ', 'T') + 'Z') > new Date();
export const frDate = (sql) => new Date(sql.replace(' ', 'T') + 'Z').toLocaleString('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
