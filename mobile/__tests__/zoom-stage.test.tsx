import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** The page that opens in place: how it comes in, how it is dragged, how it leaves. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let os = 'android';
let door: { from: unknown; behind: unknown } | undefined;
let home: unknown = null;
const shut: (string | undefined)[] = [];
type Move = { to: number; done?: (ok: boolean) => void };
const moves: Move[] = [];
const go = (to: number, _: unknown, done?: (ok: boolean) => void) => { moves.push({ to, done }); return to; };
mock.module('react-native', () => ({
  Platform: { get OS() { return os; } },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
  View: 'View',
  useWindowDimensions: () => ({ width: 400, height: 800 }),
}));
mock.module('react-native-gesture-handler', () => ({ GestureDetector: 'Detector' }));
mock.module('expo-image', () => ({ Image: 'Picture' }));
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
  doorOf: () => door,
  findSpot: async () => home,
  closeDoor: (id?: string) => shut.push(id),
}));
const { useZoomStage, ZoomStage } = await import('../components/motion/zoom-stage');

let made: ReturnType<typeof create> | null = null;
let stage: ReturnType<typeof useZoomStage>;
let closed = 0;
function Page() {
  stage = useZoomStage({ door: '1', at: ['s1'], onClosed: () => { closed++; } });
  return <ZoomStage stage={stage}>{React.createElement('Story')}</ZoomStage>;
}
const open = () => act(() => { made = create(<Page />); });
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
afterEach(() => {
  act(() => made?.unmount());
  made = null;
  os = 'android';
  door = undefined;
  home = null;
  closed = 0;
  moves.length = shut.length = 0;
});

test('it grows out of what was touched', () => {
  door = { from: { x: 1, y: 2, w: 3, h: 4, r: 5 }, behind: null };
  open();
  expect(stage.from.value).toEqual({ x: 1, y: 2, w: 3, h: 4, r: 5 });
  expect(moves.map((m) => m.to)).toEqual([1]);
});

test('it closes into where the story on screen is now, and only then is the page gone', async () => {
  open();
  home = { x: 9, y: 9, w: 9, h: 9, r: 9 };
  moves.length = 0;
  stage.close();
  await settle();
  expect(stage.from.value).toEqual(home);
  expect(moves.map((m) => m.to)).toEqual([0]);
  expect(closed).toBe(0);
  moves[0].done?.(true);
  expect(closed).toBe(1);
});

test('asked to close twice, it closes once', async () => {
  open();
  moves.length = 0;
  stage.close();
  stage.close();
  await settle();
  moves.forEach((m) => m.done?.(true));
  expect(closed).toBe(1);
});

test('pulled down far enough it goes; a little, and it comes back', async () => {
  open();
  await settle();
  moves.length = 0;
  stage.drag(10, 60);
  stage.release(0);
  expect(moves.map((m) => m.to)).toEqual([0, 0]); // both ways back to its place
  expect(closed).toBe(0);
  moves.length = 0;
  stage.drag(10, 200);
  stage.release(0);
  expect(moves).toHaveLength(1);
  moves[0].done?.(true);
  expect(closed).toBe(1);
});

test('an iPhone with no picture of the page behind opens and closes the way the system does it', async () => {
  os = 'ios';
  open();
  expect(moves).toHaveLength(0);
  expect(stage.p.value).toBe(1);
  stage.close();
  await settle();
  expect(closed).toBe(1);
});

test('the picture is let go of with the page', () => {
  os = 'ios';
  door = { from: null, behind: { drawn: 1 } };
  open();
  expect(made!.root.findAll((n) => (n.type as unknown) === 'Picture')).toHaveLength(1);
  act(() => made!.unmount());
  made = null;
  expect(shut).toEqual(['1']);
});
