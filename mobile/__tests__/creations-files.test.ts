import { beforeEach, describe, expect, test } from 'bun:test';

import { bringPackage, readSealed, Stopped, Tampered, Unreachable, type PackageFile, type Shelf } from '../data/creations/files';
import { hashOf } from './support/creations';

const bytes = (text: string) => new TextEncoder().encode(text);
const filesOf = (all: Record<string, string>) => new Map<string, PackageFile>(Object.entries(all).map(([p, text]) => [p, { hash: hashOf(text), size: bytes(text).length }]));

/** What the server has, and what it answers the first times it is asked. */
let server: Record<string, string> = {};
let odd: Record<string, (string | Error)[]> = {};
let fetched: string[] = [];
let atOnce = 0;
let most = 0;

function shelf(kept: Record<string, string> = {}): Shelf & { kept: Record<string, string>; coming: Record<string, string> } {
  const coming: Record<string, string> = {};
  const self = {
    kept,
    coming,
    has: async (path: string) => path in kept,
    bring: async (path: string) => {
      fetched.push(path);
      most = Math.max(most, ++atOnce);
      await new Promise((r) => setTimeout(r, 1));
      atOnce--;
      const said = odd[path]?.shift() ?? server[path] ?? new Unreachable();
      if (said instanceof Error) throw said;
      coming[path] = said;
      return { size: bytes(said).length, hash: hashOf(said) };
    },
    borrow: async (path: string, from: { shelf: Shelf; path: string }) => {
      const had = (from.shelf as unknown as { kept: Record<string, string> }).kept[from.path];
      if (had === undefined) return false;
      coming[path] = had;
      return true;
    },
    settle: async (path: string) => {
      kept[path] = coming[path];
      delete coming[path];
    },
    discard: async (path: string) => void delete coming[path],
    read: async (path: string) => (path in kept ? bytes(kept[path]) : null),
    address: (path: string) => path,
    digest: async (b: Uint8Array) => hashOf(new TextDecoder().decode(b)),
    drop: async () => {},
  };
  return self;
}

const PACK = { 'main.js': 'let a = 1;', 'resources/a.png': 'aaaa', 'resources/b.png': 'bb', 'zwo-mod.json': '{}' };
const bring = (to: Shelf, more: Partial<Parameters<typeof bringPackage>[0]> = {}) => bringPackage({ shelf: to, files: filesOf(PACK), wait: async () => {}, ...more });

beforeEach(() => {
  server = { ...PACK };
  odd = {};
  fetched = [];
  atOnce = most = 0;
});

test('every file comes, is checked, and gets its name', async () => {
  const to = shelf();
  const seen: number[] = [];
  await bring(to, { onProgress: (p) => seen.push(p) });
  expect(to.kept).toEqual(PACK);
  expect(to.coming).toEqual({});
  expect(seen.at(-1)).toBe(1);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(most).toBeLessThanOrEqual(4);
});

describe('what is not what was sealed', () => {
  test('is thrown away, and nothing of it stays under its name', async () => {
    const to = shelf();
    server['main.js'] = 'let a = 2;';
    await expect(bring(to)).rejects.toThrow(Tampered);
    expect(to.kept['main.js']).toBeUndefined();
    expect(to.coming['main.js']).toBeUndefined();
  });
  test('a file that grew is not taken either, even if it begins the same', async () => {
    server['main.js'] = `${PACK['main.js']} steal();`;
    await expect(bring(shelf())).rejects.toThrow(Tampered);
  });
  test('a page of a hotel in its place, once, is asked for again', async () => {
    odd['main.js'] = ['<html>Sign in to our Wi-Fi'];
    const to = shelf();
    await bring(to);
    expect(to.kept).toEqual(PACK);
    expect(fetched.filter((f) => f === 'main.js')).toHaveLength(2);
  });
});

describe('a network that comes and goes', () => {
  test('is tried a few times, and then it is said', async () => {
    odd['main.js'] = [new Unreachable(), new Unreachable()];
    const to = shelf();
    await bring(to);
    expect(to.kept).toEqual(PACK);
    delete server['main.js'];
    await expect(bring(shelf())).rejects.toThrow(Unreachable);
  });
  test('the next time goes on from what had come', async () => {
    delete server['main.js'];
    const to = shelf();
    await expect(bring(to)).rejects.toThrow(Unreachable);
    server = { ...PACK };
    fetched = [];
    const had = Object.keys(to.kept);
    expect(had.length).toBeGreaterThan(0);
    await bring(to);
    expect(to.kept).toEqual(PACK);
    for (const path of had) expect(fetched).not.toContain(path);
  });
  test('stopped by the person, it stops', async () => {
    const signal = { aborted: false };
    const to = shelf();
    await expect(bring(to, { signal, onProgress: () => void (signal.aborted = true), files: filesOf(Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`f${i}`, `x${i}`]))), shelf: Object.assign(to, { bring: async (p: string) => ((to.coming[p] = `x${p.slice(1)}`), { size: p.length, hash: hashOf(`x${p.slice(1)}`) }) }) })).rejects.toThrow(Stopped);
    expect(Object.keys(to.kept).length).toBeLessThan(40);
  });
});

describe('a new version', () => {
  const old = { 'main.js': 'let old;', 'art/logo.png': 'aaaa', 'zwo-mod.json': '{"old":1}' };
  test('pays only for what changed, wherever it is now', async () => {
    const to = shelf();
    await bring(to, { had: { shelf: shelf({ ...old }), files: filesOf(old) } });
    expect(to.kept).toEqual(PACK);
    expect(fetched.sort()).toEqual(['main.js', 'resources/b.png', 'zwo-mod.json']);
  });
  test('and does not take over a file that was changed on the phone since', async () => {
    const to = shelf();
    await bring(to, { had: { shelf: shelf({ ...old, 'art/logo.png': 'evil' }), files: filesOf(old) } });
    expect(to.kept).toEqual(PACK);
    expect(fetched).toContain('resources/a.png');
  });
});

test('what runs is checked again each time it is read', async () => {
  const files = filesOf(PACK);
  const to = shelf({ ...PACK });
  expect(new TextDecoder().decode((await readSealed(to, 'main.js', files))!)).toBe(PACK['main.js']);
  expect(await readSealed(to, 'other.js', files)).toBeNull();
  to.kept['main.js'] = 'let a = 3;';
  await expect(readSealed(to, 'main.js', files)).rejects.toThrow(Tampered);
  delete to.kept['main.js'];
  expect(await readSealed(to, 'main.js', files)).toBeNull();
});
