import { expect, mock, test } from 'bun:test';

const kept = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  getItemAsync: async (k: string) => kept.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void kept.set(k, v),
  deleteItemAsync: async (k: string) => void kept.delete(k),
}));
const { HELIO, keepHelio, loadHelio, SAYINGS, sayingOf, written } = await import('../data/helio');
const en = (await import('../i18n/locales/en')).default.play as Record<string, unknown>;
const pt = (await import('../i18n/locales/pt')).default.play as Record<string, unknown>;
type View = NonNullable<Parameters<typeof sayingOf>[0]>;

const view = (over: Partial<View> = {}): View => ({
  players: ['me', HELIO], bank_ms: [0, 0], side: 0, draw_by: -1, plies: 2, board: '', last: [], check: false, legal: {}, moves: ['e4', 'e5'], taken: '', ...over,
});
const after = (v: Partial<View>, m: { over?: boolean; winner?: string } = {}) => ({ view: view(v), over: false, turn: 'me', ...m });

test('each thing he may say has its words, in both languages', () => {
  for (const [when, many] of Object.entries(SAYINGS)) {
    for (let n = 1; n <= many; n++) for (const words of [en, pt]) expect(typeof words[`helio_${when}_${n}`]).toBe('string');
    expect(pt[`helio_${when}_${many + 1}`]).toBeUndefined();
  }
});

test('he speaks of what happened, and is quiet most of the time', () => {
  const was = view({ taken: 'p' });
  expect(sayingOf(null, after({ plies: 0 }))?.when).toBe('start');
  expect(sayingOf(was, after({ plies: 8, taken: 'pN' }))?.when).toBe('takes');
  expect(sayingOf(was, after({ plies: 8, taken: 'pn' }))?.when).toBe('given');
  // With black, what is mine is written small.
  expect(sayingOf(was, after({ plies: 8, taken: 'pn', side: 1 }))?.when).toBe('takes');
  expect(sayingOf(was, after({ plies: 8, taken: 'p', check: true }))?.when).toBe('checks');
  expect(sayingOf(was, after({ plies: 8, taken: 'p', moves: ['Bb5+', 'c6'] }))?.when).toBe('checked');
  expect(sayingOf(was, after({ plies: 40 }, { over: true, winner: HELIO }))?.when).toBe('won');
  expect(sayingOf(was, after({ plies: 40 }, { over: true, winner: 'me' }))?.when).toBe('lost');
  expect(sayingOf(was, after({ plies: 40 }, { over: true }))?.when).toBe('drawn');
  // A pawn is not worth a word.
  const quiet = Array.from({ length: 30 }, (_, i) => sayingOf(was, after({ plies: (i + 1) * 2, taken: 'pP' })));
  const said = quiet.filter((s) => s !== null);
  expect(said).toHaveLength(10);
  expect(said[0]).toEqual({ when: 'fast', n: 1 });
  expect(said.every((s, i) => i === 0 || s.when !== said[i - 1].when)).toBe(true);
});

test('moves are written as chess programs read them', () => {
  expect(written({ type: 'move', from: 52, to: 36 })).toBe('e2e4');
  expect(written({ type: 'move', from: 0, to: 63 })).toBe('a8h1');
  expect(written({ type: 'move', from: 12, to: 4, promo: 'q' })).toBe('e7e8q');
});

test('a game that was left is there next time, and what is no game is not', async () => {
  expect(await loadHelio()).toBeNull();
  keepHelio({ white: false, moves: ['e2e4', 'e7e5'] });
  expect(await loadHelio()).toEqual({ white: false, moves: ['e2e4', 'e7e5'] });
  keepHelio(null);
  expect(await loadHelio()).toBeNull();
  for (const bad of ['{', '{"moves":"e2e4 nonsense"}', '{"moves":7}', '[]']) {
    kept.set('zwo.helio.v1', bad);
    expect(await loadHelio()).toBeNull();
  }
});
