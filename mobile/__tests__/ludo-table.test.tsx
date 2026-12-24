import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { LudoView, PlayMove, PlayPerson, PlayTable } from '../data/api/play';
import { ludoSpots } from '../data/play-ludo';

/** The table of Ludo as someone meets it: the die, the pieces that may go, and what is said about it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** What the shared values were set to. */
let put: unknown[] = [];
const shared = (v: unknown) => ({ value: v, get: () => v, set: (to: unknown) => { put.push(to); } });
const plain = { duration: () => plain, delay: () => plain };
const same = (v: unknown) => v;
let still = true;
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
}));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' }, LinearTransition: plain, FadeIn: plain, FadeInDown: plain, FadeOut: plain, ZoomIn: plain,
  Easing: { out: () => 0, in: () => 0, inOut: () => 0, cubic: 0, quad: 0, linear: 0, back: () => 0 },
  useSharedValue: shared, useAnimatedStyle: () => ({}), cancelAnimation: () => {},
  withTiming: same, withSpring: same, withRepeat: same, withSequence: same, withDelay: (_: number, v: unknown) => ({ later: v }),
}));
mock.module('expo-haptics', () => ({ impactAsync: async () => {}, ImpactFeedbackStyle: { Light: 'light' } }));
mock.module('../components/play/drawing', () => ({ Drawing: 'Drawing', useDrawingId: () => 'z' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({ dark: false, text: '#1C1922', line: '#CCCCCC' }), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../components/ui/avatar', () => ({ Avatar: 'Avatar' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => still }));
mock.module('../i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join(' ')}` : k) }));
const { LudoTable } = await import('../components/play/ludo-table');
const { LudoResult } = await import('../components/play/ludo-result');

const people = ['me', 'b', 'c'].map((user_id, seat) => ({ user_id, name: user_id.toUpperCase(), username: user_id, seat })) as PlayPerson[];
const view = (over: Partial<LudoView> = {}): LudoView => ({
  seats: [[0, [-1, 3, 20, 56]], [1, [-1, -1, -1, 4]], [2, [30, 30, 56, 56]]].map(([color, pieces], i) => ({ user_id: people[i].user_id, color: color as number, pieces: pieces as number[], place: 0, gone: false })),
  phase: 'roll', ply: 12, can_roll: false, movable: [], blocks: true, event: { seq: 20, kind: 'start', from: 0, to: 0 }, ...over,
});

let sent: PlayMove[] = [];
let accept = true;
let made: ReturnType<typeof create> | null = null;
const W = 360;
const table = (v: LudoView, turn: string | null, over: boolean, me: string, w = W) => (
  <LudoTable
    view={v} me={me} people={people} turn={turn ?? undefined} over={over} width={w} height={540}
    face={(p, _w, _h, up) => React.createElement('Face', { who: p.user_id, up })}
    onMove={async (m) => { sent.push(m); return accept; }}
  />
);
const show = (v: LudoView, turn: string | null = 'me', over = false, me = 'me') => {
  act(() => {
    if (made) made.update(table(v, turn, over, me));
    else made = create(table(v, turn, over, me));
  });
  return made!.root;
};
beforeEach(() => { sent = []; accept = true; still = true; });
afterEach(() => { act(() => made?.unmount()); made = null; });

const all = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type);
const words = (root: ReactTestInstance) => all(root, 'Text').map((n) => [n.props.children].flat().join(''));
const button = (root: ReactTestInstance, label: string) => all(root, 'Pressable').find((n) => String(n.props.accessibilityLabel).startsWith(label));
const press = async (n: ReactTestInstance, at?: { x: number; y: number }) => { await act(async () => { await n.props.onPress({ nativeEvent: { locationX: at?.x, locationY: at?.y } }); }); };
const pieces = (root: ReactTestInstance) => all(root, 'Pressable').filter((n) => String(n.props.accessibilityLabel).startsWith('play.ludo_piece'));

test('on my turn the die is mine to throw, once', async () => {
  const root = show(view({ can_roll: true }));
  expect(words(root)).toContain('play.your_turn');
  const die = button(root, 'play.ludo_throw')!;
  expect(die.props.disabled).toBe(false);
  let answer!: (ok: boolean) => void;
  await act(async () => {
    made!.update(<LudoTable view={view({ can_roll: true })} me="me" people={people} turn="me" over={false} width={W} height={540} face={() => null} onMove={(m) => { sent.push(m); return new Promise((r) => { answer = r; }); }} />);
  });
  await act(async () => { button(root, 'play.ludo_throw')!.props.onPress(); });
  expect(sent).toEqual([{ type: 'roll', ply: 12 }]);
  expect(button(root, 'play.ludo_throw')!.props.disabled).toBe(true);
  // Refused, it is theirs to throw again.
  await act(async () => { answer(false); });
  expect(button(root, 'play.ludo_throw')!.props.disabled).toBe(false);
});

test('in someone else’s turn there is nothing to touch', () => {
  const root = show(view(), 'b');
  expect(words(root)).toContain('play.turn_of B');
  expect(all(root, 'Pressable').filter((n) => !n.props.disabled)).toHaveLength(0);
});

test('with a choice, the pieces that may go are touched on the board or read out', async () => {
  const chosen = view({ phase: 'move', die: 4, movable: [1, 2], event: { seq: 21, kind: 'roll', by: 'me', die: 4, from: 0, to: 0 } });
  const root = show(chosen);
  expect(words(root)).toContain('play.ludo_choose');
  expect(pieces(root).map((n) => n.props.accessibilityLabel)).toEqual(['play.ludo_piece_a11y 2 53', 'play.ludo_piece_a11y 3 36']);
  await press(pieces(root)[1]);
  expect(sent).toEqual([{ type: 'move', piece: 2, ply: 12 }]);
  // Beside the piece is near enough; far from all of them is not.
  sent = [];
  show({ ...chosen, ply: 13 });
  const cell = (W - 16) / 15;
  const spot = ludoSpots(chosen.seats, 0).find((s) => s.seat === 0 && s.piece === 1)!;
  const board = all(root, 'Pressable').find((n) => n.props.testID === 'ludo-board')!;
  await press(board, { x: 7.5 * cell, y: 7.5 * cell });
  expect(sent).toEqual([]);
  await press(board, { x: spot.x * cell + 14, y: spot.y * cell - 12 });
  expect(sent).toEqual([{ type: 'move', piece: 1, ply: 13 }]);
});

test('what happened is said, mine and theirs', () => {
  const said = (event: Partial<LudoView['event']>, turn = 'b') => words(show(view({ event: { seq: 30, kind: 'roll', from: 0, to: 0, ...event } }), turn)).at(-1);
  expect(said({ by: 'b', die: 3 }, 'c')).toBe('play.ludo_none B 3');
  expect(said({ by: 'me', die: 3 })).toBe('play.ludo_none_you 3');
  expect(said({ by: 'c', die: 6, lost: true })).toBe('play.ludo_lost C');
  expect(said({ by: 'b', die: 2, piece: 0, from: 1, to: 3, sent: [{ by: 'me', piece: 0, from: 5 }], again: true })).toBe('play.ludo_sent_me B');
  expect(said({ by: 'me', die: 2, piece: 0, from: 1, to: 3, sent: [{ by: 'c', piece: 0, from: 5 }], again: true })).toBe('play.ludo_sent_you C');
  expect(said({ by: 'c', die: 2, piece: 0, from: 1, to: 3, sent: [{ by: 'b', piece: 0, from: 5 }], again: true })).toBe('play.ludo_sent C B');
  expect(said({ by: 'c', die: 2, piece: 0, from: 54, to: 56, again: true })).toBe('play.ludo_in C');
  expect(said({ by: 'b', die: 6, piece: 0, from: 8, to: 14, again: true })).toBe('play.ludo_again B');
  expect(said({ kind: 'left', by: 'c' })).toBe('play.ev_left C');
  expect(said({ by: 'b', die: 2, piece: 0, from: 1, to: 3, auto: true }, 'c')).toBe('play.ev_late_play B');
});

test('whoever left has no pieces, and the board is seen from my corner', () => {
  const v = view();
  v.seats[1] = { ...v.seats[1], gone: true, pieces: [-1, -1, -1, -1] };
  const root = show(v, 'c', false, 'c');
  expect(all(root, 'Face')).toHaveLength(3);
  const homes = all(root, 'View').map((n) => String(n.props.accessibilityLabel)).filter((l) => l.startsWith('play.ludo_home'));
  expect(homes).toEqual(['play.ludo_home ME 1 2 1', 'play.ludo_home C 0 2 2']);
});

test('while the die falls, what it says is not given away', async () => {
  still = false;
  const root = show(view({ can_roll: true }));
  show(view({ ply: 13, event: { seq: 21, kind: 'roll', by: 'me', die: 3, from: 0, to: 0 } }), 'b');
  expect(words(root)).not.toContain('play.ludo_none_you 3');
  await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
  expect(words(root)).toContain('play.ludo_none_you 3');
  expect(words(root)).toContain('play.turn_of B');
});

test('the turn passes on, and the next throw is mine, only once the die has landed', async () => {
  still = false;
  const root = show(view(), 'b');
  const up = () => all(root, 'Face').filter((n) => n.props.up).map((n) => n.props.who);
  show(view({ ply: 13, can_roll: true, event: { seq: 21, kind: 'roll', by: 'b', die: 3, from: 0, to: 0 } }), 'me');
  expect(up()).toEqual(['b']);
  expect(button(root, 'play.ludo_throw')!.props.disabled).toBe(true);
  await act(async () => { await new Promise((r) => setTimeout(r, 700)); });
  expect(up()).toEqual(['me']);
  expect(button(root, 'play.ludo_throw')!.props.disabled).toBe(false);
});

test('a piece walks once, not again when the screen turns or changes size', () => {
  still = false;
  show(view(), 'b');
  const moved = view({ ply: 13, event: { seq: 21, kind: 'move', by: 'me', die: 2, piece: 1, from: 3, to: 5 } });
  moved.seats[0] = { ...moved.seats[0], pieces: [-1, 5, 20, 56] };
  const walks = () => put.filter((v) => typeof v === 'object' && v !== null && 'later' in v).length;
  put = [];
  show(moved, 'b');
  expect(walks()).toBeGreaterThan(0);
  put = [];
  act(() => made!.update(table(moved, 'b', false, 'me', 300)));
  expect(put.length).toBeGreaterThan(0);
  expect(walks()).toBe(0);
});

test('the end: everyone in the order they came in, and whoever left last', () => {
  const end = view({ phase: 'over', standings: ['c', 'me', 'b'] });
  end.seats = end.seats.map((s) => ({ ...s, place: s.user_id === 'c' ? 1 : 0, gone: s.user_id === 'b' }));
  const heard = (me: string, reason = 'win') => {
    let r!: ReturnType<typeof create>;
    act(() => { r = create(<LudoResult table={{ game: 'ludo', people, match: { over: true, winner: 'c', reason, view: end } } as unknown as PlayTable} me={me} />); });
    const out = [words(r.root)[0], ...all(r.root, 'View').map((n) => String(n.props.accessibilityLabel)).filter((l) => l.includes(': '))];
    act(() => r.unmount());
    return out;
  };
  expect(heard('c')).toEqual(['play.you_won', 'play.place_n 1: play.you', 'play.place_n 2: ME', 'play.gone: B']);
  expect(heard('me')[0]).toBe('play.out_you play.place_n 2');
  expect(heard('z')[0]).toBe('play.winner_is C');
  expect(show(view({ phase: 'over', standings: ['c', 'me', 'b'] }), null, true) && button(made!.root, 'play.ludo_throw')).toBeUndefined();
});
