import { expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { CheckersView, Connect4View } from '../data/api/play';

/** The boards as they are laid out: what lies over what, and what is left out of the light. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', PixelRatio: { get: () => 3 },
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
}));
mock.module('react-native-gesture-handler', () => {
  const pan: unknown = new Proxy({}, { get: () => () => pan });
  return { Gesture: { Pan: () => pan }, GestureDetector: ({ children }: { children: React.ReactNode }) => children };
});
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' }, Easing: new Proxy({}, { get: () => () => 0 }),
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current, useAnimatedStyle: () => ({}),
  runOnUI: (f: unknown) => f, runOnJS: (f: unknown) => f,
  withTiming: (v: unknown) => v, withSpring: (v: unknown) => v, withDelay: (_: number, v: unknown) => v, withSequence: (...v: unknown[]) => v.at(-1), withRepeat: (v: unknown) => v,
}));
mock.module('expo-haptics', () => ({ selectionAsync: async () => {}, impactAsync: async () => {}, ImpactFeedbackStyle: {} }));
mock.module('react-native-svg', () => ({ default: 'Svg', Circle: 'Circle', Defs: 'Defs', Mask: 'Mask', Rect: 'Rect' }));
mock.module('../components/play/pieces', () => ({ Cap: 'Cap', SewnButton: 'SewnButton', ChessPiece: 'ChessPiece' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
const { CheckersBoard } = await import('../components/play/checkers-board');
const { Connect4Board } = await import('../components/play/connect4-board');

function draw(el: React.ReactElement): ReactTestInstance {
  let made!: ReturnType<typeof create>;
  act(() => void (made = create(el)));
  return made.root;
}
const styleOf = (n: ReactTestInstance) => Object.assign({}, ...[n.props.style].flat(9).filter(Boolean)) as Record<string, number | string | undefined>;

test('what must capture is marked over its cap, not under it', () => {
  const board = '.'.repeat(64).split('');
  board[42] = 'w';
  board[33] = 'b';
  board[62] = 'w';
  const view = { board: board.join(''), side: 0, plies: 4, last_path: [], legal: [{ path: [42, 24], taken: [33] }] } as unknown as CheckersView;
  const root = draw(<CheckersBoard view={view} size={320} onMove={() => {}} />);
  // The mark of where it would land is one more thing that moves.
  const pieces = root.findAll((n) => (n.type as unknown) === 'Moving').filter((p) => p.children.length > 0);
  expect(pieces).toHaveLength(3);
  const marked = pieces.filter((p) => p.children.length > 1);
  expect(marked).toHaveLength(1);
  // A cap nearly fills its square: anything under it is hidden.
  expect((marked[0].children[0] as ReactTestInstance).type as unknown).toBe('Cap');
});

test('the four that win stay lit, and the rest go back', () => {
  const board = '.'.repeat(42).split('');
  for (const i of [35, 36, 37, 38]) board[i] = '1';
  for (const i of [28, 29, 30]) board[i] = '0';
  const at = (line: number[] | null) => {
    const view = { board: board.join(''), side: 0, legal: [], last: 38, line } as unknown as Connect4View;
    const root = draw(<Connect4Board view={view} width={320} onMove={() => {}} />);
    return root.findAll((n) => (n.type as unknown) === 'SewnButton').map((b) => ({ side: b.props.side, light: styleOf(b.parent!).opacity ?? 1 }));
  };
  expect(at(null).every((b) => b.light === 1)).toBe(true);
  const over = at([35, 36, 37, 38]);
  expect(over.filter((b) => b.side === 1).map((b) => b.light)).toEqual([1, 1, 1, 1]);
  for (const b of over.filter((x) => x.side === 0)) expect(Number(b.light)).toBeLessThan(0.5);
});
