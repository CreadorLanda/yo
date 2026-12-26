ALTER TABLE notification_prefs DROP COLUMN IF EXISTS channels, DROP COLUMN IF EXISTS games;
DROP TABLE IF EXISTS notification_only;
