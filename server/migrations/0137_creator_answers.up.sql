-- What creators say back to the team, about something that was refused or switched
-- off, or about their account. A closed account can still write here, and it goes with
-- the account.
CREATE TABLE creator_answers (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    creator_id  UUID NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
    -- What it is about. NULL when it is about the account.
    creation_id TEXT,
    build       UUID,
    text        TEXT NOT NULL,
    answer      TEXT NOT NULL DEFAULT '',
    closed_by   UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at   TIMESTAMPTZ
);
CREATE INDEX creator_answers_creator_idx ON creator_answers (creator_id, created_at DESC);
CREATE INDEX creator_answers_open_idx ON creator_answers (created_at, id) WHERE closed_at IS NULL;
