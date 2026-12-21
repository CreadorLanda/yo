DROP TABLE IF EXISTS verification_payments;
DROP INDEX IF EXISTS bots_verification_expires_idx;
DROP INDEX IF EXISTS channels_verification_expires_idx;
DROP INDEX IF EXISTS users_verification_expires_idx;
ALTER TABLE bots     DROP COLUMN IF EXISTS verification_expires_at;
ALTER TABLE channels DROP COLUMN IF EXISTS verification_expires_at;
ALTER TABLE users    DROP COLUMN IF EXISTS verification_expires_at;
DROP TABLE IF EXISTS verification_prices;
