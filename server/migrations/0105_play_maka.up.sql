-- The card game gets a name of its own. Only tables on dev ever had the old one.
ALTER TABLE play_tables    DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_queue     DROP CONSTRAINT IF EXISTS play_queue_game_check;

UPDATE play_tables SET game = 'maka',
    state = CASE WHEN state #>> '{event,kind}' = 'uno' THEN jsonb_set(state, '{event,kind}', '"maka"') ELSE state END
WHERE game = 'uno';
UPDATE play_favorites SET game = 'maka' WHERE game = 'uno';
UPDATE play_queue     SET game = 'maka' WHERE game = 'uno';

ALTER TABLE play_tables    ADD CONSTRAINT play_tables_game_check    CHECK (game IN ('maka', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check CHECK (game IN ('maka', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_queue     ADD CONSTRAINT play_queue_game_check     CHECK (game IN ('maka', 'chess', 'checkers', 'connect4'));
