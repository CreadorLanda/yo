import { expect, test } from 'bun:test';
import { dress, mix, SEATS } from '../src/colors';

const lin = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const shine = (hex: string) =>
  [1, 3, 5]
    .map((i) => lin(parseInt(hex.slice(i, i + 2), 16) / 255))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
/** As WCAG counts it. */
const contrast = (a: string, b: string) => {
  const [low, high] = [shine(a), shine(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
};
/** Themes of the app and some that a person could make by hand. */
const MAINS = [
  '#5B3DF5',
  '#9680FF',
  '#FF5A5F',
  '#0E7C66',
  '#F59E0B',
  '#22D3EE',
  '#EC4899',
  '#1D4ED8',
  '#84CC16',
  '#171717',
  '#FFFFFF',
  '#FFFF00',
  '#00FF00',
  '#0000FF',
  '#7F1D1D',
];

test('words can be read in every theme, light and dark', () => {
  for (const main of MAINS)
    for (const dark of [false, true]) {
      const t = dress(main, dark);
      const where = `${main} ${dark ? 'dark' : 'light'}`;
      expect(contrast(t.ink, t.ground), `ink on ground, ${where}`).toBeGreaterThan(12);
      expect(contrast(t.ink, t.card), `ink on card, ${where}`).toBeGreaterThan(9);
      expect(contrast(t.dim, t.ground), `dim on ground, ${where}`).toBeGreaterThan(4.5);
      expect(contrast(t.dim, t.card), `dim on card, ${where}`).toBeGreaterThan(4.5);
      expect(contrast(t.onMain, t.main), `words on main, ${where}`).toBeGreaterThan(4);
      expect(contrast(t.card, t.ground), `card on ground, ${where}`).toBeGreaterThan(1.08);
      for (const colour of [t.main, t.onMain, t.pop, t.ground, t.card, t.ink, t.dim]) expect(colour).toMatch(/^#[\da-f]{6}$/i);
    }
});

test('the colour the person chose is the one that is used', () => {
  for (const main of MAINS) expect(dress(main, false).main.toUpperCase()).toBe(main);
  expect(dress('#fff', false).main).toBe('#ffffff');
  expect(dress('rgb(91, 61, 245)', false).main).toBe('#5b3df5');
  expect(dress('rgba(91, 61, 245, 0.5)', false).main).toBe('#5b3df5');
  // Nothing that is written there breaks the game.
  expect(dress('tomato', false).main).toMatch(/^#[\da-f]{6}$/);
});

test('the violet of the house and a theme without colour go with gold, and the others with their opposite', () => {
  expect(dress('#5B3DF5', false).pop).toBe('#FFB90F');
  expect(dress('#9680FF', true).pop).toBe('#FFB90F');
  expect(dress('#171717', false).pop).toBe('#FFB90F');
  expect(dress('#FF5A5F', false).pop).not.toBe('#FFB90F');
  // Without colour there is no colour in the floor either.
  const { ground, card } = dress('#171717', false);
  for (const c of [ground, card]) expect(new Set([c.slice(1, 3), c.slice(3, 5), c.slice(5)]).size).toBe(1);
});

test('a mix begins at one and ends at the other, and never leaves the way', () => {
  expect(mix('#112233', '#ddeeff', 0)).toBe('#112233');
  expect(mix('#112233', '#ddeeff', 1)).toBe('#ddeeff');
  expect(mix('#112233', '#ddeeff', 7)).toBe('#ddeeff');
  let last = 0;
  for (let i = 0; i <= 20; i++) {
    const now = shine(mix('#5B3DF5', '#FFFFFF', i / 20));
    expect(now).toBeGreaterThanOrEqual(last);
    last = now;
  }
});

test('the colours of the seats can be seen on light and on dark', () => {
  expect(new Set(SEATS).size).toBe(8);
  for (const c of SEATS) {
    expect(contrast(c, '#F8F8FB')).toBeGreaterThan(1.85);
    expect(contrast(c, '#0E0F13')).toBeGreaterThan(3.3);
  }
});
