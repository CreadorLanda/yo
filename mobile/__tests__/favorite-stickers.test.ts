import { beforeEach, expect, mock, test } from 'bun:test';

/** What each file of the server holds. A copy of a sticker is another file with the same in it. */
const files: Record<string, string> = {};
const url = (id: string) => `http://s/api/media/${id}/file`;
const sticker = (id: string) => ({ id: `s-${id}`, media_id: id, url: `/api/media/${id}/file`, position: 0 });
let server: ReturnType<typeof sticker>[] = [];
let slow: Promise<void> | null = null;
let saves = 0;
const pack = () => ({ id: 'fav', owner_id: 'me', name: 'Saved', animated: false, is_favorites: true, created_at: '', stickers: [...server], count: server.length });

mock.module('expo-secure-store', () => ({ getItemAsync: async () => null, setItemAsync: async () => {} }));
mock.module('../data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
mock.module('../data/api/media', () => ({ uploadMedia: async () => ({ id: 'x' }) }));
mock.module('../data/sticker-create', () => ({ createSticker: async () => 'saved' }));
mock.module('../data/sticker-outbox', () => ({ flushStickerOutbox: async () => {}, queueSticker: async () => {}, watchStickerOutbox: () => {} }));
mock.module('../data/sticker-from-image', () => ({ prepareStickerFromImage: async () => ({}) }));
mock.module('../data/file-bytes', () => ({ readFileBytes: async (uri: string) => new TextEncoder().encode(files[uri.slice(8)]) }));
mock.module('../data/media-cache', () => ({
  mediaIdFromURL: (u: string) => u.match(/media\/([^/]+)\/file/)?.[1] ?? null,
  ensureLocal: async (id: string) => (files[id] === undefined ? null : `file:///${id}`),
}));
mock.module('../data/api/stickers', () => ({
  listStickerPacks: async () => [pack()],
  getStickerPack: async () => {
    const now = pack();
    await slow;
    return now;
  },
  saveSticker: async ({ media_id }: { media_id: string }) => {
    saves++;
    files[`copy-of-${media_id}`] = files[media_id];
    server = [...server, sticker(`copy-of-${media_id}`)];
    return pack();
  },
  removeSticker: async (id: string) => void (server = server.filter((s) => s.id !== id)),
  createStickerPack: async () => pack(),
  deleteStickerPack: async () => {},
  saveCustomEmoji: async () => pack(),
}));
const { addFavorite, favoriteOf, removeFavorite, sameBytes } = await import('../data/favorite-stickers');
const store = await import('../data/sticker-store');
const mine = () => store.currentStickerPacks()[0]?.stickers?.map((s) => s.media_id) ?? [];

beforeEach(async () => {
  server = [];
  slow = null;
  saves = 0;
  Object.assign(files, { landa: 'baby', abner: 'baby', other: 'soldier' });
  store.resetStickerStore();
  await store.refreshStickerPacks();
});

test('one that was kept is there at once, also when they were being read just then', async () => {
  let go = () => {};
  slow = new Promise((r) => (go = r));
  const reading = store.refreshStickerPacks();
  await Promise.resolve();
  await addFavorite('landa');
  expect(mine()).toEqual(['copy-of-landa']);
  go();
  slow = null;
  await reading;
  expect(mine()).toEqual(['copy-of-landa']);
});

test('the same sticker from somebody else is known to be there, and another one is not', async () => {
  await addFavorite('landa');
  expect((await favoriteOf({ uri: url('landa') }))?.media_id).toBe('copy-of-landa');
  expect((await favoriteOf({ uri: url('abner') }))?.media_id).toBe('copy-of-landa');
  expect(await favoriteOf({ uri: url('other') })).toBeNull();
  expect(await favoriteOf({ uri: url('gone') })).toBeNull();
  expect(saves).toBe(1);
});

test('taken out, it can be kept again', async () => {
  await addFavorite('landa');
  const it = await favoriteOf({ uri: url('abner') });
  const going = removeFavorite(it!);
  expect(mine()).toEqual([]);
  await going;
  expect(await favoriteOf({ uri: url('landa') })).toBeNull();
  await addFavorite('abner');
  expect(mine()).toEqual(['copy-of-abner']);
});

test('files are the same only with the same in them', () => {
  const of = (...n: number[]) => new Uint8Array(n);
  expect(sameBytes(of(1, 2), of(1, 2))).toBe(true);
  expect(sameBytes(of(1, 2), of(1, 3))).toBe(false);
  expect(sameBytes(of(1, 2), of(1, 2, 3))).toBe(false);
});
