-- Offres automatiques (sans code) : produit offert, remise, livraison offerte
CREATE TABLE offers (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  name               TEXT NOT NULL,                    -- nom interne (admin)
  public_text        TEXT NOT NULL DEFAULT '',         -- texte montré au client (anglais)
  type               TEXT NOT NULL CHECK (type IN ('gift', 'discount', 'free_shipping')),
  min_qty            INTEGER NOT NULL DEFAULT 0,       -- nombre d'articles minimum
  min_subtotal_cents INTEGER NOT NULL DEFAULT 0,       -- montant minimum
  category_id        INTEGER,                          -- vide = tous les produits comptent
  gift_variant_id    INTEGER,                          -- cadeau : article (variante) offert
  gift_qty           INTEGER NOT NULL DEFAULT 1,
  value_type         TEXT NOT NULL DEFAULT 'percent' CHECK (value_type IN ('percent', 'amount')),
  value              INTEGER NOT NULL DEFAULT 0,       -- % ou centimes
  starts_at          TEXT,
  ends_at            TEXT,
  active             INTEGER NOT NULL DEFAULT 1,
  uses               INTEGER NOT NULL DEFAULT 0,
  created_at         TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Commandes : transporteur choisi, offres appliquées ; lignes cadeau
ALTER TABLE orders ADD COLUMN shipping_method TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN offers TEXT NOT NULL DEFAULT '';
ALTER TABLE order_items ADD COLUMN is_gift INTEGER NOT NULL DEFAULT 0;
