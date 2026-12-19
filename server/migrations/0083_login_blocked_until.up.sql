-- "That was not me" blocks fresh logins for 24h (#585 §2).
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS login_blocked_until TIMESTAMPTZ;
