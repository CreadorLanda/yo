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

-- Calls ring unless someone turns them off. They were off by default, so the
-- rows that still look the way they were made are turned on; whoever changed
-- another switch has made a choice, and keeps it.
ALTER TABLE notification_prefs ALTER COLUMN calls SET DEFAULT TRUE;
UPDATE notification_prefs SET calls = TRUE
WHERE NOT calls AND messages AND groups AND stories AND lives;
