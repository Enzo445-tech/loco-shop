// Sauvegarde de la base (toutes les nuits + à la demande) dans le stockage R2, dossier backups/
const TABLES = ['settings', 'slides', 'categories', 'products', 'product_images', 'variants', 'pages', 'messages',
  'orders', 'order_items', 'order_events', 'promo_codes', 'return_requests', 'offers', 'message_replies', 'invoices', 'waitlist', 'welcome_signups', 'gift_cards', 'gift_card_events', 'atelier_stories'];
const KEEP = 30;

export async function createBackup(env, label = 'auto') {
  const data = { created_at: new Date().toISOString(), label, tables: {} };
  for (const t of TABLES) {
    const { results } = await env.DB.prepare(`SELECT * FROM ${t}`).all();
    data.tables[t] = results;
  }
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const key = `backups/loco-${stamp}-${label}.json`;
  await env.MEDIA.put(key, JSON.stringify(data), { httpMetadata: { contentType: 'application/json' } });
  // On garde les 30 plus récentes
  const list = await listBackups(env);
  for (const old of list.slice(KEEP)) await env.MEDIA.delete(old.key);
  return key;
}

export async function listBackups(env) {
  const out = [];
  let cursor;
  do {
    const r = await env.MEDIA.list({ prefix: 'backups/', cursor });
    out.push(...r.objects.map((o) => ({ key: o.key, size: o.size, uploaded: o.uploaded })));
    cursor = r.truncated ? r.cursor : undefined;
  } while (cursor);
  return out.sort((a, b) => b.key.localeCompare(a.key));
}
