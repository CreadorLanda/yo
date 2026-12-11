-- Anonymous conversations (#211, #513): direct and group, with media and a
-- server-enforced expiry.
--
-- Not end-to-end encrypted, on purpose. Group E2EE hands every member the
-- sender's key bound to their identity, so a modified client could unmask an
-- alias. Here the server holds who is who, the same way story anon threads
-- (0023) do, and never serialises it for an alias: not to other members, not
-- to admins.

CREATE TABLE IF NOT EXISTS anon_conversations (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind            TEXT NOT NULL CHECK (kind IN ('dm', 'group')),
    title           TEXT NOT NULL DEFAULT '',
    -- Never serialised: for a group it would name the first admin, for a DM
    -- the person who started it.
    created_by      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Direct only: who it was started with. With created_by, one anonymous
    -- DM per pair and direction, so a block cannot be dodged by starting over.
    dm_target       UUID REFERENCES users(id) ON DELETE CASCADE,
    -- How long a message lives, applied to messages sent from now on.
    ttl_seconds     INT NOT NULL DEFAULT 86400 CHECK (ttl_seconds BETWEEN 300 AND 86400),
    -- Group invite link. Rotatable; NULL for direct conversations.
    invite_token    TEXT UNIQUE,
    next_alias      INT NOT NULL DEFAULT 1,
    -- Set once every participant of a DM has revealed: the normal chat it
    -- became.
    chat_id         UUID REFERENCES chats(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_anon_dm_pair
    ON anon_conversations (created_by, dm_target) WHERE kind = 'dm';

CREATE TABLE IF NOT EXISTS anon_participants (
    -- What everyone else sees instead of the user id.
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES anon_conversations(id) ON DELETE CASCADE,
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Anónimo#N. NULL for someone who joined under their name.
    alias_no        INT,
    -- One-way: an alias may become known, never the reverse. In a DM it is
    -- also the consent to become a normal chat.
    revealed        BOOLEAN NOT NULL DEFAULT FALSE,
    role            TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    status          TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('invited', 'active', 'left', 'removed', 'banned')),
    -- Direct only. Silent, like a story anon-thread block: the other side is
    -- never told, their messages just stop arriving.
    blocked_at      TIMESTAMPTZ,
    last_read_id    BIGINT NOT NULL DEFAULT 0,
    joined_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (conversation_id, alias_no)
);

-- One current seat per person. Someone who leaves and comes back gets a new
-- row, not the old one: reusing it would tie a name chosen on return to the
-- alias's earlier messages.
CREATE UNIQUE INDEX IF NOT EXISTS idx_anon_participants_current
    ON anon_participants (conversation_id, user_id) WHERE status IN ('invited', 'active');

CREATE INDEX IF NOT EXISTS idx_anon_participants_user
    ON anon_participants (user_id, status);

CREATE TABLE IF NOT EXISTS anon_messages (
    id              BIGSERIAL PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES anon_conversations(id) ON DELETE CASCADE,
    participant_id  UUID NOT NULL REFERENCES anon_participants(id) ON DELETE CASCADE,
    body            TEXT NOT NULL DEFAULT '',
    media_id        UUID REFERENCES media_objects(id) ON DELETE SET NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_anon_messages_conv ON anon_messages (conversation_id, id);
CREATE INDEX IF NOT EXISTS idx_anon_messages_expiry ON anon_messages (expires_at);
CREATE INDEX IF NOT EXISTS idx_anon_messages_participant ON anon_messages (participant_id, created_at);

-- Reports keep a copy of what was reported, with the real sender: the
-- messages themselves expire within a day, and moderation needs to see who.
CREATE TABLE IF NOT EXISTS anon_reports (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES anon_conversations(id) ON DELETE CASCADE,
    reporter_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reported_user   UUID REFERENCES users(id) ON DELETE SET NULL,
    reason          TEXT NOT NULL DEFAULT '',
    evidence        JSONB NOT NULL DEFAULT '[]',
    status          TEXT NOT NULL DEFAULT 'open',
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_anon_reports_status ON anon_reports (status, created_at DESC);
