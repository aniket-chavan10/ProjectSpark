-- Allow Best Team of the Month in monthly_cards (player_id is NULL for best_team rows).
ALTER TABLE monthly_cards
  MODIFY COLUMN category ENUM('best_batsman','best_bowler','best_allrounder','best_fielder','best_team') NOT NULL,
  MODIFY COLUMN player_id INT NULL;
