-- 0082_story_collabs.up.sql
-- Collaborative stories: one story several people add to (#280).
--
--   story_collabs         the shared story: who owns it, its audience and when
--                         it ends. Its audience is the owner's, not the
--                         contributors'.
--   story_collab_members  who is in it. The owner is a member too, so
--                         "who can post" and "who is shown" are one query.
--                         An invited person is a member with accepted_at NULL
--                         until they accept: they cannot add to it, and only
--                         the owner sees them on the list.
--
-- Every contribution is an ordinary row in stories, written by whoever made
-- it, with collab_id set. That keeps reactions, comments, polls, views and
-- deletion working unchanged; only the audience rule differs.

CREATE TABLE IF NOT EXISTS story_collabs (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL DEFAULT '' CHECK (char_length(title) <= 60),
    -- No 'custom': a per-story allow list has no meaning across authors.
    visibility  TEXT NOT NULL CHECK (visibility IN ('public', 'contacts', 'close')),
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS story_collabs_by_owner ON story_collabs (owner_id, created_at DESC);

CREATE TABLE IF NOT EXISTS story_collab_members (
    collab_id  UUID NOT NULL REFERENCES story_collabs(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- NULL while the invite waits for an answer. Set for the owner at once.
    accepted_at TIMESTAMPTZ,
    PRIMARY KEY (collab_id, user_id)
);

CREATE INDEX IF NOT EXISTS story_collab_members_by_user ON story_collab_members (user_id);

-- audience_owner_id is whose audience a contribution follows: the collab's
-- owner. NULL on every other story, which follows its own author.
ALTER TABLE stories
    ADD COLUMN IF NOT EXISTS collab_id UUID REFERENCES story_collabs(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS audience_owner_id UUID REFERENCES users(id) ON DELETE CASCADE;

ALTER TABLE stories
    ADD CONSTRAINT stories_collab_audience
    CHECK ((collab_id IS NULL) = (audience_owner_id IS NULL));

-- A collab's story, in the order it is watched.
CREATE INDEX IF NOT EXISTS stories_by_collab
    ON stories (collab_id, created_at)
    WHERE collab_id IS NOT NULL;

COMMENT ON TABLE story_collabs IS 'Collaborative stories: a shared story with the owner''s audience.';
COMMENT ON TABLE story_collab_members IS 'Who is in a collaborative story; the owner is a member, invites wait in accepted_at.';
