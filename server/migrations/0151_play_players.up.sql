-- Who plays at a table, when whoever opened it chose: at a game for two in a
-- group, the seats went to whoever came first. Empty, they still do.
ALTER TABLE play_tables ADD COLUMN IF NOT EXISTS players UUID[] NOT NULL DEFAULT '{}';
