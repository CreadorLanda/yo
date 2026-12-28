-- The name that a phone gave to what it publishes, before it knew the server's.
-- An answer that got lost used to be a failure on the phone, and trying again
-- published the same thing twice (#815). Now the same name is the same thing.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE stories ADD COLUMN IF NOT EXISTS client_id TEXT;
ALTER TABLE channel_posts ADD COLUMN IF NOT EXISTS client_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS posts_client_id_uniq ON posts (author_id, client_id) WHERE client_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS stories_client_id_uniq ON stories (author_id, client_id) WHERE client_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS channel_posts_client_id_uniq ON channel_posts (channel_id, author_id, client_id) WHERE client_id IS NOT NULL;
