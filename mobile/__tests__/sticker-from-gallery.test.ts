import { expect, test } from 'bun:test';

test('the + on the stickers screen picks one image and makes one sticker (#275)', async () => {
  const src = await Bun.file('app/stickers/index.tsx').text();
  // The plus opens the system photo picker, a single image, not a document picker.
  expect(src).toContain('launchImageLibraryAsync');
  expect(src).toMatch(/allowsMultipleSelection:\s*false/);
  expect(src).toContain('onPress={pickImageForSticker}');
  // Packs someone already has keep their own entry.
  expect(src).toContain('onPress={pick}');
  expect(src).toContain("t('stickers.import_pack')");
});

test('a failure keeps the picture so trying again is one tap, and speaks of stickers', async () => {
  const src = await Bun.file('app/stickers/index.tsx').text();
  expect(src).toContain("onPress: () => void createFromImage(uri)");
  expect(src).toContain("t('stickers.create_failed_title')");
  const pt = await Bun.file('i18n/locales/pt.ts').text();
  const failures = pt.match(/create_failed_\w+: '[^']*'/g) ?? [];
  expect(failures.length).toBe(5);
  for (const f of failures) expect(f.toLowerCase()).not.toContain('emoji');
});

test('one sticker goes to the favourites, with no pack and no three-item minimum', async () => {
  const store = await Bun.file('data/sticker-store.ts').text();
  const fn = store.slice(store.indexOf('export async function createStickerFromImage'), store.indexOf('export async function importPack'));
  expect(fn).toContain('prepareStickerFromImage');
  expect(fn).toContain('saveSticker({ media_id: media.id })');
  expect(fn).not.toContain('createStickerPack');
  expect(fn).not.toContain('MIN_STICKERS');
});

test('the preparation is WebP 512 by contain, never a crop, and checks the limit', async () => {
  const src = await Bun.file('data/sticker-from-image.ts').text();
  expect(src).toContain('ImageFormat.WEBP');
  expect(src).toContain('containRect');
  expect(src).toContain("Skia.Color('transparent')");
  expect(src).toContain('fitUnderLimit');
  expect(src).toContain('validateSticker');
});

test('the chat sticker editor no longer squeezes the picture to a square', async () => {
  const ed = await Bun.file('components/chat/media-editor.tsx').text();
  const sticker = ed.slice(ed.indexOf("if (mode === 'sticker')"), ed.indexOf("onDone({ uri, type: 'image', caption, edited: hasEdits"));
  expect(sticker).not.toContain('resize(');
  const chat = await Bun.file('app/chat/[id].tsx').text();
  expect(chat).toContain('createStickerFromImage(res.uri)');
});
