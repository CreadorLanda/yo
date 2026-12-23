DROP INDEX IF EXISTS idx_play_tables_chat;
DROP INDEX IF EXISTS idx_play_tables_place;
DELETE FROM play_tables WHERE origin IN ('call', 'live');
ALTER TABLE play_tables DROP COLUMN IF EXISTS place_id;
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_origin_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_origin_check
    CHECK (origin IN ('table', 'match'));
