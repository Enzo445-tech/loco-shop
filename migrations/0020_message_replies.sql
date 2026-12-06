-- Conversations : réponses de la boutique et du client sous un message du formulaire de contact
ALTER TABLE messages ADD COLUMN token TEXT NOT NULL DEFAULT '';
ALTER TABLE messages ADD COLUMN last_at TEXT;
UPDATE messages SET token = lower(hex(randomblob(16))), last_at = created_at;
CREATE TABLE message_replies (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id INTEGER NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  author     TEXT NOT NULL,            -- 'shop' ou 'customer'
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_replies_message ON message_replies(message_id, id);
CREATE INDEX idx_messages_token ON messages(token);
