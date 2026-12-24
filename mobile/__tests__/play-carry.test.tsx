import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { CheckersView, ChessView, Connect4View, PlayMove } from '../data/api/play';

/** Pieces that go with the finger, and the ones that go by themselves. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Pan = Record<string, (...a: never[]) => void>;
let pan: Pan;
const recorder = () => {
  const calls: Pan = {};
  const g: Record<string, unknown> = {};
  for (const k of ['manualActivation', 'maxPointers', 'enabled', 'onTouchesDown', 'onTouchesMove', 'onStart', 'onUpdate', 'onEnd', 'onFinalize'])
    g[k] = (f: unknown) => { if (typeof f === 'function') calls[k] = f as Pan[string]; return g; };
  pan = calls;
  return g;
};
const ran: string[] = [];
const go = (kind: string) => (v: unknown) => { ran.push(`${kind}:${v}`); return v; };
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', PixelRatio: { get: () => 1 },
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
}));
mock.module('react-native-gesture-handler', () => ({ Gesture: { Pan: recorder }, GestureDetector: ({ children }: { children: React.ReactNode }) => children }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' },
  Easing: new Proxy({}, { get: () => () => 0 }),
  useSharedValue: (v: unknown) => React.useRef({ value: v }).current,
  useAnimatedStyle: (f: () => object) => f(),
  runOnUI: (f: (...a: unknown[]) => void) => f, runOnJS: (f: (...a: unknown[]) => void) => f,
  withSpring: go('spring'), withTiming: go('time'), withDelay: (_: number, v: unknown) => v,
  withSequence: (...v: unknown[]) => v.at(-1), withRepeat: (v: unknown) => { ran.push('forever'); return v; }, cancelAnimation() {},
}));
mock.module('react-native-svg', () => ({ default: 'Svg', Circle: 'Circle', Defs: 'Defs', Mask: 'Mask', Rect: 'Rect' }));
mock.module('expo-haptics', () => ({ selectionAsync: async () => {}, impactAsync: async () => {}, ImpactFeedbackStyle: {} }));
mock.module('../components/play/pieces', () => ({ Cap: 'Cap', SewnButton: 'SewnButton', ChessPiece: 'ChessPiece' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
const { ChessBoard } = await import('../components/play/chess-board');
const { CheckersBoard } = await import('../components/play/checkers-board');
const { Connect4Board } = await import('../components/play/connect4-board');

const sq = (name: string) => 'abcdefgh'.indexOf(name[0]) + (8 - Number(name[1])) * 8;
const put = (pieces: Record<string, string>) => {
  const b = Array<string>(64).fill('.');
  for (const [name, p] of Object.entries(pieces)) b[sq(name)] = p;
  return b.join('');
};
/** The middle of a square, on a board of 80 with white at the bottom. */
const mid = (name: string) => ({ x: (sq(name) % 8) * 10 + 5, y: Math.floor(sq(name) / 8) * 10 + 5 });
const moves: PlayMove[] = [];
let made: ReturnType<typeof create> | null = null;
const draw = (el: React.ReactElement): ReactTestInstance => {
  act(() => { if (made) made.update(el); else made = create(el); });
  return made!.root;
};
beforeEach(() => { moves.length = ran.length = 0; });
afterEach(() => { act(() => made?.unmount()); made = null; });

let state = '';
const touch = { activate: () => { state = 'on'; }, fail: () => { state = 'off'; } };
function carry(from: { x: number; y: number }, to: { x: number; y: number }) {
  state = '';
  const e = (p: { x: number; y: number }) => ({ ...p, allTouches: [p] });
  act(() => {
    pan.onTouchesDown(e(from) as never, touch as never);
    if (state === 'off') return;
    pan.onTouchesMove(e({ x: from.x + 6, y: from.y }) as never, touch as never);
    pan.onStart?.(e({ x: from.x + 6, y: from.y }) as never);
    pan.onUpdate(e(to) as never);
    pan.onEnd(e(to) as never, true as never);
    pan.onFinalize?.(e(to) as never, true as never);
  });
}
const placed = (root: ReactTestInstance, type: string) =>
  root.findAll((n) => (n.type as unknown) === type).map((n) => {
    let at: ReactTestInstance | null = n;
    while (at && (at.type as unknown) !== 'Moving') at = at.parent;
    const s = Object.assign({}, ...[at!.props.style].flat(9).filter(Boolean)) as { transform: Record<string, number>[] };
    return Object.assign({}, ...s.transform) as { translateX: number; translateY: number };
  });

