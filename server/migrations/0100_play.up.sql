-- Game tables (#260, #266, #501): a video room where people play UNO, chess,
-- draughts or connect four. Friends drop in, others ask, and two strangers who
-- want the same game can be put together.

CREATE TABLE IF NOT EXISTS play_tables (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    host_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game       TEXT NOT NULL CHECK (game IN ('uno', 'chess', 'checkers', 'connect4')),
    -- friends: only the host's contacts, and whoever is invited.
    -- ask: anyone may ask, the host answers. open: anyone may sit down.
    access     TEXT NOT NULL DEFAULT 'friends' CHECK (access IN ('friends', 'ask', 'open')),
    -- match: two people the queue put together. Nobody else may join it.
    origin     TEXT NOT NULL DEFAULT 'table' CHECK (origin IN ('table', 'match')),
    -- Opened from a chat: its members may sit down without asking.
    chat_id    UUID REFERENCES chats(id) ON DELETE SET NULL,
    status     TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'playing', 'finished')),
    -- The whole game, every hand in it. Never sent to a client as it is.
    state      JSONB,
    -- Goes up on every change, so a client can tell an old update from a new one.
    version    BIGINT NOT NULL DEFAULT 1,
    -- When whoever is up runs out of time.
    deadline   TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at  TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_play_tables_open
    ON play_tables (created_at DESC) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_play_tables_deadline
    ON play_tables (deadline) WHERE closed_at IS NULL AND status = 'playing';

CREATE TABLE IF NOT EXISTS play_people (
    table_id     UUID NOT NULL REFERENCES play_tables(id) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- The order people play in. In a game for two the lowest seats play and
    -- the others watch.
    seat         INT NOT NULL DEFAULT 0,
    wins         INT NOT NULL DEFAULT 0,
    -- May this person's microphone and camera reach the others. Strangers
    -- start without it.
    media_ok     BOOLEAN NOT NULL DEFAULT TRUE,
    -- Wants another game, at a table with no host to decide it.
    ready        BOOLEAN NOT NULL DEFAULT FALSE,
    joined_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at      TIMESTAMPTZ,
    kicked_at    TIMESTAMPTZ,
    PRIMARY KEY (table_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_play_people_present
    ON play_people (user_id) WHERE left_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_play_people_stale
    ON play_people (last_seen_at) WHERE left_at IS NULL;

CREATE TABLE IF NOT EXISTS play_requests (
    table_id   UUID NOT NULL REFERENCES play_tables(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status     TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (table_id, user_id)
);

CREATE TABLE IF NOT EXISTS play_invites (
    table_id   UUID NOT NULL REFERENCES play_tables(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    invited_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (table_id, user_id)
);

-- A favourite game is also "tell me when someone wants to play it".
CREATE TABLE IF NOT EXISTS play_favorites (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    game       TEXT NOT NULL CHECK (game IN ('uno', 'chess', 'checkers', 'connect4')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, game)
);
CREATE INDEX IF NOT EXISTS idx_play_favorites_game ON play_favorites (game);

CREATE TABLE IF NOT EXISTS play_settings (
    user_id         UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    notify_friends  BOOLEAN NOT NULL DEFAULT TRUE,
    -- Off until someone turns it on: a push about a stranger is asked for.
    notify_anyone   BOOLEAN NOT NULL DEFAULT FALSE,
    -- When they accepted the rules for playing with people they do not know.
    strangers_ok_at TIMESTAMPTZ,
    -- The last "someone wants to play" they got, so they do not get many.
    last_notice_at  TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS play_queue (
    user_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    game         TEXT NOT NULL CHECK (game IN ('uno', 'chess', 'checkers', 'connect4')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Set by whoever found them, and read on their next heartbeat.
    table_id     UUID REFERENCES play_tables(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_play_queue_game ON play_queue (game, created_at) WHERE table_id IS NULL;

-- People the queue does not put together again until then: one of them left
-- halfway, or reported the other.
CREATE TABLE IF NOT EXISTS play_skips (
    user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    other_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    until    TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (user_id, other_id)
);

CREATE TABLE IF NOT EXISTS play_reports (
    id          BIGSERIAL PRIMARY KEY,
    table_id    UUID REFERENCES play_tables(id) ON DELETE SET NULL,
    reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reported_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reason      TEXT NOT NULL CHECK (reason IN ('nudity', 'abuse', 'minor', 'cheating', 'spam', 'other')),
    note        TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_play_reports_reported ON play_reports (reported_id, created_at DESC);
