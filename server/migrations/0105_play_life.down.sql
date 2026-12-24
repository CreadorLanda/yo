-- What was opened, marked or searched for in the game goes with it.

DELETE FROM play_tables    WHERE game = 'life';
DELETE FROM play_favorites WHERE game = 'life';
DELETE FROM play_queue     WHERE game = 'life';

ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_queue DROP CONSTRAINT IF EXISTS play_queue_game_check;
ALTER TABLE play_queue ADD CONSTRAINT play_queue_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4'));
