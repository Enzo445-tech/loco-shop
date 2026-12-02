// Nettoie le texte mis en forme des descriptions : seules quelques balises simples sont gardées
const ALLOWED = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a', 'h2', 'h3', 'h4', 'blockquote']);
const RENAME = { b: 'strong', i: 'em', div: 'p' };

export function sanitizeHtml(input) {
  let s = String(input || '').slice(0, 50000);
  s = s.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript)[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|svg|math|template|noscript)\b[^>]*>/gi, '');
  s = s.replace(/<\s*(\/?)\s*([a-zA-Z0-9]+)([^>]*)>/g, (_, close, tag, attrs) => {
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
  });
  // Restes de balises cassées
  s = s.replace(/<(?![a-z/])/gi, '&lt;');
  return s.replace(/(<p>\s*(<br>)?\s*<\/p>\s*)+$/g, '').trim();
}

export const htmlToText = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();

export function slugify(s) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'produit';
}
