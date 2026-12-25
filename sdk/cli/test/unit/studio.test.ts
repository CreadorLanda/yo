import { describe, expect, test } from 'bun:test';
import { tableColors } from '@/data/play-theme';
import { DEFAULT_LAYOUT } from '@/data/theme-model';
import { packTokens, THEME_PACKS } from '@/data/theme-packs';
import { arrange, type Size } from '../../studio/phones/arrange.ts';
import { DEVICE_IDS, screenOf, STRIP } from '../../studio/phones/devices.ts';
import { Net, NETS } from '../../studio/phones/net.ts';
import { lookOf, THEMES } from '../../studio/phones/themes.ts';

const AROUND = { gap: 24, under: 44, between: 12 };
const small: Size = { w: 360, h: 640 };

describe('phones on the table', () => {
  const rooms = [
    { w: 848, h: 620 },
    { w: 1280, h: 620 },
    { w: 1488, h: 980 },
    { w: 500, h: 900 },
  ];
  test('all of them fit, none over another, whatever they are', () => {
    for (const room of rooms)
      for (let n = 1; n <= 8; n++)
        for (const kind of [small, { w: 820, h: 1180 }, { w: 852, h: 393 }]) {
          const phones = Array.from({ length: n }, (_, i) => (i % 3 === 2 ? small : kind));
          const { places, scale } = arrange(phones, room, AROUND);
          expect(places).toHaveLength(n);
          expect(scale).toBeLessThanOrEqual(1);
          for (const [i, p] of places.entries()) {
            expect(p.x).toBeGreaterThanOrEqual(0);
            expect(p.y).toBeGreaterThanOrEqual(0);
            expect(p.x + p.w).toBeLessThanOrEqual(room.w + 1);
            expect(p.y + p.h + AROUND.under).toBeLessThanOrEqual(room.h + 1);
            for (const q of places.slice(i + 1)) expect(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y).toBe(true);
          }
        }
  });
  test('one is as large as it can be, and eight go in two rows', () => {
    expect(arrange([small], rooms[2], AROUND).scale).toBe(1);
    expect(arrange([small], rooms[0], AROUND).scale).toBeGreaterThan(0.85);
    expect(arrange(Array(8).fill(small), rooms[0], AROUND).rows).toBe(2);
    expect(arrange(Array(3).fill(small), rooms[1], AROUND).rows).toBe(1);
  });
  test('in a row they stand on the same line, and a tablet is larger than a phone', () => {
    const { places } = arrange([small, { w: 820, h: 1180 }], rooms[1], AROUND);
    expect(Math.abs(places[0].y + places[0].h - (places[1].y + places[1].h))).toBeLessThanOrEqual(1);
    expect(places[1].w).toBeGreaterThan(places[0].w * 2);
  });
});

test('a game is told what the phone and the strip of the app take, on whichever side they are', () => {
  for (const id of DEVICE_IDS)
    for (const turned of [false, true]) {
      const s = screenOf(id, turned);
      expect(s.insets[0]).toBe(s.safe[0] + STRIP);
      if (s.camera) {
        expect(s.camera.x + s.camera.w).toBeLessThanOrEqual(s.w);
        expect(s.camera.y + s.camera.h).toBeLessThanOrEqual(s.h);
      }
    }
  expect(screenOf('iphone', true)).toMatchObject({ w: 852, h: 393, insets: [48, 59, 21, 59] });
});

describe('the network of a room', () => {
  /** A net whose clock and luck are ours. */
  const made = (random = () => 0.5) => {
    let at = 0;
    const net = new Net(() => at, random);
    return { net, go: (ms: number) => ((at += ms), net.run()) };
  };
  test('what has to arrive arrives, once and in the order it was sent, however bad it is', () => {
    let seed = 7;
    const luck = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    const { net, go } = made(luck);
    net.put(1, NETS.bad);
    net.put(2, NETS.mobile);
    const got: number[] = [];
    for (let i = 0; i < 300; i++) {
      net.send(1, 2, false, () => got.push(i));
      go(5);
    }
    go(60_000);
    expect(got).toEqual(Array.from({ length: 300 }, (_, i) => i));
  });
  test('what is fast may be lost, and does not wait for what was sent before it', () => {
    const lucky = made(() => 0.99);
    lucky.net.put(1, NETS.bad);
    lucky.net.put(2, NETS.good);
    let got = 0;
    lucky.net.send(1, 2, true, () => got++);
    lucky.go(10_000);
    expect(got).toBe(1);
    const unlucky = made(() => 0.01);
    unlucky.net.put(1, NETS.bad);
    unlucky.net.put(2, NETS.good);
    unlucky.net.send(1, 2, true, () => got++);
    unlucky.go(10_000);
    expect(got).toBe(1);
  });
  test('with no network nothing gets through, not even what was on its way', () => {
    const { net, go } = made();
    net.put(1, NETS.good);
    net.put(2, NETS.good);
    let got = 0;
    net.send(1, 2, false, () => got++);
    net.put(2, null);
    net.send(1, 2, false, () => got++);
    go(10_000);
    net.put(2, NETS.good);
    go(10_000);
    expect({ got, between: net.between(1, 2) }).toEqual({ got: 0, between: 24 });
  });
});

test('the Studio draws in the app\'s name with every colour that it says it uses', () => {
  const names = ['ground', 'card', 'pane', 'sheet', 'text', 'soft', 'line', 'quiet', 'main', 'mainInk', 'focus', 'error', 'page', 'tile', 'band', 'gold', 'goldInk'];
  const real = tableColors(packTokens(THEME_PACKS[0], 'light'), DEFAULT_LAYOUT, false) as Record<string, string>;
  for (const name of names) expect(real[name]).toMatch(/^(#|rgb)/);
  expect(THEMES.length).toBeGreaterThan(15);
  for (const { id } of THEMES) for (const dark of [true, false]) expect(lookOf(id, dark).colors.primary).toMatch(/^#/);
});
