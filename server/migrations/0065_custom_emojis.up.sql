-- A private, per-user collection of named custom emoji images.
ALTER TABLE sticker_packs
    ADD COLUMN IF NOT EXISTS is_custom_emojis BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE stickers
    ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';

CREATE UNIQUE INDEX IF NOT EXISTS uq_sticker_packs_owner_custom_emojis
    ON sticker_packs (owner_id) WHERE is_custom_emojis;

COMMENT ON COLUMN sticker_packs.is_custom_emojis IS
    'Per-user collection of custom emoji images; never listed outside its owner account.';
