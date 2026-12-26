-- Kota, a road through life (#728).
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca', 'ludo', 'life') OR game LIKE 'web:_%');
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca', 'ludo', 'life'));
ALTER TABLE play_queue DROP CONSTRAINT IF EXISTS play_queue_game_check;
ALTER TABLE play_queue ADD CONSTRAINT play_queue_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'ludo', 'life'));
