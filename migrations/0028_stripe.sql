-- Passage de SumUp à Stripe : identifiant du paiement Stripe (PaymentIntent, « pi_… »)
-- Les anciennes colonnes sumup_* restent (commandes d'essai déjà payées avec SumUp).
ALTER TABLE orders ADD COLUMN stripe_intent_id TEXT;
ALTER TABLE gift_cards ADD COLUMN stripe_intent_id TEXT;
CREATE INDEX idx_orders_stripe ON orders(stripe_intent_id);
CREATE INDEX gift_stripe ON gift_cards(stripe_intent_id);
