-- Monthly special cards (Best Batsman, Best Bowler, Best All-Rounder, Best Fielder of the Month).
-- Distinct from season awards; earned cards remain displayed on the player profile for the whole season.
CREATE TABLE IF NOT EXISTS monthly_cards (
  id           INT NOT NULL AUTO_INCREMENT,
  season_year  SMALLINT NOT NULL,
  card_month   TINYINT UNSIGNED NOT NULL,
  category     ENUM('best_batsman','best_bowler','best_allrounder','best_fielder') NOT NULL,
  player_id    INT NOT NULL,
  team_id      INT NULL,
  stat_line    VARCHAR(140) NULL,
  note         VARCHAR(240) NULL,
  card_status  ENUM('draft','published') NOT NULL DEFAULT 'published',
  awarded_by   INT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_monthly_card (season_year, card_month, category),
  KEY ix_mc_player (player_id, season_year),
  KEY ix_mc_season (season_year, card_month, card_status),
  CONSTRAINT fk_mc_player FOREIGN KEY (player_id) REFERENCES players_core (player_id) ON DELETE CASCADE,
  CONSTRAINT fk_mc_team FOREIGN KEY (team_id) REFERENCES teams (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
