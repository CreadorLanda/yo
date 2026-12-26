import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { accountOn, apiOf, forgetAccount, keepAccount } from '../../src/account.ts';
import { Api, failOf, Refused, Unreached } from '../../src/api.ts';
import { after, byRelease, highestOf, publicOf, readFindings, readMine } from '../../src/creations.ts';
import { readTesters } from '../../src/commands/testers.ts';
import { wordsOf } from '../../src/lang.ts';
import { qrOf } from '../../src/qr.ts';
import { looksWhy, publishable, shownOf, wayOf } from '../../src/way.ts';
import { agoOf, longOf } from '../../src/when.ts';

const w = wordsOf('en');
let home = '';
const was = process.env.ZWO_HOME;
beforeAll(() => {
  home = mkdtempSync(path.join(tmpdir(), 'zwo-test-'));
  process.env.ZWO_HOME = home;
});
afterAll(() => {
  if (was === undefined) delete process.env.ZWO_HOME;
  else process.env.ZWO_HOME = was;
  rmSync(home, { recursive: true, force: true });
});

describe('the account of this computer', () => {
  const file = () => path.join(home, 'account.json');
  test('only its owner can read it, and it is kept for each server', () => {
    keepAccount('https://a.example', { token: 'one', handle: 'yara', name: 'Yara' });
    keepAccount('https://b.example', { token: 'two', handle: 'yara', name: 'Yara' });
    if (process.platform !== 'win32') expect(statSync(file()).mode & 0o777).toBe(0o600);
    expect(accountOn('https://a.example', {})?.token).toBe('one');
    expect(accountOn('https://c.example', {})).toBeNull();
    forgetAccount('https://a.example');
    expect(accountOn('https://a.example', {})).toBeNull();
    expect(accountOn('https://b.example', {})?.token).toBe('two');
  });
  test('one that others could read before is closed again', () => {
    writeFileSync(file(), '{"servers":{}}', { mode: 0o644 });
    keepAccount('https://a.example', { token: 'one', handle: '', name: '' });
    if (process.platform !== 'win32') expect(statSync(file()).mode & 0o777).toBe(0o600);
  });
  test('in CI the token comes from the environment, and nothing is written', () => {
    const before = readFileSync(file(), 'utf8');
    expect(accountOn('https://z.example', { ZWO_TOKEN: ' zwc_1 ' })?.token).toBe('zwc_1');
    expect(readFileSync(file(), 'utf8')).toBe(before);
    writeFileSync(file(), 'not json');
    expect(accountOn('https://a.example', {})).toBeNull();
  });
  test('a token never goes over an open line', () => {
    expect(apiOf(undefined, w, {})).toBe('https://api.zwosocial.com');
    expect(apiOf('https://x.example/', w, {})).toBe('https://x.example');
    expect(apiOf(undefined, w, { ZWO_API: 'http://127.0.0.1:8080' })).toBe('http://127.0.0.1:8080');
    for (const bad of ['http://x.example', 'ftp://x', 'x.example', 'file:///etc']) expect(() => apiOf(bad, w, {})).toThrow();
  });
});

