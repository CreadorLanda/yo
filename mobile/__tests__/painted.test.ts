import { beforeEach, expect, mock, test } from 'bun:test';

/** A drawing is painted once: after that it is a picture, here and the next time the app opens. */
const disk = new Map<string, Uint8Array>();
let painted: [string, number, number][] = [];
let paints: (svg: string) => Uint8Array | null = () => new Uint8Array([1]);
let full = false;
mock.module('react-native', () => ({ PixelRatio: { get: () => 2.75 }, Platform: { OS: 'android' } }));
mock.module('../data/paint-svg', () => ({ paintSvg: (svg: string, w: number, h: number) => (painted.push([svg, w, h]), paints(svg)) }));
mock.module('expo-file-system', () => {
  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/'); }
    get exists() { return disk.has(this.uri); }
    get size() { return disk.get(this.uri)?.length ?? 0; }
    create() { disk.set(this.uri, new Uint8Array()); }
    // A phone with no room left keeps what it had time to write.
    write(bytes: Uint8Array) { disk.set(this.uri, full ? new Uint8Array() : bytes); }
    move(to: File) { disk.set(to.uri, disk.get(this.uri)!); disk.delete(this.uri); this.uri = to.uri; }
    delete() { disk.delete(this.uri); }
  }
  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) { this.uri = parts.map((p) => (typeof p === 'string' ? p : p.uri)).join('/'); }
    get exists() { return true; }
    list() { return [...disk.keys()].filter((k) => k.startsWith(this.uri)); }
    delete() { for (const k of this.list()) disk.delete(k); }
  }
  return { File, Directory, Paths: { cache: 'cache' } };
});
const { nameOf, paintingOf, startAfresh, tidyPaintings } = await import('../data/painted');

beforeEach(() => { disk.clear(); painted = []; paints = () => new Uint8Array([1]); full = false; startAfresh(); });

test('it is painted the first time, as sharp as the screen, and never again', () => {
  const uri = paintingOf('a', () => '<svg a/>', 48, 32);
  expect(uri).toContain('cache/');
  expect(painted).toEqual([['<svg a/>', 132, 88]]);
  const make = mock(() => '<svg a/>');
  expect(paintingOf('a', make, 48, 32)).toBe(uri);
  // The next time the app opens it is there, and the drawing is not even made.
  startAfresh();
  expect(paintingOf('a', make, 48, 32)).toBe(uri);
  expect([painted.length, make.mock.calls.length]).toEqual([1, 0]);
});

test('another size, and another drawing, are other pictures', () => {
  const all = [paintingOf('a', () => 'a', 48, 48), paintingOf('a', () => 'a', 72, 72), paintingOf('b', () => 'b', 48, 48)];
  expect(new Set(all).size).toBe(3);
});

test('what cannot be painted, or kept, is said once', () => {
  paints = () => null;
  expect(paintingOf('a', () => 'a', 48, 48)).toBeNull();
  expect(paintingOf('a', () => 'a', 48, 48)).toBeNull();
  expect(painted.length).toBe(1);
  paints = () => { throw new Error('nothing to paint with'); };
  expect(paintingOf('b', () => 'b', 48, 48)).toBeNull();
  paints = () => new Uint8Array([1]);
  full = true;
  expect(paintingOf('c', () => 'c', 48, 48)).toBeNull();
});

test('nothing is painted for a place with no size yet', () => {
  expect(paintingOf('a', () => 'a', 0, 0)).toBeNull();
  expect(painted).toEqual([]);
  expect(paintingOf('a', () => 'a', 48, 48)).not.toBeNull();
});

test('with no room left it is not trusted the next time either', () => {
  full = true;
  expect(paintingOf('a', () => 'a', 48, 48)).toBeNull();
  full = false;
  startAfresh();
  const uri = paintingOf('a', () => 'a', 48, 48)!;
  expect(disk.get(uri)!.length).toBe(1);
  expect(disk.size).toBe(1);
});

test('one that turned out not to be there is painted again, at another address, and the bad file goes', () => {
  const gone = paintingOf('a', () => 'a', 48, 48)!;
  const next = paintingOf('a', () => 'a', 48, 48, gone)!;
  expect(next).not.toBe(gone);
  expect([...disk.keys()]).toEqual([next]);
  // Told late by another view that had the old one: the good one stays.
  expect(paintingOf('a', () => 'a', 48, 48, gone)).toBe(next);
  expect(paintingOf('a', () => 'a', 48, 48)).toBe(next);
  expect(painted.length).toBe(2);
});

test('after a few that cannot be shown it is drawn instead', () => {
  let uri: string | null = paintingOf('a', () => 'a', 48, 48);
  for (let i = 0; uri && i < 10; i++) uri = paintingOf('a', () => 'a', 48, 48, uri);
  expect(uri).toBeNull();
  expect(painted.length).toBeLessThanOrEqual(3);
  expect(disk.size).toBe(0);
});

test('a drawing is named by what is in it', () => {
  expect(nameOf('<svg a/>')).toBe(nameOf('<svg ' + 'a/>'));
  expect(nameOf('<svg a/>')).not.toBe(nameOf('<svg b/>'));
  expect(nameOf('<svg a/>')).toMatch(/^[a-z0-9]+$/);
});

test('they do not pile up for ever', () => {
  for (let i = 0; i < 40; i++) paintingOf(`p${i}`, () => 'x', 48, 48);
  tidyPaintings(50);
  expect(disk.size).toBe(40);
  tidyPaintings(30);
  expect(disk.size).toBe(0);
  painted = [];
  expect(paintingOf('p1', () => 'x', 48, 48)).not.toBeNull();
  expect(painted.length).toBe(1);
});
