-- State that the mods of a chat share: votes, a list, a game. An ordered list of
-- sealed entries for each chat, which make no notification and no line in it. The
-- server sees who wrote and how much, and not which mod it is of.
CREATE TABLE chat_shared (
    chat_id    UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    -- One more for each entry of this chat: a phone tells from a gap that it missed one.
    seq        BIGINT NOT NULL,
    sender_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body       TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (chat_id, seq)
);
CREATE INDEX chat_shared_created_idx ON chat_shared (created_at);

-- The last number given in each chat. It goes on when entries go.
CREATE TABLE chat_shared_last (
    chat_id UUID PRIMARY KEY REFERENCES chats(id) ON DELETE CASCADE,
    seq     BIGINT NOT NULL
);
