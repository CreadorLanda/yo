import { describe, expect, test } from 'bun:test';
import { Api, Refused, Unreached } from '../../src/api.ts';
import { sha256, packed, treeHash, type Package } from '../../src/files.ts';
import { NotTaken, send, type Begun } from '../../src/send.ts';
import type { Sending } from '../../src/types.ts';
import { luckOf } from './time.ts';

const packageOf = (files: Record<string, number>, luck = luckOf(3)): Package =>
  new Map(
    Object.entries(files).map(([name, size]) => [
      name,
      packed(
        name,
        Uint8Array.from({ length: size }, () => Math.floor(luck() * 256)),
      ),
    ]),
  );

/** The server of the contract (4.3), on a line that does what lines do. */
function server({ luck = () => 1, breaks = 0, block = 256 * 1024 }: { luck?: () => number; breaks?: number; block?: number } = {}) {
  const stored = new Map<string, Uint8Array>();
  const parts = new Map<string, Uint8Array>();
  const uploads = new Map<string, { path: string; sha256: string; size: number }[]>();
  const versions: { build: string; hash: string; release: string; channel: string; state: string }[] = [];
  const seen = { begun: 0, bytes: 0, requests: 0 };
  let findings: object[] | null = null;
  const say = (status: number, body: object) => new Response(JSON.stringify(body), { status });
  const answer = (method: string, path: string, body: unknown): Response => {
    if (method === 'POST' && path === '/creators/uploads') {
      const { files, channel } = JSON.parse(String(body)) as { files: { path: string; sha256: string; size: number }[]; channel: string };
      const id = `u${++seen.begun} ${channel}`.replace(' ', '-');
      uploads.set(id, files);
      return say(201, { id, block, missing: [...new Set(files.filter((f) => !stored.has(f.sha256)).map((f) => f.sha256))] });
    }
    const put = /^\/creators\/uploads\/([^/]+)\/files\/(\w+)\?offset=(\d+)$/.exec(path);
    if (put) {
      const [, id, hash, at] = put;
      const file = uploads.get(id)?.find((f) => f.sha256 === hash);
      if (!file) return say(404, { error: 'not_found' });
      if (stored.has(hash)) return say(200, { received: file.size, size: file.size });
      const part = parts.get(id + hash) ?? new Uint8Array();
      if (part.length !== Number(at)) return say(409, { error: 'offset', received: part.length });
      const got = body as Uint8Array;
      seen.bytes += got.length;
      const next = new Uint8Array([...part, ...got]);
      parts.set(id + hash, next);
      if (next.length === file.size) {
        parts.delete(id + hash);
        if (sha256(next) !== hash) return say(422, { error: 'hash' });
        stored.set(hash, next);
      }
      return say(200, { received: next.length, size: file.size });
    }
    const end = /^\/creators\/uploads\/([^/]+)\/complete$/.exec(path)?.[1];
    if (end) {
      const files = uploads.get(end);
      if (!files) return say(404, { error: 'not_found' });
      const missing = files.filter((f) => !stored.has(f.sha256)).map((f) => f.sha256);
      if (missing.length) return say(409, { error: 'incomplete', missing });
      if (findings) return say(422, { error: 'refused', findings });
      uploads.delete(end);
      const version = { build: `b${versions.length + 1}`, hash: treeHash(files), release: '1.0.0', channel: end.split('-')[1], state: 'review' };
      versions.unshift(version);
      return say(200, { version, findings: [] });
    }
    if (path === '/creators/creations/ao.x') return say(200, { id: 'ao.x', kind: 'game', name: 'X', versions });
    return say(404, { error: 'not_found' });
  };
  const fetcher = async (url: string, { method, body }: RequestInit): Promise<Response> => {
    seen.requests++;
    const path = url.replace('http://s/api', '');
    // A line falls before anything got there, in the middle of a block, or when the answer was on its way.
    if (luck() < breaks) throw new TypeError('fetch failed');
    if (body instanceof Uint8Array && body.length > 1 && luck() < breaks) {
      answer(method!, path, body.subarray(0, Math.max(1, Math.floor(body.length * luck()))));
      throw new TypeError('fetch failed');
    }
    const said = answer(method!, path, body);
    if (luck() < breaks) throw new TypeError('fetch failed');
    return said;
  };
  return { api: new Api('http://s', 'zwc_x', fetcher), stored, seen, versions, uploads, refuse: (f: object[]) => (findings = f) };
}
/** Waiting is no part of what is tested here. */
const hurried = async <T>(f: () => Promise<T>): Promise<T> => {
  const { setTimeout: real } = globalThis;
  globalThis.setTimeout = ((run: () => void, ms: number) => real(run, ms > 1000 && ms !== 30_000 ? 0 : Math.min(ms, 1))) as typeof setTimeout;
  try {
    return await f();
  } finally {
    globalThis.setTimeout = real;
  }
};

