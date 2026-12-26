-- Games that run in a closed page, played at a table (#770). The game is
-- 'web:<id>', for ours and for those of creators.
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_game_check
    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4', 'burro', 'sueca', 'ludo') OR game LIKE 'web:_%');

-- What the table began with: the build that people have open, what the game was
-- called and how many play at once. A new release changes nothing for them.
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS web_build TEXT;
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS web_name TEXT;
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS web_seats SMALLINT;
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_web_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_web_check
    CHECK (CASE WHEN game LIKE 'web:%'
        THEN web_build IS NOT NULL AND web_name IS NOT NULL AND COALESCE(web_seats BETWEEN 1 AND 8, FALSE)
        ELSE web_build IS NULL AND web_name IS NULL AND web_seats IS NULL END);

-- The files of a build stay for as long as somebody is playing it.
CREATE INDEX IF NOT EXISTS idx_play_tables_web
    ON play_tables (web_build) WHERE closed_at IS NULL AND web_build IS NOT NULL;

-- Came only to watch: a seat that is freed is not for them.
ALTER TABLE play_people ADD COLUMN IF NOT EXISTS watching BOOLEAN NOT NULL DEFAULT FALSE;
