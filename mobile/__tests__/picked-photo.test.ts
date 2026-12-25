import { beforeEach, expect, mock, test } from 'bun:test';

import type { GifFile } from '@/data/gif/read-gif';

/** What is picked from the library, on its way to the editor: photos lighter, GIFs as they are. */
let inside: GifFile | null = null;
let read = 0;
let compressed: unknown[] = [];
mock.module('../data/gif/read-gif', () => ({
  GIF_MAX_BYTES: 1000,
  mayMove: (uri: string, mime?: string) => (mime ?? uri).includes('gif'),
  readGif: async () => { read++; return inside; },
}));
let broken = false;
let deleted: string[] = [];
mock.module('../data/file-bytes', () => ({ deleteTempFile: (uri: string) => void deleted.push(uri) }));
mock.module('../data/photo-file', () => ({
  savedAs: async (...all: unknown[]) => { compressed.push(all); if (broken) throw new Error('x'); return { uri: `file:///light.${all[1]}`, width: 90, height: 60 }; },
}));
const { preparePicked } = await import('../data/picked-photo');

const asset = (over: object) => ({ uri: 'content://1', type: 'image' as const, width: 60, height: 90, mimeType: 'image/jpeg', ...over });
beforeEach(() => { inside = null; read = 0; compressed = []; broken = false; deleted = []; });

test('a photo is made lighter, as the library used to do by itself', async () => {
  expect(await preparePicked(asset({}))).toMatchObject({ uri: 'file:///light.jpeg', width: 90, height: 60, mimeType: 'image/jpeg' });
  expect(compressed).toEqual([['content://1', 'jpeg', 0.8]]);
  expect(read).toBe(0);
});

test('one that cannot be written again is not sent as it was, with where it was taken inside', async () => {
  broken = true;
  await expect(preparePicked(asset({}))).rejects.toThrow('photo_unreadable');
});

test('the copy the library left behind goes, and never the photo itself', async () => {
  const copy = 'file:///data/user/0/app/cache/ImagePicker/1.jpg';
  await preparePicked(asset({ uri: copy }));
  expect(deleted).toEqual([copy]);
  await preparePicked(asset({ uri: 'file:///storage/emulated/0/DCIM/1.jpg' }));
  inside = { mime: 'image/gif', w: 1, h: 1, bytes: 9, mark: 'm' };
  // This one is the file that is going to be sent.
  await preparePicked(asset({ uri: 'file:///data/user/0/app/cache/ImagePicker/2.gif', mimeType: 'image/gif' }));
  expect(deleted).toEqual([copy]);
});

test('what an iPhone alone can open goes as a photo that everyone can', async () => {
  expect(await preparePicked(asset({ mimeType: 'image/heic' }))).toMatchObject({ mimeType: 'image/jpeg' });
});

// Written again too: it is what leaves behind the place where a picture was taken.
test('a see-through picture stays one, and a video is not touched', async () => {
  for (const kind of ['png', 'webp']) expect(await preparePicked(asset({ mimeType: `image/${kind}` }))).toMatchObject({ uri: `file:///light.${kind}`, mimeType: `image/${kind}` });
  const video = asset({ type: 'video', mimeType: 'video/mp4' });
  expect(await preparePicked(video)).toEqual(video);
  expect(compressed).toHaveLength(2);
});

test('a GIF goes as it is, and says what it is', async () => {
  inside = { mime: 'image/gif', w: 320, h: 240, bytes: 900, mark: 'm' };
  expect(await preparePicked(asset({ mimeType: 'image/gif' }))).toEqual({ ...asset({ mimeType: 'image/gif' }), width: 320, height: 240, gif: inside });
  expect(compressed).toEqual([]);
});

test('one that does not move is a picture like any other, and one too heavy is refused', async () => {
  const still = asset({ mimeType: 'image/gif' });
  expect(await preparePicked(still)).toMatchObject({ uri: 'file:///light.png', mimeType: 'image/png' });
  inside = { mime: 'image/gif', w: 320, h: 240, bytes: 1001, mark: 'm' };
  await expect(preparePicked(still)).rejects.toThrow('gif_too_big');
});

test('one that says it is too heavy is refused before it is read', async () => {
  await expect(preparePicked(asset({ mimeType: 'image/gif', fileSize: 1001 }))).rejects.toThrow('gif_too_big');
  expect(read).toBe(0);
});
