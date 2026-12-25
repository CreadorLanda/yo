import { expect, mock, test } from 'bun:test';

/** A game that grows out of its card: the picture in the card and the one on the page are one all the way. */
let os = 'web';
mock.module('react-native', () => ({ Platform: { get OS() { return os; } }, Dimensions: { get: () => ({ width: 390, height: 844 }) } }));
mock.module('react-native-view-shot', () => ({ captureScreen: () => Promise.reject(new Error('no')), releaseCapture: () => {} }));
mock.module('expo-image', () => ({ Image: { loadAsync: async () => ({}) } }));

const { coverFrame } = await import('../components/motion/zoom');
const { storyRoute } = await import('../components/motion/zoom-route');
const { doorOf, openDoor } = await import('../components/motion/zoom-door');

const SHAPE = 9 / 19.5;
const W = 390;
const H = 844;
const card = { x: 140, y: 300, w: 236, h: 236, r: 20 };
/** Where the corner of the cover is on the glass, and how large the cover is there. */
function coverOnGlass(f: ReturnType<typeof coverFrame>, w: number, h: number) {
  const wide = Math.max(w, h * SHAPE);
  const tall = wide / SHAPE;
  const left = w / 2 + f.x + (-f.w / 2 + f.left + (w - wide) / 2) * f.scale;
  const top = h / 2 + f.y + (-f.h / 2 + f.top + (h - tall) / 2) * f.scale;
  return { left, top, w: wide * f.scale, h: tall * f.scale };
}
const holeOnGlass = (f: ReturnType<typeof coverFrame>, w: number, h: number) => ({
  x: w / 2 + f.x - (f.w * f.scale) / 2,
  y: h / 2 + f.y - (f.h * f.scale) / 2,
  w: f.w * f.scale,
  h: f.h * f.scale,
});

test('in the card it is the card: the same hole, and the cover where the card has it', () => {
  for (const [w, h] of [[390, 844], [360, 640], [412, 915], [820, 1180]]) {
    const f = coverFrame(0, 0, 0, card, 0.36, w, h, SHAPE);
    const hole = holeOnGlass(f, w, h);
    for (const k of ['x', 'y', 'w', 'h'] as const) expect(hole[k]).toBeCloseTo(card[k], 3);
    expect(f.radius * f.scale).toBeCloseTo(card.r, 3);
    const cover = coverOnGlass(f, w, h);
    expect(cover.left).toBeCloseTo(card.x, 3);
    expect(cover.w).toBeCloseTo(card.w, 3);
    expect(cover.top).toBeCloseTo(card.y - 0.36 * (card.w / SHAPE), 3);
  }
});

test('open, it is the whole screen, and the cover fills it from the middle', () => {
  const f = coverFrame(1, 0, 0, card, 0.36, W, H, SHAPE);
  expect(f).toMatchObject({ x: 0, y: 0, w: W, h: H, scale: 1, radius: 0, shade: 1 });
  expect(Math.abs(f.left) + Math.abs(f.top)).toBeCloseTo(0, 6);
});

test('pulled down it follows the finger and lets what is behind be seen', () => {
  const f = coverFrame(1, 12, 200, card, 0.36, W, H, SHAPE);
  expect(f.x).toBe(12);
  expect(f.y).toBe(200);
  expect(f.scale).toBeLessThan(1);
  expect(f.shade).toBeLessThan(1);
  // Off its place it is a card again, as a story is, and in its place it has the corners of the screen.
  expect(f.radius).toBe(28);
  expect(coverFrame(1, 0, 40, card, 0.36, W, H, SHAPE).radius).toBe(8);
});

test('with nothing to grow from it only comes up', () => {
  const f = coverFrame(0, 0, 0, null, 0.36, W, H, SHAPE);
  expect(f).toMatchObject({ w: W, h: H, opacity: 0 });
  expect(Math.abs(f.left) + Math.abs(f.top)).toBeCloseTo(0, 6);
});

test('in a browser only what asks for it grows out of its place, over the page behind', async () => {
  const touched = { key: 'web:1', screen: 'chat', r: 20, node: () => ({ measure: (cb: (...a: number[]) => void) => cb(0, 0, 236, 236, 140, 300) }) };
  expect(await openDoor(touched)).toBeUndefined();
  const id = await openDoor(touched, { web: true });
  expect(doorOf(id)?.from).toEqual(card);
  expect(storyRoute('web', id)).toMatchObject({ presentation: 'transparentModal', animation: 'none' });
});
