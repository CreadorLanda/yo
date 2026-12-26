import { expect, test } from 'bun:test';
import { around, blinks, crumbles, gone, opened, opensIn, placed, together } from '../src/does';
import { turned } from '../src/physics';

const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);
const here = { x: 1, y: 2, z: 3, q: turned(0) };

test('goes, waits, comes back and waits, for ever and before the beginning', () => {
  const m = { by: [0, 4, 0] as [number, number, number], in: 3, wait: 1 };
  near(gone(m, 0).much, 0);
  near(gone(m, 1.5).much, 0.5);
  near(gone(m, 3.4).much, 1);
  near(gone(m, 5.5).much, 0.5);
  near(gone(m, 7.5).much, 0);
  near(gone(m, 1.5 - 80).much, 0.5);
  near(gone({ ...m, late: 2 }, 3.5).much, 0.5);
  near(placed(here, { move: m }, 3).y, 6);
});

test('one that loops starts again, and says so', () => {
  const m = { by: [8, 0, 0] as [number, number, number], in: 4, way: 'loop' as const, ease: 'even' as const };
  near(placed(here, { move: m }, 3).x, 7);
  near(placed(here, { move: m }, 5).x, 3);
  expect(placed(here, { move: m }, 3).lap).not.toBe(placed(here, { move: m }, 5).lap);
  near(gone({ ...m, way: 'once' }, 900).much, 1);
});

test('the way is in the directions of the thing, and does not lean with it', () => {
  const p = placed({ ...here, q: turned(90, [30, 0]) }, { move: { by: [0, 0, 4], in: 1, way: 'once' } }, 9);
  near(p.x, 5);
  near(p.y, 2);
  near(p.z, 3);
});

test('turns around itself or around its hinge', () => {
  const q = placed(here, { spin: { in: 4 } }, 1).q;
  near(Math.abs(q.y), Math.SQRT1_2);
  // A hammer hangs from its top: the top stays, and the foot of it swings.
  const top = { x: 0, y: 4, z: 0 };
  const p = placed(here, { swing: { angle: 90, in: 4, around: 'z' } }, 1, 0, top);
  near(p.x, 5);
  near(p.y, 6);
  near(placed(here, { spin: { in: -4 } }, 1).q.y, -Math.SQRT1_2);
  near(around('x', 180).x, 1);
});

test('there and then not, with a warning before', () => {
  const b = { on: 2, off: 1 };
  expect(blinks(b, 1)).toEqual({ there: true, seen: 1 });
  expect(blinks(b, 1.8).there).toBe(true);
  expect(blinks(b, 1.75).seen).toBeLessThan(1);
  expect(blinks(b, 2.5)).toEqual({ there: false, seen: 0 });
  expect(blinks(b, 3.5).there).toBe(true);
});

test('shakes, falls and comes back', () => {
  const c = { after: 0.7, back: 4 };
  expect(crumbles(c, undefined, 5).there).toBe(true);
  expect(crumbles(c, 5, 5.5).shakes).toBeGreaterThan(0.5);
  const falls = crumbles(c, 5, 6);
  expect(falls.there).toBe(false);
  expect(falls.drop).toBeGreaterThan(0.5);
  expect(crumbles(c, 5, 9.8)).toMatchObject({ there: true, drop: 0 });
});

test('a door that turns back goes from where it was', () => {
  const by: [number, number, number] = [0, 3, 0];
  const long = opensIn(by);
  near(opened(by, undefined, 1), 0);
  near(opened(by, { to: 1, at: 10, was: 0 }, 10 + long), 1);
  const half = opened(by, { to: 1, at: 10, was: 0 }, 10 + long / 2);
  near(half, 0.5);
  near(opened(by, { to: 0, at: 10 + long / 2, was: half }, 10 + long / 2), 0.5);
  near(opened(by, { to: 0, at: 10, was: 0.5 }, 99), 0);
});

test('the thing has the last word over its piece', () => {
  const coin = { take: { gives: { moedas: 1 } }, spin: { in: 3 } };
  expect(together(coin, undefined)).toEqual(coin);
  expect(together(coin, { take: { back: 8 } })).toEqual({ take: { gives: { moedas: 1 }, back: 8 }, spin: { in: 3 } });
  expect(together(coin, { take: false })).toEqual({ spin: { in: 3 } });
});
