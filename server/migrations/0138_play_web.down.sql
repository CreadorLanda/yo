ALTER TABLE play_people DROP COLUMN IF EXISTS watching;
DELETE FROM play_tables WHERE game LIKE 'web:%';
DROP INDEX IF EXISTS idx_play_tables_web;
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_web_check;
ALTER TABLE play_tables DROP COLUMN IF EXISTS web_seats;
ALTER TABLE play_tables DROP COLUMN IF EXISTS web_name;
ALTER TABLE play_tables DROP COLUMN IF EXISTS web_build;
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca', 'ludo'));
