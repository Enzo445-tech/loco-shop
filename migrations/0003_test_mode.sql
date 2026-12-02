-- Mode test des paiements (1 = compte sandbox SumUp, 0 = vrais paiements)
INSERT OR IGNORE INTO settings (key, value) VALUES ('payment_test_mode', '1');
