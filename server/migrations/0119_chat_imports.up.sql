-- Conversations someone brought from another app (#771). The phone reads the
-- file that app exported and seals everything before it leaves: what is kept
-- here is bytes this server cannot open, one row per conversation, so a new
-- phone can have them back.
CREATE TABLE chat_imports (
    -- Chosen by the phone, so a send that is repeated lands on the same row.
    id         UUID PRIMARY KEY,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- Whose conversation it is, how many messages, where it goes: sealed too.
    meta       BYTEA NOT NULL,
    -- The phone says when everything it had to send is here.
    complete   BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX chat_imports_user ON chat_imports (user_id, created_at);

CREATE TABLE chat_import_parts (
    import_id UUID NOT NULL REFERENCES chat_imports(id) ON DELETE CASCADE,
    seq       INT NOT NULL CHECK (seq >= 0),
    data      BYTEA NOT NULL,
    PRIMARY KEY (import_id, seq)
);

-- Sealed bytes do not get smaller: do not try.
ALTER TABLE chat_import_parts ALTER COLUMN data SET STORAGE EXTERNAL;

-- The photos and recordings of an import. The files are ordinary uploads,
-- sealed by the phone; being listed here keeps them from the sweeper, and
-- lets them go with the import.
CREATE TABLE chat_import_files (
    import_id UUID NOT NULL REFERENCES chat_imports(id) ON DELETE CASCADE,
    media_id  UUID NOT NULL REFERENCES media_objects(id) ON DELETE CASCADE,
    PRIMARY KEY (import_id, media_id)
);

CREATE INDEX chat_import_files_media ON chat_import_files (media_id);

-- Before an import goes into a chat, the other person is asked whether the
-- conversation is really theirs, or an admin of the group to authorise it. The question is a message like any other,
-- sealed with a few lines of the conversation in it; the type is all that is
-- read here.
ALTER TABLE messages
    DROP CONSTRAINT IF EXISTS messages_message_type_check,
    ADD CONSTRAINT messages_message_type_check
        CHECK (message_type IN ('text','image','video','audio',
                                'document','sticker','location','contact',
                                'poll','event','system','reply','game','call',
                                'nudge','wink','import_request'));

-- What each one answered: theirs, or not. Kept apart from the message because
-- only its author could change that.
CREATE TABLE message_import_answers (
    message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ours       BOOLEAN NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (message_id, user_id)
);

-- The phone that asked catches up on its answers with one read.
CREATE INDEX messages_import_requests ON messages (sender_id) WHERE message_type = 'import_request';
