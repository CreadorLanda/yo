-- A post stays on its author's profile. Until this moment it is also among the
-- stories, for as long as its author chose. The ones from before get a day.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS stories_until TIMESTAMPTZ;
UPDATE posts SET stories_until = created_at + INTERVAL '24 hours' WHERE stories_until IS NULL;
ALTER TABLE posts
    ALTER COLUMN stories_until SET DEFAULT NOW() + INTERVAL '24 hours',
    ALTER COLUMN stories_until SET NOT NULL;

-- The feed asks for the few that are still there.
CREATE INDEX IF NOT EXISTS idx_posts_stories_until ON posts (stories_until);
