-- 0103_live_notifications.up.sql
-- Being told when someone goes live, with a switch of its own.

ALTER TABLE notification_prefs ADD COLUMN IF NOT EXISTS lives BOOLEAN NOT NULL DEFAULT TRUE;
