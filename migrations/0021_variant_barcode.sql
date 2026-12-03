-- Code-barres EAN-13 de chaque variante, créé par Postmark et gardé ici pour qu'il soit le même sur tous les appareils
ALTER TABLE variants ADD COLUMN barcode TEXT NOT NULL DEFAULT '';
CREATE INDEX idx_variants_barcode ON variants(barcode);
