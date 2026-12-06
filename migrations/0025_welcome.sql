-- Pop-up de bienvenue : un code promo unique par e-mail
ALTER TABLE promo_codes ADD COLUMN email TEXT;                       -- code réservé à cette adresse (forme normalisée), sinon NULL
ALTER TABLE promo_codes ADD COLUMN first_order INTEGER NOT NULL DEFAULT 0; -- 1 = seulement pour une première commande
ALTER TABLE promo_codes ADD COLUMN source TEXT NOT NULL DEFAULT '';  -- 'welcome' = créé par la pop-up (caché de la liste des codes)

CREATE TABLE welcome_signups (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  email        TEXT NOT NULL,              -- telle que saisie (minuscules)
  email_norm   TEXT NOT NULL,              -- forme normalisée (sans +étiquette, sans points Gmail) : une seule inscription par boîte
  consent      INTEGER NOT NULL DEFAULT 0, -- accepte de recevoir les e-mails de la boutique
  token        TEXT NOT NULL,              -- lien de confirmation (mode « lien à cliquer »)
  status       TEXT NOT NULL DEFAULT 'pending', -- pending (lien pas encore cliqué) | confirmed (code créé)
  promo_code   TEXT,
  sends        INTEGER NOT NULL DEFAULT 0, -- e-mails envoyés (limité, contre le spam)
  last_sent_at TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  confirmed_at TEXT
);
CREATE UNIQUE INDEX welcome_once ON welcome_signups (email_norm);
CREATE UNIQUE INDEX welcome_token ON welcome_signups (token);
CREATE INDEX welcome_created ON welcome_signups (created_at);
CREATE INDEX promo_source ON promo_codes (source);
