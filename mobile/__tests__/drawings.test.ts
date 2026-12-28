import { expect, mock, test } from 'bun:test';
import { MAKA } from '../data/play-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { PlayColors } = await import('../constants/theme');
const { cardBack, forceMark, makaCard, MAKA_VALUES, slip } = await import('../components/play/drawings/cards');
const { bottleCap, button4, chessPiece, crownCap } = await import('../components/play/drawings/pieces');
const { donkey, frenchCard, suitMark } = await import('../components/play/drawings/deck');
const { shell, van } = await import('../components/play/drawings/life');
const { bowlingBall, bowlingPin } = await import('../components/play/drawings/pins');
const { helioBust, zwoFlag } = await import('../components/play/drawings/helio');
const { band } = await import('../components/play/drawings/band');
const { clothBoard, countOf } = await import('../components/play/drawings/irrites');
const { dieFace, ludoPiece } = await import('../components/play/drawings/ludo');
const { svgReads } = await import('../data/svg-reads');
const { pose } = await import('../components/play/drawings/pose');

const FORCES = ['r', 'y', 'g', 'b'] as const;
const PIECES = ['k', 'q', 'r', 'b', 'n', 'p'] as const;

/** Every drawing there is, by name, with the ids inside it made from `id`. */
const all = (id: string): [string, string][] => [
  ...FORCES.flatMap((f) => MAKA_VALUES.map((v): [string, string] => [`${f} ${v}`, makaCard(f, v, id)])),
  ['wild', makaCard(null, 'wild', id)],
  ['+4', makaCard(null, '+4', id)],
  ['back', cardBack('#5b3df5', '#8a7bff', id)],
  ...FORCES.map((f): [string, string] => [`mark ${f}`, forceMark(f)]),
  ...['V', 'M', 'T', 'L'].flatMap((l) => [true, false].map((t): [string, string] => [`slip ${l} ${t}`, slip(l, t)])),
  ...PIECES.flatMap((p) => [true, false].map((w): [string, string] => [`${w ? 'white' : 'black'} ${p}`, chessPiece(p, w, id)])),
  ...[true, false].flatMap((w) => [true, false].map((k): [string, string] => [`cap ${w} ${k}`, bottleCap(w, k)])),
  ...[true, false].map((a): [string, string] => [`button ${a}`, button4(a)]),
  ['pin', bowlingPin()],
  ['ball', bowlingBall(id)],
  ...[0, 1, 2, 3, 4, 5].map((s): [string, string] => [`van ${s}`, van(s, s, id)]),
  ['shell', shell(id)],
  ['helio', helioBust(id)],
  ['flag', zwoFlag()],
  ...deck,
  ...SUITS.map((s): [string, string] => [`suit ${s}`, suitMark(s)]),
  ['donkey', donkey()],
  ...FORCES.map((f): [string, string] => [`ludo ${f}`, ludoPiece(f)]),
  ...FORCES.map((f): [string, string] => [`crown ${f}`, crownCap(f)]),
  ...[true, false].map((dark): [string, string] => [`cloth ${dark}`, clothBoard({ sides: ['r', null, 'b', null], pieces: 3, dark })]),
  ...[1, 2, 3, 4, 5, 6].map((n): [string, string] => [`die ${n}`, dieFace(n)]),
  ...[60, 178, 390, 1440].map((w): [string, string] => [`band ${w}`, band(w, '#a391ff')]),
];
const SUITS = ['h', 'd', 's', 'c'] as const;
const deck: [string, string][] = SUITS.flatMap((suit) => Array.from({ length: 13 }, (_, i): [string, string] => [`${suit} ${i + 2}`, frenchCard({ suit, rank: i + 2 })]));
const ids = (svg: string) => [...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

test('every drawing is SVG that a phone can draw', () => {
  const drawings = all('x');
  expect(drawings.length).toBe(4 * 13 + 2 + 1 + 4 + 8 + 12 + 4 + 2 + 2 + 7 + 52 + 4 + 1 + 4 + 2 + 4 + 6 + 4 + 2);
  for (const [name, svg] of drawings) {
    expect(svg, name).toStartWith('<svg ');
    // react-native-svg skips these, or draws them otherwise than a browser.
    expect(svg, name).not.toMatch(/<(filter|mask|style|foreignObject)|class=|var\(|currentColor|paint-order/);
    expect(svg, name).not.toMatch(/NaN|undefined|null|Infinity/);
    // Skia takes the whole app down with one that it cannot read.
    expect(svgReads(svg), name).toBe(true);
    // Letters are outlines: painted as pictures, these have no typeface to write with.
    expect(svg, name).not.toContain('<text');
    // What is cut by a shape finds that shape.
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) expect(ids(svg), name).toContain(id);
  }
});

test('a piece is light enough for a board full of them', () => {
  // Each shape is a view of its own on a phone, and there can be thirty-two pieces.
  // Measured: a board of caps with twenty shapes each took three times as long to appear.
  const views = (svg: string) => (svg.match(/<(path|circle|rect|ellipse|g|clipPath|defs)\b/g) ?? []).length;
  for (const [name, svg] of all('x').filter(([n]) => /^(white|black|cap|button|van)/.test(n)))
    expect(views(svg), name).toBeLessThanOrEqual(/^cap .* true/.test(name) ? 24 : /^(cap|button)/.test(name) ? 11 : 15);
  // Twelve of these at most, on a cloth that is one drawing.
  for (const [name, svg] of all('x').filter(([n]) => /^(crown|cloth)/.test(n))) expect(views(svg), name).toBeLessThanOrEqual(name.startsWith('crown') ? 20 : 30);
});

test('the fifty-two are all different, and light enough for a hand of half of them', () => {
  expect(new Set(deck.map(([, svg]) => svg)).size).toBe(52);
  const views = (svg: string) => (svg.match(/<(path|circle|rect|ellipse|g|clipPath|defs)\b/g) ?? []).length;
  for (const [name, svg] of deck) expect(views(svg), name).toBeLessThanOrEqual(/ (11|12|13)$/.test(name) ? 24 : 8);
});

test('two drawings on one page share no ids', () => {
  const [a, b] = [all('a'), all('b')];
  a.forEach(([name, svg], i) => {
    const theirs = ids(b[i][1]);
    expect(ids(svg).filter((id) => theirs.includes(id)), name).toEqual([]);
  });
  expect(ids(makaCard('r', '7', 'a')).length).toBeGreaterThan(0);
});

test('the back of a card takes the colours of the theme', () => {
  const back = cardBack('#112233', '#445566', 'x');
  expect(back).toContain('#112233');
  expect(back).toContain('#445566');
});

test('the numbers read, on every force', () => {
  for (const f of FORCES) expect(makaCard(f, '7', 'x')).toContain(`fill="${PlayColors.force[f].ink}"`);
});

test('the band is whole at both ends, whatever the width', () => {
  for (const w of [60, 178.4, 390, 1023.7]) {
    const tips = [...band(w, '#000000').matchAll(/M(-?[\d.]+) /g)].map((m) => Number(m[1]));
    // As far from one end as from the other, and none cut.
    expect(Math.min(...tips) + Math.max(...tips)).toBeCloseTo(w, 1);
    expect(Math.min(...tips)).toBeGreaterThan(3);
  }
});

const GAMES = [MAKA, 'burro', 'sueca', 'ludo', 'irrites', 'life', 'bowling', 'chess', 'checkers', 'connect4', 'truths'] as const;

test('the pieces of a game are few, in the middle, and inside what holds them', () => {
  for (const [w, h] of [[150, 60], [170, 110], [366, 130], [72, 72]]) {
    for (const game of GAMES) {
      const items = pose(game, w, h, 'x', ['V', 'M']);
      expect(items.length, game).toBeLessThanOrEqual(4);
      const edges = items.map((p) => {
        // A cap, a button and a ball are round: turned, they take no more room.
        const r = p.w === p.h ? 0 : (Math.abs(p.r) * Math.PI) / 180;
        // The box of the turned piece, about its own middle.
        const [hw, hh] = [(p.w * Math.cos(r) + p.h * Math.sin(r)) / 2, (p.w * Math.sin(r) + p.h * Math.cos(r)) / 2];
        const y = p.y + p.h * (0.5 - p.foot);
        return { l: p.x - hw, r: p.x + hw, t: y - hh, b: y + hh };
      });
      const [l, r] = [Math.min(...edges.map((e) => e.l)), Math.max(...edges.map((e) => e.r))];
      const [t, b] = [Math.min(...edges.map((e) => e.t)), Math.max(...edges.map((e) => e.b))];
      const where = `${game} in ${w} by ${h}`;
      expect(l, where).toBeGreaterThanOrEqual(-1);
      expect(r, where).toBeLessThanOrEqual(w + 1);
      expect(t, where).toBeGreaterThanOrEqual(-1);
      expect(b, where).toBeLessThanOrEqual(h + 1);
      expect(Math.abs((l + r) / 2 - w / 2), where).toBeLessThan(w * 0.06);
    }
  }
});

test('a drawing that Skia cannot read is told from one that it can', () => {
  const svg = (inside: string) => `<svg viewBox="0 0 1 1">${inside}</svg>`;
  for (const good of ['', '<g><path d="M0 0"/></g>', '<path d="M0 0" stroke="#000" stroke-width="2" />', "<path d='M0 0'></path>"]) expect(svgReads(svg(good)), good).toBe(true);
  for (const bad of ['<path stroke-width="4" stroke-width="3"/>', '<g>', '</g>', '<path d=M0/>', '<path d="M0 0"', '<g></svg>']) expect(svgReads(svg(bad)), bad).toBe(false);
  expect(svgReads('')).toBe(false);
});

test('the count on the cloth goes on from square to square, and begins again where a colour comes out', () => {
  expect(Array.from({ length: 51 }, (_, at) => countOf(at))).toEqual(Array.from({ length: 51 }, (_, at) => (at % 13) + 1));
  expect([0, 13, 26, 39].map(countOf)).toEqual([1, 1, 1, 1]);
  // My own stretch has a count of its own: what is written is how far in it is.
  expect([51, 52, 53, 54, 55].map(countOf)).toEqual([1, 2, 3, 4, 5]);
});
