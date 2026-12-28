import { expect, mock, test } from 'bun:test';

let files = new Set<string>();
class Directory {
  uri: string;
  exists = true;
  constructor(at: { uri: string }, name: string) {
    this.uri = `${at.uri}${name}/`;
  }
  create() {}
}
class File {
  uri: string;
  constructor(at: string | Directory, name?: string) {
    this.uri = typeof at === 'string' ? at : `${at.uri}${name}`;
  }
  get exists() {
    return files.has(this.uri);
  }
}
const NOW = 'file:///Containers/NEW/Documents/';
mock.module('expo-file-system', () => ({ Directory, File, Paths: { document: { uri: NOW } } }));
const { isGone, whereNow } = await import('@/data/outbox-files');

test('after a new version of the app, a file that waits is found in the new folder (#814)', () => {
  files = new Set([`${NOW}outbox-media/m1.jpg`]);
  const old = 'file:///Containers/OLD/Documents/outbox-media/m1.jpg';
  expect(whereNow(old)).toBe(`${NOW}outbox-media/m1.jpg`);
  expect(whereNow(`${NOW}outbox-media/m1.jpg`)).toBe(`${NOW}outbox-media/m1.jpg`);
  // One that is nowhere stays as it was, and is known to be gone.
  files.clear();
  expect(whereNow(old)).toBe(old);
  expect(isGone(old)).toBe(true);
});

test('what is of another app is left alone', () => {
  for (const uri of ['content://photos/3', 'blob:http://x/1', 'file:///cache/photo.jpg']) expect(whereNow(uri)).toBe(uri);
  expect([isGone('content://photos/3'), isGone('blob:http://x/1')]).toEqual([false, false]);
});
