-- Sueca. It takes four people, so it never waits in the queue for two.
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca'));
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca'));
