import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** How a message comes into the thread: one layout, and then everything only slides. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Spring = { to: number; done?: (ok: boolean) => void };
const springs: Spring[] = [];
mock.module('react-native', () => ({ StyleSheet: { create: (s: unknown) => s } }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => unknown) => f(),
  interpolate: () => 0,
  runOnUI: (f: (...a: unknown[]) => void) => f,
  runOnJS: (f: (...a: unknown[]) => void) => f,
  withSpring: (to: number, _: unknown, done?: (ok: boolean) => void) => { springs.push({ to, done }); return to; },
}));
const { SendEntrance } = await import('../components/chat/send-entrance');

const starts: number[] = [];
const shift = { set value(v: number) { starts.push(v); this.now = v; }, get value() { return this.now; }, now: 0 };
let made: ReturnType<typeof create> | null = null;
const now = Date.now();
const row = (id: string, mine: boolean, sentAt?: string, openedAt = now - 60_000): ReactTestInstance => {
  act(() => {
    made = create(
      <SendEntrance id={id} mine={mine} sentAt={sentAt} openedAt={openedAt} shift={shift as never}>
        {React.createElement('Bubble')}
      </SendEntrance>,
    );
  });
  return made!.root;
};
const moving = (root: ReactTestInstance) => root.findAll((n) => (n.type as unknown) === 'Moving');
const flat = (n: ReactTestInstance): Record<string, unknown> => Object.assign({}, ...[n.props.style].flat(9).filter(Boolean));
const measure = (n: ReactTestInstance, height: number) => act(() => { n.props.onLayout({ nativeEvent: { layout: { height } } }); });
afterEach(() => { act(() => made?.unmount()); made = null; springs.length = 0; starts.length = 0; shift.now = 0; });

test('a message that was already there is drawn as it is', () => {
  expect(moving(row('42', true))).toHaveLength(0);
  expect(moving(row('43', false, new Date(now - 90_000).toISOString()))).toHaveLength(0);
});

test('one just sent is measured out of the way of its row, at its own height', () => {
  // Inside a row held to no height it measured zero, and stayed out of sight
  // until the animation was over.
  const [outer, inner] = moving(row(`tmp_${now}`, true));
  expect(flat(inner)).toMatchObject({ position: 'absolute', bottom: 0 });
  expect(flat(outer).maxHeight).toBeUndefined();
});

test('the thread starts from where it was and slides to where it goes', () => {
  const [, inner] = moving(row(`tmp_${now + 1}`, true));
  measure(inner, 48);
  expect(starts).toEqual([48, 0]); // put back by the height of the new row, then let go
  expect(springs.map((s) => s.to)).toEqual([0, 1]);
});

test('two in a row add up instead of starting over', () => {
  shift.now = 20; // the first is still on its way
  const [, inner] = moving(row(`tmp_${now + 2}`, true));
  measure(inner, 40);
  expect(starts[0]).toBe(60);
});

test('once it has landed it is a row like any other', () => {
  const root = row(`tmp_${now + 3}`, true);
  measure(moving(root)[1], 48);
  act(() => { springs[1].done?.(true); });
  expect(flat(moving(root)[1]).position).toBeUndefined();
});

test('one that has just arrived comes in the same way', () => {
  expect(moving(row('77', false, new Date(now - 300).toISOString()))).toHaveLength(2);
});
