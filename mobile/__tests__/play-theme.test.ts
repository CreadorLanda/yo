import { describe, expect, mock, test } from 'bun:test';

import type { ThemeTokens } from '../data/theme-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { PlayColors } = await import('../constants/theme');
const { GAME_WASH, gameTint, tableColors } = await import('../data/play-theme');
const { amoledizeTokens, DEFAULT_LAYOUT, SCREEN_VEIL } = await import('../data/theme-model');

const GAME_IDS = ['maka', 'chess', 'checkers', 'connect4'] as const;
const LIQUID = { ...DEFAULT_LAYOUT, wallpaperAnimation: 'liquid' as const, glassChrome: true, glassIntensity: 70 };

// The official Liquid pack's, which cannot be imported here: its store reaches
// a database. Dark is worn true black by default, so that is what is measured.
const dressed = (t: Partial<ThemeTokens>) => t as ThemeTokens;
const DARK = amoledizeTokens(
  dressed({ primary: '#A391FF', onPrimary: '#120D24', info: '#38BDF8', background: '#0B0914', surface: '#17141F', text: '#F5F3FF', textSecondary: '#BDB8D1', danger: '#EF4444' }),
);
const LIGHT = dressed({ primary: '#5B3DF5', onPrimary: '#FFFFFF', info: '#0EA5E9', background: '#F3F1FA', surface: '#FFFFFF', text: '#14121F', textSecondary: '#55516A', danger: '#EF4444' });
const paletteOf = (dark: boolean) => (dark ? DARK : LIGHT);

/**
 * A table is glass over a moving ground, so nothing on it has one background.
 * These lay the colours the flow can take under the glass, and measure what is
 * read against the worst of them.
 */

type RGB = [number, number, number];

function parse(color: string): [...RGB, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  if (color === 'transparent') return [0, 0, 0, 0];
  const v = /^rgba?\(([^)]+)\)$/.exec(color)![1].split(',').map(Number);
  return [v[0], v[1], v[2], v[3] ?? 1];
}
const over = (top: string, under: RGB): RGB => {
  const [r, g, b, a] = parse(top);
  return [r, g, b].map((v, i) => v * a + under[i] * (1 - a)) as RGB;
};
const light = (c: RGB) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (ink: string, on: RGB) => {
  const [a, b] = [light(over(ink, on)), light(on)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
};
const solid = (c: string) => parse(c).slice(0, 3) as RGB;

/** The flow's extremes, as `liquid-backdrop.tsx` mixes them, under the screen's veil. */
function grounds(dark: boolean): RGB[] {
  const c = paletteOf(dark);
  const [a, b, base] = [c.primary, c.info, c.background].map(solid);
  const mid = a.map((v, i) => Math.min(255, (v + b[i]) / 2 + 46)) as RGB;
  const glow = 255 * (dark ? 0.12 : 0.22);
  const mix = dark ? 0.62 : 0.5;
  return [a, b, mid, ...[a, b, mid].map((v) => v.map((x) => Math.min(255, x + glow)) as RGB)].map((flow) =>
    flow.map((v, i) => {
      const under = base[i] + (v - base[i]) * mix;
      return under + (base[i] - under) * SCREEN_VEIL;
    }) as RGB,
  );
}

for (const dark of [true, false]) {
  describe(`a table under Liquid, ${dark ? 'dark' : 'light'}`, () => {
    const colors = paletteOf(dark);
    const c = tableColors(colors, LIQUID, dark);
    const worst = (ink: string, ...layers: string[]) =>
      Math.min(...grounds(dark).map((g) => contrast(ink, layers.reduce((on, layer) => over(layer, on), g))));

    test('text reads on the ground and on the glass', () => {
      expect(worst(c.text)).toBeGreaterThan(4.5);
      expect(worst(c.text, c.pane)).toBeGreaterThan(4.5);
      expect(worst(c.text, c.quiet)).toBeGreaterThan(4.5);
      expect(worst(c.soft)).toBeGreaterThan(4.5);
      expect(worst(c.soft, c.pane)).toBeGreaterThan(4.5);
    });

    test('a game card reads whatever colour it is washed with', () => {
      for (const game of GAME_IDS) {
        const [r, g, b] = solid(gameTint(game, colors));
        const wash = `rgba(${r},${g},${b},${dark ? GAME_WASH.dark : GAME_WASH.light})`;
        expect(worst(c.text, c.card, wash)).toBeGreaterThan(4.5);
        expect(worst(c.soft, c.card, wash)).toBeGreaterThan(4.5);
      }
    });

    test('squares are told apart, and pieces from their squares', () => {
      for (const g of grounds(dark)) {
        const [l, d] = [c.squareLight, c.squareDark].map((s) => over(s, over(c.boardBase, g)));
        const between = [light(l), light(d)].sort((x, y) => y - x);
        expect((between[0] + 0.05) / (between[1] + 0.05)).toBeGreaterThan(1.6);
        // White is told by its dark edge, black by its body.
        expect(contrast(PlayColors.pieceLightEdge, l)).toBeGreaterThan(4.5);
        expect(contrast(PlayColors.pieceLight, d)).toBeGreaterThan(1.8);
        expect(contrast(PlayColors.pieceDark, l)).toBeGreaterThan(4.5);
        expect(contrast(PlayColors.pieceDark, d)).toBeGreaterThan(2.4);
      }
    });
  });
}

test('a flat theme prints the board on paper, not on the ground', () => {
  const flat = { ...DEFAULT_LAYOUT, wallpaperAnimation: 'none' as const, glassChrome: false };
  const c = tableColors(DARK, flat, true);
  expect(c.boardBase).toBe(PlayColors.paper);
  expect(c.pane).toBe(DARK.surface);
});
