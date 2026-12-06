-- Outils de l'admin : index pour garder l'admin rapide, notifications sur les appareils, « Annuler » après une action

-- Index (sommaire) des tables les plus lues
CREATE INDEX IF NOT EXISTS idx_orders_paid ON orders(paid_at);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(email);
CREATE INDEX IF NOT EXISTS idx_orders_shipped ON orders(shipped_at);
CREATE INDEX IF NOT EXISTS idx_orders_source ON orders(source, status);
CREATE INDEX IF NOT EXISTS idx_messages_read ON messages(read, last_at);
CREATE INDEX IF NOT EXISTS idx_variants_sku ON variants(sku);
CREATE INDEX IF NOT EXISTS idx_order_items_variant ON order_items(variant_id);

-- Appareils qui reçoivent les notifications (téléphone, ordinateur)
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  label      TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  last_ok_at TEXT
);

-- Clés internes créées par la boutique elle-même (jamais dans les sauvegardes ni dans les réglages)
CREATE TABLE IF NOT EXISTS app_keys (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Actions qu'on peut annuler pendant quelques secondes
CREATE TABLE IF NOT EXISTS undo_actions (
  token      TEXT PRIMARY KEY,
  kind       TEXT NOT NULL,
  data       TEXT NOT NULL,
  label      TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