const chess = (pieces: Record<string, string>, legal: Record<string, string[]>, more: Partial<ChessView> = {}) =>
  ({ board: put(pieces), side: 0, plies: 4, last: [], check: false, legal: Object.fromEntries(Object.entries(legal).map(([f, to]) => [sq(f), to.map(sq)])), ...more }) as unknown as ChessView;
const board = (view: ChessView) => <ChessBoard view={view} size={80} onMove={(m) => moves.push(m)} />;

test('carried to a square it may go to, that is the move; anywhere else it goes home', () => {
  const view = chess({ e2: 'P' }, { e2: ['e3', 'e4'] });
  draw(board(view));
  carry(mid('e2'), mid('e4'));
  expect(moves).toEqual([{ type: 'move', from: sq('e2'), to: sq('e4') }]);
  carry(mid('e2'), mid('a8'));
  carry(mid('e2'), { x: -40, y: 300 });
  expect(moves).toHaveLength(1);
});

test('only what can be moved is picked up', () => {
  draw(board(chess({ e2: 'P', d7: 'p' }, { e2: ['e3'] })));
  carry(mid('d7'), mid('d6'));
  expect([state, moves.length]).toEqual(['off', 0]);
  carry(mid('a4'), mid('a5'));
  expect([state, moves.length]).toEqual(['off', 0]);
});

test('black has its side near: the square is the one under the finger', () => {
  draw(board(chess({ e7: 'p' }, { e7: ['e5'] }, { side: 1 })));
  const turned = (name: string) => { const p = mid(name); return { x: 80 - p.x, y: 80 - p.y }; };
  carry(turned('e7'), turned('e5'));
  expect(moves).toEqual([{ type: 'move', from: sq('e7'), to: sq('e5') }]);
});

test('a pawn carried to the end asks what it becomes first', () => {
  const root = draw(board(chess({ a7: 'P' }, { a7: ['a8'] })));
  carry(mid('a7'), mid('a8'));
  expect(moves).toEqual([]);
  const queen = root.findAll((n) => n.props.accessibilityLabel === 'play.piece_q' && (n.type as unknown) === 'Pressable')[0];
  act(() => queen.props.onPress());
  expect(moves).toEqual([{ type: 'move', from: sq('a7'), to: sq('a8'), promo: 'q' }]);
});

test('a tap picks up on the way down and puts back on a second one', () => {
  const root = draw(board(chess({ e2: 'P' }, { e2: ['e3'] })));
  const square = (name: string) => root.findAll((n) => (n.type as unknown) === 'Pressable' && String(n.props.accessibilityLabel).startsWith(name))[0];
  const tap = (name: string) => { act(() => square(name).props.onPressIn?.()); act(() => square(name).props.onPress()); };
  act(() => square('e2').props.onPressIn());
  expect(square('e2').props['aria-selected']).toBe(true);
  act(() => square('e2').props.onPress());
  expect(square('e2').props['aria-selected']).toBe(true);
  tap('e2');
  expect(square('e2').props['aria-selected']).toBe(false);
  tap('e2');
  tap('e3');
  expect(moves).toEqual([{ type: 'move', from: sq('e2'), to: sq('e3') }]);
});

test('the board is made another size and what is on it is in its square in that same drawing', () => {
  const view = chess({ e4: 'P', h1: 'R' }, {});
  const at = (size: number) => placed(draw(<ChessBoard view={view} size={size} onMove={() => {}} />), 'ChessPiece').map((p) => [p.translateX, p.translateY]);
  expect(at(80)).toEqual([[40, 40], [70, 70]]);
  expect(at(40)).toEqual([[20, 20], [35, 35]]);
});

test('what moved goes from where it was, and what it took is seen to go', () => {
  const root = draw(board(chess({ e4: 'P', d5: 'p' }, {})));
  expect(placed(root, 'ChessPiece')).toHaveLength(2);
  ran.length = 0;
  draw(board(chess({ d5: 'P' }, {}, { last: [sq('e4'), sq('d5')], plies: 5 })));
  expect(ran).toContain('spring:3'); // across, to the fourth file
  expect(root.findAll((n) => (n.type as unknown) === 'ChessPiece').map((n) => n.props.piece).sort()).toEqual(['P', 'p']);
  // and is gone with the next move
  draw(board(chess({ d6: 'P' }, {}, { last: [sq('d5'), sq('d6')], plies: 6 })));
  expect(root.findAll((n) => (n.type as unknown) === 'ChessPiece').map((n) => n.props.piece)).toEqual(['P']);
});

