import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** A photo leaving its bubble, being thrown away with the finger, and going back. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let spots: Record<string, unknown> = {};
const asked: string[] = [];
type Move = { to: number; done?: (ok: boolean) => void };
const moves: Move[] = [];
const go = (to: number, _: unknown, done?: (ok: boolean) => void) => { moves.push({ to, done }); return to; };
mock.module('react-native', () => ({
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  View: 'View',
  useWindowDimensions: () => ({ width: 400, height: 800 }),
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  Easing: { out: (e: unknown) => e, cubic: 0 },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: () => ({}),
  runOnUI: (f: (...a: unknown[]) => void) => f,
  runOnJS: (f: (...a: unknown[]) => void) => f,
  withTiming: go,
  withSpring: go,
}));
mock.module('../components/motion/zoom-door', () => ({
  spotOn: async (screen: string, key: string) => { asked.push(`${screen}/${key}`); return spots[key] ?? null; },
}));
const { usePhotoStage } = await import('../components/chat/photo-stage');

let made: ReturnType<typeof create> | null = null;
let stage: ReturnType<typeof usePhotoStage>;
let closed = 0;
function Viewer({ at }: { at: string }) {
  stage = usePhotoStage({ screen: 'chat', at, onClosed: () => { closed++; } });
  return null;
}
const show = (at: string) => act(() => { if (made) made.update(<Viewer at={at} />); else made = create(<Viewer at={at} />); });
const settle = (ms = 0) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
afterEach(() => { act(() => made?.unmount()); made = null; spots = {}; closed = 0; asked.length = moves.length = 0; });

test('it waits for the picture, then leaves its bubble', async () => {
  spots.a = { x: 1 };
  show('a');
  expect(moves).toHaveLength(0);
  stage.shown('a', 1600, 900);
  await settle();
  expect(stage.from.value).toEqual({ x: 1 } as never);
  expect(stage.fit.value).toEqual({ w: 400, h: 225 });
  expect(moves.map((m) => m.to)).toEqual([1]);
});

test('a picture that is slow to come does not hold it back', async () => {
  show('a');
  await settle(320);
  expect(moves.map((m) => m.to)).toEqual([1]);
});

test('it goes back to the bubble of the photo on screen, not of the one it was opened from', async () => {
  show('a');
  stage.shown('a', 100, 100);
  await settle();
  stage.shown('b', 900, 1600);
  spots.b = { x: 2 };
  show('b');
  expect(stage.fit.value).toEqual({ w: 400, h: 400 * (16 / 9) });
  moves.length = 0;
  stage.close();
  await settle();
  expect(stage.from.value).toEqual({ x: 2 } as never);
  expect(moves.map((m) => m.to)).toEqual([0]);
  expect(closed).toBe(0);
  moves[0].done?.(true);
  expect(closed).toBe(1);
});

test('what was asked for on the way out happens once it is out', async () => {
  let replied = 0;
  show('a');
  stage.shown('a', 1, 1);
  await settle();
  moves.length = 0;
  stage.close(() => { replied++; });
  await settle();
  expect(replied).toBe(0);
  moves[0].done?.(true);
  expect([replied, closed]).toEqual([1, 0]);
});

test('thrown up or down it goes, nudged it comes back', async () => {
  show('a');
  stage.shown('a', 1, 1);
  await settle();
  moves.length = 0;
  stage.drag(4, -40);
  stage.release(0);
  expect(moves.map((m) => m.to)).toEqual([0, 0]);
  expect(closed).toBe(0);
  moves.length = 0;
  stage.drag(4, -200);
  stage.release(-300);
  moves[0].done?.(true);
  expect(closed).toBe(1);
});

test('a photo made larger moves with the finger at once, not after waiting for a second tap', async () => {
  const text = await Bun.file(`${import.meta.dir}/../components/chat/media-viewer.tsx`).text();
  const taps = text.slice(text.indexOf('const doubleTap = '), text.indexOf('const gesture = Gesture.Exclusive('));
  // A tap that has moved is no tap: until it gives up, the pan has to wait.
  expect(taps.match(/Gesture\.Tap\(\)\s*\.numberOfTaps\(\d\)\s*\.maxDistance\(TAP_REACH\)/g)?.length).toBe(2);
});
