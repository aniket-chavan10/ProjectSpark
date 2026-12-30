-- Adds day-wise YouTube stream links for tournaments (e.g. Day 1, Day 2, Day 3).
-- Safe to apply multiple times or via: npm run db:upgrade -- --yes

CREATE TABLE IF NOT EXISTS tournament_streams (
  id             INT NOT NULL AUTO_INCREMENT,
  tournament_id  INT NOT NULL,
  day_number     TINYINT UNSIGNED NOT NULL,
  stream_date    DATE NULL,
  label          VARCHAR(60) NULL,
  youtube_url    VARCHAR(500) NOT NULL,
  created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_tournament_stream_day (tournament_id, day_number),
  CONSTRAINT fk_tstreams_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
