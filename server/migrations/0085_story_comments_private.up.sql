-- A story whose comments only the author reads (and each commenter, their own).
-- Off by default: every existing story keeps its public comments.
ALTER TABLE stories
    ADD COLUMN IF NOT EXISTS comments_private BOOLEAN NOT NULL DEFAULT FALSE;
