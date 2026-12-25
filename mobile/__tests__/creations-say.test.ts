import { expect, test } from 'bun:test';

import { partFrame } from '../components/motion/zoom';
import { daysSince, many, weight } from '../data/creations/say';
import { coverIn } from '../data/web-games/model';

test('how many, as people say it', () => {
  expect([0, 7, 999, 1000, 9310, 9999, 18_420, 999_999, 1_240_000, 25_000_000].map((n) => many(n, 'pt'))).toEqual(['0', '7', '999', '1 mil', '9,3 mil', '9,9 mil', '18 mil', '999 mil', '1,2 M', '25 M']);
  expect([1000, 9310, 1_240_000].map((n) => many(n, 'en'))).toEqual(['1K', '9.3K', '1.2M']);
});

test('how much there is to bring', () => {
  expect([0, 640_000, 999_400, 5_242_880, 14_800_000].map((n) => weight(n, 'pt'))).toEqual(['1 KB', '640 KB', '999 KB', '5,2 MB', '14 MB']);
  expect(daysSince(0, 86_400_000 * 2.9)).toBe(2);
  expect(daysSince(10, 0)).toBe(0);
});

test('a picture with one for each theme takes the one of the theme, and any other stays as it is', () => {
  expect(coverIn('/g/papagaio/x/cover-{hue}-{scheme}.webp', '#5B3DF5', true)).toBe('/g/papagaio/x/cover-0-dark.webp');
  expect(coverIn('/g/ao.exemplo.corrida/x/cover.webp', '#5B3DF5', true)).toBe('/g/ao.exemplo.corrida/x/cover.webp');
});

/** Where a point of the page is on the glass. */
const onGlass = (f: ReturnType<typeof partFrame>, x: number, y: number) => {
  const [cx, cy] = [f.left + f.w / 2, f.top + f.h / 2];
  return [cx + f.x + (x - cx) * f.scale, cy + f.y + (y - cy) * f.scale];
};
const near = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 5));

test('a page lies on its tile with its picture exactly over the one there', () => {
  const [W, H] = [390, 844];
  const picture = { x: 0, y: 0, w: 390, h: 520 };
  const tile = { x: 200, y: 300, w: 171, h: 228, r: 20 };
  const f = partFrame(0, 0, 0, tile, picture, W, H);
  near(onGlass(f, 0, 0), [200, 300]);
  near(onGlass(f, 390, 520), [371, 528]);
  // Nothing of the page below the picture is seen, and the corners are the tile's.
  near([f.h * f.scale, f.w * f.scale, f.radius * f.scale], [228, 171, 20]);
  const open = partFrame(1, 0, 0, tile, picture, W, H);
  near([open.x, open.y, open.scale, open.w, open.h, open.radius], [0, 0, 1, W, H, 0]);
});

test('on a wide screen the picture is beside the words, and still lands on its tile', () => {
  const [W, H] = [1280, 800];
  const picture = { x: 40, y: 60, w: 480, h: 640 };
  const tile = { x: 900, y: 100, w: 240, h: 320, r: 20 };
  const f = partFrame(0, 0, 0, tile, picture, W, H);
  near(onGlass(f, 40, 60), [900, 100]);
  near(onGlass(f, 520, 700), [1140, 420]);
});

test('pulled down it follows the finger, and with nowhere to go it leaves downwards', () => {
  const [W, H] = [390, 844];
  const picture = { x: 0, y: 0, w: 390, h: 520 };
  const held = partFrame(1, 30, 200, { x: 0, y: 0, w: 100, h: 133, r: 10 }, picture, W, H);
  near([held.x, held.y], [30, 200]);
  expect(held.scale).toBeLessThan(1);
  // Sideways alone moves nothing: that is the way to the next one.
  expect(partFrame(1, 30, 0, null, picture, W, H).x).toBe(0);
  expect(partFrame(0, 0, 0, null, picture, W, H)).toMatchObject({ opacity: 0, h: H });
});
