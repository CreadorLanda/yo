-- A private group's photo is for members, and for someone who has proved
-- they hold a live invite. Previewing GET /group-invites/:code is that proof:
-- the app then fetches /api/media/:id/file by id alone, so the grant has to
-- live on the server rather than on the media URL.
CREATE TABLE group_invite_avatar_grants (
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    chat_id     UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    invite_code TEXT NOT NULL REFERENCES group_invites(code) ON DELETE CASCADE,
    granted_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, chat_id)
);

CREATE INDEX group_invite_avatar_grants_chat ON group_invite_avatar_grants (chat_id);
