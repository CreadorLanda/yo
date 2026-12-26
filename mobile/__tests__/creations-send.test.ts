import { describe, expect, mock, test } from 'bun:test';
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';

import type { ThemePack } from '@/data/theme-model';

class ApiError extends Error {
  constructor(public status: number, public code: string, message?: string, public data?: Record<string, unknown>) {
    super(message ?? code);
  }
}
mock.module('react-native', () => ({ Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default } }));
let me = 'ana';
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: me }) }));
mock.module('@/data/api/client', () => ({ ApiError, api: {}, getBaseUrl: () => 'https://zwo.example' }));

const { readDesign } = await import('@/data/creations/design');
const { readManifest } = await import('@/data/creations/manifest');
const { sendPackage } = await import('@/data/creations/send-package');
const { picturesOf, releaseAfter, themeId, themePackage } = await import('@/data/creations/theme-package');

const bytes = (n: number, fill = 7) => new Uint8Array(n).fill(fill);
const version = { build: '0b1f2c3d-aaaa', release: '1.0.0', channel: 'public', state: 'review' };
const wait = async () => {};

/** A server that keeps what it is given, and fails where it is told to. */
function server({ block = 4, have = [] as string[], fail = (_n: number): Error | null => null, complete = () => ({ version }) as unknown } = {}) {
  const got = new Map<string, number[]>();
  let n = 0;
  const api = {
    beginUpload: async ({ files }: { files: { sha256: string }[] }) => ({ id: 'up', missing: files.map((f) => f.sha256).filter((h) => !have.includes(h)), block }),
    putBlock: async (_id: string, hash: string, offset: number, part: Uint8Array) => {
      const was = got.get(hash) ?? [];
      const e = fail(++n);
      if (e) throw e;
      if (offset !== was.length) throw new ApiError(409, 'offset', undefined, { error: 'offset', received: was.length });
      got.set(hash, [...was, ...part]);
      return { received: offset + part.length };
    },
    completeUpload: async () => complete(),
  };
  return { got, api: api as never, puts: () => n };
}

describe('sending a package', () => {
  const a = bytes(10, 1);
  const files = new Map([['a.txt', a], ['b.txt', bytes(3, 2)]]);
  const hash = bytesToHex(sha256(a));

  test('goes in blocks, and only what is not there yet', async () => {
    const s = server({ have: [bytesToHex(sha256(bytes(3, 2)))] });
    const steps: number[] = [];
    expect(await sendPackage(files, { onProgress: (n) => steps.push(n) }, { api: s.api, wait })).toMatchObject({ ok: true, version: { state: 'review' } });
    expect([...s.got.keys()]).toEqual([hash]);
    expect(s.got.get(hash)).toEqual([...a]);
    expect(s.puts()).toBe(3);
    expect(steps).toEqual([0.4, 0.8, 1, 1]);
  });

  test('goes on after a silence, also when what was sent had arrived', async () => {
    const s = server({ have: [bytesToHex(sha256(bytes(3, 2)))], fail: (n) => (n === 2 ? new TypeError('Network request failed') : null) });
    expect((await sendPackage(files, {}, { api: s.api, wait })).ok).toBe(true);
    expect(s.got.get(hash)).toEqual([...a]);
    // The block arrived and its answer did not: the server says how much it has.
    const lost = server({ have: [bytesToHex(sha256(bytes(3, 2)))] });
    let first = true;
    const put = (lost.api as { putBlock: (...args: unknown[]) => Promise<unknown> }).putBlock;
    (lost.api as { putBlock: unknown }).putBlock = async (...args: unknown[]) => {
      const it = await put(...args);
      if (first) {
        first = false;
        throw new TypeError('Network request failed');
      }
      return it;
    };
    expect((await sendPackage(files, {}, { api: lost.api, wait })).ok).toBe(true);
    expect(lost.got.get(hash)).toEqual([...a]);
  });

  test('gives up when nobody answers', async () => {
    const s = server({ fail: () => new TypeError('Network request failed') });
    expect(await sendPackage(files, {}, { api: s.api, wait })).toEqual({ ok: false, why: 'away' });
    expect(s.puts()).toBe(4);
  });

  test('stops when whoever sent it signs out, and nothing goes as somebody else', async () => {
    const s = server();
    let puts = 0;
    const put = (s.api as { putBlock: (...args: unknown[]) => Promise<unknown> }).putBlock;
    (s.api as { putBlock: unknown }).putBlock = (...args: unknown[]) => {
      if (++puts === 2) me = 'bento';
      return put(...args);
    };
    let completed = false;
    (s.api as { completeUpload: unknown }).completeUpload = async () => ((completed = true), { version });
    expect(await sendPackage(files, {}, { api: s.api, wait })).toEqual({ ok: false, why: 'away' });
    me = 'ana';
    expect([puts, completed]).toEqual([2, false]);
  });

  test('sends what turned out to be missing, once', async () => {
    let asked = 0;
    const s = server({ have: [hash, bytesToHex(sha256(bytes(3, 2)))], complete: () => {
      if (++asked === 1) throw new ApiError(409, 'incomplete', undefined, { missing: [hash, 'of-somebody-else'] });
      return { version };
    } });
    expect((await sendPackage(files, {}, { api: s.api, wait })).ok).toBe(true);
    expect([...s.got.keys()]).toEqual([hash]);
  });

  test('says why it was not taken', async () => {
    const no = async (code: string, data?: Record<string, unknown>, status = 409) => sendPackage(files, {}, { api: server({ complete: () => { throw new ApiError(status, code, undefined, data); } }).api, wait });
    expect(await no('refused', { findings: [{ rule: 'icon', level: 'error', message: { pt: 'a', en: 'a' } }, 7] }, 422)).toMatchObject({ ok: false, why: 'refused', findings: [{ rule: 'icon' }] });
    expect(await no('release_too_low', { last: '1.4.0' })).toEqual({ ok: false, why: 'low', last: '1.4.0' });
    expect(await no('release_too_low', { last: '<b>' })).toEqual({ ok: false, why: 'low', last: '' });
    expect(await no('id_taken')).toEqual({ ok: false, why: 'taken' });
    expect(await no('creator_closed', undefined, 403)).toEqual({ ok: false, why: 'closed' });
    expect(await no('something_new')).toEqual({ ok: false, why: 'wrong' });
  });
});

