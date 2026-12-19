-- Resumable uploads (#535): a session per file being sent in blocks. The
-- bytes so far live in a staging file; this row says what they are for.
CREATE TABLE media_uploads (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    filename     TEXT NOT NULL,
    content_type TEXT NOT NULL,
    size_bytes   BIGINT NOT NULL CHECK (size_bytes > 0),
    width        INT,
    height       INT,
    duration_ms  INT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at   TIMESTAMPTZ NOT NULL
);
CREATE INDEX media_uploads_owner_idx ON media_uploads (owner_id);
CREATE INDEX media_uploads_expires_idx ON media_uploads (expires_at);
