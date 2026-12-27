-- People who make games, mods, themes and filters for others (#753,
-- docs/tech/creators.md), and the computers they send them from.

CREATE TABLE creators (
    -- Apart from the account: what is public of a creator never says which one it is.
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    -- In every seal of theirs, so it does not change.
    handle        TEXT NOT NULL UNIQUE CHECK (handle ~ '^[a-z0-9-]{3,30}$'),
    name          TEXT NOT NULL,
    about         TEXT NOT NULL DEFAULT '',
    site          TEXT NOT NULL DEFAULT '',
    avatar_id     UUID REFERENCES media_objects(id) ON DELETE SET NULL,
    -- Which text of the rules they said yes to, and when.
    terms         INT NOT NULL,
    terms_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- The third one closes the account.
    strikes       INT NOT NULL DEFAULT 0 CHECK (strikes >= 0),
    closed_at     TIMESTAMPTZ,
    closed_reason TEXT NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Who may become one while that is only for some (CREATORS_OPEN=false).
CREATE TABLE creators_invited (
    user_id    UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    invited_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A command line that is signed in. Only the hash of its token is here, and the
-- token opens nothing but what a creator does with their own creations.
CREATE TABLE creator_computers (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id   UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    name         TEXT NOT NULL,
    token_hash   BYTEA NOT NULL UNIQUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_used_at TIMESTAMPTZ
);
CREATE INDEX creator_computers_creator_idx ON creator_computers (creator_id);

-- A computer that asks to be let in, for ten minutes at most. The person types a
-- short code: it is found by its first half, and the second half is what has to be
-- right, so that wrong ones can be counted against the very request they are for.
CREATE TABLE creator_logins (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    first_half   TEXT NOT NULL UNIQUE,
    second_hash  BYTEA NOT NULL,
    -- What the computer asks with, whether somebody said yes.
    secret_hash  BYTEA NOT NULL UNIQUE,
    name         TEXT NOT NULL,
    -- Of the network it asks from, to tell whoever approves whether it is theirs.
    network_hash BYTEA,
    state        TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'allowed', 'denied')),
    wrong        INT NOT NULL DEFAULT 0,
    creator_id   UUID REFERENCES creators(id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at   TIMESTAMPTZ NOT NULL
);
CREATE INDEX creator_logins_expires_idx ON creator_logins (expires_at);

-- Somebody who does not want to see anything of a creator's.
CREATE TABLE creator_blocks (
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, creator_id)
);

-- The handles and the ids of whoever left. Nobody else gets them: a phone that
-- has something of theirs would take the next one for a new version of it. Only a
-- hash stays, so that this says nothing of who they were.
CREATE TABLE creator_names_gone (
    name_hash BYTEA PRIMARY KEY,
    gone_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
