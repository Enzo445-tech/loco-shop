-- Tentatives de connexion à l'admin (anti force brute)
CREATE TABLE login_attempts (
  ip         TEXT NOT NULL,
  at         TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_login_attempts ON login_attempts(ip, at);

-- Remboursements (montant déjà remboursé sur la commande)
ALTER TABLE orders ADD COLUMN refunded_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders ADD COLUMN delivered_at TEXT;

-- Historique de chaque commande (changements de statut, remboursements, notes)
CREATE TABLE order_events (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id   INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,
  detail     TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_order_events ON order_events(order_id, id);

INSERT OR IGNORE INTO settings (key, value) VALUES ('low_stock_threshold', '3');