describe('sending a version', () => {
  test('everything gets there, and a second one only sends what changed', async () => {
    const s = server();
    const files = packageOf({ 'index.html': 900, 'main.js': 700_000, 'a/b.webp': 40_000 });
    const told: Sending[] = [];
    const { version } = await send(s.api, files, { creation: 'ao.x', channel: 'public', told: (it) => told.push({ ...it }) });
    expect(version).toMatchObject({ state: 'review', hash: treeHash(files.values()) });
    expect(s.seen.bytes).toBe(740_900);
    expect(told.at(-1)).toMatchObject({ step: 'checks', sent: 740_900, total: 740_900 });
    expect(new Set(told.map((t) => t.step))).toEqual(new Set(['asks', 'sends', 'checks']));
    files.set('main.js', packed('main.js', new Uint8Array(1000)));
    await send(s.api, files, { creation: 'ao.x', channel: 'public' });
    expect(s.seen.bytes).toBe(741_900);
  });

  test('on a line that keeps falling all of it gets there once, whatever was cut or not answered', async () => {
    for (let seed = 1; seed <= 25; seed++) {
      const luck = luckOf(seed * 7919);
      const s = server({ luck, breaks: 0.22, block: 128 * 1024 });
      const files = packageOf({ 'a.js': 300_000, 'b.js': 90_000, 'c.js': 1, 'd.js': 200_001, 'e.js': 5000 });
      let kept: Begun | null = null;
      const { version } = await hurried(async () => {
        // On a line as bad as this one it gives up now and then, and whoever ran the command runs it again.
        for (;;) {
          try {
            return await send(s.api, files, { creation: 'ao.x', channel: 'public', memory: { get: () => kept, set: (it) => (kept = it) } });
          } catch (e) {
            if (!(e instanceof Unreached)) throw e;
          }
        }
      });
      expect(version.hash).toBe(treeHash(files.values()));
      for (const f of files.values()) expect(sha256(s.stored.get(f.sha256)!)).toBe(f.sha256);
      expect(s.versions).toHaveLength(1);
      expect(s.seen.bytes).toBe(595_002);
    }
  });

  test('somebody who stopped in the middle goes on from there', async () => {
    const s = server({ block: 64 * 1024 });
    const files = packageOf({ 'a.js': 500_000, 'b.js': 10 });
    let kept: Begun | null = null;
    const memory = { get: () => kept, set: (it: Begun | null) => (kept = it) };
    await expect(
      send(s.api, files, {
        ...{ creation: 'ao.x', channel: 'public', memory },
        told: (it) => {
          if (it.sent > 200_000) throw new Error('the lights went out');
        },
      }),
    ).rejects.toThrow('the lights went out');
    expect(kept).not.toBeNull();
    const before = s.seen.bytes;
    await send(s.api, files, { creation: 'ao.x', channel: 'public', memory });
    expect(s.seen.begun).toBe(1);
    expect(s.seen.bytes).toBe(500_010);
    expect(before).toBeGreaterThan(200_000);
    expect(kept).toBeNull();
  });
  test('an upload that the server forgot is begun again', async () => {
    const s = server();
    const files = packageOf({ 'a.js': 1000 });
    let kept: Begun | null = { api: 'http://s', id: 'gone', key: `public\0${treeHash(files.values())}\0\0` };
    await send(s.api, files, { creation: 'ao.x', channel: 'public', memory: { get: () => kept, set: (it) => (kept = it) } });
    expect(s.versions).toHaveLength(1);
  });

  test('what the check found is told, and a file that changed on the way is not sent as another', async () => {
    const s = server();
    s.refuse([{ rule: 'code.eval', level: 'error', path: 'main.js', line: 3, message: { pt: 'x', en: 'x' }, fix: { pt: 'y', en: 'y' } }]);
    const no = await send(s.api, packageOf({ 'main.js': 10 }), { creation: 'ao.x', channel: 'public' }).catch((e: unknown) => e);
    expect(no).toBeInstanceOf(NotTaken);
    expect((no as NotTaken).findings[0]).toMatchObject({ rule: 'code.eval', line: 3 });

    const files = packageOf({ 'main.js': 1000 });
    const f = files.get('main.js')!;
    files.set('main.js', { ...f, read: () => new Uint8Array(1000) });
    await expect(send(server().api, files, { creation: 'ao.x', channel: 'public' })).rejects.toThrow('main.js');
  });
  test('a no that will not change is not asked again', async () => {
    const calls: string[] = [];
    const api = new Api('http://s', 't', async (url) => (calls.push(url), new Response('{"error":"creator_closed"}', { status: 403 })));
    await expect(send(api, packageOf({ a: 1 }), { creation: 'ao.x', channel: 'public' })).rejects.toBeInstanceOf(Refused);
    expect(calls).toHaveLength(1);
  });
});
