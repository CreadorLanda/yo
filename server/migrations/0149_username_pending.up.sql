-- An account begins with a name of the server's making, until its owner chooses
-- one. An app that was closed in between never asked for it again (#813): from
-- now on the account says so, and the app takes the sign-up up where it was.
ALTER TABLE users ADD COLUMN IF NOT EXISTS username_pending BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE users
SET username_pending = TRUE
WHERE kind = 'person'
  AND (username !~ '^[a-z0-9_]{3,20}$'
       OR (phone_hash IS NOT NULL
           AND username = 'u' || left(translate(encode(phone_hash, 'base64'), '+/', '-_'), 10)));

-- Those names had capitals, and everything that looks somebody up does it in
-- small letters: nobody could write to them. In small letters they are found,
-- also by whoever still has the old spelling.
UPDATE users u
SET username = lower(u.username)
WHERE u.username <> lower(u.username)
  AND NOT EXISTS (SELECT 1 FROM users o WHERE o.id <> u.id AND lower(o.username) = lower(u.username));
