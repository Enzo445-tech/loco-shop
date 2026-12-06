-- Atelier : stories Instagram créées dans l'admin
CREATE TABLE atelier_stories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL DEFAULT '',
  template    TEXT NOT NULL DEFAULT 'free',
  data        TEXT NOT NULL DEFAULT '{}',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX atelier_updated ON atelier_stories (updated_at);
