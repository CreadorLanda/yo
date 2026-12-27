DROP TABLE IF EXISTS integration_sends;
ALTER TABLE integration_threads DROP COLUMN IF EXISTS last_kind;
ALTER TABLE integration_threads DROP COLUMN IF EXISTS last_sealed;
ALTER TABLE integration_threads DROP COLUMN IF EXISTS archived_at;
ALTER TABLE integration_threads DROP COLUMN IF EXISTS muted;
ALTER TABLE integration_threads DROP COLUMN IF EXISTS pinned_at;
ALTER TABLE integration_social DROP COLUMN IF EXISTS in_chats;
DROP TABLE IF EXISTS activity_rules;
