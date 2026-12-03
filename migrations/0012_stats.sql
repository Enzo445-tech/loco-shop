-- Statistiques de visites, sans cookie : un visiteur = une empreinte anonyme qui change chaque jour
-- (aucune adresse IP n'est enregistrée)
CREATE TABLE stats_hits (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  day        TEXT NOT NULL,              -- AAAA-MM-JJ (heure de Paris)
  visitor    TEXT NOT NULL,              -- empreinte anonyme du jour
  path       TEXT NOT NULL,
  kind       TEXT NOT NULL DEFAULT '',   -- home, product, category, products, cart, checkout, order, page, other
  product    TEXT NOT NULL DEFAULT '',   -- adresse du produit vu
  country    TEXT NOT NULL DEFAULT '',
  referrer   TEXT NOT NULL DEFAULT '',   -- site d'origine (instagram.com…), vide = accès direct
  device     TEXT NOT NULL DEFAULT '',   -- mobile, desktop
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX stats_hits_day ON stats_hits(day);

-- Visiteurs du jour pour le globe (position approximative à la ville, effacée après 24 h)
CREATE TABLE stats_live (
  visitor   TEXT PRIMARY KEY,
  last_seen TEXT NOT NULL,
  lat       REAL,
  lon       REAL,
  city      TEXT NOT NULL DEFAULT '',
  country   TEXT NOT NULL DEFAULT '',
  path      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX stats_live_seen ON stats_live(last_seen);
