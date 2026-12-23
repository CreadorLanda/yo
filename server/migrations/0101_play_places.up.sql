-- A game inside a call or a live: the table belongs to it, uses its voice and
-- video, and is seen by whoever is there.
ALTER TABLE play_tables DROP CONSTRAINT IF EXISTS play_tables_origin_check;
ALTER TABLE play_tables ADD CONSTRAINT play_tables_origin_check
    CHECK (origin IN ('table', 'match', 'call', 'live'));

-- The call's or the live's id. No foreign key: which table it points at
-- depends on origin, and a finished call has nothing to cascade.
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS place_id UUID;

-- One game at a time in each.
CREATE UNIQUE INDEX IF NOT EXISTS idx_play_tables_place
    ON play_tables (place_id) WHERE closed_at IS NULL AND place_id IS NOT NULL;
-- The tables opened from a chat, for the game card in it.
CREATE INDEX IF NOT EXISTS idx_play_tables_chat
    ON play_tables (chat_id) WHERE closed_at IS NULL AND chat_id IS NOT NULL;
