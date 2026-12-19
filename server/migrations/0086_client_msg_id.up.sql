-- The id the sender's device gave a message before it knew the server's.
-- A retry after a lost response carries the same id, so the server can hand
-- back the message it already stored instead of writing a second one.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS client_msg_id TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS messages_client_msg_id_uniq
    ON messages (chat_id, sender_id, client_msg_id)
    WHERE client_msg_id IS NOT NULL;
