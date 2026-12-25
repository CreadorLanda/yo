import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { PlayMatch } from '../data/api/play';

/** The board of a game for two, and the room it has when the result comes. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

mock.module('react-native', () => ({
  View: 'View', Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, hairlineWidth: 1 },
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => object) => ({ now: f }),
  withSpring: (v: unknown) => v,
}));
mock.module('../components/play/chess-board', () => ({ ChessBoard: 'Board' }));
mock.module('../components/play/checkers-board', () => ({ CheckersBoard: 'Board' }));
mock.module('../components/play/connect4-board', () => ({ Connect4Board: 'Board', rackHeight: (w: number) => (w * 6) / 7 }));
mock.module('../components/play/pieces', () => ({ Cap: 'Cap', SewnButton: 'SewnButton', ChessPiece: 'ChessPiece' }));
mock.module('../components/play/bits', () => ({ TableButton: 'TableButton', useNow: () => 0 }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (f: (c: object) => object) => f({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../data/dialog-store', () => ({ appAlert: () => {} }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
const { DuelTable } = await import('../components/play/duel-table');

let made: ReturnType<typeof create> | null = null;
const draw = (el: React.ReactElement): ReactTestInstance => {
  act(() => { if (made) made.update(el); else made = create(el); });
  return made!.root;
};
afterEach(() => { act(() => made?.unmount()); made = null; });

const match = (over: boolean) => ({ over, turn: 'a', view: { side: 0, players: ['a', 'b'], draw_by: -1, plies: 9, taken: '', legal: [], board: '' } }) as unknown as PlayMatch;
const table = (game: 'chess' | 'checkers' | 'connect4', over: boolean, height: number) => {
  const root = draw(<DuelTable game={game} match={match(over)} people={[]} me="a" width={400} height={height} onMove={async () => true} />);
  const board = root.findAll((n) => (n.type as unknown) === 'Board')[0];
  let at = board.parent!;
  while ((at.type as unknown) !== 'Moving') at = at.parent!;
  const [{ scale }] = ([at.props.style].flat(9).find((x) => x?.now) as { now: () => { transform: { scale: number }[] } }).now().transform;
  return { drawn: (board.props.size ?? board.props.width) as number, scale };
};

test('at the end the board is the one that was played on, made smaller, and is not drawn again', () => {
  for (const game of ['chess', 'checkers', 'connect4'] as const) {
    const played = table(game, false, 420);
    expect(played.scale).toBe(1);
    // The row under it goes before the result has come: that is no reason to grow.
    expect(table(game, true, 420)).toEqual(played);
    const after = table(game, true, 260);
    expect(after.drawn).toBe(played.drawn);
    expect(after.scale).toBeLessThan(0.8);
    // All of it is in the room there is.
    expect((game === 'connect4' ? (after.drawn * 6) / 7 : after.drawn) * after.scale).toBeLessThanOrEqual(260 - (game === 'chess' ? 52 : 0));
    // The next game has a board of its own size.
    expect(table(game, false, 420)).toEqual(played);
    act(() => made?.unmount());
    made = null;
  }
});

test('while it is played, the board is drawn at the size it has: the finger is on real squares', () => {
  expect(table('chess', false, 420).drawn).toBe(320);
  expect(table('chess', false, 300)).toEqual({ drawn: 200, scale: 1 });
});

test('someone who comes when it is over sees the board at the size it has, not one that shrinks', () => {
  for (const game of ['chess', 'checkers', 'connect4'] as const) {
    const right = table(game, true, 260).drawn;
    act(() => made!.unmount());
    made = null;
    // The room is worked out before the result is known to take some of it.
    table(game, true, 420);
    expect(table(game, true, 260)).toEqual({ drawn: right, scale: 1 });
    act(() => made!.unmount());
    made = null;
  }
});
