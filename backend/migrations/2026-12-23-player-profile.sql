-- Adds full cricket player profile fields to players_core.
-- All new columns are nullable/defaulted so existing player rows stay valid.
-- You can also apply this safely via: npm run db:upgrade -- --yes

ALTER TABLE players_core
  ADD COLUMN first_name       VARCHAR(60) NULL AFTER players_name,
  ADD COLUMN middle_name      VARCHAR(60) NULL AFTER first_name,
  ADD COLUMN last_name        VARCHAR(60) NULL AFTER middle_name,
  ADD COLUMN date_of_birth    DATE NULL AFTER profile_picture,
  ADD COLUMN playing_role     VARCHAR(30) NULL AFTER date_of_birth,
  ADD COLUMN batting_style    VARCHAR(20) NULL AFTER playing_role,
  ADD COLUMN bowling_arm      VARCHAR(20) NULL AFTER batting_style,
  ADD COLUMN bowling_style    VARCHAR(40) NULL AFTER bowling_arm,
  ADD COLUMN batting_position VARCHAR(30) NULL AFTER bowling_style,
  ADD COLUMN is_wicket_keeper TINYINT(1) NOT NULL DEFAULT 0 AFTER batting_position,
  ADD COLUMN jersey_number    SMALLINT UNSIGNED NULL AFTER is_wicket_keeper,
  ADD COLUMN city             VARCHAR(80) NULL AFTER jersey_number,
  ADD COLUMN bio              VARCHAR(400) NULL AFTER city;
