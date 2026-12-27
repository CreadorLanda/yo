-- What people leave in a game: results on its boards, and how far they got.

CREATE TABLE creation_scores (
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    board       TEXT NOT NULL,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- The chat it was played from, which has a board of its own. NULL is the best
    -- one of this person anywhere.
    chat_id     UUID REFERENCES chats(id) ON DELETE CASCADE,
    score       DOUBLE PRECISION NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX creation_scores_best_idx ON creation_scores (creation_id, board, user_id) WHERE chat_id IS NULL;
CREATE UNIQUE INDEX creation_scores_chat_idx ON creation_scores (chat_id, creation_id, board, user_id) WHERE chat_id IS NOT NULL;

-- Progress, so that another phone goes on from there. This would be a list of who
-- plays what, so it is none: the person and the game are hashes made with a key
-- that is not in the database, and what is kept is encrypted with another.
CREATE TABLE creation_saves (
    person     BYTEA NOT NULL,
    creation   BYTEA NOT NULL,
    data       TEXT NOT NULL,
    turn       BIGINT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (person, creation)
);
CREATE INDEX creation_saves_updated_idx ON creation_saves (updated_at);
