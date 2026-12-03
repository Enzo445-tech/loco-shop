// Protection anti-robots des formulaires : Cloudflare Turnstile (gratuit, sans cookie publicitaire).
// Clé publique : variable TURNSTILE_SITE_KEY ; clé secrète : secret TURNSTILE_SECRET (jamais dans le code).
// Tant que les deux ne sont pas réglées, les formulaires fonctionnent sans vérification (le champ piège reste actif).
export const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js';

export const turnstileKey = (env) => (env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET ? env.TURNSTILE_SITE_KEY : '');

export async function verifyTurnstile(c, token) {
  const secret = c.env.TURNSTILE_SECRET;
  if (!turnstileKey(c.env)) return true;
  if (!token || typeof token !== 'string') return false;
  const body = new FormData();
  body.append('secret', secret);
  body.append('response', token.slice(0, 2048));
  const ip = c.req.header('cf-connecting-ip');
  if (ip) body.append('remoteip', ip);
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body });
    const data = await res.json();
    if (!data.success) console.log('turnstile refusé', (data['error-codes'] || []).join(','));
    return data.success === true;
  } catch (e) {
    // Service de vérification injoignable : on ne bloque pas les vrais clients
    console.error('turnstile', e);
    return true;
  }
}

export const ROBOT_MESSAGE = 'We could not confirm that you are not a robot. Please wait a few seconds and try again.';
