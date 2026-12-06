-- Poids de l'emballage d'expédition propre à chaque produit (carton / enveloppe + petits cadeaux)
ALTER TABLE products ADD COLUMN ship_pack_g INTEGER NOT NULL DEFAULT 0;
