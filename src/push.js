// Notifications sur les appareils de la propriétaire (iPhone, iPad, Mac…) : norme « Web Push », gratuite.
// Les clés VAPID sont créées par la boutique elle-même au premier usage et gardées dans la table app_keys
// (jamais affichées, jamais dans les sauvegardes). Chiffrement du message : RFC 8291 (aes128gcm).
import { getSettings } from './db.js';

const enc = new TextEncoder();
const b64u = (buf) => {
  let s = ''; const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 1) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (s) => {
  const t = String(s).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(t + '='.repeat((4 - (t.length % 4)) % 4));
  return Uint8Array.from(bin, (ch) => ch.charCodeAt(0));
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

// ---------- Clés VAPID (identité de la boutique auprès d'Apple / Google / Mozilla) ----------
let cachedKeys = null;
export async function vapidKeys(db) {
  if (cachedKeys) return cachedKeys;
  const row = await db.prepare("SELECT value FROM app_keys WHERE key = 'vapid'").first();
  let data = row ? JSON.parse(row.value) : null;
  if (!data) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    data = { jwk: await crypto.subtle.exportKey('jwk', kp.privateKey), pub: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)) };
    await db.prepare("INSERT OR IGNORE INTO app_keys (key, value) VALUES ('vapid', ?)").bind(JSON.stringify(data)).run();
    // si un autre appel a créé les clés en même temps, on garde celles enregistrées
    data = JSON.parse((await db.prepare("SELECT value FROM app_keys WHERE key = 'vapid'").first()).value);
  }
  const key = await crypto.subtle.importKey('jwk', data.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  cachedKeys = { key, pub: data.pub };
  return cachedKeys;
}

async function vapidHeader(db, endpoint, subject) {
  const { key, pub } = await vapidKeys(db);
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: subject })));
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${pub}`;
}

// ---------- Chiffrement du message (RFC 8291) ----------
async function hkdf(salt, ikm, info, bytes) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}
async function encrypt(sub, payload) {
  const uaPub = unb64u(sub.p256dh);
  const auth = unb64u(sub.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, secret, concat(enc.encode('WebPush: info\0'), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const data = concat(enc.encode(payload), new Uint8Array([2])); // 2 = dernier (et seul) morceau
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, data));
  const rs = new Uint8Array([0, 0, 16, 0]); // taille d'un morceau : 4096
  return concat(salt, rs, new Uint8Array([asPub.length]), asPub, cipher);
}

// Envoie à un appareil. Renvoie 'ok', 'gone' (appareil à oublier) ou 'error'
async function sendOne(env, sub, message, subject) {
  try {
    const res = await fetch(sub.endpoint, {
      method: 'POST',
      headers: {
        authorization: await vapidHeader(env.DB, sub.endpoint, subject),
        'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '86400', urgency: 'high',
      },
      body: await encrypt(sub, JSON.stringify(message)),
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404 || res.status === 410) return 'gone';
    if (!res.ok) { const t = (await res.text()).slice(0, 200); console.error('push', res.status, t); lastError = `${res.status} ${t.replace(/[^\w .:-]/g, ' ').trim()}`.slice(0, 120); return 'error'; }
    return 'ok';
  } catch (e) { console.error('push', e); lastError = 'service de notifications injoignable'; return 'error'; }
}
let lastError = '';

// ---------- Ce qui déclenche une notification ----------
export const PUSH_KINDS = {
  order: 'Nouvelle commande payée',
  message: 'Nouveau message (ou réponse d\'un client)',
  return: 'Nouvelle demande de retour',
  stock: 'Stock bas après une vente',
};
export const pushPrefs = (s) => {
  let p = {}; try { p = JSON.parse(s.push_prefs || '{}') || {}; } catch { /* défaut */ }
  return Object.fromEntries(Object.keys(PUSH_KINDS).map((k) => [k, p[k] !== false]));
};

// Envoie à tous les appareils enregistrés ; ne lève jamais d'erreur
export async function pushAll(env, kind, message, settings) {
  try {
    const s = settings || await getSettings(env.DB);
    if (kind && !pushPrefs(s)[kind]) return { sent: 0 };
    lastError = '';
    const { results } = await env.DB.prepare('SELECT * FROM push_subscriptions').all();
    if (!results.length) return { sent: 0 };
    const subject = (s.site_url || 'https://loco-shop.lococlothings.workers.dev').replace(/\/+$/, '');
    const out = await Promise.all(results.map((sub) => sendOne(env, sub, message, subject).then((r) => [sub, r])));
    const gone = out.filter(([, r]) => r === 'gone').map(([sub]) => sub.id);
    const ok = out.filter(([, r]) => r === 'ok').map(([sub]) => sub.id);
    const st = [];
    if (gone.length) st.push(env.DB.prepare(`DELETE FROM push_subscriptions WHERE id IN (${gone.map(() => '?').join(',')})`).bind(...gone));
    if (ok.length) st.push(env.DB.prepare(`UPDATE push_subscriptions SET last_ok_at = datetime('now') WHERE id IN (${ok.map(() => '?').join(',')})`).bind(...ok));
    if (st.length) await env.DB.batch(st);
    return { sent: ok.length, failed: out.length - ok.length - gone.length, gone: gone.length, devices: results.length, error: lastError };
  } catch (e) { console.error('pushAll', e); return { sent: 0 }; }
}

// Alertes de la propriétaire (mêmes moments que ses e-mails d'alerte) → notification
const path = (u) => { try { return new URL(u).pathname; } catch { return '/admin'; } };
export function pushFromEmail(key, vars) {
  if (key === 'admin_new_order') {
    return ['order', { title: `Nouvelle commande ${vars.order_number || ''}`.trim(), body: `${vars.order_total || ''} · ${[vars.first_name, vars.last_name].filter(Boolean).join(' ')}`, url: path(vars._admin_order), tag: `order-${vars.order_number}`, sound: 'cash' }];
  }
  if (key === 'admin_gift_sold') {
    return ['order', { title: `Carte cadeau vendue : ${vars.gift_amount || ''}`.trim(), body: `${vars.gift_from || ''} pour ${vars.gift_to || ''}`, url: path(vars._admin_gift), tag: 'gift', sound: 'cash' }];
  }
  if (key === 'admin_new_message') {
    return ['message', { title: `Message de ${vars.message_name || 'un client'}`, body: String(vars.message_subject || '').slice(0, 120), url: vars._admin_message ? path(vars._admin_message) : '/admin/messages', tag: 'message' }];
  }
  if (key === 'admin_new_return') {
    return ['return', { title: `Demande de retour ${vars.return_number || ''}`.trim(), body: `${[vars.first_name, vars.last_name].filter(Boolean).join(' ')} · commande ${vars.order_number || ''}`, url: '/admin/returns', tag: 'return' }];
  }
  if (key === 'admin_low_stock') {
    return ['stock', { title: 'Stock bas', body: String(vars.items_text || '').split('\n').slice(0, 3).join(' · ').slice(0, 160), url: '/admin/stock', tag: 'stock' }];
  }
  return null;
}
