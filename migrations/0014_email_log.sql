-- Historique des e-mails (envoyés, en échec, ou pas encore partis faute de connexion Brevo)
CREATE TABLE email_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  template   TEXT NOT NULL,
  recipient  TEXT NOT NULL,
  subject    TEXT NOT NULL DEFAULT '',
  status     TEXT NOT NULL,              -- sent, failed, not_configured, test
  error      TEXT NOT NULL DEFAULT '',
  order_id   INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_email_log ON email_log(id DESC);
