import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { ThemePack } from '../data/theme-model';
import { ApiError, phone, server, who } from './support/phone';

(globalThis as { __DEV__?: boolean }).__DEV__ = false;
phone();
mock.module('react-native', () => ({ Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios } }));
mock.module('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: {} }));

/** The themes of this phone, which the editor changes in place. */
const packs = new Map<string, ThemePack>();
let published: string[] = [];
mock.module('../data/theme-store', () => ({ markThemePublished: (id: string) => void published.push(id), getPackById: (id: string) => packs.get(id) }));

/** What of this creator the server has. As it is there, one that waits for the review gives its place to the next one of the same name. */
type Sent = { release: string; primary: string; by: string };
const there = new Map<string, Sent>();
const newest = (a: string, b: string) => a.split('.').map(Number).reduce((n, p, i) => n || p - Number(b.split('.')[i]), 0) > 0;
let out = new Set<string>();
let losesAnswer = false;
let during = () => {};
mock.module('../data/creations/send-package', () => ({
  sendPackage: async (files: ReadonlyMap<string, Uint8Array>) => {
    const text = (p: string) => JSON.parse(new TextDecoder().decode(files.get(p)));
    const m = text('zwo-mod.json');
    during();
    const had = there.get(m.id);
    if (had && out.has(m.id) && !newest(m.release, had.release)) return { ok: false, why: 'low', last: had.release };
    there.set(m.id, { release: m.release, primary: text('resources/theme.yo.json').theme.tokens.light.primary, by: who.id });
    return losesAnswer ? { ok: false, why: 'away' } : { ok: true, version: { state: 'review' }, findings: [] };
  },
}));
const { publishTheme, sentTheme } = await import('../data/creations/publish-theme');
const { themeId } = await import('../data/creations/theme-package');
const { wipeNotes, loadNotes } = await import('../data/creations/notes');

const theme = (id: string, primary: string): ThemePack => {
  const pack = { id, name: 'Noite', category: 'midnight', swatches: [primary], tokens: { light: { primary }, dark: { primary } }, description: '', author: '', downloads: 0, likes: 0, price: 0, isOwned: true } as unknown as ThemePack;
  packs.set(id, pack);
  return pack;
};
const send = (pack: ThemePack, name = 'Noite') => publishTheme(pack, 'ana', { name, about: { pt: 'Escuro.', en: 'Dark.' }, category: 'dark' }, { icon: 'aGk=', screens: ['aGk='] }, () => {});

beforeEach(async () => {
  who.id = 'ana';
  await wipeNotes();
  await loadNotes();
  packs.clear();
  there.clear();
  out = new Set();
  published = [];
  losesAnswer = false;
  during = () => {};
  server.answer = (asked) => {
    const id = decodeURIComponent(asked.split('/').pop()!);
    return there.has(id) ? { id, kind: 'theme' } : new ApiError(404, 'not_found');
  };
});

describe('a name in the gallery', () => {
  test('is of one theme, however alike two of them are called', async () => {
    const [a, b] = [await send(theme('t1', '#112233'), 'O meu tema de Luanda 1'), await send(theme('t2', '#ff0000'), 'O meu tema de Luanda 2')];
    expect([a.ok, b.ok]).toEqual([true, true]);
    expect(a.id).not.toBe(b.id);
    expect([...there.values()].map((s) => s.primary)).toEqual(['#112233', '#ff0000']);
    // Letters that an address cannot have leave nothing to tell them apart by, and they are told apart all the same.
    const others = [await send(theme('t3', '#000001'), 'Мой'), await send(theme('t4', '#000002'), '夜')];
    expect(new Set(others.map((s) => s.id)).size).toBe(2);
    expect(themeId('ana', 'Мой')).toBe('tema.ana.tema');
  });

  test('stays with its theme, and the next version of it goes there', async () => {
    const pack = theme('t1', '#112233');
    const first = await send(pack);
    out.add(first.id!);
    const second = await send(pack, 'Outro nome');
    expect(second.id).toBe(first.id!);
    expect(there.get(first.id!)?.release).toBe('1.1.0');
    expect(sentTheme('t1')).toEqual({ id: first.id!, release: '1.1.0' });
  });

  test('is not taken twice by one that arrived and whose answer did not', async () => {
    const pack = theme('t1', '#112233');
    losesAnswer = true;
    expect(await send(pack)).toMatchObject({ ok: false, why: 'away' });
    expect(sentTheme('t1')).toBeNull();
    losesAnswer = false;
    await send(pack);
    expect([...there.keys()]).toEqual(['tema.ana.noite']);
  });

  test('is not guessed when nobody answers', async () => {
    server.answer = () => new TypeError('Network request failed');
    expect(await send(theme('t1', '#112233'))).toMatchObject({ ok: false, why: 'away' });
    expect(there.size).toBe(0);
  });
});

test('one that was changed while it was going is not said to be in the gallery as it is', async () => {
  const pack = theme('t1', '#112233');
  during = () => void ((pack.tokens.light as { primary: string }).primary = '#ff0000');
  await send(pack);
  expect([...there.values()][0].primary).toBe('#112233');
  expect(published).toEqual([]);
  during = () => {};
  await send(pack);
  expect(published).toEqual(['t1']);
});

test('somebody else signs in while it goes: nothing of it is put down as theirs', async () => {
  const pack = theme('t1', '#112233');
  during = () => void (who.id = 'bento');
  await send(pack);
  expect(sentTheme('t1')).toBeNull();
  expect(published).toEqual([]);
});
