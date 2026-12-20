DROP TABLE IF EXISTS pin_reset_challenges;
ALTER TABLE sessions DROP COLUMN IF EXISTS last_used_at;
ALTER TABLE users
    DROP COLUMN IF EXISTS pin_locked_until,
    DROP COLUMN IF EXISTS pin_attempts,
    DROP COLUMN IF EXISTS pin_set_at,
    DROP COLUMN IF EXISTS pin_hash;
