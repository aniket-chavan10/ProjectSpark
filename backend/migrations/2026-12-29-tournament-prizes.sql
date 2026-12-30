-- Tournament prizes (1st–4th cash + trophy, special awards like Player of Tournament / Best Batter / Bowler / Fielder / Player of Match, and custom prizes)
-- Plus multiple sponsors per prize (name, photo, role, contribution).

CREATE TABLE IF NOT EXISTS tournament_prizes (
  id             INT NOT NULL AUTO_INCREMENT,
  tournament_id  INT NOT NULL,
  prize_group    ENUM('position','award','custom') NOT NULL DEFAULT 'position',
  prize_key      VARCHAR(40) NOT NULL,
  title          VARCHAR(100) NOT NULL,
  cash_amount    INT UNSIGNED NULL,
  prize_text     VARCHAR(160) NULL,
  has_trophy     TINYINT(1) NOT NULL DEFAULT 0,
  sort_order     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tournament_prize_key (tournament_id, prize_key),
  KEY ix_tp_tournament (tournament_id),
  CONSTRAINT fk_tprizes_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS tournament_prize_sponsors (
  id            INT NOT NULL AUTO_INCREMENT,
  prize_id      INT NOT NULL,
  name          VARCHAR(120) NOT NULL,
  photo         VARCHAR(255) NULL,
  contribution  VARCHAR(100) NULL,
  role          ENUM('cash','trophy','gift','both') NOT NULL DEFAULT 'cash',
  sort_order    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_tps_prize (prize_id),
  CONSTRAINT fk_tps_prize FOREIGN KEY (prize_id) REFERENCES tournament_prizes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
