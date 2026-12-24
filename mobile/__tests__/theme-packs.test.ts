import { expect, mock, test } from 'bun:test';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { THEME_PACKS, packTokens } = await import('../data/theme-packs');

test("the app's twenty packs, in the store's order", () => {
  expect(THEME_PACKS).toHaveLength(20);
  expect(THEME_PACKS.slice(0, 2).map((p) => p.id)).toEqual(['official-default', 'official-liquid']);
  expect(new Set(THEME_PACKS.map((p) => p.id)).size).toBe(20);
});

test('each side of each pack has the colours a game table asks for', () => {
  for (const p of THEME_PACKS)
    for (const s of ['light', 'dark'] as const)
      for (const k of ['primary', 'onPrimary', 'info', 'background', 'surface', 'text', 'textSecondary', 'danger'] as const)
        expect(packTokens(p, s)[k], `${p.id} ${s} ${k}`).toMatch(/^(#|rgb)/);
});

test('true black is for the dark side alone', () => {
  expect(packTokens(THEME_PACKS[0], 'dark', true).background).toBe('#000000');
  expect(packTokens(THEME_PACKS[0], 'light', true)).toEqual(packTokens(THEME_PACKS[0], 'light', false));
});
