import { expect, test } from 'bun:test';

test('picking a picture opens the editor, and saving it makes the sticker with the edit (#276)', async () => {
  const src = await Bun.file('app/stickers/index.tsx').text();
  expect(src).toContain('setEditing({ uri: asset.uri');
  expect(src).toMatch(/onSave=\{\(edit\) => \{[\s\S]*createFromImage\(picked\.uri, picked\.size, edit\)/);
  // Offline says so, instead of a failure.
  expect(src).toContain("result === 'queued' ? 'stickers.saved_offline'");
});

test('preview and saved file are drawn by the same function', async () => {
  const editor = await Bun.file('components/stickers/sticker-editor.tsx').text();
  const prep = await Bun.file('data/sticker-from-image.ts').text();
  expect(editor).toContain('renderSticker(source, shown)');
  expect(editor).toContain('useDeferredValue(edit)');
  expect(prep).toContain('renderSticker(image, edit)');
});

test('the editor uses the shared colour tokens, not raw colours', async () => {
  const editor = await Bun.file('components/stickers/sticker-editor.tsx').text();
  const styles = editor.slice(editor.indexOf('StyleSheet.create'));
  expect(styles).not.toMatch(/'#[0-9A-Fa-f]{3,6}'/);
  expect(styles).not.toMatch(/rgba\(/);
});

test('the stickers screen starts the outbox, so waiting stickers go up', async () => {
  const store = await Bun.file('data/sticker-store.ts').text();
  expect(store).toContain('watchStickerOutbox(refreshStickerPacks)');
  expect(store).toContain('flushStickerOutbox(refreshStickerPacks)');
});
