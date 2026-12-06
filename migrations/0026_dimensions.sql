-- Bloc « Size & details » de la fiche produit + « Compare with yours »
ALTER TABLE products ADD COLUMN dimensions TEXT NOT NULL DEFAULT '[]';
ALTER TABLE products ADD COLUMN compare_on INTEGER NOT NULL DEFAULT 0;
ALTER TABLE products ADD COLUMN compare_kind TEXT NOT NULL DEFAULT '';
