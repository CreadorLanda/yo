DROP TABLE IF EXISTS admin_audit;
ALTER TABLE bots DROP COLUMN IF EXISTS verification;
ALTER TABLE channels DROP COLUMN IF EXISTS verification;
DROP INDEX IF EXISTS users_verification_idx;
ALTER TABLE users DROP COLUMN IF EXISTS verification;
DROP INDEX IF EXISTS users_staff_role_idx;
ALTER TABLE users DROP COLUMN IF EXISTS staff_role;
