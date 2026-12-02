-- Hangout rooms (#261): a place in a chat that stays open while anyone is in
-- it, which people drop into without ringing anyone.
--
-- A room belongs to a chat. The streams are end-to-end encrypted with a key the
-- devices derive from that chat, the same as calls; a room with no chat would
-- need its own key distribution first.

CREATE TABLE IF NOT EXISTS rooms (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    chat_id          UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
    -- Who opened it. Moderates it alongside the group's admins.
    owner_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- A locked room refuses anyone not already in it.
    locked           BOOLEAN NOT NULL DEFAULT FALSE,
    max_participants INT NOT NULL DEFAULT 8 CHECK (max_participants BETWEEN 2 AND 8),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at         TIMESTAMPTZ
);

-- One open room per chat. Opening where one exists joins it, and two people
-- pressing "open" at once must not end up in two rooms: the index decides.
CREATE UNIQUE INDEX IF NOT EXISTS idx_rooms_open_chat
    ON rooms (chat_id) WHERE ended_at IS NULL;

-- Rows, not a counter, so a dead phone can be found and taken out.
CREATE TABLE IF NOT EXISTS room_members (
    room_id      UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- NULL while the person is in the room.
    left_at      TIMESTAMPTZ,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Set when someone was removed. They may not come back to this room.
    kicked_at    TIMESTAMPTZ,
    PRIMARY KEY (room_id, user_id)
);

-- "Who is in this room" and "which room am I in" are asked on every join.
CREATE INDEX IF NOT EXISTS idx_room_members_present
    ON room_members (user_id) WHERE left_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_room_members_stale
    ON room_members (last_seen_at) WHERE left_at IS NULL;
