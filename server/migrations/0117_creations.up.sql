-- What creators make: each creation, its versions with their files, and what is
-- on its way in. The files themselves are on disk, by their hash
-- (internal/platform/packstore).

CREATE TABLE creations (
    id           TEXT PRIMARY KEY,
    -- NULL for the games of the team, which the server carries.
    creator_id   UUID REFERENCES creators(id) ON DELETE CASCADE,
    kind         TEXT NOT NULL CHECK (kind IN ('game', 'mod', 'theme', 'filter')),
    -- The version in the gallery. NULL until there is one, and after it was taken out.
    build        UUID,
    listed       BOOLEAN NOT NULL DEFAULT TRUE,
    off_at       TIMESTAMPTZ,
    off_reason   TEXT NOT NULL DEFAULT '',
    featured_at  TIMESTAMPTZ,
    -- How many people said yes to it. Who they are is written nowhere.
    users        BIGINT NOT NULL DEFAULT 0,
    -- As the lists show it, from the manifest of the version in the gallery.
    name         TEXT NOT NULL DEFAULT '',
    category     TEXT NOT NULL DEFAULT 'other',
    card         JSONB,
    -- Small letters without accents: the name, what it is, its words and who made it.
    search       TEXT NOT NULL DEFAULT '',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- When it first came to the gallery, and when it last changed there.
    published_at TIMESTAMPTZ,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    shown        BOOLEAN NOT NULL GENERATED ALWAYS AS
                 (listed AND off_at IS NULL AND card IS NOT NULL AND (build IS NOT NULL OR creator_id IS NULL)) STORED
);
CREATE INDEX creations_creator_idx ON creations (creator_id);
CREATE INDEX creations_used_idx ON creations (users DESC, id DESC) WHERE shown;
CREATE INDEX creations_new_idx ON creations (published_at DESC, id DESC) WHERE shown;

-- An account can go in more than one way, and each takes with it, in the same
-- breath, the right of anybody else to its names.
CREATE FUNCTION keep_creator_name() RETURNS trigger AS $$
BEGIN
    INSERT INTO creator_names_gone (name_hash) VALUES (sha256(convert_to('handle' || E'\n' || OLD.handle, 'UTF8'))) ON CONFLICT DO NOTHING;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_keep_creator_name AFTER DELETE ON creators FOR EACH ROW EXECUTE FUNCTION keep_creator_name();

CREATE FUNCTION keep_creation_name() RETURNS trigger AS $$
BEGIN
    INSERT INTO creator_names_gone (name_hash) VALUES (sha256(convert_to('id' || E'\n' || OLD.id, 'UTF8'))) ON CONFLICT DO NOTHING;
    RETURN OLD;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER trg_keep_creation_name AFTER DELETE ON creations FOR EACH ROW EXECUTE FUNCTION keep_creation_name();

CREATE TABLE creation_versions (
    build        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- No reference: what is tried on one's own phone may not be anybody's yet.
    creation_id  TEXT NOT NULL,
    -- NULL when whoever made it left while others were still playing it.
    creator_id   UUID REFERENCES creators(id) ON DELETE SET NULL,
    channel      TEXT NOT NULL CHECK (channel IN ('public', 'beta', 'dev')),
    kind         TEXT NOT NULL CHECK (kind IN ('game', 'mod', 'theme', 'filter')),
    release      TEXT NOT NULL,
    -- The release as a number, so that later ones are higher.
    number       BIGINT NOT NULL,
    state        TEXT NOT NULL CHECK (state IN ('checking', 'review', 'approved', 'public', 'testing',
                                                'refused', 'withdrawn', 'replaced', 'off', 'expired')),
    -- What it was before it was switched off, to go back to.
    state_before TEXT,
    manifest     JSONB NOT NULL,
    findings     JSONB NOT NULL DEFAULT '[]',
    -- From the creator to whoever reviews it.
    notes        TEXT NOT NULL DEFAULT '',
    hash         TEXT NOT NULL CHECK (hash ~ '^[0-9a-f]{64}$'),
    size         BIGINT NOT NULL,
    permissions  TEXT[] NOT NULL DEFAULT '{}',
    network      TEXT[] NOT NULL DEFAULT '{}',
    age_rating   TEXT NOT NULL,
    -- The seal as it was signed, and never signed again without the old signature holding.
    seal         TEXT,
    signature    TEXT,
    key          TEXT,
    -- Published without a person looking first: 'due' until one does.
    sample       TEXT CHECK (sample IN ('due', 'done')),
    session_id   UUID,
    -- FALSE once its files were let go of. It cannot be gone back to.
    kept         BOOLEAN NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    decided_at   TIMESTAMPTZ,
    decided_by   UUID REFERENCES users(id) ON DELETE SET NULL,
    -- A person looked at it and said yes, now or after it was out.
    seen         BOOLEAN NOT NULL DEFAULT FALSE,
    -- What whoever decided says to the creator.
    reason       TEXT NOT NULL DEFAULT '',
    checklist    JSONB,
    published_at TIMESTAMPTZ,
    expires_at   TIMESTAMPTZ
);
CREATE INDEX creation_versions_creation_idx ON creation_versions (creation_id, created_at DESC);
CREATE INDEX creation_versions_creator_idx ON creation_versions (creator_id);
CREATE INDEX creation_versions_hash_idx ON creation_versions (creation_id, hash);
CREATE INDEX creation_versions_session_idx ON creation_versions (session_id) WHERE session_id IS NOT NULL;
CREATE INDEX creation_versions_queue_idx ON creation_versions (created_at) WHERE state = 'review' OR sample = 'due';
CREATE INDEX creation_versions_expires_idx ON creation_versions (expires_at) WHERE state = 'testing';
-- One of each at a time, whatever two requests do at once.
CREATE UNIQUE INDEX creation_versions_public_idx ON creation_versions (creation_id) WHERE state = 'public';
CREATE UNIQUE INDEX creation_versions_review_idx ON creation_versions (creation_id) WHERE state = 'review';
CREATE UNIQUE INDEX creation_versions_beta_idx ON creation_versions (creation_id) WHERE state = 'testing' AND channel = 'beta';

