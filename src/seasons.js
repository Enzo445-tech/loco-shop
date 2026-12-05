// Effets saisonniers du site (neige, Halloween, nouvel an, 14 juillet, anniversaire LOCO Clothings).
// Réglés dans l'éditeur visuel, dates répétées chaque année (MM-JJ, heure de Paris).
// Le dessin se fait dans le navigateur : public/js/seasons.js

export const FX_TYPES = ['snow', 'halloween', 'newyear', 'bastille', 'birthday'];

export const FX_DEFAULTS = {
  snow: { on: false, from: '12-01', until: '01-02', level: 2, pile: true },
  halloween: { on: false, from: '10-25', until: '10-31', level: 2 },
  newyear: { on: false, from: '12-31', until: '01-01', year: 0 }, // year 0 = automatique (année qui commence)
  bastille: { on: false, from: '07-13', until: '07-14', evening: true },
  birthday: { on: false, from: '01-01', level: 2, year: 0, title: 'HAPPY BIRTHDAY', text: 'It\'s our birthday today. Thank you for being part of LOCO Clothings.' },
};

// Pas d'effet sur le panier, le paiement et les pages de commande
export const FX_SKIP = /^\/(cart|checkout|order\/)/;

const DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const md = (v, d) => {
  const m = String(v || '').match(/^(\d{2})-(\d{2})$/);
  if (!m) return d;
  const mo = +m[1]; const da = +m[2];
  return mo >= 1 && mo <= 12 && da >= 1 && da <= DAYS[mo - 1] ? `${m[1]}-${m[2]}` : d;
};

export function cleanSeasons(v) {
  let x = v;
  if (typeof x === 'string') { try { x = JSON.parse(x); } catch { x = {}; } }
  if (!x || typeof x !== 'object') x = {};
  const out = {};
  for (const t of FX_TYPES) {
    const d = FX_DEFAULTS[t]; const i = x[t] && typeof x[t] === 'object' ? x[t] : {};
    const o = { on: Boolean(i.on), from: md(i.from, d.from) };
    if ('until' in d) o.until = md(i.until, d.until);
    if ('level' in d) o.level = [1, 2, 3].includes(+i.level) ? +i.level : d.level;
    if ('pile' in d) o.pile = i.pile === undefined ? d.pile : Boolean(i.pile);
    if ('evening' in d) o.evening = i.evening === undefined ? d.evening : Boolean(i.evening);
    if (t === 'newyear') { const y = parseInt(i.year, 10); o.year = y >= 2000 && y <= 2200 ? y : 0; }
    if (t === 'birthday') {
      const y = parseInt(i.year, 10);
      o.year = y >= 1950 && y <= 2100 ? y : 0;
      o.title = typeof i.title === 'string' ? i.title.replace(/\s+/g, ' ').trim().slice(0, 30) : d.title;
      o.text = typeof i.text === 'string' ? i.text.replace(/\s+/g, ' ').trim().slice(0, 140) : d.text;
    }
    out[t] = o;
  }
  return out;
}

export const getSeasons = (s = {}) => cleanSeasons(s.seasonal_effects);

// Date du jour à Paris : { md: '12-05', y: 2026 }
export function parisToday(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(now).map((x) => [x.type, x.value]));
  return { md: `${p.month}-${p.day}`, y: +p.year };
}

// Période qui peut passer d'une année à l'autre (ex. du 12-01 au 01-02)
export const inRange = (d, from, until) => (from <= until ? d >= from && d <= until : d >= from || d <= until);

// Effets à afficher aujourd'hui (pour le site)
export function activeEffects(s, now = new Date()) {
  const fx = getSeasons(s); const { md: today, y } = parisToday(now);
  const out = {};
  for (const t of FX_TYPES) {
    const e = fx[t];
    if (!e.on) continue;
    if (t === 'birthday') {
      if (today !== e.from) continue;
      const age = e.year ? y - e.year : 0;
      const fill = (t) => t.replace(/\{\{age\}\}/g, age > 0 ? String(age) : '').replace(/\s+/g, ' ').trim();
      out.birthday = { level: e.level, title: fill(e.title), text: fill(e.text), day: `${y}-${today}` };
    } else if (inRange(today, e.from, e.until)) out[t] = e;
  }
  return out;
}

// Titre et phrase de l'anniversaire pour l'aperçu de l'éditeur
export function birthdayPreview(e, y) {
  const age = e.year ? y - e.year : 0;
  const fill = (t) => t.replace(/\{\{age\}\}/g, age > 0 ? String(age) : '').replace(/\s+/g, ' ').trim();
  return { title: fill(e.title), text: fill(e.text) };
}
