-- Cartes cadeaux : achetées sur le site (25 / 50 / 100 €) ou créées à la main dans l'admin
-- Sécurité : le code n'est jamais stocké en clair. code_hash (SHA-256) sert à le retrouver au paiement,
-- code_enc (chiffré AES-GCM, clé dans app_keys, jamais sauvegardée) sert seulement à l'afficher au destinataire.
CREATE TABLE gift_cards (
  id                   INTEGER PRIMARY KEY AUTOINCREMENT,
  token                TEXT NOT NULL,              -- page privée de l'acheteur (/gift-card/order/<token>)
  reveal_token         TEXT NOT NULL,              -- page du cadeau du destinataire (/gift/<reveal_token>)
  code_hash            TEXT,                       -- créé au paiement
  code_enc             TEXT,
  last4                TEXT NOT NULL DEFAULT '',
  amount_cents         INTEGER NOT NULL,
  balance_cents        INTEGER NOT NULL DEFAULT 0,
  status               TEXT NOT NULL DEFAULT 'pending', -- pending (pas encore payée) | active | disabled
  source               TEXT NOT NULL DEFAULT 'web',     -- web | manual
  test                 INTEGER NOT NULL DEFAULT 0,
  buyer_name           TEXT NOT NULL DEFAULT '',
  buyer_email          TEXT NOT NULL DEFAULT '',
  to_name              TEXT NOT NULL DEFAULT '',
  to_email             TEXT NOT NULL DEFAULT '',
  message              TEXT NOT NULL DEFAULT '',
  send_on              TEXT,                       -- jour d'envoi choisi (AAAA-MM-JJ, heure de Paris)
  send_at              TEXT,                       -- moment exact de l'envoi (UTC)
  sent_at              TEXT,
  send_status          TEXT NOT NULL DEFAULT '',   -- sent | failed | not_configured | disabled | none
  send_tries           INTEGER NOT NULL DEFAULT 0,
  revealed_at          TEXT,
  sumup_checkout_id    TEXT,
  sumup_transaction_id TEXT,
  paid_at              TEXT,
  refunded_cents       INTEGER NOT NULL DEFAULT 0,
  expires_at           TEXT,
  note                 TEXT NOT NULL DEFAULT '',
  created_at           TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at           TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX gift_token ON gift_cards (token);
CREATE UNIQUE INDEX gift_reveal ON gift_cards (reveal_token);
CREATE UNIQUE INDEX gift_code ON gift_cards (code_hash);
CREATE INDEX gift_checkout ON gift_cards (sumup_checkout_id);
CREATE INDEX gift_send ON gift_cards (status, sent_at, send_at);

-- Historique de chaque carte (achat, utilisation, remboursement, réglage du solde…)
CREATE TABLE gift_card_events (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  card_id       INTEGER NOT NULL,
  order_id      INTEGER,
  kind          TEXT NOT NULL,             -- purchase | create | use | release | refund | adjust | disable | enable | sent | edit
  amount_cents  INTEGER NOT NULL DEFAULT 0, -- négatif = retiré du solde, positif = ajouté
  balance_after INTEGER,
  detail        TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX gift_events_card ON gift_card_events (card_id, id);
CREATE INDEX gift_events_order ON gift_card_events (order_id);

-- Mauvais codes tapés (contre les essais au hasard) : 10 par heure et par adresse IP
CREATE TABLE gift_attempts (
  ip TEXT NOT NULL,
  at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX gift_attempts_ip ON gift_attempts (ip, at);

-- Commandes payées (en partie ou en totalité) avec une carte cadeau
ALTER TABLE orders ADD COLUMN gift_card_id INTEGER;
ALTER TABLE orders ADD COLUMN gift_cents INTEGER NOT NULL DEFAULT 0;          -- montant pris sur la carte
ALTER TABLE orders ADD COLUMN gift_hold INTEGER NOT NULL DEFAULT 0;           -- 1 = montant retiré du solde de la carte
ALTER TABLE orders ADD COLUMN gift_refunded_cents INTEGER NOT NULL DEFAULT 0; -- remboursé sur la carte
CREATE INDEX orders_gift ON orders (gift_card_id);
