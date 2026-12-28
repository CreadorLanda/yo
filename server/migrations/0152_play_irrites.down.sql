-- The version before this one cannot read these; it knows life (0145).
DELETE FROM play_queue WHERE game = 'irrites';
DELETE FROM play_favorites WHERE game = 'irrites';
DELETE FROM play_tables WHERE game = 'irrites';

ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca', 'ludo', 'life') OR game LIKE 'web:_%');
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca', 'ludo', 'life'));
ALTER TABLE play_queue DROP CONSTRAINT IF EXISTS play_queue_game_check;
ALTER TABLE play_queue ADD CONSTRAINT play_queue_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'ludo', 'life'));