describe('talking to the server', () => {
  test('asks again when nobody answered, and not when it was told no', async () => {
    let n = 0;
    const flaky = new Api('http://s', 't', async () => {
      if (++n < 3) throw new TypeError('fetch failed');
      return new Response('{"ok":1}');
    });
    expect(await flaky.get('/x')).toEqual({ ok: 1 });
    let m = 0;
    const no = new Api('http://s', 't', async () => (m++, new Response('{"error":"not_found"}', { status: 404 })));
    await expect(no.get('/x')).rejects.toBeInstanceOf(Refused);
    expect(m).toBe(1);
    // Something that would be done twice is not asked twice.
    let k = 0;
    const post = new Api('http://s', 't', async () => (k++, Promise.reject(new TypeError('fetch failed'))));
    await expect(post.post('/x')).rejects.toBeInstanceOf(Unreached);
    expect(k).toBe(1);
  });
  test('the token goes in the header and nowhere else', async () => {
    let seen: { url: string; init: RequestInit } | null = null;
    const api = new Api('http://s', 'zwc_secret', async (url, init) => ((seen = { url, init }), new Response('{}')));
    await api.post('/creators/uploads', { a: 1 });
    expect((seen!.init.headers as Record<string, string>).Authorization).toBe('Creator zwc_secret');
    expect(seen!.url + String(seen!.init.body)).not.toContain('secret');
    expect(seen!.init.redirect).toBe('error');
  });
  test('each no has its words, and one that is not known is still said', () => {
    const say = (status: number, word: string) => failOf(new Refused(status, word, {}, null), 'https://a.example', w);
    expect(say(401, 'invalid_token')).toMatchObject({ id: 'account', code: 3, next: 'zwo login' });
    expect(say(409, 'id_taken').message).toBe('This id already belongs to somebody else.');
    expect(say(418, 'teapot')).toMatchObject({ id: 'teapot', code: 4 });
    expect(say(429, '')).toMatchObject({ id: 'rate_limited' });
    expect(failOf(new Unreached('x'), 'https://a.example', w).message).toBe('Could not talk to a.example.');
  });
  test('what is said as it happens is heard once, also after the line fell', async () => {
    const heard: unknown[] = [];
    const asked: (string | undefined)[] = [];
    const over = new AbortController();
    let n = 0;
    const api = new Api('http://s', 't', async (_, init) => {
      asked.push((init.headers as Record<string, string>)['Last-Event-ID']);
      n++;
      const text =
        n === 1
          ? ': hello\n\nid: 1\nevent: log\ndata: {"a":1}\n\nid: 2\nevent: log\ndata: {"a"'
          : 'id: 2\nevent: log\ndata: {"a":2}\n\nevent: closed\ndata: {}\n\n';
      return new Response(new ReadableStream({ start: (c) => ([...text].forEach((l) => c.enqueue(new TextEncoder().encode(l))), c.close()) }));
    });
    await api.listen(
      '/x',
      (event, data) => {
        heard.push([event, data]);
        if (event === 'closed') over.abort();
      },
      over.signal,
    );
    expect(heard).toEqual([
      ['log', { a: 1 }],
      ['log', { a: 2 }],
      ['closed', {}],
    ]);
    expect(asked).toEqual([undefined, '1']);
  });
});

