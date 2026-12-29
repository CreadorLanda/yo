import { expect, test } from 'bun:test';
import { Sharp } from '../sharp';

/** Runs frames on a phone that takes `cost(points)` ms for each, and says how many points it ends with. */
function run(cost: (sharp: number) => number, frames = 1500, start = 2) {
  const s = new Sharp(start, 0.9);
  const seen = new Set([s.now]);
  for (let i = 0; i < frames; i++) if (s.frame(cost(s.now))) seen.add(s.now);
  return { now: s.now, seen: [...seen] };
}
/** What a screen of 60 shows: a frame that is late waits for the next turn. */
const turns = (ms: number) => Math.ceil(ms / 16.67) * 16.67;

test('a phone that keeps up draws every point', () => {
  expect(run(() => 16.7).now).toBe(2);
  expect(run(() => 8.3).now).toBe(2);
});

test('one that cannot draws fewer, until it can', () => {
  // The time goes with the number of points.
  const end = run((k) => turns(7.5 * k * k));
  expect(end.now).toBeLessThan(1.6);
  expect(turns(7.5 * end.now * end.now)).toBeLessThan(17);
  expect(run((k) => 60 * k * k).now).toBe(0.9);
});

test('a phone that is hot or saves its battery goes on evenly, with less to draw', () => {
  // It shows 30 a second, however little there is to draw, and is not made hotter with everything again.
  const s = new Sharp(2, 0.9);
  const seen = new Set([s.now]);
  for (let i = 0; i < 4000; i++) if (s.frame(33.3)) seen.add(s.now);
  expect(s.fps).toBe(30);
  expect(s.now).toBeLessThan(2);
  expect(s.now).toBeGreaterThan(1.2);
  expect(seen.size).toBeLessThanOrEqual(3);
});

test('a pause now and then says nothing of the phone', () => {
  let i = 0;
  expect(run(() => (++i % 50 === 0 ? 190 : i % 50 === 25 ? 60 : 16.7)).now).toBe(2);
});

test('a phone that crawls does not have to wait for it', () => {
  // Three pictures a second. Ninety of them would be half a minute.
  const s = new Sharp(2, 0.9);
  let time = 0;
  while (!s.frame(330) && time < 60_000) time += 330;
  expect(time).toBeLessThan(6000);
});
