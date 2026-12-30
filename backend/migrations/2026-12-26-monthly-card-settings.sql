-- Schedule settings for automatically announcing Monthly Stars (defaults to the 3rd of each month).
CREATE TABLE IF NOT EXISTS monthly_card_settings (
  id                 TINYINT UNSIGNED NOT NULL DEFAULT 1,
  announce_day       TINYINT UNSIGNED NOT NULL DEFAULT 3,
  auto_enabled       TINYINT(1) NOT NULL DEFAULT 1,
  last_announced_key CHAR(7) NULL,
  updated_by         INT NULL,
  updated_at         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT IGNORE INTO monthly_card_settings (id, announce_day, auto_enabled) VALUES (1, 3, 1);
