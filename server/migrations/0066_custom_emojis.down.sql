DROP INDEX IF EXISTS uq_sticker_packs_owner_custom_emojis;

ALTER TABLE stickers DROP COLUMN IF EXISTS name;
ALTER TABLE sticker_packs DROP COLUMN IF EXISTS is_custom_emojis;
