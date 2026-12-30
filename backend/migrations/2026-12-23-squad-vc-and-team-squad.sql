-- Adds vice-captain and default team squad metadata so team admins can manage
-- their squad (XI, reserves, captain, vice-captain, keeper) before applying to any tournament.

ALTER TABLE teams_squad
  ADD COLUMN batting_order   TINYINT UNSIGNED NULL AFTER is_playing,
  ADD COLUMN jersey_number   SMALLINT UNSIGNED NULL AFTER batting_order,
  ADD COLUMN is_captain      TINYINT(1) NOT NULL DEFAULT 0 AFTER jersey_number,
  ADD COLUMN is_vice_captain TINYINT(1) NOT NULL DEFAULT 0 AFTER is_captain,
  ADD COLUMN is_keeper       TINYINT(1) NOT NULL DEFAULT 0 AFTER is_vice_captain;

ALTER TABLE tournament_squads
  ADD COLUMN is_vice_captain TINYINT(1) NOT NULL DEFAULT 0 AFTER is_captain;

ALTER TABLE match_squads
  ADD COLUMN is_vice_captain TINYINT(1) NOT NULL DEFAULT 0 AFTER is_captain;
