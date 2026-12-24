import { describe, expect, mock, test } from 'bun:test';

import type { ThemeTokens } from '../data/theme-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { liveLook } = await import('../data/live-look');
const { DEFAULT_LAYOUT, SCREEN_VEIL, withAlpha } = await import('../data/theme-model');
const { Colors } = (await import('../constants/theme')) as unknown as { Colors: Record<'light' | 'dark', ThemeTokens> };

/**
 * A live stands on the theme's ground or on a picture nobody chose the colours
 * of. What is written on it has to read on both, in every theme.
 */
const LIQUID = { ...DEFAULT_LAYOUT, wallpaperAnimation: 'liquid' as const, glassChrome: true, glassIntensity: 70 };
const FLAT = { ...DEFAULT_LAYOUT, wallpaperAnimation: 'none' as const, glassChrome: false };
const dressed = (t: Partial<ThemeTokens>) => t as ThemeTokens;
const LIQUID_DARK = dressed({ primary: '#A391FF', onPrimary: '#120D24', info: '#38BDF8', background: '#000000', surface: '#17141F', text: '#F5F3FF', textSecondary: '#BDB8D1', border: '#2A2636', success: '#22C55E' });
const LIQUID_LIGHT = dressed({ primary: '#5B3DF5', onPrimary: '#FFFFFF', info: '#0EA5E9', background: '#F3F1FA', surface: '#FFFFFF', text: '#14121F', textSecondary: '#55516A', border: '#DDD8EE', success: '#16A34A' });

type RGB = [number, number, number];
function parse(color: string): [...RGB, number] {
  if (color === 'transparent') return [0, 0, 0, 0];
  const hex = /^#([0-9a-f]{6})$/i.exec(color);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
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

/** The flow's own colours, half way to the ground, under the screen's veil. */
const liquidGrounds = (c: ThemeTokens): RGB[] =>
  [c.primary, c.info].map((flow) => over(withAlpha(c.background, SCREEN_VEIL), over(withAlpha(c.background, 0.45), solid(flow))));

const CASES = [
  ['Liquid, dark', LIQUID_DARK, LIQUID, true],
  ['Liquid, light', LIQUID_LIGHT, LIQUID, false],
  ['a flat dark theme', Colors.dark, FLAT, true],
  ['a flat light theme', Colors.light, FLAT, false],
] as const;

for (const [name, colors, layout, dark] of CASES) {
  describe(name, () => {
    const look = liveLook(colors, layout, dark, false);
    const grounds = layout === LIQUID ? liquidGrounds(colors) : [solid(colors.background)];
    const worst = (ink: string, ...layers: string[]) =>
      Math.min(...grounds.map((g) => contrast(ink, layers.reduce((on, l) => over(l, on), g))));

    test('without a picture it is a screen of the theme', () => {
      expect(look.ground).toBe(colors.background);
      expect(look.text).toBe(colors.text);
      expect(look.dark).toBe(dark);
      expect(look.shade).toBeNull();
    });

    test('text reads on the ground, on a chip and where one writes', () => {
      for (const layers of [[], [look.chip], [look.field]]) {
        expect(worst(look.text, ...layers)).toBeGreaterThan(4.5);
        expect(worst(look.soft, ...layers)).toBeGreaterThan(4.5);
      }
      expect(worst(look.text, look.chipOn)).toBeGreaterThan(4.5);
    });

    test('a button that is off stands out from one that is on', () => {
      expect(contrast(look.offInk, solid(look.off))).toBeGreaterThan(4.5);
    });

    test('over a picture it is white on a scrim, even over a white wall', () => {
      const on = liveLook(colors, layout, dark, true);
      expect(on.dark).toBe(true);
      const wall: RGB = [255, 255, 255];
      expect(contrast(on.text, over(on.chip, wall))).toBeGreaterThan(4.5);
      expect(contrast(on.text, over(on.shade!, wall))).toBeGreaterThan(4.5);
      // The accents are still the theme's.
      expect(on.main).toBe(colors.primary);
    });
  });
}
