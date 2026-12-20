ALTER TABLE stories
    DROP COLUMN IF EXISTS music_start_ms,
    DROP COLUMN IF EXISTS music_title,
    DROP COLUMN IF EXISTS music_url;
