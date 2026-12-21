UPDATE chats
   SET allowed_message_types = array_remove(array_remove(allowed_message_types, 'nudge'), 'wink');

-- A chat that allowed only nudges and winks would be left allowing nothing.
UPDATE chats
   SET allowed_message_types = ARRAY['text']::TEXT[]
 WHERE cardinality(allowed_message_types) = 0;

ALTER TABLE chats
    ALTER COLUMN allowed_message_types SET DEFAULT ARRAY[
        'text', 'image', 'video', 'audio', 'document', 'sticker',
        'location', 'contact', 'poll', 'event', 'reply', 'game'
    ]::TEXT[];

DELETE FROM messages WHERE message_type IN ('nudge', 'wink');

ALTER TABLE messages
    DROP CONSTRAINT IF EXISTS messages_message_type_check,
    ADD CONSTRAINT messages_message_type_check
        CHECK (message_type IN ('text','image','video','audio',
                                'document','sticker','location','contact',
                                'poll','event','system','reply','game','call'));
