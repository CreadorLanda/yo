-- Back to the old references. Rows that now point at deleted messages are
-- cleared first, or the constraints could not be added.
DELETE FROM group_achievement_awards WHERE evidence_message_id IS NULL;
ALTER TABLE group_achievement_awards
    DROP CONSTRAINT IF EXISTS group_achievement_awards_evidence_message_id_fkey,
    ALTER COLUMN evidence_message_id SET NOT NULL,
    ADD CONSTRAINT group_achievement_awards_evidence_message_id_fkey
        FOREIGN KEY (evidence_message_id) REFERENCES messages(id) ON DELETE RESTRICT;

ALTER TABLE messages
    DROP CONSTRAINT IF EXISTS messages_reply_to_id_fkey,
    ADD CONSTRAINT messages_reply_to_id_fkey
        FOREIGN KEY (reply_to_id) REFERENCES messages(id);

UPDATE chat_participants SET last_read_message_id = NULL
WHERE last_read_message_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.id = last_read_message_id);
ALTER TABLE chat_participants
    ADD CONSTRAINT chat_participants_last_read_message_id_fkey
        FOREIGN KEY (last_read_message_id) REFERENCES messages(id);
