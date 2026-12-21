-- PIN key backups.
--
-- A copy of a person's end-to-end keys, sealed on their phone with a key that
-- needs both their PIN and a share only this server can compute (from
-- KEY_BACKUP_SECRET, which is not in the database). The server never sees the
-- PIN or the keys; it checks a stretched value derived from the PIN, counts
-- wrong guesses, makes each wait longer, and deletes the backup after the last.
CREATE TABLE key_backups (
    user_id      UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    salt         BYTEA       NOT NULL,
    kdf          TEXT        NOT NULL,
    auth_hash    BYTEA       NOT NULL,
    server_nonce BYTEA       NOT NULL,
    write_hash   BYTEA       NOT NULL,
    blob         BYTEA,
    failures     INT         NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
