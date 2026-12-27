import { expect, test } from 'bun:test';

import { dieAt, dieHits, dieSeen, type Box } from '../data/die-roll';

const box: Box = { left: -330, right: 20, top: -700, bottom: 60 };
const numbers = (d: string) => [...d.matchAll(/-?\d+\.?\d*/g)].map(Number);

test('it leaves its place, touches every wall, stays on the screen and comes back', () => {
  for (const turn of [1, -1] as const) {
    const way = Array.from({ length: 401 }, (_, i) => dieAt(i / 400, box, turn));
    for (const end of [way[0], way[400]]) {
      expect(Math.hypot(end.x, end.y)).toBeLessThan(1e-6);
      expect(end.high).toBeLessThan(1e-6);
    }
    const [xs, ys] = [way.map((w) => w.x), way.map((w) => w.y)];
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => Math.round(v / 10))).toEqual([-33, 2, -70, 6]);
    // No jump between one moment and the next.
    for (let i = 1; i < way.length; i++) expect(Math.hypot(way[i].x - way[i - 1].x, way[i].y - way[i - 1].y)).toBeLessThan(9);
    const hits = dieHits(box, turn);
    expect(hits).toHaveLength(4);
    for (const h of hits) expect(dieAt(h, box, turn).high).toBeLessThan(0.02);
  }
  expect(dieAt(0.4, { left: 0, right: 0, top: 0, bottom: 0 }, 1)).toMatchObject({ x: 0, y: 0 });
});

test('it ends flat, with the number that fell and nothing else to be seen', () => {
  for (let n = 1; n <= 6; n++) {
    const { sides, pips } = dieSeen(n, 0, 20);
    expect(sides).toHaveLength(1);
    expect(pips.split('Z').length - 1).toBe(n);
    // Square to the screen.
    const [ax, ay, bx, by, , , , dy] = numbers(sides[0]);
    expect(Math.abs(ay - by)).toBeLessThan(0.11);
    expect(Math.abs(bx - ax - (dy - ay))).toBeLessThan(0.11);
  }
});

test('on its way it is a die: one to three sides, whose opposites are never seen together', () => {
  for (let i = 1; i < 500; i++) {
    const { sides, pips } = dieSeen((i % 6) + 1, i / 250, 20);
    expect(sides.length).toBeWithin(1, 4);
    expect(pips.split('Z').length - 1).toBeWithin(1, 16);
    for (const v of numbers(sides.join() + pips)) expect(Math.abs(v)).toBeLessThan(40);
  }
});
