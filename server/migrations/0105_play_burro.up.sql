-- Burro, and options a table keeps from one game to the next.
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro'));
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro'));
ALTER TABLE play_queue DROP CONSTRAINT IF EXISTS play_queue_game_check;
ALTER TABLE play_queue ADD CONSTRAINT play_queue_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro'));

-- Null is the usual game.
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS options JSONB;