const damas = (pieces: Record<string, string>, legal: { path: string[]; taken?: string[] }[], more: object = {}) =>
  ({ board: put(pieces), side: 0, plies: 4, last_path: [], last_taken: [], legal: legal.map((m) => ({ path: m.path.map(sq), taken: m.taken?.map(sq) })), ...more }) as unknown as CheckersView;
const caps = (view: CheckersView) => <CheckersBoard view={view} size={80} onMove={(m) => moves.push(m)} />;

test('a cap carried to where a line ends goes the whole line', () => {
  draw(caps(damas({ c3: 'w', d4: 'b', f6: 'b' }, [{ path: ['c3', 'e5', 'g7'], taken: ['d4', 'f6'] }])));
  carry(mid('c3'), mid('g7'));
  expect(moves).toEqual([{ type: 'move', path: ['c3', 'e5', 'g7'].map(sq) }]);
});

test('one that is moved by the other goes over each it takes, square by square', () => {
  draw(caps(damas({ c3: 'w', d4: 'b', f6: 'b' }, [])));
  ran.length = 0;
  draw(caps(damas({ g7: 'w' }, [], { last_path: ['c3', 'e5', 'g7'].map(sq), last_taken: ['d4', 'f6'].map(sq), plies: 5 })));
  // across: e, then g
  expect(ran.filter((r) => r === 'time:4' || r === 'time:6')).toEqual(['time:4', 'time:6']);
});

const rack = (more: object = {}) => ({ board: '.'.repeat(42), side: 0, legal: [0, 1, 2, 4], last: -1, plies: 0, ...more }) as unknown as Connect4View;
test('the finger goes along the rack, and lets go over a column that is open', () => {
  draw(<Connect4Board view={rack()} width={70} onMove={(m) => moves.push(m)} />);
  carry({ x: 8, y: 30 }, { x: 24, y: 40 });
  expect(moves).toEqual([{ type: 'drop', col: 2 }]);
  carry({ x: 8, y: 30 }, { x: 36, y: 40 }); // full
  carry({ x: 8, y: 30 }, { x: 24, y: 400 }); // taken off the rack: thought better of it
  expect(moves).toHaveLength(1);
});

const touches = (...p: { x: number; y: number }[]) => ({ ...p[0], allTouches: p });
const up = (name: string) => act(() => {
  pan.onTouchesDown(touches(mid('e2')) as never, touch as never);
  pan.onStart(touches(mid('e2')) as never);
  pan.onUpdate(touches(mid(name)) as never);
});
const at = (root: ReactTestInstance) => { const p = placed(root, 'ChessPiece')[0]; return [p.translateX, p.translateY]; };

test('a game that ends while a piece is in the air sets it down where it was', () => {
  const view = chess({ e2: 'P' }, { e2: ['e3', 'e4'] });
  const root = draw(board(view));
  up('a6');
  draw(board({ ...view, legal: {} }));
  act(() => pan.onEnd(touches(mid('a6')) as never, true as never));
  draw(board({ ...view, legal: {} }));
  expect(at(root)).toEqual([40, 60]);
});

test('a second finger on the board does not leave it hanging', () => {
  const view = chess({ e2: 'P' }, { e2: ['e3', 'e4'] });
  const root = draw(board(view));
  up('a6');
  act(() => {
    pan.onTouchesDown(touches(mid('a6'), mid('h8')) as never, touch as never);
    pan.onEnd(touches(mid('a6')) as never, false as never);
  });
  draw(board({ ...view }));
  expect([at(root), moves.length]).toEqual([[40, 60], 0]);
});

test('the square of a king in danger breathes while the game goes on, and is still when it is over', () => {
  const view = chess({ e1: 'K' }, {}, { check: true });
  draw(board(view));
  expect(ran).toContain('forever');
  act(() => made?.unmount());
  made = null;
  ran.length = 0;
  draw(<ChessBoard view={view} size={80} over onMove={(m) => moves.push(m)} />);
  expect(ran).not.toContain('forever');
});
