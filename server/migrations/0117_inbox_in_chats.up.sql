-- What someone does not want to be told, by kind of activity: 'quiet' keeps it
-- in the activity tab without a push, 'off' leaves it out. No row: everything.
CREATE TABLE IF NOT EXISTS activity_rules (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind    TEXT NOT NULL,
    level   TEXT NOT NULL CHECK (level IN ('quiet', 'off')),
    PRIMARY KEY (user_id, kind)
);

-- Conversations at Instagram and Facebook stand among the chats of here (#337),
-- unless in_chats says otherwise.
ALTER TABLE integration_social ADD COLUMN IF NOT EXISTS in_chats BOOLEAN NOT NULL DEFAULT TRUE;

-- Like any chat, one can be pinned, muted and archived, and its row says what
-- was said last. last_sealed is the first words of it, closed with the public
-- keys of the person's phones: only they open it, and this server cannot.
-- Nothing before that is kept.
ALTER TABLE integration_threads ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMPTZ;
ALTER TABLE integration_threads ADD COLUMN IF NOT EXISTS muted BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE integration_threads ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;
ALTER TABLE integration_threads ADD COLUMN IF NOT EXISTS last_sealed TEXT NOT NULL DEFAULT '';
ALTER TABLE integration_threads ADD COLUMN IF NOT EXISTS last_kind TEXT NOT NULL DEFAULT '';

-- A photo on its way into one of them. The app fetches it from here, with the
-- token, until it goes.
CREATE TABLE IF NOT EXISTS integration_sends (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token   TEXT NOT NULL UNIQUE,
    until   TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS integration_sends_until ON integration_sends (until);
CREATE INDEX IF NOT EXISTS integration_sends_user ON integration_sends (user_id);
