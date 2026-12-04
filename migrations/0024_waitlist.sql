-- Liste d'attente des drops : e-mails des personnes qui veulent être prévenues à l'ouverture
CREATE TABLE waitlist (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  drop_key    TEXT NOT NULL,              -- p:<id produit>, s:<id section de l'accueil>, reopen (réouverture de la boutique)
  email       TEXT NOT NULL,              -- en minuscules
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  notified_at TEXT,                       -- e-mail parti (une seule fois)
  status      TEXT NOT NULL DEFAULT ''    -- résultat de l'envoi : sent, failed, not_configured, disabled
);
CREATE UNIQUE INDEX waitlist_once ON waitlist (drop_key, email);
CREATE INDEX waitlist_pending ON waitlist (notified_at, drop_key);
