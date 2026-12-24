ALTER TABLE stories DROP COLUMN IF EXISTS recap_at;
DELETE FROM activity_items WHERE kind IN ('story_reaction', 'story_comment', 'story_recap');
DROP TABLE IF EXISTS activity_members;
CREATE INDEX IF NOT EXISTS activity_items_user ON activity_items (user_id, id DESC);
DROP INDEX IF EXISTS activity_items_order;
DROP INDEX IF EXISTS activity_items_shared;
ALTER TABLE activity_items DROP COLUMN IF EXISTS seq;
ALTER TABLE activity_items DROP COLUMN IF EXISTS people;
ALTER TABLE activity_items DROP COLUMN IF EXISTS grouped;
