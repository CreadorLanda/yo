import { expect, mock, test } from 'bun:test';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { GLYPHS } = await import('../components/play/drawings/glyphs');
const { makaCard, MAKA_VALUES, slip } = await import('../components/play/drawings/cards');

test('no card waits for a typeface: its numbers are drawn', () => {
  for (const v of [...MAKA_VALUES, 'wild', '+4']) expect(makaCard(v === '+4' || v === 'wild' ? null : 'r', v, 'x'), v).not.toContain('<text');
});

test('nor does a slip of paper, in any language the app has', async () => {
  for (const { default: words } of [await import('../i18n/locales/pt'), await import('../i18n/locales/en')] as { default: { game: { tt_truth: string; tt_lie: string } } }[])
    for (const word of [words.game.tt_truth, words.game.tt_lie]) expect(slip(word[0], true), word).toMatch(/<path [^>]*d="M[^"]{20,}"/);
});

test('each number is another shape, in the middle of the card', () => {
  const big = '123456789'.split('').map((v) => /translate\(([\d.-]+) [\d.-]+\) scale\(([\d.]+)\)" d="([^"]+)"/.exec(makaCard('r', v, 'x'))!);
  expect(new Set(big.map((m) => m[3])).size).toBe(9);
  // The middle of the card is at 120, and what is in the corner takes some of the left.
  big.forEach(([, x, k], i) => expect(Number(x) + (GLYPHS[i + 1][0] * Number(k)) / 2).toBeCloseTo(136, 1));
});
