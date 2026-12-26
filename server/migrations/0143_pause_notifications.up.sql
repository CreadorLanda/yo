-- A pause for every notification of an account, until a moment (#718). NULL, or
-- a moment gone by, means not paused: nothing has to run when it ends.
ALTER TABLE notification_prefs ADD COLUMN IF NOT EXISTS paused_until TIMESTAMPTZ;
