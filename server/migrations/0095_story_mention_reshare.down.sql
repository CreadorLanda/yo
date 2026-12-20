ALTER TABLE users DROP COLUMN IF EXISTS story_mention_reshare;
DROP TABLE IF EXISTS story_reshare_hidden;
DROP INDEX IF EXISTS stories_reshared_from_idx;
ALTER TABLE stories
    DROP COLUMN IF EXISTS allow_mention_reshare,
    DROP COLUMN IF EXISTS reshared_author_id,
    DROP COLUMN IF EXISTS reshared_from_story_id;
