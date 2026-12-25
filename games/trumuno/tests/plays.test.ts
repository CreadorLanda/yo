import { expect, test } from 'bun:test';
import { Vector3 } from 'three';
import { thread } from '../src/cover';
import { LEVELS } from '../src/levels';
import { Match, type Level, type Said } from '../src/match';
import { SHOT } from '../src/aim';
import { cues, pack, settle, unpack } from '../src/message';
import { arc, makePath, R } from '../src/path';

type Shot = [x: number, y: number, bend: number, speed: number];
const SHOTS: Shot[] = [18, 24].flatMap((s) =>
  [-3, -1.5, 0, 1.5, 3].flatMap((b) => [-2.2, -1.5, 0, 1.5, 2.2].flatMap((x) => [0.35, 1.7].map((y): Shot => [x, y, b, s]))),
);
/** Some plays ask for a shot at one precise place. */
const extra = (l: Level): Shot[] => [
  ...(l.tyre ? [-2, 0, 2].flatMap((b) => [20, 24].map((s): Shot => [l.tyre![0], l.tyre![1], b, s])) : []),
  ...(l.aims.includes('post') ? [2.42, 2.38, -2.42, -2.38].flatMap((x) => [-2, 0, 2].map((b): Shot => [x, 0.9, b, 24])) : []),
];

/** Passes by hand to whoever is there, shoots, and says how it ended. */
function shoot(l: Level, [x, y, bend, speed]: Shot, wait = 0) {
  let caps: boolean[] | null = null;
  let end = '';
  const m = new Match(l, (e: Said) => {
    if (e.kind === 'goal') {
      caps = e.caps;
      end = 'goal';
    } else if (e.kind === 'miss') end = e.why;
  });
  const run = (until: () => boolean) => {
    for (let i = 0; i < 1500 && !until(); i++) m.step(1 / 120);
  };
  for (let i = 0; i < wait * 120; i++) m.step(1 / 120);
  for (let n = 1; n <= (l.mates?.length ?? 0) && !end; n++) {
    const to = m.mates().find((o) => o.n === n)!;
    m.play(settle(makePath(m.ball.p, m.soon(to, 0.75, new Vector3()).setY(R), arc(n > 1 ? 0 : 0.6), 14, 'pass', n)));
    run(() => m.phase === 'aim' || !!end);
  }
  if (!end) m.play(settle(makePath(m.ball.p, new Vector3(x, y, 0), arc(bend), speed, 'shot')));
  run(() => !!end);
  return { m, end, caps: caps as boolean[] | null };
}

test('every play has a goal in it, and none of the later ones gives it away', () => {
  for (const l of LEVELS) {
    const shots = [...SHOTS, ...extra(l)];
    const goals = shots.filter((s) => shoot(l, s).end === 'goal').length / shots.length;
    expect(goals, `play ${l.id}`).toBeGreaterThan(0.15);
    if (l.id > 4) expect(goals, `play ${l.id}`).toBeLessThan(0.9);
  }
});

test('who draws slowly and aims at a corner gets a goal in the first plays, and still has a chance in the last', () => {
  // Most people take their time over the line: it must not be what loses them the play.
  const corners = [-2.2, -1.9, 1.9, 2.2].flatMap((x) =>
    [0.3, 0.9, 1.6, 1.8].flatMap((y) => [-2, -1, 0, 1, 2].map((b): Shot => [x, y, b, SHOT.slow])),
  );
  const share = (l: Level) => corners.filter((s) => shoot(l, s).end === 'goal').length / corners.length;
  const least: Record<number, number> = { 1: 1, 2: 0.8, 3: 0.4, 4: 1, 5: 0.75, 6: 0.55 };
  for (const l of LEVELS) expect(share(l), `play ${l.id}`).toBeGreaterThanOrEqual(least[l.id] ?? 0.1);
  expect(share(LEVELS[1])).toBeGreaterThan(share(LEVELS[LEVELS.length - 1]));
});

