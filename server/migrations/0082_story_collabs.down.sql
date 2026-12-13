-- 0082_story_collabs.down.sql
-- Contributions are real stories: they go with the collab (ON DELETE CASCADE).
DELETE FROM stories WHERE collab_id IS NOT NULL;
ALTER TABLE stories DROP CONSTRAINT IF EXISTS stories_collab_audience;
DROP INDEX IF EXISTS stories_by_collab;
ALTER TABLE stories DROP COLUMN IF EXISTS audience_owner_id, DROP COLUMN IF EXISTS collab_id;
DROP TABLE IF EXISTS story_collab_members;
DROP TABLE IF EXISTS story_collabs;
