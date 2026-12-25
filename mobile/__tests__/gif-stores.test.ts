import { beforeEach, expect, mock, test } from 'bun:test';

/** What this phone keeps about GIFs: leave to ask the provider, its key, and the person's own. */
const kept = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => kept.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void kept.set(k, v),
  deleteItemAsync: async (k: string) => void kept.delete(k),
}));
let answer: () => Promise<unknown> = async () => ({ provider: null });
let asked = 0;
class ApiError extends Error { constructor(public status: number) { super('http'); } }
mock.module('../data/api/client', () => ({ api: { get: async (path: string) => { asked++; if (path !== '/api/gifs/provider') throw new ApiError(404); return answer(); } }, ApiError }));
let who: string | null = 'ana';
mock.module('../data/auth-store', () => ({ getCurrentUser: () => (who ? { id: who } : null) }));

const disk = new Map<string, Uint8Array | string>();
class File {
  uri: string;
  constructor(...parts: (string | { uri: string })[]) { this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/'); }
  get exists() { return disk.has(this.uri); }
  textSync() { return String(disk.get(this.uri)); }
  create() { disk.set(this.uri, ''); }
  write(v: string) { disk.set(this.uri, v); }
  delete() { disk.delete(this.uri); }
  get name() { return this.uri.split('/').pop()!; }
  copy(to: File) { if (!disk.has(this.uri)) throw new Error('gone'); disk.set(to.uri, disk.get(this.uri)!); }
}
let folders = true;
class Directory extends File { constructor(...at: ConstructorParameters<typeof File>) { super(...at); if (!folders) throw new TypeError('this.validatePath is not a function'); } create() { /* a folder is only the beginning of a name */ }
  list() { return [...new Set([...disk.keys()].filter((k) => k.startsWith(`${this.uri}/`)).map((k) => k.slice(this.uri.length + 1).split('/')))].map((p) => (p.length > 1 ? new Directory(this, p[0]) : new File(this, p[0]))); }
  delete() { for (const k of [...disk.keys()]) if (k.startsWith(`${this.uri}/`)) disk.delete(k); } }
mock.module('expo-file-system', () => ({ File, Directory, Paths: { document: 'doc', cache: 'cache' } }));
const read = (uri: string) => disk.get(uri) as Uint8Array;
mock.module('../data/file-bytes', () => ({ readFileBytes: async (uri: string) => { const b = read(uri); if (!b) throw new Error('gone'); return b; } }));

const consent = await import('../data/gif/consent');
const provider = await import('../data/gif/provider');
const mine = await import('../data/gif/my-gifs');
const { readGif, mayMove } = await import('../data/gif/read-gif');

/** A GIF of `frames` pictures, w by h, that differs by `seed`. */
function gif(w: number, h: number, frames: number, seed = 0): Uint8Array {
  const out = [...'GIF89a'].map((c) => c.charCodeAt(0)).concat([w & 255, w >> 8, h & 255, h >> 8, 0, seed, 0]);
  for (let i = 0; i < frames; i++) out.push(0x21, 0xf9, 4, 0, 10, 0, 0, 0, 0x2c, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 2, 1, seed, 0);
  return Uint8Array.from([...out, 0x3b]);
}

beforeEach(() => { kept.clear(); disk.clear(); asked = 0; who = 'ana'; });

test('nothing is asked of the provider until the person says so, and that can be taken back', async () => {
  expect(consent.getGifConsent()).toBe(false);
  await consent.setGifConsent(true);
  expect(consent.getGifConsent()).toBe(true);
  expect([...kept.values()]).toEqual(['1']);
  await consent.setGifConsent(false);
  expect(consent.getGifConsent()).toBe(false);
  await consent.setGifConsent(true);
  // It was this person's answer, not the phone's.
  await consent.resetGifConsent();
  expect(consent.getGifConsent()).toBe(false);
  expect(kept.size).toBe(0);
});

test('the key is asked for once, and again only after a failure', async () => {
  answer = async () => { throw new ApiError(503); };
  await expect(provider.gifKey()).rejects.toThrow();
  answer = async () => ({ provider: { name: 'klipy', key: 'abc' } });
  expect(await Promise.all([provider.gifKey(), provider.gifKey()])).toEqual(['abc', 'abc']);
  expect(await provider.gifKey()).toBe('abc');
  expect(asked).toBe(2);
  provider.resetGifProvider();
});

test('no search from a server without one, one from before it, or one with a provider this app does not know', async () => {
  for (const it of [async () => ({ provider: null }), async () => { throw new ApiError(404); }, async () => ({ provider: { name: 'other', key: 'x' } }), async () => ({ provider: { name: 'klipy' } })]) {
    answer = it;
    expect(await provider.gifKey()).toBeNull();
    provider.resetGifProvider();
  }
});

test('a file is a GIF by what is inside it, and only if it moves', async () => {
  disk.set('a', gif(320, 240, 3));
  disk.set('still', gif(320, 240, 1));
  disk.set('photo', Uint8Array.from([0xff, 0xd8, ...Array(40).fill(0)]));
  expect(await readGif('a')).toMatchObject({ mime: 'image/gif', w: 320, h: 240, bytes: gif(320, 240, 3).length });
  for (const other of ['still', 'photo', 'missing']) expect(await readGif(other)).toBeNull();
  // Reading a whole photo to find out would be waste: only these can move.
  expect([['image/gif', 'x'], ['image/webp', 'x'], [undefined, 'a/b.GIF?x'], ['image/jpeg', 'a.gif'], [undefined, 'a.png']].map(([mime, uri]) => mayMove(uri!, mime))).toEqual([true, true, true, false, false]);
});

test('my GIFs: the last one used is first, the same one is kept once, and each person has their own', async () => {
  for (const seed of [1, 2]) {
    disk.set(`pick${seed}`, gif(100, 80, 2, seed));
    mine.keepGif(`pick${seed}`, (await readGif(`pick${seed}`))!);
  }
  const [two, one] = mine.myGifs();
  expect([two.w, two.h]).toEqual([100, 80]);
  disk.set('again', gif(100, 80, 2, 1));
  mine.keepGif('again', (await readGif('again'))!);
  expect(mine.myGifs().map((g) => g.id)).toEqual([one.id, two.id]);
  // The file is a copy: the one from the gallery can go.
  disk.delete('pick1');
  expect(read(mine.gifFileUri(one)!)).toEqual(gif(100, 80, 2, 1));

  who = 'bia';
  expect(mine.myGifs()).toEqual([]);
  who = 'ana';
  expect(mine.myGifs()).toHaveLength(2);
  mine.forgetGif(one.id);
  expect(mine.myGifs().map((g) => g.id)).toEqual([two.id]);
  expect(read('doc/gifs-ana/' + one.file)).toBeUndefined();
});

test('there is room for so many, and then the oldest goes, file and all', async () => {
  for (let i = 0; i < mine.MY_GIFS_CAP + 1; i++) {
    disk.set('p', gif(10, 10, 2, i));
    mine.keepGif('p', (await readGif('p'))!);
  }
  expect(mine.myGifs()).toHaveLength(mine.MY_GIFS_CAP);
  expect([...disk.keys()].filter((k) => k.endsWith('.gif'))).toHaveLength(mine.MY_GIFS_CAP);
});

test('a damaged list is an empty one', () => {
  who = 'rui';
  disk.set('doc/gifs-rui/list.json', '[{"id":1},{"id":"a","file":"../../x.gif","mime":"image/gif","w":1,"h":1,"mark":"m"},7');
  expect(mine.myGifs()).toEqual([]);
  who = 'eva';
  disk.set('doc/gifs-eva/list.json', '[{"id":1},{"id":"a","file":"../../x.gif","mime":"image/gif","w":1,"h":1,"mark":"m"},7]');
  expect(mine.myGifs()).toEqual([]);
});

test('where there are no folders, as in a browser, there is just nothing of one\'s own', () => {
  folders = false;
  who = 'web';
  expect(mine.myGifs()).toEqual([]);
  mine.keepGif('file:///pick.gif', { mime: 'image/gif', w: 1, h: 1, bytes: 1, mark: 'x' });
  expect(mine.myGifs()).toEqual([]);
  folders = true;
});

test('they go with the session, whoever it was, and nothing else does', async () => {
  for (const person of ['ana', 'bia']) {
    who = person;
    disk.set('p', gif(10, 10, 2));
    expect(mine.keepGif('p', (await readGif('p'))!)).toBe(true);
  }
  disk.set('doc/winks-ana/a.webp', 'x');
  disk.set('doc/gifs.txt', 'x');
  // By then there may be nobody signed in.
  who = null;
  mine.resetMyGifs();
  expect([...disk.keys()].filter((k) => k.startsWith('doc/'))).toEqual(['doc/winks-ana/a.webp', 'doc/gifs.txt']);
  who = 'ana';
  expect(mine.myGifs()).toEqual([]);
});

test('it says whether one was kept: not when the copy failed, nor when it could not be sent again', async () => {
  who = 'ivo';
  const it = { mime: 'image/gif' as const, w: 1, h: 1, bytes: 9, mark: 'a' };
  expect(mine.keepGif('missing', it)).toBe(false);
  disk.set('p', gif(10, 10, 2));
  expect(mine.keepGif('p', { ...it, bytes: 10_000_001 })).toBe(false);
  expect(mine.myGifs()).toEqual([]);
  expect(mine.keepGif('p', it)).toBe(true);
  expect(mine.keepGif('p', it)).toBe(true);
});
