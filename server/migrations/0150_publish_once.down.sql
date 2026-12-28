DROP INDEX IF EXISTS channel_posts_client_id_uniq;
DROP INDEX IF EXISTS stories_client_id_uniq;
DROP INDEX IF EXISTS posts_client_id_uniq;
ALTER TABLE channel_posts DROP COLUMN IF EXISTS client_id;
ALTER TABLE stories DROP COLUMN IF EXISTS client_id;
ALTER TABLE posts DROP COLUMN IF EXISTS client_id;
