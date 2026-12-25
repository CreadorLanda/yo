-- One activity entry for many people: "Ana and 30 others reacted to your
-- story" instead of thirty-one entries.
--
--   grouped   the entry is shared: one per person told, kind and story
--   people    how many are in it now; at 0 (everyone took it back) it is hidden
--   seq       where it stands in the list after moving up. NULL: at its id.
--             Drawn from the same sequence as the ids, so both compare.
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS grouped BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS people INT NOT NULL DEFAULT 1;
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS seq BIGINT;

CREATE UNIQUE INDEX IF NOT EXISTS activity_items_shared
    ON activity_items (user_id, kind, story_id) WHERE grouped;
CREATE INDEX IF NOT EXISTS activity_items_order
    ON activity_items (user_id, (COALESCE(seq, id)) DESC);
DROP INDEX IF EXISTS activity_items_user;

-- Who is in a shared entry. member tells people apart; it is not the account of
-- someone anonymous, whose actor_id is NULL. left_at keeps whoever took it back:
-- reacting again is not news twice.
CREATE TABLE IF NOT EXISTS activity_members (
    item_id    BIGINT NOT NULL REFERENCES activity_items(id) ON DELETE CASCADE,
    member     UUID NOT NULL,
    actor_id   UUID REFERENCES users(id) ON DELETE CASCADE,
    comment_id BIGINT,
    detail     TEXT NOT NULL DEFAULT '',
    preview    TEXT NOT NULL DEFAULT '',
    at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    left_at    TIMESTAMPTZ,
    PRIMARY KEY (item_id, member)
);
CREATE INDEX IF NOT EXISTS activity_members_latest ON activity_members (item_id, at DESC) WHERE left_at IS NULL;
CREATE INDEX IF NOT EXISTS activity_members_actor ON activity_members (actor_id);

-- When a story was counted in its author's summary of the stories that ended.
ALTER TABLE stories ADD COLUMN IF NOT EXISTS recap_at TIMESTAMPTZ;

-- Entries about the same thing at a connected app (#337), told as one until they
-- are read: "5 new e-mails". people counts them. A new one after that starts a
-- new entry.
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS topic TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX IF NOT EXISTS activity_items_topic
    ON activity_items (user_id, kind, topic) WHERE topic <> '' AND read_at IS NULL;

-- The id the service gives the person, to leave out what they did themselves.
ALTER TABLE integration_connections ADD COLUMN IF NOT EXISTS account_ref TEXT NOT NULL DEFAULT '';

-- What someone wants to hear about from each app they connected. target is the
-- repository or the board it is about, empty for the whole account.
-- subscription_id is the provider's: two events can share one.
CREATE TABLE IF NOT EXISTS integration_events (
    user_id         UUID NOT NULL,
    toolkit         TEXT NOT NULL,
    event           TEXT NOT NULL,
    target          TEXT NOT NULL DEFAULT '',
    target_name     TEXT NOT NULL DEFAULT '',
    subscription_id TEXT NOT NULL,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, toolkit, event, target),
    FOREIGN KEY (user_id, toolkit) REFERENCES integration_connections(user_id, toolkit) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS integration_events_subscription ON integration_events (subscription_id);

-- Calls ring unless someone turns them off. They were off by default, so the
-- rows that still look the way they were made are turned on; whoever changed
-- another switch has made a choice, and keeps it.
ALTER TABLE notification_prefs ALTER COLUMN calls SET DEFAULT TRUE;
UPDATE notification_prefs SET calls = TRUE
WHERE NOT calls AND messages AND groups AND stories AND lives;

-- Instagram and Facebook (#337), for each account of theirs that is connected.
--   page_*     the Facebook page that posts and answers; empty for Instagram
--   auto_*     what is published there without asking each time
--   inbox      whether its messages are looked for. Neither tells us of one, so
--              look_at is when to look next, news_at when there was one last,
--              and fails how many looks in a row were refused
CREATE TABLE IF NOT EXISTS integration_social (
    user_id       UUID NOT NULL,
    toolkit       TEXT NOT NULL,
    page_id       TEXT NOT NULL DEFAULT '',
    page_name     TEXT NOT NULL DEFAULT '',
    auto_stories  BOOLEAN NOT NULL DEFAULT FALSE,
    auto_posts    BOOLEAN NOT NULL DEFAULT FALSE,
    auto_channels BOOLEAN NOT NULL DEFAULT FALSE,
    inbox         BOOLEAN NOT NULL DEFAULT TRUE,
    looked_at     TIMESTAMPTZ,
    look_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    news_at       TIMESTAMPTZ,
    fails         INT NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, toolkit),
    FOREIGN KEY (user_id, toolkit) REFERENCES integration_connections(user_id, toolkit) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS integration_social_look ON integration_social (look_at) WHERE inbox;

-- A conversation there. Never what was said: only with whom, when, and how much
-- of it is new. last_in_at is their last message, which opens the 24 hours in
-- which it can be answered, and read_at the last one the person has seen.
CREATE TABLE IF NOT EXISTS integration_threads (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL,
    toolkit     TEXT NOT NULL,
    ref         TEXT NOT NULL,
    person_id   TEXT NOT NULL DEFAULT '',
    person_name TEXT NOT NULL DEFAULT '',
    updated_at  TIMESTAMPTZ NOT NULL,
    last_in_at  TIMESTAMPTZ,
    last_at     TIMESTAMPTZ NOT NULL,
    mine        BOOLEAN NOT NULL DEFAULT FALSE,
    unread      INT NOT NULL DEFAULT 0,
    read_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, toolkit, ref),
    FOREIGN KEY (user_id, toolkit) REFERENCES integration_social(user_id, toolkit) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS integration_threads_list ON integration_threads (user_id, last_at DESC);

-- A story or a post on its way there.
--   token      lets the service fetch the files, while it is on its way
--   parts      how many stories a long video makes, and part the one it is on
--   container  what was handed over and is not published yet
CREATE TABLE IF NOT EXISTS integration_shares (
    id         UUID PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    toolkit    TEXT NOT NULL,
    kind       TEXT NOT NULL,
    caption    TEXT NOT NULL DEFAULT '',
    media      UUID[] NOT NULL DEFAULT '{}',
    overlay    UUID,
    token      TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'queued',
    reason     TEXT NOT NULL DEFAULT '',
    parts      INT NOT NULL DEFAULT 0,
    part       INT NOT NULL DEFAULT 0,
    container  TEXT NOT NULL DEFAULT '',
    attempts   INT NOT NULL DEFAULT 0,
    due_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    ended_at   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS integration_shares_due ON integration_shares (due_at) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS integration_shares_mine ON integration_shares (user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS integration_shares_token ON integration_shares (token);
