-- Factures et avoirs (numérotation continue par année, sans trou) : servent aussi de livre des recettes
CREATE TABLE invoices (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL CHECK (kind IN ('invoice', 'credit')), -- facture ou avoir (remboursement)
  test         INTEGER NOT NULL DEFAULT 0,  -- commande de test / démo : série à part, supprimée à l'ouverture
  year         INTEGER NOT NULL,
  seq          INTEGER NOT NULL,
  number       TEXT NOT NULL UNIQUE,        -- F-2026-0001, AV-2026-0001 (TEST-… pour les essais)
  order_id     INTEGER NOT NULL,
  amount_cents INTEGER NOT NULL,            -- TTC encaissé (facture) ou remboursé (avoir, positif)
  cover_cents  INTEGER NOT NULL DEFAULT 0,  -- avoir : total remboursé sur la commande après cet avoir
  issued_at    TEXT NOT NULL,               -- date de l'encaissement / du remboursement (UTC)
  data         TEXT NOT NULL,               -- copie figée du document au moment où il est créé
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE UNIQUE INDEX invoices_once ON invoices (order_id, kind, cover_cents);
CREATE UNIQUE INDEX invoices_seq ON invoices (kind, test, year, seq);
CREATE INDEX invoices_issued ON invoices (issued_at);
