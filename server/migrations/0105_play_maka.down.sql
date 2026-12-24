-- Back to the old name.
ALTER TABLE play_tables    DROP CONSTRAINT IF EXISTS play_tables_game_check;
ALTER TABLE play_favorites DROP CONSTRAINT IF EXISTS play_favorites_game_check;
ALTER TABLE play_queue     DROP CONSTRAINT IF EXISTS play_queue_game_check;

UPDATE play_tables SET game = 'uno',
    state = CASE WHEN state #>> '{event,kind}' = 'maka' THEN jsonb_set(state, '{event,kind}', '"uno"') ELSE state END
WHERE game = 'maka';
UPDATE play_favorites SET game = 'uno' WHERE game = 'maka';
UPDATE play_queue     SET game = 'uno' WHERE game = 'maka';

ALTER TABLE play_tables    ADD CONSTRAINT play_tables_game_check    CHECK (game IN ('uno', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_favorites ADD CONSTRAINT play_favorites_game_check CHECK (game IN ('uno', 'chess', 'checkers', 'connect4'));
ALTER TABLE play_queue     ADD CONSTRAINT play_queue_game_check     CHECK (game IN ('uno', 'chess', 'checkers', 'connect4'));
