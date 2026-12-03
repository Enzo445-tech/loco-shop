-- Commandes manuelles (vente hors site : en main propre, salon, message…)
-- source : 'web' (payée sur le site via SumUp) ou 'manual' (créée dans l'admin, payée hors site)
ALTER TABLE orders ADD COLUMN source TEXT NOT NULL DEFAULT 'web';
-- Moyen de paiement d'une commande manuelle (Espèces, Virement…)
ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT '';
