-- When the person last had a connection open. Written when their last socket
-- closes; shown to contacts only as far as the privacy settings allow.
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
