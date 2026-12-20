ALTER TABLE story_collab_members DROP COLUMN IF EXISTS reminded_at;
ALTER TABLE push_devices DROP COLUMN IF EXISTS locale;
ALTER TABLE activity_items DROP COLUMN IF EXISTS collab_id;
