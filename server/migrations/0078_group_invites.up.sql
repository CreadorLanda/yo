-- Group invite links (#565). The code is random, never the group's name, so
-- a link cannot be guessed from what the group is called.
CREATE TABLE group_invites (
    code        TEXT PRIMARY KEY,
    chat_id     UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    created_by  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- NULL: the link does not expire on its own.
    expires_at  TIMESTAMPTZ,
    revoked_at  TIMESTAMPTZ,
    uses        INT NOT NULL DEFAULT 0
);

CREATE INDEX group_invites_chat_active ON group_invites (chat_id) WHERE revoked_at IS NULL;
