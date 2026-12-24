-- Entries of the kinds that only make sense with these columns go with them.
DELETE FROM activity_items WHERE kind IN (
    'live_started', 'live_invite', 'live_cohost_invite',
    'game_invite', 'game_request', 'game_accepted', 'game_wanted', 'game_wanted_anyone',
    'call_missed', 'chat_accepted', 'chat_no_contact', 'anon_invite',
    'story_collab_expiring', 'new_login', 'credential_changed'
);
ALTER TABLE activity_items DROP COLUMN IF EXISTS detail;
ALTER TABLE activity_items DROP COLUMN IF EXISTS table_id;
ALTER TABLE activity_items DROP COLUMN IF EXISTS conversation_id;
ALTER TABLE activity_items DROP COLUMN IF EXISTS chat_id;
