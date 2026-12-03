-- Étiquette Boxtal d'une commande : id de l'envoi chez Boxtal et prix payé (centimes, HT)
ALTER TABLE orders ADD COLUMN boxtal_order_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orders ADD COLUMN label_cost_cents INTEGER;
