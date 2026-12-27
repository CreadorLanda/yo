-- Posts and reels take what stories already had: who sees one, comments and
-- reactions.
--
--   visibility 'close'    the author's close-friends list, as it stands now
--   visibility 'custom'   only the people on the post's allow list
--   post_audience         the two lists of a post, as story_audience is for a
--                         story: allow (only share with) and hide (hide from)
ALTER TABLE posts DROP CONSTRAINT IF EXISTS posts_visibility_check;
ALTER TABLE posts ADD CONSTRAINT posts_visibility_check
    CHECK (visibility IN ('public', 'contacts', 'close', 'custom'));

CREATE TABLE IF NOT EXISTS post_audience (
    post_id  UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rule     TEXT NOT NULL CHECK (rule IN ('allow', 'hide')),
    PRIMARY KEY (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS post_audience_by_user ON post_audience (user_id);

-- What the author lets people do. A post stays on the profile, so comments
-- without a name are off until its author allows them.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS allow_comments BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS allow_anonymous_replies BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS comments_private BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS allow_reactions BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE IF NOT EXISTS post_reactions (
    post_id    UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji      TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (post_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS post_reactions_by_user ON post_reactions (user_id);

-- One level of replies: parent_id is always a comment without one. author_id
-- is kept for an anonymous comment too, to delete it and to moderate it, and
-- is never sent.
CREATE TABLE IF NOT EXISTS post_comments (
    id           BIGSERIAL PRIMARY KEY,
    post_id      UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    author_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_id    BIGINT REFERENCES post_comments(id) ON DELETE CASCADE,
    body         TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS post_comments_by_post ON post_comments (post_id, id);
CREATE INDEX IF NOT EXISTS post_comments_by_parent ON post_comments (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS post_comments_by_author ON post_comments (author_id);

CREATE TABLE IF NOT EXISTS post_comment_reactions (
    comment_id BIGINT NOT NULL REFERENCES post_comments(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    emoji      TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (comment_id, user_id, emoji)
);
CREATE INDEX IF NOT EXISTS post_comment_reactions_by_user ON post_comment_reactions (user_id);

-- The activity of a post: post_id is a channel's post or a profile's, as the
-- kind says, and an entry many people share is one per post as it is per story.
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS post_comment_id BIGINT;
CREATE UNIQUE INDEX IF NOT EXISTS activity_items_shared_post
    ON activity_items (user_id, kind, post_id) WHERE grouped;
CREATE INDEX IF NOT EXISTS activity_items_by_post ON activity_items (post_id) WHERE post_id IS NOT NULL;
