-- 0070_story_question_answers.up.sql
-- Answers to a question sticker on a story.
--
-- An answer used to go out as a private chat message, so the answers to one
-- question ended up scattered across chats and the author had no one place
-- to read them, or to pick one to share. They are kept with the story now.
--
-- `sticker` is the question's index in the story's sticker list, as for poll
-- votes. Someone may answer the same question more than once.

CREATE TABLE IF NOT EXISTS story_question_answers (
    id          BIGSERIAL PRIMARY KEY,
    story_id    UUID NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sticker     SMALLINT NOT NULL DEFAULT 0 CHECK (sticker >= 0),
    body        TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS story_question_answers_story_idx
    ON story_question_answers (story_id, created_at DESC);

COMMENT ON TABLE story_question_answers IS
    'Answers to the question stickers on a story; read by its author only.';
