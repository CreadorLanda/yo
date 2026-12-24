-- A ranking for each table game. Points move only when a game ends at the
-- server, in the same transaction as its result.
CREATE TABLE IF NOT EXISTS play_ratings (
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game        TEXT NOT NULL,
    points      INT  NOT NULL DEFAULT 1000,
    played      INT  NOT NULL DEFAULT 0,
    won         INT  NOT NULL DEFAULT 0,
    drawn       INT  NOT NULL DEFAULT 0,
    -- Wins in a row now, and the most there ever were.
    streak      INT  NOT NULL DEFAULT 0,
    best_streak INT  NOT NULL DEFAULT 0,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, game)
);
CREATE INDEX IF NOT EXISTS idx_play_ratings_game ON play_ratings (game, points DESC);

-- Who sees me in it. Friends are who I have an accepted direct chat with;
-- being shown to everyone is something each person turns on.
ALTER TABLE play_settings ADD COLUMN IF NOT EXISTS ranking TEXT NOT NULL DEFAULT 'friends'
    CHECK (ranking IN ('friends', 'everyone', 'nobody'));
