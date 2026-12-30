-- Adds full public profile & social links columns to teams.
-- Safe to apply via: npm run db:upgrade -- --yes

ALTER TABLE teams
  ADD COLUMN tagline       VARCHAR(120) NULL AFTER logo,
  ADD COLUMN bio           VARCHAR(500) NULL AFTER tagline,
  ADD COLUMN home_ground   VARCHAR(160) NULL AFTER bio,
  ADD COLUMN founded_year  SMALLINT UNSIGNED NULL AFTER home_ground,
  ADD COLUMN instagram_url VARCHAR(255) NULL AFTER founded_year,
  ADD COLUMN youtube_url   VARCHAR(255) NULL AFTER instagram_url,
  ADD COLUMN facebook_url  VARCHAR(255) NULL AFTER youtube_url,
  ADD COLUMN contact_phone VARCHAR(20) NULL AFTER facebook_url;
