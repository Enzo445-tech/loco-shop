-- Date de dernière modification d'un produit (plan du site pour Google)
ALTER TABLE products ADD COLUMN updated_at TEXT;
UPDATE products SET updated_at = created_at;
