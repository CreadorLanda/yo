-- A moment is a story its author keeps on their profile after it expires.
-- NULL means the story is not a moment. The audience is the author's own
-- choice for the profile, separate from who could watch the story itself.
ALTER TABLE stories
    ADD COLUMN moment_visibility TEXT
        CHECK (moment_visibility IN ('public', 'contacts', 'private'));

-- An author's moments, newest first, is the only way they are read.
CREATE INDEX stories_moments_by_author
    ON stories (author_id, created_at DESC, id DESC)
    WHERE moment_visibility IS NOT NULL;
