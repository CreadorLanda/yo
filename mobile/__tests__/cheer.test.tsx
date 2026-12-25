import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

/** The bits thrown in the air when I win. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let still = false;
mock.module('react-native', () => ({ View: 'View', Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default }, StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} } }));
mock.module('react-native-reanimated', () => ({ default: { View: 'Moving' }, Easing: new Proxy({}, { get: () => () => 0 }), useSharedValue: (v: unknown) => ({ value: v }), useAnimatedStyle: () => ({}), withTiming: (v: unknown) => v }));
mock.module('expo-haptics', () => ({ notificationAsync: async () => {}, NotificationFeedbackType: {} }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}) }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => still }));
const { Cheer } = await import('../components/play/cheer');

let made: ReturnType<typeof create> | null = null;
const show = (won: boolean, over: boolean) => {
  act(() => { if (made) made.update(<Cheer won={won} over={over} />); else made = create(<Cheer won={won} over={over} />); });
  return made!.root.findAll((n) => (n.type as unknown) === 'Moving').length;
};
afterEach(() => { act(() => made?.unmount()); made = null; still = false; });

test('a game I win before my eyes is cheered, and the next one is quiet again', () => {
  expect(show(false, false)).toBe(0);
  expect(show(true, true)).toBeGreaterThan(10);
  expect(show(false, false)).toBe(0);
});

test('not one that was over when I came, nor one I lose, nor with less motion', () => {
  expect(show(true, true)).toBe(0);
  show(false, false);
  expect(show(false, true)).toBe(0);
  still = true;
  show(false, false);
  expect(show(true, true)).toBe(0);
});
