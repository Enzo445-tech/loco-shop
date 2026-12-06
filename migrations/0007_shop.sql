-- Codes promo
CREATE TABLE promo_codes (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  code               TEXT NOT NULL UNIQUE COLLATE NOCASE,
  type               TEXT NOT NULL CHECK (type IN ('percent', 'amount', 'shipping')),
  value              INTEGER NOT NULL DEFAULT 0,      -- % ou centimes
  min_subtotal_cents INTEGER NOT NULL DEFAULT 0,
  starts_at          TEXT,
  ends_at            TEXT,
  max_uses           INTEGER,
  uses               INTEGER NOT NULL DEFAULT 0,
  active             INTEGER NOT NULL DEFAULT 1,
  created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);
