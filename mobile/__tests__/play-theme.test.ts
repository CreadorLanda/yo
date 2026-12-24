import { describe, expect, mock, test } from 'bun:test';
import { MAKA } from '../data/play-model';

import type { ThemeLayout, ThemeTokens } from '../data/theme-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { PlayColors } = await import('../constants/theme');
const { over, toRgba, worst } = await import('../data/color-math');
const { GAME_FLAT, tableColors } = await import('../data/play-theme');
const { cardColor, DEFAULT_LAYOUT, isLiquidLayout, SCREEN_VEIL, withAlpha } = await import('../data/theme-model');
const { packTokens, THEME_PACKS } = await import('../data/theme-packs');

const LIQUID = { ...DEFAULT_LAYOUT, wallpaperAnimation: 'liquid' as const, glassChrome: true, glassIntensity: 70 };
const FLAT = { ...DEFAULT_LAYOUT, wallpaperAnimation: 'none' as const, glassChrome: false };
const CLOTHS = [MAKA, 'bowling', 'chess', 'checkers', 'connect4', 'truths'] as const;

/**
 * A table under Liquid is glass over a moving ground, so nothing on it has one
 * background. These are the flow's extremes, as `liquid-backdrop.tsx` mixes
 * them, under the veil: what is read is measured against the worst of them.
 */
function grounds(colors: ThemeTokens, layout: ThemeLayout, dark: boolean, veil: number, ground: string): string[] {
  if (!isLiquidLayout(layout)) return [ground];
  const [a, b, base] = [colors.primary, colors.info, colors.background].map((c) => toRgba(c).slice(0, 3));
  const mid = a.map((v, i) => Math.min(255, (v + b[i]) / 2 + 46));
  const glow = 255 * (dark ? 0.12 : 0.22);
  const share = dark ? 0.62 : 0.5;
  return [a, b, mid, ...[a, b, mid].map((v) => v.map((x) => Math.min(255, x + glow)))].map((flow) => {
    const seen = flow.map((v, i) => {
      const under = base[i] + (v - base[i]) * share;
      return Math.round(under + (base[i] - under) * veil);
    });
    return over(`rgb(${seen.join(',')})`, '#000');
  });
}

const MIN = {
  text: 4.5, 'text on pane': 4.5, 'text on card': 4.5, 'text on sheet': 4.5,
  'text on quiet': 4.5,
  soft: 4.5, 'soft on pane': 4.5, 'soft on card': 4.5, 'soft on sheet': 4.5,
  button: 4.5, focus: 3, fringe: 1.9, thread: 3.4, back: 3.2, error: 4.5, win: 4.5, clockLow: 4.5,
  'cloth ink': 4.6, 'cloth soft': 4.6, stitch: 3, 'call ink': 4.5, call: 1.6, turnLow: 4.5,
};
/** Rounding a flow's colour to whole steps moves a ratio by this much at most. */
const SLACK = 0.03;

