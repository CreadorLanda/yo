DROP INDEX IF EXISTS idx_posts_stories_until;
ALTER TABLE posts DROP COLUMN IF EXISTS stories_until;
