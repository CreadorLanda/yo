-- Nudges and winks (#126).
--
-- Two message types from MSN Messenger. A nudge shakes the other person's
-- screen; a wink plays a short animation in the conversation. Like every
-- other message, the body is end-to-end encrypted: the server sees only the
-- type, which it needs to throttle nudges and to honour a chat that turned
-- them off.
ALTER TABLE messages
    DROP CONSTRAINT IF EXISTS messages_message_type_check,
    ADD CONSTRAINT messages_message_type_check
        CHECK (message_type IN ('text','image','video','audio',
                                'document','sticker','location','contact',
                                'poll','event','system','reply','game','call',
                                'nudge','wink'));

ALTER TABLE chats
    ALTER COLUMN allowed_message_types SET DEFAULT ARRAY[
        'text', 'image', 'video', 'audio', 'document', 'sticker',
        'location', 'contact', 'poll', 'event', 'reply', 'game',
        'nudge', 'wink'
    ]::TEXT[];

-- Existing conversations get the new types only if they still allow
-- everything there was. A chat someone narrowed on purpose (text only, say)
-- stays exactly as narrow as they left it.
UPDATE chats
   SET allowed_message_types = allowed_message_types || ARRAY['nudge', 'wink']::TEXT[]
 WHERE allowed_message_types @> ARRAY[
        'text', 'image', 'video', 'audio', 'document', 'sticker',
        'location', 'contact', 'poll', 'event', 'reply', 'game'
    ]::TEXT[]
   AND NOT allowed_message_types && ARRAY['nudge', 'wink']::TEXT[];