function check(name: string, colors: ThemeTokens, layout: ThemeLayout, dark: boolean) {
  const c = tableColors(colors, layout, dark);
  const gs = grounds(colors, layout, dark, c.veil, c.ground);
  const on = (layer: string) => gs.map((g) => over(layer, g));
  const cloths = CLOTHS.map((id) => c.cloth[id]);
  const liquid = isLiquidLayout(layout);
  // Thin cloth: a little of the flow comes through it.
  const seen = (k: (typeof cloths)[number]) =>
    liquid ? gs.map((g) => over(withAlpha(k.ground, k.ink === PlayColors.goldInk ? 0.95 : 0.86), g)) : [k.ground];
  const got: Record<keyof typeof MIN, number> = {
    text: worst(c.text, gs), 'text on pane': worst(c.text, on(c.pane)), 'text on card': worst(c.text, on(c.card)), 'text on sheet': worst(c.text, [c.sheet]),
    'text on quiet': worst(c.text, [...on(c.quiet), over(c.quiet, c.sheet)]),
    soft: worst(c.soft, gs), 'soft on pane': worst(c.soft, on(c.pane)), 'soft on card': worst(c.soft, on(c.card)), 'soft on sheet': worst(c.soft, [c.sheet]),
    button: worst(c.mainInk, [c.main]), focus: worst(c.focus, gs), fringe: worst(c.fringe, gs), thread: worst(c.thread, [c.goldInk]),
    back: worst(c.backTo, [PlayColors.cardPaper]), error: worst(c.error, [c.sheet]), win: worst(c.win, gs), clockLow: worst(c.clockLow, [...gs, ...on(c.pane)]),
    'cloth ink': Math.min(...cloths.map((k) => worst(k.ink, seen(k)))),
    'cloth soft': Math.min(...cloths.map((k) => worst(k.soft, [k.ground]))),
    stitch: Math.min(...cloths.map((k) => worst(k.stitch, [k.dark]))),
    'call ink': Math.min(...cloths.map((k) => worst(k.callInk, [k.call]))),
    call: Math.min(...cloths.map((k) => worst(k.call, seen(k)))),
    turnLow: worst(c.turnLow, [c.goldInk]),
  };
  const short = Object.entries(MIN).filter(([k, min]) => !(got[k as keyof typeof MIN] >= min - SLACK));
  expect(short.map(([k, min]) => `${name}: ${k} ${got[k as keyof typeof MIN].toFixed(2)} < ${min}`)).toEqual([]);
  expect(toRgba(c.sheet)[3], `${name}: a sheet is opaque`).toBe(1);
  return c;
}

const SIDES = THEME_PACKS.flatMap((p) => {
  const layout = { ...DEFAULT_LAYOUT, ...p.layout };
  return [
    { name: `${p.id} light`, colors: packTokens(p, 'light'), layout, dark: false },
    { name: `${p.id} dark`, colors: packTokens(p, 'dark', false), layout, dark: true },
    { name: `${p.id} black`, colors: packTokens(p, 'dark', true), layout, dark: true },
  ];
});
const same = (a: string, b: string) => toRgba(a).every((v, i) => Math.abs(v - toRgba(b)[i]) < (i < 3 ? 1 : 0.004));

describe("the app's twenty themes, light, dark and true black", () => {
  test('everything reads', () => {
    expect(SIDES).toHaveLength(60);
    for (const s of SIDES) check(s.name, s.colors, s.layout, s.dark);
  });

  test('text and panes stay as the theme has them', () => {
    const moved: string[] = [];
    for (const { name, colors, layout, dark } of SIDES) {
      const c = tableColors(colors, layout, dark);
      const liquid = isLiquidLayout(layout);
      const was = {
        text: colors.text,
        pane: liquid ? withAlpha('#FFFFFF', dark ? 0.1 : 0.46) : colors.surface,
        card: cardColor(colors.surface, layout),
        soft: liquid ? withAlpha(colors.text, dark ? 0.84 : 0.8) : colors.textSecondary,
        sheet: liquid ? (dark ? '#1E1A2C' : '#FFFFFF') : colors.surface,
      };
      expect(c.veil, name).toBe(SCREEN_VEIL);
      // The second line too, wherever it already read on all it lies on.
      const gs = grounds(colors, layout, dark, c.veil, c.ground);
      const read = [...gs, ...gs.map((g) => over(c.pane, g)), ...gs.map((g) => over(c.card, g)), c.sheet];
      const softRead = worst(was.soft, read) >= 4.5;
      if (!softRead) moved.push(name);
      for (const k of ['text', 'pane', 'card', 'sheet', ...(softRead ? (['soft'] as const) : [])] as const)
        expect(same(c[k], over(was[k], c.ground)) || same(c[k], was[k]), `${name} ${k}: ${c[k]}, was ${was[k]}`).toBe(true);
    }
    // Pale glass over a mid tone: 0.84 of the text fell short there.
    expect(moved).toEqual(['official-liquid dark']);
  });
});

