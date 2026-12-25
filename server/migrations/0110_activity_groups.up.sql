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
