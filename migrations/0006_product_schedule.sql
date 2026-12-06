-- Programmation : date d'apparition du produit et date d'ouverture des ventes (heure UTC)
ALTER TABLE products ADD COLUMN publish_at TEXT;
ALTER TABLE products ADD COLUMN sales_at TEXT;
