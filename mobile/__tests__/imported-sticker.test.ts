import { beforeEach, expect, mock, test } from 'bun:test';

let bytes = new Uint8Array();
const calls: string[] = [];
let saveFails: unknown = null;

mock.module('@/i18n', () => ({ t: (key: string) => key }));
mock.module('@/data/api/media', () => ({ mediaFileURL: (id: string) => `http://s/api/media/${id}/file` }));
mock.module('@/data/api/stickers', () => ({
  saveSticker: async ({ media_id }: { media_id: string }) => {
    if (saveFails) throw saveFails;
    calls.push(`save ${media_id}`);
  },
}));
mock.module('@/data/file-bytes', () => ({ readFileBytes: async () => bytes }));
mock.module('@/data/media-cache', () => ({
  mediaIdFromURL: (u: string) => u.match(/media\/([^/]+)\/file/)?.[1] ?? null,
  ensureLocal: async (id: string, o: { key?: unknown }) => (calls.push(`open ${id} ${o.key ? 'key' : 'no key'}`), 'file:///s.webp'),
}));
mock.module('@/data/sticker-from-image', () => ({ StickerPrepareError: class extends Error {} }));
mock.module('@/data/sticker-store', () => ({
  createStickerFromFile: async (uri: string, plan: { action: string }, save: (id: string) => Promise<void>) => {
    calls.push(`${plan.action} ${uri}`);
    await save('new-id');
    return 'saved';
  },
}));
mock.module('@/data/toast-store', () => ({ showToast: (m: string) => calls.push(m) }));
mock.module('@/data/dialog-store', () => ({ appAlert: (_: string, m: string) => calls.push(`alert ${m}`) }));

const { keepImportedSticker, keptStickerURL } = await import('../data/imported-sticker');

/** A WebP header, enough to read its size and whether it moves. */
function webp(size: number, animated: boolean): Uint8Array {
  const b = new Uint8Array(40);
  const put = (s: string, at: number) => [...s].forEach((c, i) => (b[at + i] = c.charCodeAt(0)));
  put('RIFF', 0);
  b[4] = 32;
  put('WEBP', 8);
  put('VP8X', 12);
  b[16] = 10;
  b[20] = animated ? 2 : 0;
  b[24] = (size - 1) & 255;
  b[25] = (size - 1) >> 8;
  b[27] = (size - 1) & 255;
  b[28] = (size - 1) >> 8;
  return b;
}
const sticker = (id: string) => ({ kind: 'sticker' as const, uri: `http://s/api/media/${id}/file`, key: { key: 'k', nonce: 'n' }, width: 1, height: 1 });

beforeEach(() => {
  calls.length = 0;
  saveFails = null;
});

test('a sealed sticker is opened, kept as it is, and known as kept', async () => {
  bytes = webp(512, true);
  await keepImportedSticker(sticker('a'));
  expect(calls).toEqual(['open a key', 'keep file:///s.webp', 'save new-id', 'stickers.saved']);
  expect(keptStickerURL(sticker('a').uri)).toBe('http://s/api/media/new-id/file');
  expect(keptStickerURL('other')).toBe('other');
});

test('one of another size is fitted, and one that moves says why it cannot be', async () => {
  bytes = webp(300, false);
  await keepImportedSticker(sticker('b'));
  expect(calls[1]).toBe('fit file:///s.webp');
  calls.length = 0;
  bytes = webp(300, true);
  await keepImportedSticker(sticker('c'));
  expect(calls).toEqual(['open c key', 'alert stickers.reject_animated_size']);
});

test('a refusal is said, and the sticker is not taken as kept', async () => {
  bytes = webp(512, false);
  saveFails = new Error('400');
  await keepImportedSticker(sticker('d'));
  expect(calls.at(-1)).toBe('alert stickers.create_failed_upload');
  expect(keptStickerURL(sticker('d').uri)).toBe(sticker('d').uri);
});
