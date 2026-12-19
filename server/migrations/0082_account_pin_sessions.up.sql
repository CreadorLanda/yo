-- Account PIN + active sessions (#585, sections 1-2).
-- The account PIN is opt-in: pin_hash is NULL until the user sets one.
-- Only an Argon2id hash peppered with the server OTP pepper is stored --
-- never the PIN itself. pin_attempts/pin_locked_until implement the
-- progressive lockout after repeated failures.
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS pin_hash TEXT,
    ADD COLUMN IF NOT EXISTS pin_set_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS pin_attempts INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS pin_locked_until TIMESTAMPTZ;

-- Last refresh (or login) per session row. Rotation inserts a fresh row,
-- so this moves on every refresh without an extra write per request.
ALTER TABLE sessions
    ADD COLUMN IF NOT EXISTS last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- One-time codes used to reset a forgotten account PIN via the verified
-- email address. Mirrors email_verifications / phone_change_challenges.
CREATE TABLE IF NOT EXISTS pin_reset_challenges (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email       TEXT NOT NULL,
    code_hash   BYTEA NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    attempts    INTEGER NOT NULL DEFAULT 0,
    consumed_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS pin_reset_challenges_user_idx
    ON pin_reset_challenges(user_id, created_at DESC);
