DELETE FROM activity_items WHERE kind IN ('post_reaction', 'post_comment', 'post_comment_reply', 'post_comment_mention');
DROP INDEX IF EXISTS activity_items_by_post;
DROP INDEX IF EXISTS activity_items_shared_post;
ALTER TABLE activity_items DROP COLUMN IF EXISTS post_comment_id;

DROP TABLE IF EXISTS post_comment_reactions;
DROP TABLE IF EXISTS post_comments;
DROP TABLE IF EXISTS post_reactions;
ALTER TABLE posts DROP COLUMN IF EXISTS allow_reactions;
ALTER TABLE posts DROP COLUMN IF EXISTS comments_private;
ALTER TABLE posts DROP COLUMN IF EXISTS allow_anonymous_replies;
ALTER TABLE posts DROP COLUMN IF EXISTS allow_comments;

-- A post for a few people must not reach more of them once the lists go. The
-- server from before shows 'close' to its author alone, so nothing is lost and
-- nothing gets out.
UPDATE posts p SET visibility = 'close'
WHERE p.visibility = 'custom'
   OR EXISTS (SELECT 1 FROM post_audience a WHERE a.post_id = p.id AND a.rule = 'hide');
DROP TABLE IF EXISTS post_audience;
ALTER TABLE posts DROP CONSTRAINT IF EXISTS posts_visibility_check;
ALTER TABLE posts ADD CONSTRAINT posts_visibility_check
    CHECK (visibility IN ('public', 'contacts', 'close'));
