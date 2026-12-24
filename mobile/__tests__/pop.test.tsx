import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** One button giving its place to another: both stay, only one can be touched or read. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const platform = { OS: 'ios' };
const went: number[] = [];
mock.module('react-native', () => ({ Platform: platform }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: number) => ({ value: v }),
  useAnimatedStyle: () => ({}),
  interpolate: () => 0,
  withTiming: (v: number) => { went.push(v); return v; },
  withSpring: (v: number) => { went.push(v); return v; },
}));
const { Pop } = await import('../components/motion/pop');

const away = { position: 'absolute' as const, right: 0 };
let made: ReturnType<typeof create> | null = null;
const show = (on: boolean): ReactTestInstance => {
  const el = <Pop show={on} away={away}>{React.createElement('Mic')}</Pop>;
  act(() => { if (made) made.update(el); else made = create(el); });
  return made!.root;
};
const box = (root: ReactTestInstance) => root.findAll((n) => (n.type as unknown) === 'Moving')[0];
const has = (root: ReactTestInstance) => root.findAll((n) => (n.type as unknown) === 'Mic').length;
afterEach(() => { act(() => made?.unmount()); made = null; went.length = 0; platform.OS = 'ios'; });

test('showing, it can be touched and read, and nothing moves on the first draw', () => {
  const it = box(show(true));
  expect(it.props.pointerEvents).toBe('auto');
  expect(it.props.accessibilityElementsHidden).toBe(false);
  expect([it.props.style].flat(9)).not.toContain(away);
  expect(went).toEqual([]);
});

test('hiding, it fades where it was told to stand, out of reach, and what is inside is the same element', () => {
  show(true);
  const root = show(false);
  const it = box(root);
  expect(has(root)).toBe(1); // a press in progress on it is not cut
  expect(it.props.pointerEvents).toBe('none');
  expect(it.props.accessibilityElementsHidden).toBe(true);
  expect(it.props.importantForAccessibility).toBe('no-hide-descendants');
  expect([it.props.style].flat(9)).toContain(away);
  expect(went).toEqual([0]);
  show(true);
  expect(went).toEqual([0, 1]);
});

test('on the web what is hidden is gone, so the tab key never lands on it', () => {
  platform.OS = 'web';
  expect(has(show(true))).toBe(1);
  expect(has(show(false))).toBe(0);
});
