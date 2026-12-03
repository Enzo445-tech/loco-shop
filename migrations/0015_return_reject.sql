-- Refus d'un retour : motif choisi dans l'admin et message libre, repris dans l'e-mail au client
ALTER TABLE return_requests ADD COLUMN reject_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE return_requests ADD COLUMN reject_note TEXT NOT NULL DEFAULT '';
