DROP INDEX IF EXISTS messages_client_msg_id_uniq;
ALTER TABLE messages DROP COLUMN IF EXISTS client_msg_id;
