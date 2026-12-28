import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { IrritesView, PlayMove, PlayPerson, PlayTable } from '../data/api/play';

/** The table of Não te irrites as someone meets it: two dice, the caps that may go, and each move in its order. */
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
  useWindowDimensions: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
}));
mock.module('react-native-svg', () => ({ default: 'Svg', G: 'G', Path: 'Path' }));
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving', createAnimatedComponent: (c: unknown) => c }, LinearTransition: plain, FadeIn: plain, FadeInDown: plain, FadeOut: plain, ZoomIn: plain,
  Easing: { out: () => 0, in: () => 0, inOut: () => 0, cubic: 0, quad: 0, linear: 0, back: () => 0 },
  useSharedValue: shared, useAnimatedStyle: () => ({}), useAnimatedProps: () => ({}), useDerivedValue: () => ({ value: {} }), cancelAnimation: () => {},
  withTiming: same, withSpring: same, withRepeat: same, withSequence: same, withDelay: (_: number, v: unknown) => ({ later: v }),
}));
mock.module('expo-haptics', () => ({ impactAsync: async () => {}, ImpactFeedbackStyle: { Light: 'light', Heavy: 'heavy' } }));
mock.module('../components/play/drawing', () => ({ Drawing: 'Drawing', useDrawingId: () => 'z' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({ dark: false, text: '#1C1922', line: '#CCCCCC' }), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../components/ui/avatar', () => ({ Avatar: 'Avatar' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => still }));
mock.module('../i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join(' ')}` : k) }));
const { LUDO_FALLS } = await import('../data/play-ludo');
const { capWalks, irritesLasts, played, seatsAt, usedDice } = await import('../data/play-irrites');
const { foresee } = await import('../data/play-ahead');
const { IrritesTable } = await import('../components/play/irrites-table');

const people = ['me', 'b'].map((user_id, seat) => ({ user_id, name: user_id.toUpperCase(), username: user_id, seat })) as PlayPerson[];
const seats = (mine: number[], theirs: number[]) => [mine, theirs].map((pieces, i) => ({ user_id: people[i].user_id, color: i * 2, pieces, place: 0, gone: false }));
const view = (over: Partial<IrritesView> = {}): IrritesView => ({
  seats: seats([6, 20, -1], [38, 9, -1]), phase: 'roll', ply: 12, throw: 2, dice: [], left: [], bonus: 0, can_roll: false, moves: [], event: { seq: 20, kind: 'start' }, ...over,
});
const kill = { piece: 0, n: 6, from: 6, to: 12, sent: [{ by: 'b', piece: 0, from: 38 }] };
const choice = view({
  phase: 'move', dice: [6, 2], left: [6, 2], event: { seq: 21, kind: 'roll', by: 'me', dice: [6, 2] },
  moves: [kill, { piece: 1, n: 6, from: 20, to: 26 }, { piece: 2, n: 6, from: -1, to: 0 }, { piece: 0, n: 2, from: 6, to: 8 }, { piece: 1, n: 2, from: 20, to: 22 }],
});

let sent: PlayMove[] = [];
let made: ReturnType<typeof create> | null = null;
const show = (v: IrritesView, turn: string | undefined = 'me', me = 'me', over = false) => {
  const table = (
    <IrritesTable view={v} me={me} people={people} turn={turn} over={over} width={360} height={540} face={(p, _w, _h, up, place) => React.createElement('Face', { who: p.user_id, up, place })} onMove={async (m) => { sent.push(m); return true; }} />
  );
  act(() => { if (made) made.update(table); else made = create(table); });
  return made!.root;
};
beforeEach(() => { sent = []; still = true; put = []; });
afterEach(() => { act(() => made?.unmount()); made = null; });
const all = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type);
const words = (root: ReactTestInstance) => all(root, 'Text').map((n) => [n.props.children].flat().join(''));
const buttons = (root: ReactTestInstance, label: string) => all(root, 'Pressable').filter((n) => String(n.props.accessibilityLabel).startsWith(label));
const press = async (n: ReactTestInstance) => { await act(async () => { await n.props.onPress({ nativeEvent: {} }); }); };
const wait = (ms: number) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });

test('on my turn both dice are there to throw, and one after a single six', async () => {
  const root = show(view({ can_roll: true }));
  expect(buttons(root, 'play.irrites_throw')).toHaveLength(2);
  expect(words(root)).toContain('play.irrites_throw_hint');
  await press(buttons(root, 'play.irrites_throw')[1]);
  expect(sent).toEqual([{ type: 'roll', ply: 12 }]);
  show(view({ can_roll: true, ply: 13, throw: 1 }));
  expect(buttons(root, 'play.irrites_throw')).toHaveLength(1);
  expect(words(root)).toContain('play.irrites_throw_hint_one');
});

test('the die is chosen, and then the cap that goes that far', async () => {
  const root = show(choice);
  expect(words(root)).toContain('play.irrites_choose_die');
  // The first one is chosen already. Whom a cap would take is said.
  expect(buttons(root, 'play.irrites_piece').map((n) => n.props.accessibilityLabel)).toEqual(['play.irrites_piece_kills 1 B', 'play.irrites_piece 2 36', 'play.irrites_piece_home 3']);
  expect(root.findAll((n) => n.props.testID === 'irrites-kills' && (n.type as unknown) === 'View')).toHaveLength(1);
  await press(buttons(root, 'play.irrites_die 2')[0]);
  expect(buttons(root, 'play.irrites_piece')).toHaveLength(2);
  await press(buttons(root, 'play.irrites_piece')[1]);
  expect(sent).toEqual([{ type: 'move', piece: 1, n: 2, ply: 12 }]);
});

test('a bonus is said, and the dice are not there to choose from', () => {
  const root = show({ ...choice, bonus: 20, moves: [{ piece: 0, n: 20, from: 6, to: 26 }, { piece: 1, n: 20, from: 20, to: 40 }] });
  expect(words(root)).toContain('play.irrites_choose_bonus 20');
  expect(buttons(root, 'play.irrites_die')).toHaveLength(0);
});

test('in somebody else’s turn there is nothing to touch', () => {
  const root = show(view(), 'b');
  expect(words(root)).toContain('play.turn_of B');
  expect(all(root, 'Pressable').filter((n) => !n.props.disabled)).toHaveLength(0);
});

test('the dice fall, and only then the caps go, one move after the other', async () => {
  still = false;
  const root = show(view({ can_roll: true }));
  const step = { piece: 1, n: 1, from: 20, to: 21 };
  show(view({ ply: 13, can_roll: true, throw: 1, dice: [6, 1], seats: seats([12, 21, -1], [-1, 9, -1]), event: { seq: 21, kind: 'roll', by: 'me', dice: [6, 1], steps: [kill, step], again: 1 } }));
  // Nothing is given away while they are in the air.
  expect(words(root).join()).not.toContain('sent');
  expect(buttons(root, 'play.irrites_throw').every((n) => n.props.disabled)).toBe(true);
  await wait(LUDO_FALLS + 60);
  expect(words(root)).toContain('play.irrites_sent_you B 20');
  // One wait for each move: what a timer changes is drawn once the wait is over.
  for (const s of [kill, step]) await wait(irritesLasts({ seq: 1, kind: 'move', steps: [s] }) + 60);
  expect(words(root).join()).toContain('play.irrites_again_one_you');
  expect(buttons(root, 'play.irrites_throw').filter((n) => !n.props.disabled)).toHaveLength(1);
}, 8000);

test('the board of any moment comes from the one at the end', () => {
  const start = seats([-1, -1, -1], [38, 9, -1]);
  const steps = [{ piece: 0, n: 6, from: -1, to: 0, also: 1 }, { piece: 0, n: 12, from: 0, to: 12, sent: kill.sent }];
  const middle = played(start, 0, steps[0]);
  const end = played(middle, 0, steps[1]);
  expect(end.map((s) => s.pieces)).toEqual([[12, 0, -1], [-1, 9, -1]]);
  const e = { seq: 1, kind: 'roll' as const, by: 'me', steps };
  expect([0, 1, 2].map((k) => seatsAt(end, e, k))).toEqual([start, middle, end]);
  expect(usedDice([3, 3], [3])).toEqual([false, true]);
  expect(usedDice([6, 2], [2])).toEqual([true, false]);
  // Twenty squares do not take four times as long as five.
  expect(capWalks({ piece: 0, n: 20, from: 0, to: 20, bonus: true })).toBeLessThan(1600);
});

test('a cap goes when it is touched, and the answer goes on from there', () => {
  const table = { id: 'x', game: 'irrites', match: { view: choice, turn: 'me', over: false } } as unknown as PlayTable;
  const next = foresee(table, 'me', { type: 'move', piece: 0, n: 6 }, 0)!.match!.view as IrritesView;
  expect(next).toMatchObject({ ply: 13, left: [2], moves: [], event: { seq: 22, kind: 'move', by: 'me', steps: [kill] } });
  expect(next.seats.map((s) => s.pieces)).toEqual([[12, 20, -1], [-1, 9, -1]]);
  expect(foresee(table, 'me', { type: 'move', piece: 2, n: 2 }, 0)).toBeNull();
});
