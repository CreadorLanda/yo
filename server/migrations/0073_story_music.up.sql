-- A track from the author's device, played under the story from
-- music_start_ms. The bytes are an ordinary audio upload of the author's.
ALTER TABLE stories
    ADD COLUMN IF NOT EXISTS music_url TEXT,
    ADD COLUMN IF NOT EXISTS music_title TEXT,
    ADD COLUMN IF NOT EXISTS music_start_ms INT NOT NULL DEFAULT 0
        CHECK (music_start_ms >= 0);
