// Pop-up de bienvenue : le visiteur laisse son e-mail et reçoit un code promo unique.
// Trois façons de donner le code (choix de la propriétaire, dans l'éditeur) :
//   screen  : le code s'affiche tout de suite (et part aussi par e-mail) ;
//   email   : le code part seulement par e-mail (il faut une vraie boîte) ;
//   confirm : un e-mail avec un lien ; le code n'est créé qu'au clic (adresse prouvée).
// Contre la triche : une seule inscription par boîte (les variantes « +truc » et les points Gmail comptent pour une),
// adresses jetables refusées, Turnstile, limite de requêtes, frein global par heure, code à usage unique,
// réservé à l'adresse d'inscription et (au choix) à une première commande — vérifié au paiement par le serveur.
import { getSettings } from './db.js';
import { notify, siteUrl } from './email.js';
import { EMAIL_RE } from './waitlist.js';

export const WELCOME_DEFAULTS = {
  on: false,
  delay: 5,
  again_days: 14,
  title: 'Unlock your\ncoupon.',
  text: 'Join the LOCO list and get {{offer}} on your first order. Drops, restocks and private sales, before everyone else.',
  placeholder: 'Your email address',
  show_consent: true,
  consent_text: 'I agree to receive emails from LOCO Clothings. Unsubscribe anytime.',
  btn_no: 'No thanks',
  btn_shop: 'Shop now',
  shop_link: '/products',
  mode: 'email',
  discount_type: 'percent',
  discount_value: 10,
  min_cents: 0,
  valid_days: 30,
  lock_email: true,
  first_order: true,
  prefix: 'WELCOME',
  done_title: "You're in.",
  done_title_email: 'Check your\ninbox.',
  done_screen: 'Here is your {{offer}} code. Use it at checkout.',
  done_email: 'Your {{offer}} code is on its way to {{email}}. Check your inbox (and your spam folder).',
  done_confirm: 'Click the link we sent to {{email}} to unlock your {{offer}} code.',
};
export const WELCOME_MODES = ['screen', 'email', 'confirm'];
const DELAYS = [0, 3, 5, 8, 10, 15, 30, 60];
const VALID = [0, 7, 14, 30, 60, 90];
const str = (v, max, d = '') => { const x = String(v ?? '').replace(/\r/g, '').trim().slice(0, max); return x || d; };
const int = (v, min, max, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : d; };
const safeLink = (v) => { const x = String(v || '').trim(); return /^\/[\w\-/.?=&#%]*$/.test(x) && !x.startsWith('//') ? x.slice(0, 200) : '/products'; };

export function cleanWelcome(v) {
  const d = WELCOME_DEFAULTS;
  v = v && typeof v === 'object' ? v : {};
  const type = ['percent', 'amount', 'shipping'].includes(v.discount_type) ? v.discount_type : d.discount_type;
  return {
    on: Boolean(v.on),
    delay: DELAYS.includes(Number(v.delay)) ? Number(v.delay) : d.delay,
    again_days: int(v.again_days, 1, 90, d.again_days),
    title: str(v.title, 80, d.title),
    text: str(v.text, 400, d.text),
    placeholder: str(v.placeholder, 60, d.placeholder),
    show_consent: v.show_consent !== false,
    consent_text: str(v.consent_text, 200, d.consent_text),
    btn_no: str(v.btn_no, 30, d.btn_no),
    btn_shop: str(v.btn_shop, 30, d.btn_shop),
    shop_link: safeLink(v.shop_link ?? d.shop_link),
    mode: WELCOME_MODES.includes(v.mode) ? v.mode : d.mode,
    discount_type: type,
    discount_value: type === 'percent' ? int(v.discount_value, 1, 90, 10) : type === 'amount' ? int(v.discount_value, 100, 20000, 500) : 0,
    min_cents: int(v.min_cents, 0, 100000, 0),
    valid_days: VALID.includes(Number(v.valid_days)) ? Number(v.valid_days) : d.valid_days,
    lock_email: v.lock_email !== false,
    first_order: v.first_order !== false,
    prefix: (String(v.prefix || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)) || d.prefix,
    done_title: str(v.done_title, 60, d.done_title),
    done_title_email: str(v.done_title_email, 60, d.done_title_email),
    done_screen: str(v.done_screen, 300, d.done_screen),
    done_email: str(v.done_email, 300, d.done_email),
    done_confirm: str(v.done_confirm, 300, d.done_confirm),
  };
}
export function getWelcome(s) {
  try { return cleanWelcome(JSON.parse(s.welcome_popup || '{}')); } catch { return cleanWelcome({}); }
}

const eur = (c) => `€${(c / 100).toFixed(c % 100 ? 2 : 0)}`;
export const offerText = (w) => (w.discount_type === 'percent' ? `${w.discount_value}% off` : w.discount_type === 'amount' ? `${eur(w.discount_value)} off` : 'free shipping');
export const fillOffer = (t, w, email = '') => String(t || '').replace(/\{\{\s*offer\s*\}\}/g, offerText(w)).replace(/\{\{\s*email\s*\}\}/g, email);
// Petite ligne des conditions sous la pop-up, faite toute seule à partir des règles
export function termsLine(w) {
  return [w.first_order ? 'First order only' : 'One code per email', w.valid_days ? `${w.valid_days} days` : '', w.min_cents ? `min. ${eur(w.min_cents)}` : ''].filter(Boolean).join(' · ');
}
// Pages où la pop-up ne s'ouvre jamais (paiement, commande, retours, pages légales…)
export const WELCOME_SKIP = /^\/(cart|checkout|order\/|gift\/|gift-card|returns|messages\/|welcome\/|contact|cookie-policy|page\/(terms|privacy|cookie|legal|cgv)|__closed|404)/;

// ---------- Adresses ----------
// Une seule inscription par boîte : « emma+1@… » et « e.m.m.a@gmail.com » comptent comme « emma@gmail.com »
export function normEmail(e) {
  const m = /^([^@]+)@(.+)$/.exec(String(e || '').trim().toLowerCase());
  if (!m) return '';
  let [, user, dom] = m;
  if (dom === 'googlemail.com') dom = 'gmail.com';
  user = user.split('+')[0];
  if (dom === 'gmail.com') user = user.replace(/\./g, '');
  return `${user}@${dom}`;
}
// Services d'adresses jetables les plus courants
const DISPOSABLE = new Set(`mailinator.com yopmail.com yopmail.fr yopmail.net cool.fr.nf jetable.fr.nf jetable.org guerrillamail.com guerrillamail.net guerrillamail.org
guerrillamail.de guerrillamailblock.com sharklasers.com grr.la pokemail.net spam4.me 10minutemail.com 10minutemail.net 10minutemail.co.uk 20minutemail.com
temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.de tempmailo.com tempail.com tempr.email tmpmail.org tmpmail.net tmail.ws trashmail.com trashmail.de
trashmail.net trash-mail.com wegwerfmail.de byom.de getnada.com nada.email dispostable.com maildrop.cc mailnesia.com mintemail.com throwawaymail.com fakeinbox.com
mohmal.com emailondeck.com discard.email spamgourmet.com mytemp.email moakt.com burnermail.io mail-temp.com emailfake.com crazymailing.com mailcatch.com
inboxkitten.com mailpoof.com spambox.us getairmail.com fakemail.net mailinator.net mailinator2.com spamdecoy.net mvrht.net harakirimail.com 33mail.com
mailtemp.info minuteinbox.com tempinbox.com tempmailaddress.com emailtemporanea.com correotemporal.org wegwerfemail.de einrot.com anonbox.net
dropmail.me 1secmail.com 1secmail.net 1secmail.org vjuum.com laafd.com txcct.com rteet.com dpptd.com kzccv.com mailto.plus fexpost.com fexbox.org
mailbox.in.ua rover.info chitthi.in fextemp.com any.pink merepost.com`.split(/\s+/).filter(Boolean));
export function isDisposable(email) {
  const dom = String(email).split('@')[1] || '';
  return [...DISPOSABLE].some((d) => dom === d || dom.endsWith(`.${d}`));
}

// A déjà une commande payée (même boîte, quelle que soit l'écriture de l'adresse)
export async function hasOrdered(db, norm) {
  const dom = norm.split('@')[1];
  if (!dom) return false;
  const doms = dom === 'gmail.com' ? ['gmail.com', 'googlemail.com'] : [dom];
  const { results } = await db.prepare(`SELECT DISTINCT lower(email) e FROM orders WHERE paid_at IS NOT NULL AND (${doms.map(() => 'lower(email) LIKE ?').join(' OR ')}) LIMIT 5000`)
    .bind(...doms.map((d) => `%@${d}`)).all();
  return results.some((r) => normEmail(r.e) === norm);
}

// Contrôle au moment du devis et du paiement (appelé par quoteCart)
// email : adresse saisie au paiement (null = pas encore connue : on ne bloque pas le devis, le paiement revérifiera)
export async function welcomeCodeError(db, promo, email) {
  if (!promo || (!promo.email && !promo.first_order)) return null;
  if (email == null || email === '') return null;
  const norm = normEmail(email);
  if (promo.email && norm !== promo.email) return 'This code is linked to another email address. Please use the email you signed up with.';
  if (promo.first_order && await hasOrdered(db, norm)) return 'This code is for your first order only.';
  return null;
}

// ---------- Codes ----------
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const randomCode = (n) => { const b = crypto.getRandomValues(new Uint8Array(n)); return [...b].map((x) => ALPHA[x % ALPHA.length]).join(''); };
const sqlDate = (d) => d.toISOString().slice(0, 19).replace('T', ' ');
const token = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function createCode(db, w, norm) {
  const ends = w.valid_days ? sqlDate(new Date(Date.now() + w.valid_days * 864e5)) : null;
  for (let i = 0; i < 5; i++) {
    const code = `${w.prefix}-${randomCode(6)}`;
    const r = await db.prepare(`INSERT OR IGNORE INTO promo_codes (code, type, value, min_subtotal_cents, starts_at, ends_at, max_uses, uses, active, email, first_order, source)
      VALUES (?, ?, ?, ?, NULL, ?, 1, 0, 1, ?, ?, 'welcome')`)
      .bind(code, w.discount_type, w.discount_type === 'shipping' ? 0 : w.discount_value, w.min_cents, ends, w.lock_email ? norm : null, w.first_order ? 1 : 0).run();
    if (r.meta.changes) return code;
  }
  throw new Error('code');
}

const longDate = (sql) => (sql ? new Date(sql.replace(' ', 'T') + 'Z').toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : '');
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

// Informations des e-mails welcome_code / welcome_confirm
export function welcomeVars(s, w, { code = '', ends = null, confirmUrl = '' } = {}) {
  const base = siteUrl(s);
  const rules = [ends ? `Valid until ${longDate(ends)}` : '', w.min_cents ? `minimum order ${eur(w.min_cents)}` : '', 'one use',
    w.lock_email ? 'with this email address' : '', w.first_order ? 'first order only' : ''].filter(Boolean).join(' · ');
  return {
    shop_name: s.site_title || 'LOCO Clothings', shop_url: base, welcome_code: code, welcome_offer: offerText(w),
    welcome_expires: ends ? longDate(ends) : 'no expiry',
    items_html: code ? `<div style="margin:6px 0 18px;padding:18px;border:2px dashed #111;text-align:center">
      <div style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#777">Your code</div>
      <div style="margin-top:6px;font-size:26px;font-weight:700;letter-spacing:.08em;color:#111;font-family:Menlo,Consolas,monospace">${esc(code)}</div>
      <div style="margin-top:8px;font-size:12px;color:#777">${esc(rules)}</div></div>` : '',
    items_text: code ? `Your code: ${code}\n${rules}` : '',
    _shop_url: `${base}${w.shop_link || '/products'}`, _confirm_url: confirmUrl,
  };
}

async function sendCodeMail(env, s, w, row, code) {
  const p = await env.DB.prepare('SELECT ends_at FROM promo_codes WHERE code = ?').bind(code).first();
  const st = await notify(env, 'welcome_code', welcomeVars(s, w, { code, ends: p?.ends_at }), { to: row.email, settings: s });
  await env.DB.prepare("UPDATE welcome_signups SET sends = sends + 1, last_sent_at = datetime('now') WHERE id = ?").bind(row.id).run();
  return st;
}
async function sendConfirmMail(env, s, w, row) {
  const st = await notify(env, 'welcome_confirm', welcomeVars(s, w, { confirmUrl: `${siteUrl(s)}/welcome/${row.token}` }), { to: row.email, settings: s });
  await env.DB.prepare("UPDATE welcome_signups SET sends = sends + 1, last_sent_at = datetime('now') WHERE id = ?").bind(row.id).run();
  return st;
}

const MAX_SENDS = 3;          // e-mails au plus par adresse (renvois compris)
const RESEND_MIN = 10;        // minutes entre deux renvois
const PER_HOUR = 120;         // inscriptions par heure au plus pour toute la boutique (frein contre une attaque de robots)
const CONFIRM_DAYS = 7;       // validité du lien de confirmation
const MAIL_FAIL = 'We could not send the email right now. Please try again in a few minutes.';

// Inscription (POST /api/welcome)
export async function signup(env, { email, consent }) {
  const db = env.DB;
  const s = await getSettings(db);
  const w = getWelcome(s);
  if (!w.on) return { ok: false, error: 'This offer is not available.' };
  email = String(email || '').trim().toLowerCase().slice(0, 254);
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'Please enter a valid email address.' };
  if (isDisposable(email)) return { ok: false, error: 'Please use your personal email address.' };
  const norm = normEmail(email);
  if (w.first_order && await hasOrdered(db, norm)) return { ok: false, error: 'This offer is for new customers only. Thank you for shopping with us again!' };

  const existing = await db.prepare('SELECT * FROM welcome_signups WHERE email_norm = ?').bind(norm).first();
  if (existing) return resend(env, s, w, existing);
  const { n } = await db.prepare("SELECT count(*) n FROM welcome_signups WHERE created_at > datetime('now', '-1 hour')").first();
  if (n >= PER_HOUR) return { ok: false, error: 'Too many sign-ups right now. Please try again a little later.' };

  const r = await db.prepare('INSERT OR IGNORE INTO welcome_signups (email, email_norm, consent, token) VALUES (?, ?, ?, ?)')
    .bind(email, norm, consent ? 1 : 0, token()).run();
  if (!r.meta.changes) return { ok: true, mode: 'email' }; // inscrite au même instant par une autre demande
  const row = await db.prepare('SELECT * FROM welcome_signups WHERE email_norm = ?').bind(norm).first();

  if (w.mode === 'confirm') {
    const st = await sendConfirmMail(env, s, w, row);
    if (st !== 'sent') { await db.prepare('DELETE FROM welcome_signups WHERE id = ?').bind(row.id).run(); return { ok: false, error: MAIL_FAIL }; }
    return { ok: true, mode: 'confirm' };
  }
  const code = await createCode(db, w, norm);
  await db.prepare("UPDATE welcome_signups SET status = 'confirmed', promo_code = ?, confirmed_at = datetime('now') WHERE id = ?").bind(code, row.id).run();
  const st = await sendCodeMail(env, s, w, row, code);
  if (w.mode === 'email' && st !== 'sent') {
    // Sans e-mail parti, personne n'aurait le code : on annule pour qu'elle puisse réessayer
    await db.batch([db.prepare('DELETE FROM promo_codes WHERE code = ?').bind(code), db.prepare('DELETE FROM welcome_signups WHERE id = ?').bind(row.id)]);
    return { ok: false, error: MAIL_FAIL };
  }
  if (w.mode === 'screen') return { ok: true, mode: 'screen', code, emailed: st === 'sent' };
  return { ok: true, mode: 'email' };
}

// Adresse déjà inscrite : on renvoie l'e-mail (avec une limite), sans jamais afficher le code à l'écran
async function resend(env, s, w, row) {
  const recent = row.last_sent_at && Date.parse(row.last_sent_at.replace(' ', 'T') + 'Z') > Date.now() - RESEND_MIN * 60000;
  const pendingConfirm = row.status !== 'confirmed' && w.mode === 'confirm';
  if (row.sends < MAX_SENDS && !recent) {
    if (row.status === 'confirmed' && row.promo_code) await sendCodeMail(env, s, w, row, row.promo_code);
    else if (pendingConfirm) await sendConfirmMail(env, s, w, row);
    else {
      // Inscrite en mode « lien à cliquer », mais la propriétaire a changé de mode depuis : on crée le code maintenant
      const code = await createCode(env.DB, w, row.email_norm);
      await env.DB.prepare("UPDATE welcome_signups SET status = 'confirmed', promo_code = ?, confirmed_at = datetime('now') WHERE id = ?").bind(code, row.id).run();
      await sendCodeMail(env, s, w, row, code);
    }
  }
  return { ok: true, mode: pendingConfirm ? 'confirm' : 'email', again: true };
}

// Lien de confirmation (mode « lien à cliquer »)
export async function confirmSignup(env, tok) {
  if (!/^[a-f0-9]{32}$/.test(String(tok || ''))) return null;
  const db = env.DB;
  const row = await db.prepare('SELECT * FROM welcome_signups WHERE token = ?').bind(tok).first();
  if (!row) return null;
  const s = await getSettings(db);
  const w = getWelcome(s);
  const show = async (code) => {
    const p = await db.prepare('SELECT * FROM promo_codes WHERE code = ?').bind(code).first();
    return { ok: true, code, w, ends: p ? longDate(p.ends_at) : '', used: Boolean(p && p.max_uses != null && p.uses >= p.max_uses) };
  };
  if (row.status === 'confirmed' && row.promo_code) return show(row.promo_code);
  if (Date.parse(row.created_at.replace(' ', 'T') + 'Z') < Date.now() - CONFIRM_DAYS * 864e5) return { ok: false, expired: true, w };
  // Réserve la ligne : deux clics en même temps ne créent jamais deux codes
  const lock = await db.prepare("UPDATE welcome_signups SET status = 'creating' WHERE id = ? AND status = 'pending'").bind(row.id).run();
  if (!lock.meta.changes) {
    const again = await db.prepare('SELECT promo_code FROM welcome_signups WHERE id = ?').bind(row.id).first();
    return again?.promo_code ? show(again.promo_code) : { ok: false, busy: true, w };
  }
  try {
    const code = await createCode(db, w, row.email_norm);
    await db.prepare("UPDATE welcome_signups SET status = 'confirmed', promo_code = ?, confirmed_at = datetime('now') WHERE id = ?").bind(code, row.id).run();
    await sendCodeMail(env, s, w, row, code);
    return show(code);
  } catch (e) {
    await db.prepare("UPDATE welcome_signups SET status = 'pending' WHERE id = ?").bind(row.id).run();
    throw e;
  }
}

// Tâche de nuit : liens de confirmation jamais cliqués effacés après 30 jours, inscriptions après 3 ans
export const pruneWelcome = (db) => db.batch([
  db.prepare("DELETE FROM welcome_signups WHERE status != 'confirmed' AND created_at < datetime('now', '-30 days')"),
  db.prepare("DELETE FROM welcome_signups WHERE created_at < datetime('now', '-3 years')"), // durée annoncée dans la politique de confidentialité
]);