describe('what the server says of a creation', () => {
  const version = (more: object) => ({
    build: 'b',
    release: '1.0.0',
    channel: 'public',
    state: 'public',
    permissions: ['storage'],
    network: [],
    age_rating: '9+',
    created_at: '2026-12-20T10:00:00Z',
    ...more,
  });
  const mine = (...versions: object[]) => readMine({ id: 'ao.x', kind: 'game', name: 'X', versions, counts: { users: 3 } })!;
  const m = { name: 'X', release: '1.1.0', permissions: ['storage'], network: [], age_rating: '9+' };

  test('is read, and what is not a version is left out', () => {
    const it = mine(version({}), { nonsense: true }, null as unknown as object, version({ state: 'dancing', size: 'big' }));
    expect(it.versions).toHaveLength(2);
    expect(it.versions[1]).toMatchObject({ state: 'checking', size: 0 });
    expect(readMine({ id: 'x', kind: 'spell' })).toBeNull();
    expect(readMine('x')).toBeNull();
    expect(readFindings([{ rule: 'a', level: 'bad', message: 'x' }, 3])).toEqual([
      { rule: 'a', level: 'hint', path: '', line: 0, message: { pt: '', en: '' }, fix: { pt: '', en: '' } },
    ]);
    expect(readTesters({ items: [{ user_id: '1', username: 'k', state: 'in', fps: 43.6 }] })[0]).toMatchObject({
      username: 'k',
      state: 'in',
      fps: 44,
      opened: 0,
    });
  });
  test('releases go by their numbers and not by their letters', () => {
    expect(['1.10.0', '1.9.9', '2.0.0', '1.9.10'].sort(byRelease)).toEqual(['1.9.9', '1.9.10', '1.10.0', '2.0.0']);
    expect(after('1.2.9')).toBe('1.2.10');
    expect(
      highestOf(
        mine(
          version({ release: '1.9.0', state: 'replaced', published_at: '2026-01-01T00:00:00Z' }),
          version({ release: '1.10.0', published_at: '2026-02-01T00:00:00Z' }),
          version({ release: '3.0.0', state: 'refused' }),
        ),
      )?.release,
    ).toBe('1.10.0');
  });
  test('says who will look at a version, and why', () => {
    expect(looksWhy(m, null, 0)).toEqual(['first']);
    expect(looksWhy(m, mine(version({ state: 'refused' })), 0)).toEqual(['first']);
    const is = mine(version({}));
    expect(looksWhy(m, is, 0)).toEqual([]);
    expect(looksWhy({ ...m, permissions: ['storage', 'rooms'], network: ['a.example'], name: 'Y', age_rating: '4+' }, is, 1)).toEqual([
      'strikes',
      'permissions',
      'network',
      'age',
      'name',
    ]);
    expect(looksWhy({ ...m, permissions: [], age_rating: '13+' }, is, 0)).toEqual([]);
  });
  test('shows the way of each version as far as it went', () => {
    const states = (v: object) => wayOf(mine(version(v)).versions[0], w, 'en').map((s) => s.state);
    expect(states({ state: 'review' })).toEqual(['done', 'done', 'now', 'next']);
    expect(states({ decided_at: '2026-12-21T10:00:00Z', published_at: '2026-12-21T10:00:00Z' })).toEqual(['done', 'done', 'done', 'done']);
    expect(states({ state: 'refused' })).toEqual(['done', 'done', 'broken', 'next']);
    expect(states({ channel: 'beta', state: 'testing', expires_at: '2027-03-01T00:00:00Z' })).toEqual(['done', 'done', 'done']);
  });
  test('a refusal stays in sight until something comes after it, and only what was seen can go back', () => {
    const refused = version({ build: 'r', release: '1.1.0', state: 'refused', created_at: '2026-12-22T10:00:00Z' });
    expect(shownOf(mine(version({}), refused)).live.map((v) => v.release)).toEqual(['1.1.0', '1.0.0']);
    expect(
      shownOf(mine(version({}), refused, version({ release: '1.2.0', state: 'review', created_at: '2026-12-23T10:00:00Z' }))).before.map(
        (v) => v.release,
      ),
    ).toEqual(['1.1.0']);
    const all = mine(
      version({ release: '1.2.0' }),
      version({ release: '1.1.0', state: 'replaced', published_at: '2026-01-01T00:00:00Z' }),
      version({ release: '1.0.0', state: 'replaced', published_at: '2025-01-01T00:00:00Z', kept: false }),
      version({ release: '0.9.0', state: 'refused' }),
      version({ release: '1.3.0', state: 'approved' }),
    );
    expect(publishable(all).map((v) => v.release)).toEqual(['1.3.0', '1.1.0']);
    expect(publicOf(all)?.release).toBe('1.2.0');
  });
});

test('time is said as a person says it', () => {
  const now = Date.parse('2026-12-25T12:00:00Z');
  const ago = (iso: string) => agoOf(iso, w, 'en', now);
  expect([
    ago('2026-12-25T11:59:40Z'),
    ago('2026-12-25T11:15:00Z'),
    ago('2026-12-25T03:00:00Z'),
    ago('2026-12-24T11:00:00Z'),
    ago('2026-12-21T11:00:00Z'),
    ago('2026-12-01T11:00:00Z'),
  ]).toEqual(['now', '45 min ago', '9 h ago', 'yesterday', '4 days ago', 'December 1']);
  expect([longOf(40), longOf(412), longOf(9000)]).toEqual(['40 s', '7 min', '2.5 h']);
});

test('a QR code is the one that any other program makes of the same words', () => {
  const rows = qrOf('https://zwosocial.com/z/login/K7QD-93FM').map((r) => r.map((d) => (d ? '#' : '.')).join(''));
  expect(rows).toHaveLength(29);
  // From two other encoders, which agree on it.
  expect(rows.slice(0, 9)).toMatchInlineSnapshot(`
    [
      "#######.##...#.#.#....#######",
      "#.....#..###..#.####..#.....#",
      "#.###.#..#.##.####.##.#.###.#",
      "#.###.#.###...#....#..#.###.#",
      "#.###.#.#.######.##.#.#.###.#",
      "#.....#.####....##.#..#.....#",
      "#######.#.#.#.#.#.#.#.#######",
      "........##.....#.##.#........",
      "#...#.###...##.#.#..######..#",
    ]
  `);
  expect(() => qrOf('x'.repeat(214))).toThrow();
});
