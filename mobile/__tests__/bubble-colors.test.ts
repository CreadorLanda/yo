import { describe, expect, mock, test } from 'bun:test';

import type { ChatChrome, ThemeTokens } from '@/data/theme-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { PersonColors } = await import('@/constants/theme');
const { bubbleInk } = await import('@/data/bubble-ink');
const { personColor } = await import('@/data/person-color');

type RGB = [number, number, number];
const parse = (c: string): { rgb: RGB; a: number } => {
  if (c.startsWith('#')) return { rgb: [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB, a: 1 };
  const [r, g, b, a = 1] = c.match(/[\d.]+/g)!.map(Number);
  return { rgb: [r, g, b], a };
};
/** What a see-through colour ends up as over another. */
const over = (top: string, under: RGB): RGB => {
  const { rgb, a } = parse(top);
  return rgb.map((v, i) => v * a + under[i] * (1 - a)) as RGB;
};
const lum = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** The pack's own values, and the store's smoke, read from the source: the store needs the app. */
const packs = await Bun.file('data/theme-packs.ts').text();
const store = await Bun.file('data/theme-store.ts').text();
const liquid = packs.slice(packs.indexOf("bubbleMine: 'rgba(103"), packs.indexOf('unreadBadge', packs.indexOf("bubbleMine: 'rgba(91")));
const [dark, light] = [liquid.slice(0, liquid.indexOf('light: {')), liquid.slice(liquid.indexOf('light: {'))];
const value = (src: string, key: string) => new RegExp(`${key}: '([^']+)'`).exec(src)![1];
const smoke = /bubble: '([^']+)'/.exec(store)![1];

/** The palest and the darkest the flow gets behind a bubble. */
const DARK_GROUND: RGB[] = [[11, 9, 20], [150, 110, 255]];
const LIGHT_GROUND: RGB[] = [[243, 241, 250], [196, 178, 255]];

describe('Liquid bubbles can be read wherever the flow is', () => {
  for (const [name, src, grounds, theirs] of [
    ['dark', dark, DARK_GROUND, smoke],
    ['light', light, LIGHT_GROUND, value(light, 'bubbleTheirs')],
  ] as const) {
    for (const ground of grounds) {
      test(`${name}, over ${ground}`, () => {
        const mine = over(value(src, 'bubbleMine'), ground);
        expect(contrast(over(value(src, 'textMine'), mine), mine)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(over(value(src, 'metaMine'), mine), mine)).toBeGreaterThanOrEqual(4);
        const other = over(theirs, ground);
        expect(contrast(over(value(src, 'textTheirs'), other), other)).toBeGreaterThanOrEqual(7);
        for (const c of PersonColors[name]) expect(contrast(over(c, other), other)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

test('a person keeps their colour, and it follows the theme', () => {
  expect(personColor('u1', true)).toBe(personColor('u1', true));
  expect(PersonColors.dark).toContain(personColor('u1', true) as never);
  expect(PersonColors.light).toContain(personColor(undefined, false) as never);
  const used = new Set(Array.from({ length: 60 }, (_, i) => personColor(`person-${i * 7919}`, true)));
  expect(used.size).toBeGreaterThan(5);
});

test('what is drawn in my bubble follows its text, not white', () => {
  // A theme whose own bubbles are pale writes on them in a dark colour.
  const ink = bubbleInk({ primary: '#A3E635', onPrimary: '#000000' } as ThemeTokens, { bubbleMine: '#A3E635', textMine: '#0A1205' } as ChatChrome, true);
  expect(ink.text).toBe('#0A1205');
  expect(ink.fill).toContain('10,18,5');
  expect(ink.onAccent).toContain('163,230,53');
});
