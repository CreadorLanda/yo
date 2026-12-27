DROP TABLE IF EXISTS bot_verification_requests;
DROP INDEX IF EXISTS idx_bots_directory;
ALTER TABLE bots
    DROP COLUMN IF EXISTS category,
    DROP COLUMN IF EXISTS developer_name,
    DROP COLUMN IF EXISTS website,
    DROP COLUMN IF EXISTS privacy_url,
    DROP COLUMN IF EXISTS requested_scopes;
