-- 0069_story_audience_lists.up.sql
-- Two per-story lists the author picks when sharing:
--
--   allow  "only share with": the story's whole audience is these people.
--          Goes with visibility 'custom'.
--   hide   "hide from": these people never get the story, whatever its
--          visibility, and never see it as a moment on the profile either.
--
-- One row per (story, person). A person is on at most one of the two lists
-- for a story; picking both would be a contradiction, and hide wins anyway.

ALTER TABLE stories DROP CONSTRAINT IF EXISTS stories_visibility_check;
ALTER TABLE stories ADD CONSTRAINT stories_visibility_check
    CHECK (visibility IN ('public', 'contacts', 'close', 'custom'));

CREATE TABLE IF NOT EXISTS story_audience (
    story_id  UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id   UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rule      TEXT NOT NULL CHECK (rule IN ('allow', 'hide')),
    PRIMARY KEY (story_id, user_id)
);

-- "Is this viewer hidden from / allowed on this story" is always asked with
-- both ids; the primary key answers it. Listing a person's rows (account
-- deletion cascades) uses this one.
CREATE INDEX IF NOT EXISTS story_audience_by_user ON story_audience (user_id);

COMMENT ON TABLE story_audience IS
    'Per-story audience lists: allow (only share with) and hide (hide from).';
