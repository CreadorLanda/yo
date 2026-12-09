-- 0071_close_friends.up.sql
-- A person's close-friends list, and how its stories look to the people on it.
--
--   close_friends       who is on the list. A story with visibility 'close'
--                       reaches exactly these people, as the list stands when
--                       they look, not when the story was posted.
--   close_friend_lists  the list's own look: the ring colour its stories get
--                       (random when the list is first used), and an optional
--                       name and emoji shown on those stories.

CREATE TABLE IF NOT EXISTS close_friends (
    owner_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (owner_id, friend_id),
    CHECK (owner_id <> friend_id)
);

-- Account deletion cascades through the friend side too.
CREATE INDEX IF NOT EXISTS close_friends_by_friend ON close_friends (friend_id);

CREATE TABLE IF NOT EXISTS close_friend_lists (
    owner_id   UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    name       TEXT NOT NULL DEFAULT '' CHECK (char_length(name) <= 40),
    emoji      TEXT NOT NULL DEFAULT '' CHECK (char_length(emoji) <= 16),
    color      TEXT NOT NULL CHECK (color ~ '^#[0-9A-F]{6}$'),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE close_friends IS
    'Close-friends lists: who gets a story shared with visibility close.';
COMMENT ON TABLE close_friend_lists IS
    'The ring colour, name and emoji of a close-friends list.';
