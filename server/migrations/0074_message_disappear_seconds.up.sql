-- Each message keeps the disappearing timer it was sent under.
--
-- The clock used to start only for the ids named in a read receipt, and the
-- app names one: the last message. Everything else in a disappearing chat
-- never got a deadline. Reading now starts the clock for every timed message
-- up to the one read, and "timed" has to be a property of the message: one
-- written before the timer was turned on was never promised to go, and
-- turning the timer off must not save one that was.
--
-- No backfill. Which messages came after a timer notice cannot be told in
-- SQL when bodies are encrypted at rest, and guessing wrong deletes history
-- someone meant to keep.
ALTER TABLE messages
    ADD COLUMN IF NOT EXISTS disappear_seconds INT NOT NULL DEFAULT 0;
