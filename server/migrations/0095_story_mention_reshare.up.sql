-- A mentioned person adds the story they were mentioned in to their own
-- (#655). The reshare keeps where it came from: the original story while it
-- exists, and its author for good, so the author's blocks keep holding after
-- the original is deleted.
ALTER TABLE stories
    ADD COLUMN reshared_from_story_id UUID REFERENCES stories(id) ON DELETE SET NULL,
    ADD COLUMN reshared_author_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ADD COLUMN allow_mention_reshare BOOLEAN NOT NULL DEFAULT TRUE;

-- Who reshared a story, for its author.
CREATE INDEX stories_reshared_from_idx ON stories (reshared_from_story_id)
    WHERE reshared_from_story_id IS NOT NULL;

-- Whom the original author hid the original from, copied onto the reshare
-- when it is published: a reshare never shows the story to them, even once
-- the original is deleted. Kept apart from story_audience, which is the
-- resharer's own choice and theirs to read.
CREATE TABLE story_reshare_hidden (
    story_id UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (story_id, user_id)
);

-- The author's default for "let the people I mention reshare", used when a
-- publish does not say.
ALTER TABLE users
    ADD COLUMN story_mention_reshare BOOLEAN NOT NULL DEFAULT TRUE;
