import { expect, test } from 'bun:test';
import { Quality } from '../src/quality';
import { ASKED, Beat, strengthOf } from '../src/strength';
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
test('one that is made slower by itself, hot or saving its battery, is asked for thirty, and is as sharp as it was', () => {
  const q = run(new Quality(1.5, 2), () => 33.4, 25);
  expect(q.fps).toBe(30);
  expect([q.sharp, q.detail]).toEqual([1.5, 2]);
  run(q, () => 33.4, 30);
  expect([q.sharp, q.detail, q.fps]).toEqual([1.5, 2, 30]);
});
test('it never asks for more than it began with', () => {
  const q = run(new Quality(1.5, 2), () => 4, 600);
  expect([q.sharp, q.detail, q.fps]).toEqual([1.5, 2, 60]);
  const weak = run(new Quality(1, 0, 30), () => 33.4, 600);
  expect([weak.sharp, weak.detail, weak.fps]).toEqual([1, 0, 30]);
});
test('after a bad moment it comes back', () => {
  const q = run(new Quality(2), (s, d) => 10 + 14 * s + d * 8, 40);
  const low = [q.sharp, q.detail];
  expect(low).not.toEqual([2, 3]);
  run(q, () => 8, 4000);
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

test('each phone is asked for what it bears without getting hot', () => {
  const phone = (gpu: string, memory?: number, tall = 850) => strengthOf({ gpu, memory, touch: true, tall });
  // The Galaxy J6, and others of its years.
  expect(phone('Mali-T830', 2)).toBe('weak');
  expect(phone('ANGLE (ARM, Mali-T830, OpenGL ES 3.2)', 4)).toBe('weak');
  expect(phone('Adreno (TM) 506', 4)).toBe('weak');
  expect(phone('PowerVR Rogue GE8320', 4)).toBe('weak');
  expect(phone('Mali-G52 MC2', 8)).toBe('weak');
  expect(phone('Adreno (TM) 740', 2)).toBe('weak');
  expect(phone('Adreno (TM) 619', 8)).toBe('middle');
  expect(phone('Adreno (TM) 740', 8)).toBe('strong');
  expect(phone('Mali-G715', 8)).toBe('strong');
  // The iPhone 7 Plus and the 13 Pro say the same of their card.
  expect(phone('Apple GPU', undefined, 736)).toBe('middle');
  expect(phone('Apple GPU', undefined, 844)).toBe('strong');
  expect(phone('')).toBe('middle');
  expect(strengthOf({ gpu: 'Apple M1' })).toBe('whole');
  expect(strengthOf({ gpu: 'whatever', memory: 8 })).toBe('whole');
  expect(ASKED.strong.sharp).toBeLessThan(2);
});
test('no more than sixty a second on a screen of 120, and every one on a screen of 60', () => {
  const shown = (screen: number, fps: number) => {
    const beat = new Beat(fps);
    let n = 0;
    for (let i = 0; i < screen * 10; i++) if (beat.turn((i * 1000) / screen + (i % 3) * 0.4)) n++;
    return n / 10;
  };
  expect(shown(60, 60)).toBeGreaterThan(59);
  expect(shown(120, 60)).toBeLessThan(62);
  expect(shown(120, 60)).toBeGreaterThan(58);
  expect(shown(90, 60)).toBeLessThan(62);
  expect(shown(60, 30)).toBeGreaterThan(29);
  expect(shown(60, 30)).toBeLessThan(31);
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
