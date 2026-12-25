import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

import type { StickerDTO, StickerPackDTO } from '@/data/api/stickers';
import { buildStickerPickerSections, openingPage } from '@/data/sticker-picker-sections';
import { MAX_STATIC_BYTES, STICKER_DIMENSION, stickerMimeType, validateSticker } from '@/data/sticker-format';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

mock.module('@/components/ui/cached-image', () => ({
  CachedImage: ({ url }: { url: string }) => React.createElement('CachedImage', { url }),
}));
mock.module('@/constants/theme', () => ({ Spacing: { xs: 4 } }));
mock.module('react-native', () => ({
  Pressable: 'Pressable',
  StyleSheet: { create: (styles: object) => styles },
}));

const { CustomEmojiPickerItem } = await import('@/components/chat/custom-emoji-picker-item');

function png(width = STICKER_DIMENSION, height = STICKER_DIMENSION, length = 32): Uint8Array {
  const bytes = new Uint8Array(length);
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(bytes.buffer).setUint32(16, width);
  new DataView(bytes.buffer).setUint32(20, height);
  return bytes;
}

function webp(): Uint8Array {
  const bytes = new Uint8Array(30);
  bytes.set([0x52, 0x49, 0x46, 0x46], 0);
  bytes.set([0x57, 0x45, 0x42, 0x50], 8);
  bytes.set([0x56, 0x50, 0x38, 0x58], 12);
  bytes[24] = 0xff;
  bytes[25] = 0x01;
  bytes[27] = 0xff;
  bytes[28] = 0x01;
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

test('upload MIME follows the image bytes even when the filename extension disagrees', () => {
  const pngNamedWebp = { name: 'custom.webp', bytes: png() };
  const webpNamedPng = { name: 'custom.png', bytes: webp() };
  expect(stickerMimeType(pngNamedWebp.bytes)).toBe('image/png');
  expect(stickerMimeType(webpNamedPng.bytes)).toBe('image/webp');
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

test('a named custom emoji renders with its name and selects its sticker', () => {
  const custom = sticker('named', 'spark');
  const onPick = mock<(item: StickerDTO) => void>();
  let tree: ReturnType<typeof create>;
  act(() => {
    tree = create(<CustomEmojiPickerItem sticker={custom} size={48} onPick={onPick} />);
  });

  const button = tree.root.findByType('Pressable');
  expect(button.props.accessibilityRole).toBe('button');
  expect(button.props.accessibilityLabel).toBe('spark');
  expect(tree.root.findByType('CachedImage').props.url).toBe(custom.url);
  act(() => button.props.onPress());
  expect(onPick).toHaveBeenCalledWith(custom);
});

test('the stickers open on the first page that has any, so there is always something to send', () => {
  const page = (id: string, ...stickers: StickerDTO[]) => ({ id, label: id, stickers });
  expect(openingPage([page('recents', sticker('a')), page('pack', sticker('b'))])).toBe('recents');
  expect(openingPage([page('recents'), page('favorites'), page('pack', sticker('b'))])).toBe('pack');
  expect(openingPage([page('recents'), page('favorites')])).toBe('recents');
});
