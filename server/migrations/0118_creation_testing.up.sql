-- Versions tried by a few people before they are reviewed (#754). Whoever
-- accepts is told, before that, what the creator will see: their name, the
-- version they have, how it ran and its errors. Nowhere else does a creator learn
-- who uses something.

CREATE TABLE creation_testers (
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    state       TEXT NOT NULL CHECK (state IN ('invited', 'in')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    joined_at   TIMESTAMPTZ,
    PRIMARY KEY (creation_id, user_id)
);
CREATE INDEX creation_testers_user_idx ON creation_testers (user_id);

-- A link that lets people in. The code is not here, only its hash: the server
-- makes the code again from the id when its creator asks to see it.
CREATE TABLE creation_invites (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    code_hash   BYTEA NOT NULL UNIQUE,
    uses        INT NOT NULL CHECK (uses > 0),
    used        INT NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX creation_invites_creation_idx ON creation_invites (creation_id);

-- How a version ran for one tester in one day.
CREATE TABLE creation_runs (
    build      UUID NOT NULL REFERENCES creation_versions(build) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day        DATE NOT NULL,
    opened     INT NOT NULL DEFAULT 0,
    seconds    INT NOT NULL DEFAULT 0,
    -- Frames a second, weighed by how long it ran.
    fps        REAL,
    device     JSONB NOT NULL DEFAULT '{}',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (build, user_id, day)
);

-- What broke, counted: the same error of a version is one row. Of a version in
-- the gallery there is one only when somebody chose to send it, and it says
-- nothing of who.
CREATE TABLE creation_errors (
    id          BIGSERIAL PRIMARY KEY,
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    build       UUID NOT NULL REFERENCES creation_versions(build) ON DELETE CASCADE,
    mark        BYTEA NOT NULL,
    message     TEXT NOT NULL,
    stack       TEXT NOT NULL DEFAULT '',
    device      TEXT NOT NULL DEFAULT '',
    count       BIGINT NOT NULL DEFAULT 1,
    first_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (build, mark)
);
CREATE INDEX creation_errors_creation_idx ON creation_errors (creation_id, last_at DESC, id DESC);

CREATE TABLE creation_feedback (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creation_id  TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    build        UUID NOT NULL REFERENCES creation_versions(build) ON DELETE CASCADE,
    user_id      UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text         TEXT NOT NULL,
    -- The hash of the picture, which is on disk beside the packages and only
    -- comes out for the creator.
    picture      TEXT,
    picture_type TEXT,
    device       TEXT NOT NULL DEFAULT '',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX creation_feedback_creation_idx ON creation_feedback (creation_id, created_at DESC, id DESC);
CREATE INDEX creation_feedback_picture_idx ON creation_feedback (picture) WHERE picture IS NOT NULL;
