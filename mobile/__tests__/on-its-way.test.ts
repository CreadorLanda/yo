import { beforeEach, expect, mock, test } from 'bun:test';

/** What is being published, on a disk that outlives the app (#815). */
let files = new Set<string>();
let dirs = new Set<string>();
let documents = 'file:///Containers/ONE/Documents/';
let rows: { id: string; kind: string; json: string; at: string; account: string }[] = [];
let me = 'ana';
let noDisk = false;
class Directory {
  uri: string;
  constructor(at: { uri: string }, name: string) {
    this.uri = `${at.uri}${name}/`;
  }
  get exists() {
    return dirs.has(this.uri);
  }
  create() {
    dirs.add(this.uri);
    dirs.add(`${documents}on-its-way/`);
  }
  delete() {
    dirs.delete(this.uri);
    files = new Set([...files].filter((f) => !f.startsWith(this.uri)));
  }
  list() {
    return [...dirs].filter((d) => d !== this.uri && d.startsWith(this.uri)).map((d) => new Directory(this, d.slice(this.uri.length, -1)));
  }
}
class File {
  uri: string;
  constructor(at: Directory, name: string) {
    this.uri = `${at.uri}${name}`;
  }
}
mock.module('expo-file-system', () => ({ Directory, File, Paths: { get document() { return { uri: documents }; } } }));
mock.module('expo-file-system/legacy', () => ({
  copyAsync: async ({ from, to }: { from: string; to: string }) => {
    if (!files.has(from)) throw new Error('no such file');
    files.add(to);
  },
}));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: me }) }));
mock.module('@/data/db/on-its-way', () => ({
  putOnItsWay: async (account: string, row: (typeof rows)[number]) => {
    if (noDisk) throw new Error('no database');
    rows.push({ ...row, account });
  },
  dropOnItsWay: async (id: string) => void (rows = rows.filter((r) => r.id !== id)),
  listOnItsWay: async (account: string) => rows.filter((r) => r.account === account),
}));
const { forgetOnItsWay, keepOnItsWay, leftOnItsWay, sweepOnItsWay } = await import('@/data/on-its-way');

const reel = { kind: 'reel', caption: 'ver file:///x', items: [{ uri: 'file:///cache/a.mp4', parts: [{ uri: 'file:///cache/a.mp4', speed: 1 }, { uri: 'file:///cache/b.mov', speed: 2 }] }] };
beforeEach(() => {
  [files, dirs, rows, me, noDisk, documents] = [new Set(['file:///cache/a.mp4', 'file:///cache/b.mov']), new Set(), [], 'ana', false, 'file:///Containers/ONE/Documents/'];
});

test('every file of it is copied, once each, and what it says stays as it was', async () => {
  const kept = await keepOnItsWay('post', 'pending_1', reel);
  const at = 'file:///Containers/ONE/Documents/on-its-way/pending_1/';
  expect(kept).toEqual({ ...reel, items: [{ uri: `${at}0.mp4`, parts: [{ uri: `${at}0.mp4`, speed: 1 }, { uri: `${at}1.mov`, speed: 2 }] }] });
  expect((await leftOnItsWay('post')).map((l) => [l.id, l.what])).toEqual([['pending_1', kept]]);
  expect(await leftOnItsWay('story')).toEqual([]);
  me = 'rui';
  expect(await leftOnItsWay('post')).toEqual([]);
});

test('after a new version of the app the files are looked for where they are now', async () => {
  await keepOnItsWay('post', 'pending_1', reel);
  documents = 'file:///Containers/TWO/Documents/';
  const [{ what }] = await leftOnItsWay<typeof reel>('post');
  expect(what.items[0].parts[1].uri).toBe('file:///Containers/TWO/Documents/on-its-way/pending_1/1.mov');
});

test('one that cannot be written down goes all the same, and leaves nothing behind', async () => {
  noDisk = true;
  expect(await keepOnItsWay('post', 'pending_1', reel)).toBe(reel);
  noDisk = false;
  files.delete('file:///cache/b.mov');
  expect(await keepOnItsWay('post', 'pending_2', reel)).toBe(reel);
  expect([rows, [...files].filter((f) => f.includes('on-its-way'))]).toEqual([[], []]);
});

test('its files go with the next start, and not under the picture that is on the screen', async () => {
  await keepOnItsWay('post', 'pending_1', reel);
  await keepOnItsWay('post', 'pending_2', reel);
  await forgetOnItsWay('pending_1');
  const of = (id: string) => [...files].filter((f) => f.includes(`/${id}/`)).length;
  expect([of('pending_1'), of('pending_2')]).toEqual([2, 2]);
  await sweepOnItsWay();
  expect([of('pending_1'), of('pending_2')]).toEqual([0, 2]);
});