test('the three caps of a play can be had, all of them', () => {
  for (const l of LEVELS) {
    const all = [...extra(l), ...SHOTS].some((s) =>
      [0, 1.3, 2.6].some((w) => shoot(l, s, l.goats || l.foes?.some((f) => f.walk) ? w : 0).caps?.every(Boolean)),
    );
    expect(all, `play ${l.id}`).toBe(true);
  }
});

test('whoever gets a goal in a message sees the same goal', () => {
  for (const l of LEVELS) {
    const s = SHOTS.find((one) => shoot(l, one).end === 'goal')!;
    const { m, caps } = shoot(l, s);
    const got = unpack(JSON.parse(JSON.stringify(pack(l, caps!.filter(Boolean).length, m.drawn))))!;
    expect(got.level).toBe(l);
    const again: boolean[][] = [];
    const r = new Match(got.level, (e) => {
      if (e.kind === 'goal') again.push(e.caps);
    });
    r.script = cues(got.lines);
    // On a phone that draws at another pace.
    while (r.ticks < m.ticks) r.step(Math.min(1 / 47, (m.ticks - r.ticks) / 120));
    expect(again, `play ${l.id}`).toEqual([caps!]);
    expect(r.ball.p.distanceTo(m.ball.p)).toBeLessThan(0.001);
  }
});

test('a message that is not a goal is not opened', () => {
  const { m } = shoot(LEVELS[0], [0, 1, 0, 24]);
  const good = pack(LEVELS[0], 1, m.drawn);
  expect(unpack(good)).not.toBeNull();
  const line = good.lines[0];
  for (const bad of [
    null,
    undefined,
    7,
    'goal',
    [],
    {},
    { ...good, v: 2 },
    { ...good, play: 99 },
    { ...good, play: '1' },
    { ...good, lines: [] },
    { ...good, lines: 'x' },
    { ...good, lines: Array(7).fill(line) },
    { ...good, lines: [null] },
    { ...good, lines: [{ ...line, t: -1 }] },
    { ...good, lines: [{ ...line, t: 1e9 }] },
    { ...good, lines: [{ ...line, k: 'rocket' }] },
    { ...good, lines: [{ ...line, b: [0, 1] }] },
    { ...good, lines: [{ ...line, b: [0, Infinity, 0] }] },
    { ...good, lines: [{ ...line, s: 1e6 }] },
    { ...good, lines: [{ ...line, l: 'A'.repeat(4000) }] },
  ])
    expect(unpack(bad), JSON.stringify(bad)?.slice(0, 80)).toBeNull();
  expect(unpack({ ...good, caps: 40 })!.caps).toBe(3);
  // Letters that are no base64 make a straight line, not an error.
  const odd = unpack({ ...good, lines: [{ ...line, l: '%%%' }] })!;
  expect(() => (cues(odd.lines)[0].path as (from: Vector3) => unknown)(new Vector3(0, R, 12))).not.toThrow();
});

test('a goal fits in a message', () => {
  const l = LEVELS.reduce((a, b) => ((b.mates?.length ?? 0) > (a.mates?.length ?? 0) ? b : a));
  const { m } = shoot(
    l,
    SHOTS.find((s) => shoot(l, s).end === 'goal')!,
  );
  expect(JSON.stringify({ ...pack(l, 3, m.drawn), line: thread(m.shot!) }).length).toBeLessThan(3000);
});

test('the line on the card starts at the ball, ends in the goal and stays in the picture', () => {
  const starts = new Set<string>();
  for (const [x, y, bend] of [
    [-2.2, 1.8, -5],
    [2.2, 0.3, 5],
    [0, 1, 0],
  ]) {
    const line = thread(makePath(new Vector3(6, R, 9), new Vector3(x, y, 0), arc(bend), 24, 'shot'));
    starts.add(JSON.stringify(line[0]));
    expect(line.length).toBeLessThanOrEqual(64);
    for (const [a, b] of line) {
      expect(a).toBeWithin(60, 941);
      expect(b).toBeWithin(300, 850);
    }
    const [ex, ey] = line[line.length - 1];
    expect(Math.sign(ex - 480)).toBe(Math.sign(x) || Math.sign(ex - 480));
    expect(ey).toBeWithin(400, 530);
  }
  expect(starts.size).toBe(1);
});
