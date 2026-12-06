-- Point relais choisi par le client au paiement (JSON : code, name, address, postalCode, city, country, network)
ALTER TABLE orders ADD COLUMN pickup_point TEXT NOT NULL DEFAULT '';
-- Code d'offre Boxtal du transporteur choisi (ex. MONR-CpourToi), pour les étiquettes
ALTER TABLE orders ADD COLUMN shipping_carrier TEXT NOT NULL DEFAULT '';