describe('a theme as a package', () => {
  const pack: ThemePack = {
    id: 'mine-1', name: 'Poente', author: 'You', description: '', category: 'nature', downloads: 9, likes: 3, price: 0, swatches: ['#ff8800'],
    tokens: { light: { primary: '#ff8800' } },
    chat: { light: { wallpaper: '#fff4e0', wallpaperImage: 'file:///data/user/0/com.zwosocial/files/fundo da ana.jpg' }, dark: { bubbleMine: '#ff8800' } },
    layout: { bubbleRadius: 20 }, icons: { send: 'file:///data/enviar.png' }, isOwned: true, isPublished: true, forkedFrom: 'x',
    customCss: ':root { --primary: #ff8800; --wallpaper-image: url(file:///secreto.png); }',
  };
  const about = { id: 'tema.ana.poente', release: '1.0.0', name: 'Poente', about: { pt: 'O fim da tarde.', en: 'Late afternoon.' }, category: 'africa' as const };
  const files = themePackage(pack, about, { icon: bytes(3), screens: [bytes(4)], pictures: { light: bytes(5), send: bytes(6) } });
  const text = (path: string) => new TextDecoder().decode(files.get(path));
  const sizes = new Map([...files].map(([path, b]) => [path, { hash: bytesToHex(sha256(b)), size: b.length }]));

  test('has all of its files, by names of its own', () => {
    expect([...files.keys()].sort()).toEqual(['icon.png', 'resources/light.jpg', 'resources/send.png', 'resources/theme.yo.json', 'screens/1.jpg', 'zwo-mod.json']);
    expect(picturesOf(pack)).toEqual({ light: pack.chat!.light!.wallpaperImage!, send: 'file:///data/enviar.png' });
  });

  test('is read by the app like any other of the gallery', () => {
    const manifest = readManifest(text('zwo-mod.json'), { id: about.id, kind: 'theme', release: '1.0.0', files: sizes, permissions: [], network: [] });
    expect(manifest).toMatchObject({ name: 'Poente', icon: 'icon.png', mod: { theme: 'resources/theme.yo.json' } });
    const read = readDesign(text('resources/theme.yo.json'), { id: about.id, name: 'Poente', by: 'Ana', about: '' });
    expect(read?.pictures).toEqual({ light: 'resources/light.jpg', send: 'resources/send.png' });
    expect(read?.pack).toMatchObject({ tokens: { light: { primary: '#ff8800' } }, layout: { bubbleRadius: 20 }, chat: { dark: { bubbleMine: '#ff8800' } } });
  });

  test('says nothing of the phone it was made on', () => {
    for (const path of ['zwo-mod.json', 'resources/theme.yo.json']) expect(text(path)).not.toMatch(/file:|com\.zwosocial|isOwned|isPublished|forkedFrom|mine-1|secreto/);
    expect(JSON.parse(text('resources/theme.yo.json')).theme).toMatchObject({ downloads: 0, likes: 0, author: '' });
  });

  test('has a name that nobody else has, and a release after the last', () => {
    expect(themeId('ana-maria', 'Pôr do Sol!')).toBe('tema.ana-maria.por-do-sol');
    expect(themeId('ana', '日本')).toBe('tema.ana.tema');
    expect(themeId('ana', 'Poente', 1)).toBe('tema.ana.poente-2');
    expect([releaseAfter(null), releaseAfter('1.4.2'), releaseAfter('x')]).toEqual(['1.0.0', '1.5.0', '1.0.0']);
  });
});