CREATE TABLE creation_files (
    build  UUID NOT NULL REFERENCES creation_versions(build) ON DELETE CASCADE,
    path   TEXT NOT NULL,
    sha256 TEXT NOT NULL,
    size   BIGINT NOT NULL,
    PRIMARY KEY (build, path)
);
CREATE INDEX creation_files_sha_idx ON creation_files (sha256);

-- A folder on a computer, open on the phone of the same person. A day at most.
CREATE TABLE creation_sessions (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    kind       TEXT NOT NULL CHECK (kind IN ('game', 'mod', 'theme', 'filter')),
    name       TEXT NOT NULL,
    -- One more each time something was saved on the computer.
    turn       INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX creation_sessions_creator_idx ON creation_sessions (creator_id);
CREATE INDEX creation_sessions_expires_idx ON creation_sessions (expires_at);

-- A version on its way in: what it will have, and which files are still to come.
CREATE TABLE creation_uploads (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id  UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    channel     TEXT NOT NULL CHECK (channel IN ('public', 'beta', 'dev')),
    session_id  UUID REFERENCES creation_sessions(id) ON DELETE CASCADE,
    notes       TEXT NOT NULL DEFAULT '',
    size        BIGINT NOT NULL,
    -- Set while it is being looked at, so that it is only once.
    checking_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX creation_uploads_creator_idx ON creation_uploads (creator_id);
CREATE INDEX creation_uploads_expires_idx ON creation_uploads (expires_at);

CREATE TABLE creation_upload_files (
    upload_id UUID NOT NULL REFERENCES creation_uploads(id) ON DELETE CASCADE,
    path      TEXT NOT NULL,
    sha256    TEXT NOT NULL,
    size      BIGINT NOT NULL,
    -- They sent these bytes, now or before. A hash alone does not give anybody a file.
    sent      BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (upload_id, path)
);
CREATE INDEX creation_upload_files_sha_idx ON creation_upload_files (sha256);

-- What no phone runs any more. It stays when the creation and its creator are
-- gone: leaving is no way to have something dangerous run again.
CREATE TABLE creation_off (
    id          BIGSERIAL PRIMARY KEY,
    creation_id TEXT NOT NULL,
    -- NULL: every version.
    build       UUID,
    reason      TEXT NOT NULL DEFAULT '',
    -- It went off because its creator was closed, and comes back if they do.
    with_creator BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    lifted_at   TIMESTAMPTZ
);
CREATE INDEX creation_off_creation_idx ON creation_off (creation_id) WHERE lifted_at IS NULL;

-- One row. The number of the list of what is off goes up with every change of it.
CREATE TABLE creation_off_seq (
    one BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (one),
    seq BIGINT NOT NULL
);
INSERT INTO creation_off_seq (seq) VALUES (0);

CREATE TABLE creation_favorites (
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, creation_id)
);

CREATE TABLE creation_blocks (
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, creation_id)
);

CREATE TABLE creation_reports (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creation_id TEXT NOT NULL REFERENCES creations(id) ON DELETE CASCADE,
    -- The version that was in the gallery, or in test, when it was told.
    build       UUID,
    reporter_id UUID REFERENCES users(id) ON DELETE SET NULL,
    reason      TEXT NOT NULL CHECK (reason IN ('privacy', 'unsafe', 'sexual', 'hate', 'spam', 'copy', 'broken', 'other')),
    note        TEXT NOT NULL DEFAULT '',
    outcome     TEXT CHECK (outcome IN ('nothing', 'off', 'strike')),
    answer      TEXT NOT NULL DEFAULT '',
    closed_by   UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at   TIMESTAMPTZ
);
CREATE INDEX creation_reports_open_idx ON creation_reports (created_at) WHERE closed_at IS NULL;
-- One open report for each person and creation. Telling it again changes that one.
CREATE UNIQUE INDEX creation_reports_once_idx ON creation_reports (creation_id, reporter_id) WHERE closed_at IS NULL;
