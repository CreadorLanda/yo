import { expect, test } from 'bun:test';
import { beginsAt, Quality } from '../src/quality';
import { stopwatch } from '../src/stopwatch';

/** A phone where a picture takes this long for its points and for its detail. */
function run(q: Quality, cost: (sharp: number, detail: number) => number, seconds = 60) {
  for (let t = 0; t < seconds * 1000; ) {
    const ms = Math.max(16.7, cost(q.sharp, q.detail));
    q.frame(ms);
    t += ms;
  }
  return q;
}

test('a phone that keeps up keeps everything', () => {
  const q = run(new Quality(2), () => 9);
  expect([q.sharp, q.detail]).toEqual([2, 3]);
});
test('one that is slow for its points gets fewer of them, and nothing else is taken', () => {
  const q = run(new Quality(2), (s) => 5 + 7 * s * s);
  expect(q.sharp).toBeLessThan(1.6);
  expect(q.detail).toBeGreaterThanOrEqual(2);
});
test('one that is slow for everything else keeps its points and gets less detail', () => {
  const q = run(new Quality(2), (s, d) => 8 + s + d * 6);
  expect(q.detail).toBeLessThan(2);
  expect(q.sharp).toBeGreaterThan(1.3);
});
test('one that draws 30 whatever is done keeps its picture whole', () => {
  const q = run(new Quality(2), () => 33.4, 25);
  expect(q.sharp).toBeGreaterThan(1.6);
});
test('after a bad moment it comes back', () => {
  const q = run(new Quality(2), (s, d) => 10 + 6 * s + d * 4, 20);
  const low = [q.sharp, q.detail];
  run(q, () => 8, 200);
  expect(q.sharp > low[0] || q.detail > low[1]).toBe(true);
  expect(q.detail).toBe(3);
});
test('a page that was put aside is not a slow one', () => {
  const q = new Quality(2);
  for (let i = 0; i < 100; i++) expect(q.frame(5000)).toBe(false);
});
test('one that needs half a second for each picture is helped too', () => {
  const q = run(new Quality(2), (s, d) => 60 + 90 * s + d * 90, 25);
  expect(q.detail).toBe(0);
  expect(q.sharp).toBeLessThan(1.5);
});

test('a computer with four cores is not a weak phone, and it begins with everything', () => {
  expect(beginsAt({ hardwareConcurrency: 4, deviceMemory: 8 } as object)).toBe(3);
  expect(beginsAt({ hardwareConcurrency: 2 } as object)).toBe(3);
  expect(beginsAt({ hardwareConcurrency: 8, deviceMemory: 2 } as object)).toBe(1);
});
test('a phone that is far too weak for it is not made to stumble for long', () => {
  // Everything takes 90 ms, and with the least it is 30 a second.
  const cost = (sharp: number, detail: number) => 9 + 11 * sharp + detail * 20;
  const q = run(new Quality(2), cost, 4.5);
  expect(cost(q.sharp, q.detail)).toBeLessThan(45);
  expect(run(q, cost, 20).detail).toBe(0);
});

test('6: a world that waits for somebody finds its time where it was', () => {
  let ms = 5000;
  const time = stopwatch(() => ms);
  ms += 3000;
  expect(time.now()).toBe(3);
  time.stop();
  time.stop();
  ms += 20_000;
  expect(time.now()).toBe(3);
  time.go();
  time.go();
  ms += 1000;
  expect(time.now()).toBe(4);
});
test('one that takes three seconds for each picture gets less, and is not taken for one that was put aside', () => {
  const q = run(new Quality(1.5), (s, d) => 1500 + 1000 * s + d * 300, 60);
  expect(q.sharp).toBeLessThan(1.2);
});
