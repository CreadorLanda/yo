-- When a channel comment was last edited by its author (#555); NULL if never.
ALTER TABLE channel_comments ADD COLUMN IF NOT EXISTS edited_at TIMESTAMPTZ;
