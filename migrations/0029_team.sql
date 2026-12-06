-- Comptes de l'équipe : profils, rôles, appareils de confiance, historique

CREATE TABLE staff_roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  perms TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO staff_roles (id, name, is_admin, perms) VALUES
  (1, 'Administrateur', 1, '{}'),
  (2, 'Préparation colis', 0, '{"postmark":2,"orders":1,"products":1,"stock":1}'),
  (3, 'Service client', 0, '{"orders":1,"prices":1,"messages":2,"returns":2,"customers":1}');

CREATE TABLE staff (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT '',          -- nom d'icône, vide = initiales
  initials TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'dark',       -- dark / light / grey / pale
  role_id INTEGER NOT NULL DEFAULT 1,
  is_owner INTEGER NOT NULL DEFAULT 0,      -- la propriétaire (toujours administratrice, jamais désactivable)
  active INTEGER NOT NULL DEFAULT 1,
  pin_hash TEXT,                            -- PBKDF2, jamais le code lui-même
  pin_salt TEXT,
  pin_checked_at TEXT,                      -- dernier rappel mensuel réussi
  pin_remind_after TEXT,                    -- « Plus tard »
  epoch INTEGER NOT NULL DEFAULT 0,         -- changé = toutes ses sessions coupées
  failed INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  last_login_at TEXT,
  last_app TEXT,
  disabled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE staff_devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash TEXT NOT NULL,                 -- SHA-256 du jeton gardé dans le cookie de l'appareil
  label TEXT NOT NULL DEFAULT '',           -- « iPad · Safari », renommable
  place TEXT NOT NULL DEFAULT '',           -- ville approximative à la demande
  status TEXT NOT NULL DEFAULT 'pending',   -- pending / approved / refused / revoked
  pair_code TEXT NOT NULL DEFAULT '',
  app TEXT NOT NULL DEFAULT 'admin',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  approved_at TEXT,
  approved_by INTEGER,
  last_seen_at TEXT,
  last_staff_id INTEGER
);
CREATE INDEX idx_staff_devices_status ON staff_devices (status, created_at);

CREATE TABLE staff_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  staff_id INTEGER,
  app TEXT NOT NULL DEFAULT 'admin',        -- admin / postmark
  kind TEXT NOT NULL DEFAULT 'action',      -- action / login / security / team
  text TEXT NOT NULL,
  order_id INTEGER,
  device_id INTEGER
);
CREATE INDEX idx_staff_log_at ON staff_log (at);
CREATE INDEX idx_staff_log_staff ON staff_log (staff_id, at);
CREATE INDEX idx_staff_log_order ON staff_log (order_id);
