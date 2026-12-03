// Connexion du nom de domaine (ex. lococlothings.com) au site, via l'API Cloudflare.
// Clé : secret CF_API_TOKEN, créé par la propriétaire dans son compte Cloudflare (jamais dans le code).
// Étapes : 1) ajouter le domaine à Cloudflare (les réglages DNS existants sont recopiés : e-mail, ancien site…)
//          2) elle remplace les « serveurs de noms » chez son registraire par ceux de Cloudflare
//          3) quand le domaine est actif : bascule du site (domaine + www) vers ce worker, avec copie de
//             l'ancienne configuration pour pouvoir revenir en arrière.
const API = 'https://api.cloudflare.com/client/v4';
export const ACCOUNT_ID = '9a0cfd0fbfd07454a5dd11a8ef7b1f97';
export const WORKER = 'loco-shop';

export class DomainError extends Error {}

export const hasDomainToken = (env) => Boolean(env.CF_API_TOKEN);

// « https://www.LocoClothings.com/ » → « lococlothings.com »
export function cleanDomain(v) {
  const d = String(v || '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').split(/[/?#:]/)[0].replace(/^www\./, '').replace(/\.$/, '');
  return /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(d) ? d : '';
}

function explain(e) {
  const code = e?.code;
  if ([9109, 10000, 9106, 6003, 6111].includes(code)) return "La clé Cloudflare de l'admin n'a pas les bonnes autorisations (ou elle a été supprimée). Refais l'étape 1.";
  if (code === 1061) return 'Ce domaine est déjà ajouté sur un autre compte Cloudflare. Il faut d’abord le retirer de cet autre compte.';
  if (code === 1049 || code === 1099) return "Cloudflare ne reconnaît pas ce domaine. Vérifie l'orthographe (ex. lococlothings.com) et qu'il est bien acheté.";
  if (code === 1105) return 'Cloudflare a déjà vérifié il y a très peu de temps. Réessaie dans quelques minutes.';
  return `Cloudflare a répondu : ${e?.message || 'erreur inconnue'}`;
}

async function cf(env, path, init = {}) {
  if (!hasDomainToken(env)) throw new DomainError("L'admin n'est pas encore autorisée à gérer ton domaine (étape 1).");
  let res;
  try {
    res = await fetch((env.CF_API_BASE || API) + path, {
      ...init,
      headers: { authorization: `Bearer ${env.CF_API_TOKEN}`, 'content-type': 'application/json' },
    });
  } catch {
    throw new DomainError('Cloudflare ne répond pas pour le moment. Réessaie dans un instant.');
  }
  let data;
  try { data = await res.json(); } catch { throw new DomainError('Réponse inattendue de Cloudflare. Réessaie dans un instant.'); }
  if (!data.success) throw new DomainError(explain((data.errors || [])[0]));
  return data.result;
}

const zoneInfo = (z) => z && ({
  id: z.id, name: z.name, status: z.status,
  name_servers: z.name_servers || [], original_name_servers: z.original_name_servers || [],
  original_registrar: z.original_registrar || '',
});

export async function getZone(env, name) {
  const list = await cf(env, `/zones?name=${encodeURIComponent(name)}&account.id=${ACCOUNT_ID}`);
  return zoneInfo(list?.[0]);
}

// Ajoute le domaine à Cloudflare (ou retrouve-le s'il y est déjà). jump_start : recopie les réglages DNS actuels.
export async function addZone(env, name) {
  const existing = await getZone(env, name);
  if (existing) return existing;
  return zoneInfo(await cf(env, '/zones', { method: 'POST', body: JSON.stringify({ name, account: { id: ACCOUNT_ID }, type: 'full', jump_start: true }) }));
}

// Demande à Cloudflare de revérifier tout de suite les serveurs de noms (sinon il le fait tout seul, plus lentement)
export async function recheckZone(env, zoneId) {
  try { await cf(env, `/zones/${zoneId}/activation_check`, { method: 'PUT' }); } catch (e) { if (!(e instanceof DomainError)) throw e; }
}

export async function dnsRecords(env, zoneId) {
  const list = await cf(env, `/zones/${zoneId}/dns_records?per_page=200`);
  return (list || []).map((r) => ({ id: r.id, type: r.type, name: r.name, content: r.content, ttl: r.ttl, proxied: r.proxied, priority: r.priority }));
}

export async function workerDomains(env) {
  const list = await cf(env, `/accounts/${ACCOUNT_ID}/workers/domains?service=${WORKER}`);
  return (list || []).map((d) => ({ id: d.id, hostname: d.hostname, zone_id: d.zone_id }));
}

const hostsOf = (zone) => [zone.name, `www.${zone.name}`];

// Bascule : le domaine et www affichent ce site. Les anciennes adresses (A, AAAA, CNAME) de ces deux noms
// sont gardées en copie puis retirées (sinon Cloudflare refuse), le reste (e-mail…) n'est pas touché.
export async function connectSite(env, zone) {
  const hosts = hostsOf(zone);
  const records = await dnsRecords(env, zone.id);
  const old = records.filter((r) => hosts.includes(r.name) && ['A', 'AAAA', 'CNAME'].includes(r.type));
  for (const r of old) await cf(env, `/zones/${zone.id}/dns_records/${r.id}`, { method: 'DELETE' });
  try {
    for (const hostname of hosts) {
      await cf(env, `/accounts/${ACCOUNT_ID}/workers/domains`, {
        method: 'PUT', body: JSON.stringify({ environment: 'production', hostname, service: WORKER, zone_id: zone.id }),
      });
    }
  } catch (e) {
    // Échec : on remet l'ancienne configuration pour ne pas laisser le domaine sans site
    await restoreRecords(env, zone, old).catch(() => {});
    throw e;
  }
  return old.map(({ id, ...r }) => r);
}

async function restoreRecords(env, zone, backup) {
  for (const r of backup) {
    const body = { type: r.type, name: r.name, content: r.content, ttl: r.ttl || 1, proxied: Boolean(r.proxied) };
    if (r.priority != null) body.priority = r.priority;
    await cf(env, `/zones/${zone.id}/dns_records`, { method: 'POST', body: JSON.stringify(body) });
  }
}

// Retour en arrière : le domaine n'affiche plus ce site, l'ancienne configuration est remise
export async function disconnectSite(env, zone, backup) {
  const hosts = hostsOf(zone);
  for (const d of await workerDomains(env)) {
    if (hosts.includes(d.hostname)) await cf(env, `/accounts/${ACCOUNT_ID}/workers/domains/${d.id}`, { method: 'DELETE' });
  }
  await restoreRecords(env, zone, backup || []);
}
