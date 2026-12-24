-- Everything that is pushed and is not a message is also an entry in the
-- activity tab: lives, game tables, missed calls, account security, requests
-- accepted, anonymous invitations.
--
--   chat_id          the conversation a missed call or a live belongs to
--   conversation_id  the anonymous group someone was invited to
--   table_id         the game table
--   detail           the word the kind needs to read right: the game, "voice"
--                    or "video", what changed in the account
--
-- No foreign keys, as for the other targets: what is gone reads "no longer
-- available".
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS chat_id UUID;
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS conversation_id UUID;
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS table_id UUID;
ALTER TABLE activity_items ADD COLUMN IF NOT EXISTS detail TEXT NOT NULL DEFAULT '';
