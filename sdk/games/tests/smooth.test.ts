import { expect, test } from 'bun:test';
import { track } from '../src/smooth';
import { table } from './page';

/** Numbers that look random and are the same each time. */
const chance = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2 ** 31;
  return seed / 2 ** 31;
};
type Net = { every?: number; delay?: number; jitter?: number; loss?: number; seed?: number };

/** Something that moves by `where` on one phone, as another one draws it at 60 frames a second. */
function watch(where: (t: number) => number, { every = 50, delay = 60, jitter = 0, loss = 0, seed = 1 }: Net, ms = 6000) {
  const next = chance(seed);
  const packets: { at: number; value: number }[] = [];
  let last = 0;
  let sent = NaN;
  for (let t = 0; t < ms; t += every) {
    // What did not change does not travel, and one packet never overtakes another.
    if (where(t) === sent || next() < loss) continue;
    sent = where(t);
    last = Math.max(last + 0.1, t + delay + next() * jitter);
    packets.push({ at: last, value: sent });
  }
  const [first] = packets.splice(0, 1);
  const it = track(first.value, first.at);
  const drawn: { t: number; x: number }[] = [];
  for (let t = first.at; t < ms; t += 1000 / 60) {
    while (packets.length && packets[0].at <= t) {
      const { at, value } = packets.shift()!;
      it.push(value, at);
    }
    drawn.push({ t, x: it.read(t) as number });
  }
  return drawn;
}
/** How much each step differs from the step it should have been, over a stretch at an even pace. */
const wobble = (drawn: { t: number; x: number }[], step: number) => {
  const steps = drawn.slice(1).map(({ x }, i) => x - drawn[i].x);
  return Math.sqrt(steps.reduce((sum, s) => sum + (s - step) ** 2, 0) / steps.length) / step;
};
const RUN = (t: number) => t * 0.3;
const STEP = 0.3 * (1000 / 60);

test('what goes at an even pace is drawn at an even pace', () => {
  const drawn = watch(RUN, {}).filter(({ t }) => t > 600);
  expect(wobble(drawn, STEP)).toBeLessThan(0.005);
});

test('also when the network trembles, where taking each value as it comes would shake', () => {
  for (const [jitter, most] of [
    [10, 0.05],
    [25, 0.12],
    [40, 0.2],
  ])
    for (const seed of [1, 2, 3, 4, 5]) {
      const drawn = watch(RUN, { jitter, seed }).filter(({ t }) => t > 1500);
      expect(wobble(drawn, STEP), `${jitter} ms, ${seed}`).toBeLessThan(most);
      for (let i = 1; i < drawn.length; i++) expect(drawn[i].x).toBeGreaterThanOrEqual(drawn[i - 1].x - 1e-9);
    }
});

test('it is not far behind: about two steps after what came', () => {
  for (const [net, most] of [
    [{}, 100],
    [{ jitter: 40 }, 200],
    [{ every: 33 }, 90],
  ] as const) {
    const drawn = watch(RUN, { ...net, delay: 0 }).filter(({ t }) => t > 2000);
    const behind = drawn.map(({ t, x }) => t - x / 0.3);
    expect(Math.max(...behind)).toBeLessThan(most);
  }
});

test('a value that is lost now and then is not seen to be missing', () => {
  const drawn = watch(RUN, { loss: 0.08, jitter: 15 }).filter(({ t }) => t > 1500);
  // It may slow down, but does not jump: no step is of more than two and a half frames.
  for (let i = 1; i < drawn.length; i++) expect(drawn[i].x - drawn[i - 1].x).toBeLessThan(STEP * 2.6);
});

test('after standing still it sets off at once, and does not drift for all the time it stood', () => {
  const drawn = watch((t) => (t < 3000 ? 0 : (t - 3000) * 0.3), {});
  expect(Math.max(...drawn.filter(({ t }) => t < 3000).map(({ x }) => x))).toBe(0);
  const moving = drawn.filter(({ t }) => t > 3400 && t < 5000);
  expect(wobble(moving, STEP)).toBeLessThan(0.05);
});

test('when it stops it ends exactly where it stopped', () => {
  const drawn = watch((t) => Math.min(t, 2000) * 0.3, { jitter: 30 });
  expect(drawn.at(-1)!.x).toBeCloseTo(600, 6);
});

test('goes through lists and objects of numbers, and changes the rest at once', () => {
  const it = track({ at: [0, 0], up: true, name: 'a' }, 0);
  it.push({ at: [10, 20], up: false, name: 'b' }, 50);
  it.push({ at: [20, 40], up: false, name: 'b' }, 100);
  const seen = it.read(160) as { at: number[]; up: boolean; name: string };
  expect(seen.at[1]).toBeCloseTo(seen.at[0] * 2, 6);
  expect(seen.at[0]).toBeGreaterThan(0);
  expect(seen.at[0]).toBeLessThan(20);
  expect([seen.up, seen.name]).toEqual([false, 'b']);
  // One of another shape does not break it.
  it.push(null, 150);
  it.push({ at: [1], other: 2 }, 200);
  expect(() => [170, 220, 300, 900].map((t) => it.read(t))).not.toThrow();
});

test('in a room: mine is where I put it, and theirs goes from one value to the next', async () => {
  const app = await table();
  const { room } = app;
  const [ana] = room.players;
  expect(room.smooth(ana, 'x', 5)).toBe(5);
  room.me.set('x', 9);
  expect(room.smooth(room.me, 'x', 0)).toBe(9);
  app.events(['mine', 'a', 'x', 0]);
  expect(room.smooth(ana, 'x', 5)).toBe(0);
  const seen: number[] = [];
  for (let i = 1; i <= 20; i++) {
    app.events(['mine', 'a', 'x', i * 10]);
    for (let f = 0; f < 5; f++) {
      await app.pass(10);
      seen.push(room.smooth(ana, 'x', 0));
    }
  }
  expect(ana.get('x', 0)).toBe(200);
  const steps = seen.slice(51).map((x, i) => x - seen[50 + i]);
  for (const step of steps) expect(Math.abs(step - 2)).toBeLessThan(0.25);
  // Taken out, it is gone, and when it is there again it does not come from where it was.
  app.events(['mine', 'a', 'x', null]);
  expect(room.smooth(ana, 'x', 5)).toBe(5);
  app.events(['mine', 'a', 'x', 900]);
  await app.pass(10);
  expect(room.smooth(ana, 'x', 5)).toBe(900);
});
