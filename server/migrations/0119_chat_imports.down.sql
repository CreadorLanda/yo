DROP INDEX IF EXISTS messages_import_requests;
DROP TABLE IF EXISTS message_import_answers;

DELETE FROM messages WHERE message_type = 'import_request';
ALTER TABLE messages
    DROP CONSTRAINT IF EXISTS messages_message_type_check,
    ADD CONSTRAINT messages_message_type_check
        CHECK (message_type IN ('text','image','video','audio',
                                'document','sticker','location','contact',
                                'poll','event','system','reply','game','call',
                                'nudge','wink'));

DROP TABLE IF EXISTS chat_import_files;
DROP TABLE IF EXISTS chat_import_parts;
DROP TABLE IF EXISTS chat_imports;
