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
  expect(src).toMatch(/onPress: \(\) => void createFromImage\(uri, size, edit\)/);
  expect(src).toContain("t('stickers.create_failed_title')");
  const ptAll = await Bun.file('i18n/locales/pt.ts').text();
  // Scope to the stickers namespace: other features (e.g. account_pin)
  // have their own create_failed_* keys and must not inflate this count.
  const stickersStart = ptAll.indexOf('  stickers: {');
  const stickersBlock = ptAll.slice(stickersStart, ptAll.indexOf('\n  },', stickersStart));
  const failures = stickersBlock.match(/create_failed_\w+: '[^']*'/g) ?? [];
  expect(failures.length).toBe(5);
  for (const f of failures) expect(f.toLowerCase()).not.toContain('emoji');
});

test('the preparation encodes WebP, fits the limit and validates before the upload', async () => {
  const src = await Bun.file('data/sticker-from-image.ts').text();
  expect(src).toContain('ImageFormat.WEBP');
  expect(src).toContain('fitUnderLimit');
  expect(src).toContain('validateSticker');
  const render = await Bun.file('data/sticker-render.ts').text();
  expect(render).toContain("Skia.Color('transparent')");
});

test('the chat sticker editor no longer squeezes the picture to a square', async () => {
  const ed = await Bun.file('components/chat/media-editor.tsx').text();
  const sticker = ed.slice(ed.indexOf("if (mode === 'sticker')"), ed.indexOf("onDone({ uri, type: 'image', caption, edited: hasEdits"));
  expect(sticker).not.toContain('resize(');
  const chat = await Bun.file('app/chat/[id].tsx').text();
  expect(chat).toContain('createStickerFromImage(res.uri)');
});
