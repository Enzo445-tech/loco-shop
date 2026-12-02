-- Demandes de retour envoyées par les clients (formulaire /returns)
CREATE TABLE return_requests (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id      INTEGER NOT NULL REFERENCES orders(id),
  email         TEXT NOT NULL,
  name          TEXT NOT NULL DEFAULT '',
  type          TEXT NOT NULL CHECK (type IN ('refund', 'exchange')),
  reason        TEXT NOT NULL,
  exchange_note TEXT NOT NULL DEFAULT '',
  description   TEXT NOT NULL DEFAULT '',
  items         TEXT NOT NULL,              -- JSON : [{ id, name, variant_label, image_key, qty }]
  files         TEXT NOT NULL DEFAULT '[]', -- JSON : [{ key, type, size }] (photos et vidéo, privées)
  status        TEXT NOT NULL DEFAULT 'new'
                CHECK (status IN ('new', 'accepted', 'received', 'refunded', 'exchanged', 'rejected')),
  admin_note    TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at    TEXT
);
CREATE INDEX idx_returns_status ON return_requests(status, created_at);
CREATE INDEX idx_returns_order ON return_requests(order_id);
