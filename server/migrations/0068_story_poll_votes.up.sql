-- 0068_story_poll_votes.up.sql
-- Votes on a poll story.
--
-- A poll story's question and options live in its caption; nothing recorded
-- who picked what, so the options were drawn but could not be tapped.
--
-- One vote per person per poll, changed by overwriting the row. `sticker`
-- names the poll within the story: 0 today, when a story carries one poll,
-- and the index of the poll once a story can carry several.

CREATE TABLE IF NOT EXISTS story_poll_votes (
    story_id    UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sticker     SMALLINT NOT NULL DEFAULT 0 CHECK (sticker >= 0),
    option      SMALLINT NOT NULL CHECK (option >= 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (story_id, sticker, user_id)
);

COMMENT ON TABLE story_poll_votes IS
    'One row per (story, poll, person): the option that person picked.';
