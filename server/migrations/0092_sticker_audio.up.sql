-- Stickers with a short sound (#462). The sound is an ordinary media object the
-- sticker's owner uploaded; this only links it. If the file is ever removed the
-- sticker stays, silent.
ALTER TABLE stickers
    ADD COLUMN audio_media_id UUID REFERENCES media_objects(id) ON DELETE SET NULL;
