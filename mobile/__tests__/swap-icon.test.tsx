import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

/** The button that opens the panel turns into the way back to the keyboard. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
mock.module('react-native', () => ({ View: 'View', StyleSheet: { create: (s: unknown) => s, absoluteFillObject: {} } }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => object) => ({ now: f }),
  withSpring: (v: unknown) => v,
}));
mock.module('react-native-svg', () => ({ default: 'Svg', Path: 'Path', Rect: 'Rect' }));
const { SwapIcon } = await import('../components/chat/swap-icon');

let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; });
const seen = (root: ReactTestInstance) =>
  root.findAll((n) => (n.type as unknown) === 'Moving').map((n) => Object.assign({}, ...[n.props.style].flat().map((s: { now?: () => object }) => s.now?.() ?? s)).opacity);

test('one is there and the other is not, and each takes the place of the other', () => {
  const draw = (on: boolean) => <SwapIcon on={on} off={React.createElement('Plus')} active={React.createElement('Keys')} />;
  act(() => { made = create(draw(false)); });
  expect(seen(made!.root)).toEqual([1, 0]);
  act(() => made!.update(draw(true)));
  expect(seen(made!.root)).toEqual([0, 1]);
});
