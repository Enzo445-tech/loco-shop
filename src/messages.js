// Conversations du formulaire de contact : le message d'origine + les réponses (boutique / client)
// Le client répond sur une page privée du site (/messages/<jeton>), jamais par e-mail : tout reste dans le menu Messages.

export const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function loadThread(db, { id, token }) {
  const m = id
    ? await db.prepare('SELECT * FROM messages WHERE id = ?').bind(Number(id)).first()
    : /^[a-f0-9]{32}$/.test(String(token || '')) ? await db.prepare('SELECT * FROM messages WHERE token = ?').bind(token).first() : null;
  if (!m) return null;
  const { results } = await db.prepare('SELECT * FROM message_replies WHERE message_id = ? ORDER BY id').bind(m.id).all();
  // Fil complet : le message d'origine puis les réponses
  m.thread = [{ author: 'customer', body: m.body, created_at: m.created_at }, ...results];
  return m;
}

export async function addReply(db, messageId, author, body) {
  await db.batch([
    db.prepare('INSERT INTO message_replies (message_id, author, body) VALUES (?, ?, ?)').bind(messageId, author, body),
    // Réponse du client = non lu pour la boutique ; réponse de la boutique = lu
    db.prepare("UPDATE messages SET last_at = datetime('now'), read = ? WHERE id = ?").bind(author === 'customer' ? 0 : 1, messageId),
  ]);
}

export const cleanBody = (v) => String(v || '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, 5000);
