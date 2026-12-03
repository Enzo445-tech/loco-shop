-- Étiquettes : la colonne sert maintenant à Sendcloud (numéro du colis), plus à Boxtal
ALTER TABLE orders RENAME COLUMN boxtal_order_id TO label_id;
