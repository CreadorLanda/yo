-- Disappearing messages are hard-deleted, and nothing may stand in the way
-- (#561). Three references blocked the sweep's DELETE, and since one failed
-- row fails the statement, no message expired at all:
--
-- * last_read_message_id is a high-water mark ("read up to here"), compared
--   with ids, never joined. Reading a message starts its clock, so the one
--   that expires is usually exactly someone's mark. It no longer has to
--   point at a row that still exists; unread counts read the same.
-- * A reply keeps living when what it answered goes: it loses the quote.
-- * An achievement keeps its award when its evidence goes.
ALTER TABLE chat_participants
    DROP CONSTRAINT IF EXISTS chat_participants_last_read_message_id_fkey;

ALTER TABLE messages
    DROP CONSTRAINT IF EXISTS messages_reply_to_id_fkey,
    ADD CONSTRAINT messages_reply_to_id_fkey
        FOREIGN KEY (reply_to_id) REFERENCES messages(id) ON DELETE SET NULL;

ALTER TABLE group_achievement_awards
    ALTER COLUMN evidence_message_id DROP NOT NULL,
    DROP CONSTRAINT IF EXISTS group_achievement_awards_evidence_message_id_fkey,
    ADD CONSTRAINT group_achievement_awards_evidence_message_id_fkey
        FOREIGN KEY (evidence_message_id) REFERENCES messages(id) ON DELETE SET NULL;
