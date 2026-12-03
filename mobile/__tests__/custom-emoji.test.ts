import { expect, test } from 'bun:test';

import type { StickerDTO, StickerPackDTO } from '@/data/api/stickers';
import { buildStickerPickerSections } from '@/data/sticker-picker-sections';
import { MAX_STATIC_BYTES, STICKER_DIMENSION, validateSticker } from '@/data/sticker-format';

function png(width = STICKER_DIMENSION, height = STICKER_DIMENSION, length = 32): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

const sticker = (id: string, name?: string): StickerDTO => ({
  id,
  media_id: `media-${id}`,
  url: `/api/media/${id}/file`,
  name,
  position: 0,
});

test('custom emoji uploads accept only bounded 512 square WebP or PNG images', () => {
  expect(validateSticker(png()).ok).toBe(true);
  expect(validateSticker(png(256, 256)).ok).toBe(false);
  expect(validateSticker(png(STICKER_DIMENSION, STICKER_DIMENSION, MAX_STATIC_BYTES + 1)).ok).toBe(false);
  expect(validateSticker(new Uint8Array(64)).ok).toBe(false);
});

test('the composer exposes recent, favorite, custom and imported pack sections', () => {
  const packs: StickerPackDTO[] = [
    { id: 'custom', owner_id: 'me', name: 'Custom emoji', animated: false, is_custom_emojis: true, count: 1, stickers: [sticker('named', 'spark')] },
    { id: 'favorites', owner_id: 'me', name: 'Saved', animated: false, is_favorites: true, count: 1, stickers: [sticker('saved')] },
    { id: 'pack', owner_id: 'me', name: 'Animals', animated: false, count: 1, stickers: [sticker('animal')] },
  ];
  const sections = buildStickerPickerSections(packs, [sticker('recent')], {
    recent: 'Recent', favorites: 'Favorites', custom: 'Custom emoji',
  });

  expect(sections.map((section) => section.label)).toEqual(['Recent', 'Favorites', 'Custom emoji', 'Animals']);
  expect(sections[0].stickers[0].id).toBe('recent');
  expect(sections[1].stickers[0].id).toBe('saved');
  expect(sections[2].stickers[0].name).toBe('spark');
  expect(sections[3].stickers[0].id).toBe('animal');
});
