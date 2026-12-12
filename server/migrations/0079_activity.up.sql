-- The activity tab (#547): replies, mentions and channel activity, one row
-- per person told. Targets carry no foreign keys: a story expires and a post
-- can be deleted, and the entry should say "no longer available" rather
-- than vanish or block the delete.
CREATE TABLE activity_items (
    id                  BIGSERIAL PRIMARY KEY,
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id            UUID REFERENCES users(id) ON DELETE SET NULL,
    kind                TEXT NOT NULL,
    story_id            UUID,
    story_comment_id    BIGINT,
    channel_id          UUID,
    post_id             UUID,
    channel_comment_id  UUID,
    live_id             UUID,
    preview             TEXT NOT NULL DEFAULT '',
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at             TIMESTAMPTZ
);

CREATE INDEX activity_items_user ON activity_items (user_id, id DESC);
CREATE INDEX activity_items_unread ON activity_items (user_id) WHERE read_at IS NULL;

-- Followers choose, per channel, whether its posts and lives notify them.
ALTER TABLE channel_members ADD COLUMN notify BOOLEAN NOT NULL DEFAULT TRUE;