const tokens = (all: string, more: Partial<ThemeTokens> = {}) =>
  ({ primary: all, onPrimary: all, info: all, background: all, surface: all, text: all, textSecondary: all, danger: all, ...more }) as ThemeTokens;
const PLAIN = tokens('#5B3DF5', { onPrimary: '#FFFFFF', info: '#0EA5E9', background: '#F3F1FA', surface: '#FFFFFF', text: '#14121F', textSecondary: '#55516A', danger: '#EF4444' });

describe('themes people make by hand', () => {
  const CANCEL: Record<string, ThemeTokens> = {
    'text is the ground': { ...PLAIN, text: PLAIN.background },
    'onPrimary is primary': { ...PLAIN, onPrimary: PLAIN.primary },
    'primary is the ground': { ...PLAIN, primary: PLAIN.background },
    'all grey': tokens('#808080'),
    'all short': tokens('#abc'),
    'all nearly clear': tokens('rgba(20, 200, 90, 0.05)'),
    'white on white on black': tokens('#FFFFFF', { background: '#000000' }),
    'not colours': tokens('purple'),
  };
  for (const [name, colors] of Object.entries(CANCEL))
    test(`${name}: still reads`, () => {
      for (const layout of [FLAT, LIQUID]) for (const dark of [false, true]) check(`${name} ${layout === FLAT ? 'flat' : 'liquid'} ${dark ? 'dark' : 'light'}`, colors, layout, dark);
    });

  test('three hundred made up at random read too', () => {
    // A generator with a fixed seed: a failure can be run again.
    let seed = 20261224;
    const next = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let v = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
      return ((v ^ (v >>> 14)) >>> 0) / 4294967296;
    };
    const byte = () => Math.floor(next() * 256);
    const any = () => {
      const kind = next();
      if (kind < 0.1) return `rgba(${byte()}, ${byte()}, ${byte()}, ${next().toFixed(2)})`;
      return `#${[byte(), byte(), byte()].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
    };
    for (let i = 0; i < 300; i += 1) {
      const colors = { ...tokens(''), primary: any(), onPrimary: any(), info: any(), background: any(), surface: any(), text: any(), textSecondary: any(), danger: any() };
      check(`random ${i} ${JSON.stringify(colors)}`, colors, i % 2 ? LIQUID : FLAT, i % 4 < 2);
    }
  }, 20_000);
});

describe('the boards', () => {
  const liquid = THEME_PACKS.find((p) => p.id === 'official-liquid')!;
  for (const dark of [true, false])
    test(`squares are told apart, and pieces from their squares, under Liquid ${dark ? 'dark' : 'light'}`, () => {
      const colors = packTokens(liquid, dark ? 'dark' : 'light');
      const layout = { ...DEFAULT_LAYOUT, ...liquid.layout };
      const c = tableColors(colors, layout, dark);
      for (const g of grounds(colors, layout, dark, c.veil, c.ground)) {
        const [l, d] = [c.squareLight, c.squareDark].map((s) => over(s, over(c.boardBase, g)));
        expect(worst(l, [d])).toBeGreaterThan(1.6);
        // White is told by its dark edge, black by its body.
        expect(worst(PlayColors.pieceLightEdge, [l])).toBeGreaterThan(4.5);
        expect(worst(PlayColors.pieceLight, [d])).toBeGreaterThan(1.8);
        expect(worst(PlayColors.pieceDark, [l])).toBeGreaterThan(4.5);
        expect(worst(PlayColors.pieceDark, [d])).toBeGreaterThan(2.4);
      }
    });

  test('a flat theme prints the board on paper, not on the ground', () => {
    const c = tableColors(PLAIN, FLAT, false);
    expect(c.boardBase).toBe(PlayColors.paper);
    expect(same(c.pane, PLAIN.surface)).toBe(true);
  });
});

test('the colour sent to apps that do not know these games takes white letters', () => {
  for (const flat of Object.values(GAME_FLAT)) expect(worst('#FFFFFF', [flat])).toBeGreaterThanOrEqual(4.5);
});
