-- An optional cover for a live (#349): a picture, or a still taken at the
-- moment, shown while the broadcast loads. Gone with the media if purged.
ALTER TABLE lives ADD COLUMN cover_media_id UUID REFERENCES media_objects(id) ON DELETE SET NULL;
