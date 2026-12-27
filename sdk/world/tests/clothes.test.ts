import { expect, test } from 'bun:test';
import { BOTTOMS, BUILDS, HAIRS, readLook, SHOES, TOPS, WEARS } from '../src/look';
import { hairline, IS, makeBody } from '../src/seen/body';
import { looksAt, RAYS } from './heads';
import { torn } from './tears';

const plain = { ...readLook(''), hair: 0, wear: 0 };
const upTo = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, k) => from + k * step);
/** The nearest shape as it is drawn in a world, and the next one. */
const SIZES = [[1, 0.55], [0, 1]] as const;

test('whatever is worn above goes with whatever is worn below: nothing comes through at the waist', () => {
  for (const [detail, fine] of SIZES)
    for (const [top, a] of TOPS.entries())
      for (const [bottom, b] of BOTTOMS.entries()) {
        const all = torn(makeBody({ ...plain, top, bottom }, detail, fine), upTo(0.62, 0.7, 0.01), { reach: 0.13 });
        // Two or three are an edge that is not quite level. A cloth that is torn changes at every fold, at one height after the other.
        expect(Math.max(...all), `${a.en} and ${b.en}, size ${1 - detail}: ${all.join(' ')}`).toBeLessThanOrEqual(6);
        expect(all.reduce((x, y) => x + y), `${a.en} and ${b.en}, size ${1 - detail}: ${all.join(' ')}`).toBeLessThanOrEqual(14);
      }
}, 120_000);

test('slender, round or broad, what is worn still fits', () => {
  for (const build of BUILDS.keys())
    for (const [top, bottom] of [[0, 3], [1, 2], [2, 8], [6, 4], [9, 3], [11, 8], [12, 6]]) {
      const all = torn(makeBody({ ...plain, top, bottom, build }, 1, 0.55), upTo(0.62, 0.7, 0.01), { reach: 0.13 });
      expect(all.reduce((x, y) => x + y), `${BUILDS[build].en}, ${TOPS[top].en} and ${BOTTOMS[bottom].en}: ${all.join(' ')}`).toBeLessThanOrEqual(14);
    }
});

test('trousers go into a boot and over a shoe', () => {
  for (const [shoes, a] of SHOES.entries())
    for (const [bottom, b] of BOTTOMS.entries()) {
      const all = torn(makeBody({ ...plain, shoes, bottom }, 1), upTo(0.08, 0.2, 0.012), { x: 0.074, z: -0.006, reach: 0.07 });
      expect(all.reduce((x, y) => x + y), `${b.en} and ${a.en}: ${all.join(' ')}`).toBeLessThanOrEqual(3);
    }
}, 60_000);

test('no hair comes through a hat, and hair that is tied up is still there below it', () => {
  // Well inside of where each hat begins: a cap, one worn backwards, a straw hat, a beanie, a helmet.
  for (const [wear, from] of [[1, 44], [2, 40], [3, 48], [4, 40], [14, 44]] as const)
    for (const [hair, it] of HAIRS.entries()) {
      const rays = RAYS.filter(({ el }) => el > from);
      const hits = looksAt(makeBody({ ...plain, hair, wear }, 1, 0.55), rays);
      const out = hits.filter((hit) => hit?.is === IS.hair && wear !== 4).length / rays.length;
      expect(out, `${WEARS[wear].en} over ${it.en}`).toBeLessThan(0.02);
    }
  // Two puffs, a high puff and Bantu knots: with a cap on they are not a close crop.
  for (const hair of [5, 6, 10]) {
    const below = Array.from({ length: 60 }, (_, k) => ({ az: k * 6, el: hairline(k * 6) + 6 })).filter(({ el }) => el < 0);
    const far = (h: number) => Math.max(...looksAt(makeBody({ ...plain, hair: h, wear: 1 }, 1, 0.55), below, (is) => is === IS.hair).map((hit) => hit?.r ?? 0));
    expect(far(hair), HAIRS[hair].en).toBeGreaterThan(far(1) + 0.03);
  }
}, 60_000);
