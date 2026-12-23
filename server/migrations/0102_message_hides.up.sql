-- "Delete for me": the message goes from one person's copy of the chat and
-- stays for everybody else. A row here is that choice; the message itself is
-- untouched, which is what sets this apart from messages.deleted_at.
CREATE TABLE IF NOT EXISTS message_hides (
    message_id BIGINT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
    user_id    UUID   NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, message_id)
);

-- The cascade from messages looks rows up by message.
CREATE INDEX IF NOT EXISTS idx_message_hides_message
    ON message_hides (message_id);

COMMENT ON TABLE message_hides IS 'Messages a person deleted for themselves only';
