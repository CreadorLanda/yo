import { beforeEach, expect, mock, test } from 'bun:test';

/** One clock for both players of a clip: the plain one, and ours, which draws a filter on it. */
type Run = { to: number; duration: number };
let runs: Run[] = [];
let stops = 0;
mock.module('react', () => ({ useCallback: (f: unknown) => f, useEffect: () => {} }));
mock.module('react-native-reanimated', () => ({
  useSharedValue: (value: number) => ({ value }),
  withTiming: (to: number, { duration }: { duration: number }) => (runs.push({ to, duration }), to),
  cancelAnimation: () => void stops++,
  Easing: {},
  ReduceMotion: {},
}));
const { useClipClock: clipClock } = await import('../hooks/use-clip-clock');

const clock = { value: 0 };
const tell = clipClock(clock as never);
beforeEach(() => {
  runs = [];
  stops = clock.value = 0;
});

test('it runs to the end of the clip in the time that is left', () => {
  tell({ at: 100, end: 9000, playing: true });
  expect(runs).toEqual([{ to: 9000, duration: 8900 }]);
});

test('a clip that started over takes it along, and a small difference does not jump', () => {
  clock.value = 9000;
  tell({ at: 40, end: 9000, playing: false });
  expect(clock.value).toBe(40);
  tell({ at: 120, end: 9000, playing: false });
  expect(clock.value).toBe(40);
});

test('it stands still while the clip does, and while its length is not known', () => {
  tell({ at: 500, end: 9000, playing: false });
  expect([runs.length, stops]).toEqual([0, 1]);
  tell({ at: 500, end: Number.NaN, playing: true });
  expect(runs).toHaveLength(0);
});
