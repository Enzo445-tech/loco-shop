-- Commandes
CREATE TABLE orders (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  number                 TEXT UNIQUE,                 -- ex. LOCO-1001
  token                  TEXT NOT NULL UNIQUE,        -- lien privé du client vers sa commande
  status                 TEXT NOT NULL DEFAULT 'pending', -- pending, paid, preparing, shipped, delivered, cancelled, refunded
  email                  TEXT NOT NULL,
  first_name             TEXT NOT NULL,
  last_name              TEXT NOT NULL,
  phone                  TEXT NOT NULL DEFAULT '',
  address1               TEXT NOT NULL,
  address2               TEXT NOT NULL DEFAULT '',
  postal_code            TEXT NOT NULL,
  city                   TEXT NOT NULL,
  country                TEXT NOT NULL,               -- code pays (FR, BE…)
  subtotal_cents         INTEGER NOT NULL,
  shipping_cents         INTEGER NOT NULL DEFAULT 0,
  discount_cents         INTEGER NOT NULL DEFAULT 0,
  total_cents            INTEGER NOT NULL,
  currency               TEXT NOT NULL DEFAULT 'EUR',
  promo_code             TEXT NOT NULL DEFAULT '',
  weight_g               INTEGER NOT NULL DEFAULT 0,
  sumup_checkout_id      TEXT,
  sumup_transaction_id   TEXT,
  sumup_transaction_code TEXT,
  test_mode              INTEGER NOT NULL DEFAULT 0,
  stock_issue            INTEGER NOT NULL DEFAULT 0,  -- 1 si un article n'était plus en stock au moment du paiement
  carrier                TEXT NOT NULL DEFAULT '',
  tracking_number        TEXT NOT NULL DEFAULT '',
  tracking_url           TEXT NOT NULL DEFAULT '',
  note                   TEXT NOT NULL DEFAULT '',
  paid_at                TEXT,
  shipped_at             TEXT,
  created_at             TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at             TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE order_items (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id         INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id       INTEGER,
  variant_id       INTEGER,
  name             TEXT NOT NULL,
  variant_label    TEXT NOT NULL DEFAULT '',
  sku              TEXT NOT NULL DEFAULT '',
  image_key        TEXT,
  unit_price_cents INTEGER NOT NULL,
  quantity         INTEGER NOT NULL,
  weight_g         INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX idx_orders_status ON orders(status, created_at);
CREATE INDEX idx_orders_checkout ON orders(sumup_checkout_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);

-- Livraison : gratuite dans l'UE (comme indiqué dans la FAQ), modifiable plus tard dans l'admin
INSERT OR IGNORE INTO settings (key, value) VALUES ('shipping_price_cents', '0');
INSERT OR IGNORE INTO settings (key, value) VALUES ('free_shipping_threshold_cents', '');
INSERT OR IGNORE INTO settings (key, value) VALUES ('shipping_countries', 'AT,BE,BG,HR,CY,CZ,DK,EE,FI,FR,DE,GR,HU,IE,IT,LV,LT,LU,MT,NL,PL,PT,RO,SK,SI,ES,SE');
