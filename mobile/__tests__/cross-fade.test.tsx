import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** One picture giving way to the next of the same person. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({ StyleSheet: { create: (s: unknown) => s, absoluteFill: {} }, View: 'View' }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: () => ({}),
  withTiming: (to: number) => to,
}));
const { CrossFade } = await import('../components/ui/cross-fade');
let made: ReturnType<typeof create> | null = null;
const born: string[] = [];
function Pic({ name }: { name: string }) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  React.useEffect(() => { born.push(name); }, []);
  return React.createElement('Pic', { name });
}
const show = (id: string, state = '') => {
  const el = <CrossFade id={id} draw={(one: string) => <Pic name={one + state} />} />;
  act(() => { if (made) made.update(el); else made = create(el); });
};
const pics = (): string[] => made!.root.findAll((n: ReactTestInstance) => (n.type as unknown) === 'Pic').map((n) => n.props.name);
afterEach(() => { act(() => made?.unmount()); made = null; born.length = 0; });

test('the last one stays under the next until that one is there', async () => {
  show('a');
  expect(pics()).toEqual(['a']);
  show('b');
  expect(pics()).toEqual(['a', 'b']); // the new one on top
  await act(async () => { await new Promise((r) => setTimeout(r, 260)); });
  expect(pics()).toEqual(['b']);
});

test('the same one drawn again does not fade', () => {
  show('a', ' held');
  show('a', ' playing');
  expect(pics()).toEqual(['a playing']);
});

test('three in a hurry leave two, not a pile', () => {
  show('a');
  show('b');
  show('c');
  expect(pics()).toEqual(['b', 'c']);
});

test('the one under is the same it was, not another drawn from scratch', async () => {
  show('a');
  show('b');
  await act(async () => { await new Promise((r) => setTimeout(r, 260)); });
  expect(born).toEqual(['a', 'b']);
});
