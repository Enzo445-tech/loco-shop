-- Étiquette sur la photo des cartes produit (ex. -30%, NEW, LIMITED)
ALTER TABLE products ADD COLUMN badge_on INTEGER NOT NULL DEFAULT 1;
ALTER TABLE products ADD COLUMN badge_text TEXT NOT NULL DEFAULT '';
