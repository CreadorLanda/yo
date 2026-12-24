import { expect, mock, test } from 'bun:test';
import { MAKA } from '../data/play-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { PlayColors } = await import('../constants/theme');
const { cardBack, makaCard, MAKA_VALUES, slip } = await import('../components/play/drawings/cards');
const { bottleCap, button4, chessPiece } = await import('../components/play/drawings/pieces');
const { woven } = await import('../components/play/drawings/weave');
const { arrange } = await import('../components/play/drawings/arrange');
const { GAME_FONT } = await import('../data/play-font-name');

const FORCES = ['r', 'y', 'g', 'b'] as const;
const PIECES = ['k', 'q', 'r', 'b', 'n', 'p'] as const;
const back = { backFrom: '#352361', backTo: '#917eea', backInk: '#d3cdfd' };
const cloth = { ...PlayColors.cloth.chess, solid: 1, stitch: '#a391ff' };

/** Every drawing there is, by name, with the ids inside it made from `id`. */
const all = (id: string): [string, string][] => [
  ...FORCES.flatMap((f) => MAKA_VALUES.map((v): [string, string] => [`${f} ${v}`, makaCard(f, v, id)])),
  ['wild', makaCard(null, 'wild', id)],
  ['+4', makaCard(null, '+4', id)],
  ['back', cardBack(back, id)],
  ...['V', 'M', 'T', 'L'].flatMap((l) => [true, false].map((t): [string, string] => [`slip ${l} ${t}`, slip(l, t)])),
  ...PIECES.flatMap((p) => [true, false].map((w): [string, string] => [`${w ? 'white' : 'black'} ${p}`, chessPiece(p, w, id)])),
  ...[true, false].flatMap((w) => [true, false].map((k): [string, string] => [`cap ${w} ${k}`, bottleCap(w, k, id)])),
  ...[true, false].map((a): [string, string] => [`button ${a}`, button4(a)]),
  ...[60, 178, 390, 1440].map((w): [string, string] => [`woven ${w}`, woven(cloth, w)]),
];
const ids = (svg: string) => [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

function tagsClose(svg: string): boolean {
  const open: string[] = [];
  for (const [, end, tag, , self] of svg.matchAll(/<(\/?)([a-zA-Z]+)((?:[^">]|"[^"]*")*?)(\/?)>/g)) {
    if (end) {
      if (open.pop() !== tag) return false;
    } else if (!self) open.push(tag);
  }
  return open.length === 0;
}

test('every drawing is SVG that a phone can draw', () => {
  const drawings = all('x');
  expect(drawings.length).toBe(4 * 13 + 2 + 1 + 8 + 12 + 4 + 2 + 4);
  for (const [name, svg] of drawings) {
    expect(svg, name).toStartWith('<svg ');
    // react-native-svg skips these, or draws them otherwise than a browser.
    expect(svg, name).not.toMatch(/<(filter|mask|style|foreignObject)|class=|var\(|currentColor|paint-order/);
    expect(svg, name).not.toMatch(/NaN|undefined|null|Infinity/);
    expect(tagsClose(svg), name).toBe(true);
    for (const f of svg.matchAll(/font-family="([^"]+)"/g)) expect(f[1], name).toBe(GAME_FONT);
    // The face is already extra bold: asked for again, Android thickens it.
    expect(svg, name).not.toContain('font-weight');
    // What is cut by a shape finds that shape.
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(ids(svg), name).toContain(id);
  }
});

test('two drawings on one page share no ids', () => {
  const [a, b] = [all('a'), all('b')];
  a.forEach(([name, svg], i) => {
    const theirs = ids(b[i][1]);
    expect(ids(svg).filter((id) => theirs.includes(id)), name).toEqual([]);
  });
  expect(ids(makaCard('r', '7', 'a')).length).toBeGreaterThan(0);
});

test('the numbers read, on every force', () => {
  for (const f of FORCES) expect(makaCard(f, '7', 'x')).toContain(`fill="${PlayColors.force[f].ink}"`);
});

test('the woven band ends on a whole tooth, whatever the width', () => {
  for (const w of [60, 178.4, 390, 1023.7]) {
    const xs = [...woven(cloth, w).matchAll(/M(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.max(...xs)).toBeCloseTo(w, 1);
  }
});

const GAMES = [MAKA, 'bowling', 'chess', 'checkers', 'connect4', 'truths'] as const;

test('the pieces of a game stay clear of its words', () => {
  // The narrowest phone, a common one, and the widest the list gets.
  for (const [w, h] of [[320, 112], [390, 160], [640, 190]]) {
    for (const game of GAMES) {
      const half = game === 'checkers' || game === 'connect4';
      const { items } = arrange(game, half ? w / 2 : w, h, 'x', ['V', 'M']);
      expect(items.length, game).toBeGreaterThan(2);
      // Across the whole width the words have the left of it to themselves.
      if (!half) for (const p of items) expect(p.x - p.w * 0.3, `${game} ${w}`).toBeGreaterThan(game === 'truths' ? w * 0.6 : 172);
    }
  }
});
