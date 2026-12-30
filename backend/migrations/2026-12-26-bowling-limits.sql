-- Adds optional per-round / per-match bowling quota rules.
-- NULL max_overs_per_bowler = standard 1/5th rule (Math.ceil(total_overs / 5)).
-- NULL max_bowlers_at_max   = unlimited bowlers may reach max_overs_per_bowler.
-- Example: 5 overs, max_overs_per_bowler = 2, max_bowlers_at_max = 1 => one bowler may bowl 2 overs, rest max 1 each (2-1-1-1).
-- Safe to apply via: npm run db:upgrade -- --yes

ALTER TABLE tournament_matches
  ADD COLUMN max_overs_per_bowler TINYINT UNSIGNED NULL AFTER overs,
  ADD COLUMN max_bowlers_at_max   TINYINT UNSIGNED NULL AFTER max_overs_per_bowler;

ALTER TABLE matches
  ADD COLUMN max_overs_per_bowler TINYINT UNSIGNED NULL AFTER total_overs,
  ADD COLUMN max_bowlers_at_max   TINYINT UNSIGNED NULL AFTER max_overs_per_bowler;
