import { expect, test } from 'bun:test';
import { HAND_AT, thread } from '../src/cover';
import { advance, clock, EVERY, land, STEP, steer, step, takeOff } from '../src/flight';
import { pack, unpack } from '../src/message';
import { makeWind, METRE, random, WIDE } from '../src/wind';

type Hand = { delay: number; noise: number; gain: number; ahead: number; lapse: number };
/** Somebody who sees the wind ahead a little late, whose finger is not exact and who looks away now and then. */
function fly(seed: number, hand: Hand | null) {
  const f = takeOff(makeWind(seed));
  const r = random(seed + 99);
  const seen: { t: number; e: number }[] = [];
  let off = 0;
  let next = 0;
  let idle = 0;
  while (!f.over && f.t < 400) {
    step(f);
    if (!hand) continue;
    if (f.t > next) {
      off = (r() + r() + r() - 1.5) * 2 * hand.noise;
      next = f.t + 0.35;
      if (r() < hand.lapse) idle = f.t + 0.5 + r() * 0.5;
    }
    seen.push({ t: f.t, e: f.wind.middle(f.m + hand.ahead) + off - f.want });
    while (seen.length > 1 && seen[1].t < f.t - hand.delay) seen.shift();
    if (f.t > hand.delay && f.t > idle) steer(f, seen[0].e * Math.min(1, hand.gain * STEP));
  }
  return f;
}
const middle = (v: number[]) => v.sort((a, b) => a - b)[v.length >> 1];
const SEEDS = Array.from({ length: 60 }, (_, i) => i * 7919 + 3);
const FIRST: Hand = { delay: 0.34, noise: 30, gain: 5, ahead: 60 / METRE, lapse: 0.1 };
const GOOD: Hand = { delay: 0.19, noise: 9, gain: 11, ahead: 85 / METRE, lapse: 0.012 };

test('a better hand flies higher, and nobody falls at once', () => {
  const none = middle(SEEDS.map((s) => fly(s, null).best));
  const first = middle(SEEDS.map((s) => fly(s, FIRST).best));
  const good = middle(SEEDS.map((s) => fly(s, GOOD).best));
  // Half of what it was at first, when whoever left the phone alone got to 600 metres.
  expect(first).toBeWithin(180, 420);
  expect(good).toBeWithin(first * 2.5, 1500);
  expect(none).toBeLessThan(good * 0.35);
});

test('the same seed is the same wind, for two people hours apart', () => {
  const a = fly(41, GOOD);
  const b = fly(41, GOOD);
  expect(b.path).toEqual(a.path);
  expect(b.bows).toBe(a.bows);
  expect(fly(42, GOOD).path).not.toEqual(a.path);
});

test('a flight comes out of a message as it went in', () => {
  const f = fly(7, GOOD);
  const sent = JSON.parse(JSON.stringify(pack(f, f.best, 7)));
  expect(JSON.stringify(sent).length).toBeLessThan(1200);
  const got = unpack(sent, 'Ana')!;
  expect(got.seed).toBe(7);
  expect(got.rival).toMatchObject({ name: 'Ana', m: Math.round(f.best), bows: f.bows });
  for (let i = 0; i < Math.min(got.rival.path.length, f.path.length); i += 2) expect(Math.abs(got.rival.path[i] - f.path[i])).toBeLessThan(1);
});

test('nothing in a message is taken for granted', () => {
  const good = pack(fly(7, GOOD), 900, 7);
  for (const bad of [
    null,
    undefined,
    3,
    'x',
    [],
    {},
    { ...good, v: 1 },
    { ...good, seed: 'a' },
    { ...good, m: NaN },
    { ...good, path: 5 },
    { ...good, path: '%%' },
    { ...good, path: 'A'.repeat(5000) },
    { ...good, path: '' },
  ])
    expect(unpack(bad, 'Ana'), JSON.stringify(bad)?.slice(0, 60)).toBeNull();
  // Whoever writes a million metres still flew only as far as the way they sent.
  expect(unpack({ ...good, m: 1e6 }, 'Ana')!.rival.m).toBeLessThanOrEqual(good.path.length * 20);
  expect(unpack({ ...good, bows: -4 }, 'Ana')!.rival.bows).toBe(0);
});

test('the line on the card goes from the hand to the kite, and stays in the picture', () => {
  const ends = new Set<string>();
  for (const s of SEEDS.slice(0, 20)) {
    const line = thread(fly(s, GOOD).path);
    expect(line.length).toBeLessThanOrEqual(64);
    expect(line[0]).toEqual([Math.round(HAND_AT[0] * 1000), Math.round(HAND_AT[1] * 1000)]);
    ends.add(JSON.stringify(line[line.length - 1]));
    for (const [x, y] of line) {
      expect(x).toBeWithin(200, 800);
      expect(y).toBeWithin(490, 730);
    }
  }
  expect(ends.size).toBe(1);
  // A flight that never left the roof still has a line.
  expect(thread([WIDE / 2]).every((p) => p.every(Number.isFinite))).toBe(true);
  expect(EVERY).toBeGreaterThan(0);
});

test('the picture moves by as much as the time that went by, on any screen', () => {
  for (const [name, frames] of Object.entries({ '60 Hz': [16.6, 16.7, 16.7], '90 Hz': [11.1], '120 Hz': [8.3, 8.4], '144 Hz': [6.9, 7] })) {
    const f = takeOff(makeWind(7));
    f.up = 70;
    const c = clock(f);
    const pace: number[] = [];
    for (let i = 0, was = 0; i < 400; i++) {
      const dt = frames[i % frames.length] / 1000;
      advance(f, c, dt);
      if (i > 20) pace.push((f.m - was) / dt / f.up);
      was = f.m;
    }
    expect(Math.max(...pace), name).toBeLessThan(1.05);
    expect(Math.min(...pace), name).toBeGreaterThan(0.95);
  }
});

test('what is drawn between two steps does not change the flight', () => {
  const [a, b] = [takeOff(makeWind(11)), takeOff(makeWind(11))];
  const c = clock(a);
  for (let i = 0; i < 300; i++) advance(a, c, 0.0137);
  land(a, c);
  while (b.t < a.t - STEP / 2) step(b);
  expect([a.m, a.x, a.vx]).toEqual([b.m, b.x, b.vx]);
});
