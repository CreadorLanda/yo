-- Goes up by one each time somebody changes their character, so that a phone that
-- was away does not put an old one over a newer one (docs/tech/api.md, Users).
ALTER TABLE users ADD COLUMN look_turn BIGINT NOT NULL DEFAULT 0;
UPDATE users SET look_turn = 1 WHERE look IS NOT NULL;
