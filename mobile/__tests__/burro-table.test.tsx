import { afterEach, beforeEach, expect, mock, setSystemTime, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { BurroView, FrenchCard, PlayMove, PlayPerson, PlayTable } from '../data/api/play';

/** The table of Burro as someone meets it: what may be touched, what it sends, and what it shows of a trick that is over. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const shared = (v: unknown) => ({ value: v, get: () => v, set: () => {} });
const plain = { duration: () => plain, delay: () => plain };
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  AccessibilityInfo: { announceForAccessibility: () => {} },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
}));
mock.module('expo-haptics', () => ({ selectionAsync: async () => {}, impactAsync: async () => {}, ImpactFeedbackStyle: {} }));
mock.module('react-native-gesture-handler', () => {
  const pan: unknown = new Proxy({}, { get: () => () => pan });
  return { Gesture: { Pan: () => pan }, GestureDetector: ({ children }: { children: React.ReactNode }) => children };
});
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' }, LinearTransition: plain, FadeIn: plain, FadeInDown: plain, FadeOut: plain, ZoomIn: plain,
  Easing: { out: () => 0, in: () => 0, inOut: () => 0, cubic: 0, quad: 0 },
  useSharedValue: shared, useAnimatedStyle: () => ({}), withTiming: (v: unknown) => v, withDelay: (_: number, v: unknown) => v, withSpring: (v: unknown) => v, runOnJS: (f: unknown) => f, runOnUI: (f: unknown) => f,
}));
mock.module('../components/play/french-card', () => ({ FrenchCardView: 'Card', CardBack: 'Back', SuitMark: 'Suit', Donkey: 'Donkey' }));
mock.module('../components/play/bits', () => ({ TableButton: 'Button' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../components/ui/avatar', () => ({ Avatar: 'Avatar' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => false }));
mock.module('../i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join(' ')}` : k) }));
mock.module('../data/api/play', () => ({}));
const { BurroTable } = await import('../components/play/burro-table');
const { BurroResult } = await import('../components/play/burro-result');
const { rememberPeople } = await import('../data/play-people');

const card = (suit: FrenchCard['suit'], rank: number): FrenchCard => ({ id: 'hdsc'.indexOf(suit) * 13 + rank - 2, suit, rank });
const people = ['me', 'b', 'c', 'd'].map((user_id, seat) => ({ user_id, name: user_id.toUpperCase(), username: user_id, seat })) as PlayPerson[];
const [H4, H10, S9] = [card('h', 4), card('h', 10), card('s', 9)];
const view = (over: Partial<BurroView> = {}): BurroView => ({
  seats: people.map((p) => ({ user_id: p.user_id, cards: 3, place: 0, gone: false })),
  hand: [H4, H10, S9], phase: 'lead', ply: 7, suit: '', trick: [], stock: 20, discard: 8, playable: [], can_draw: false, can_give: false,
  event: { seq: 9, kind: 'play', by: 'd' }, ...over,
});

let sent: PlayMove[] = [];
let accept = true;
let made: ReturnType<typeof create> | null = null;
const table = (v: BurroView, turn = 'me', over = false) => (
  <BurroTable
    view={v} me="me" people={people} turn={turn} over={over} width={390} height={640}
    face={(p, w, h) => React.createElement('Face', { id: p.user_id, w, h })}
    onMove={async (m) => { sent.push(m); return accept; }}
  />
);
const show = (v: BurroView, turn?: string, over?: boolean): ReactTestInstance => {
  act(() => {
    if (made) made.update(table(v, turn, over));
    else made = create(table(v, turn, over));
  });
  return made!.root;
};
const all = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type);
const label = (n: ReactTestInstance) => String(n.props.accessibilityLabel ?? n.props.label ?? '');
/** What may be touched now. */
const live = (root: ReactTestInstance) =>
  root.findAll((n) => ['Pressable', 'Button'].includes(n.type as unknown as string) && !n.props.disabled && !!n.props.onPress).map(label);
const press = async (root: ReactTestInstance, what: string) => {
  const it = root.findAll((n) => ['Pressable', 'Button'].includes(n.type as unknown as string) && !n.props.disabled && label(n).includes(what))[0];
  if (!it) throw new Error(`nothing to press for ${what} among ${live(root).join(' | ')}`);
  await act(async () => { await it.props.onPress(); });
};
const words = (root: ReactTestInstance) => all(root, 'Text').map((n) => [n.props.children].flat().join('')).join(' / ');
/** The cards in the middle, by id. */
const middle = (root: ReactTestInstance) => root.findAll((n) => n.props.testID === 'trick-card').map((n) => n.findAll((x) => (x.type as unknown) === 'Card')[0].props.card.id);
const wait = async (ms: number) => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };

beforeEach(() => { sent = []; accept = true; });
afterEach(() => { act(() => made?.unmount()); made = null; setSystemTime(); });

test('only the cards that follow can be played, and the move names its turn', async () => {
  const root = show(view({ phase: 'follow', suit: 'h', trick: [{ by: 'd', card: card('h', 7) }], playable: [H4.id, H10.id] }));
  expect(live(root).filter((l) => l.includes('play.french_card'))).toHaveLength(2);
  await press(root, '10');
  expect(sent).toEqual([{ type: 'play', card: H10.id, ply: 7 }]);
});

test('a card played is on the table at once, and back in the hand if refused', async () => {
  const mine = view({ playable: [H4.id, H10.id, S9.id] });
  const root = show(mine);
  await press(root, '10');
  expect(middle(root)).toEqual([H10.id]);
  expect(live(root).some((l) => l.includes('10'))).toBe(false);
  act(() => made!.unmount());
  made = null;
  accept = false;
  const again = show(mine);
  await press(again, '10');
  expect(middle(again)).toEqual([]);
  expect(live(again).some((l) => l.includes('10'))).toBe(true);
});

test('two quick taps are one move', async () => {
  const root = show(view({ playable: [H4.id, H10.id, S9.id] }));
  await press(root, '10');
  expect(live(root).filter((l) => l.includes('play.french_card'))).toEqual([]);
  expect(sent).toHaveLength(1);
});

test('out of turn nothing can be touched', () => {
  const root = show(view({ phase: 'follow', suit: 'h', trick: [{ by: 'd', card: card('h', 7) }] }), 'b');
  expect(live(root)).toEqual([]);
});

test('without the suit there is the stock, from the pile or from the button', async () => {
  const root = show(view({ phase: 'follow', suit: 'c', hand: [H4], playable: [], can_draw: true, trick: [{ by: 'd', card: card('c', 7) }] }));
  expect(words(root)).toContain('play.must_draw play.suit_c');
  expect(live(root).some((l) => l.includes('play.stock'))).toBe(true);
  await press(root, 'play.draw');
  expect(sent).toEqual([{ type: 'draw', ply: 7 }]);
});

test('a finished trick stays to be seen, with who took it, and then goes', async () => {
  const early = [{ by: 'b', card: card('h', 5) }, { by: 'c', card: card('h', 9) }];
  const root = show(view({ phase: 'follow', suit: 'h', trick: early, event: { seq: 9, kind: 'play', by: 'c' } }), 'd');
  const cards = [...early, { by: 'd', card: card('h', 14) }];
  show(view({ last_trick: { cards, winner: 'd', seq: 10 }, event: { seq: 10, kind: 'play', by: 'd', card: card('h', 14) } }), 'd');
  expect(middle(root)).toEqual(cards.map((p) => p.card.id));
  expect(words(root)).toContain('play.trick_won D');
  await wait(1800);
  expect(middle(root)).toEqual([]);
});

test('someone who comes back does not see an old trick again', () => {
  const root = show(view({ last_trick: { cards: [{ by: 'd', card: card('h', 14) }], winner: 'd', seq: 4 } }), 'b');
  expect(middle(root)).toEqual([]);
});

test('whoever leads next does not have to wait for the old trick to go', async () => {
  const root = show(view({ event: { seq: 9, kind: 'play', by: 'c' } }), 'd');
  const cards = [{ by: 'd', card: card('h', 3) }, { by: 'me', card: card('h', 14) }];
  show(view({ playable: [H4.id, H10.id, S9.id], last_trick: { cards, winner: 'me', seq: 10 }, event: { seq: 10, kind: 'play', by: 'me' } }));
  await press(root, '9');
  expect(sent).toEqual([{ type: 'play', card: S9.id, ply: 7 }]);
  expect(middle(root)).toContain(S9.id);
});

test('dê mão names both neighbours and sends the side', async () => {
  const giving = view({ phase: 'give', hand: [], can_give: true, left: 'd', right: 'b' });
  const root = show(giving);
  expect(words(root)).toContain('play.give_title');
  expect(live(root).filter((l) => l.startsWith('play.give_a11y'))).toEqual(['play.give_a11y D play.left_side', 'play.give_a11y B play.right_side']);
  await press(root, 'play.right_side');
  expect(sent).toEqual([{ type: 'give', to: 'right', ply: 7 }]);
});

test('the others only wait while someone gives the lead', () => {
  const root = show(view({ phase: 'give', left: 'c', right: 'me' }), 'd');
  expect(words(root)).toContain('play.give_wait D');
  expect(live(root)).toEqual([]);
});

test('everyone else is round the table once, and I am with my hand', () => {
  const root = show(view());
  expect(all(root, 'Face').map((f) => f.props.id)).toEqual(['b', 'c', 'd', 'me']);
});

test('at the end nothing is left to press', () => {
  const root = show(view({ phase: 'over', burro: 'c', standings: ['me', 'b', 'd', 'c'], playable: [] }), '', true);
  expect(live(root)).toEqual([]);
});

test('a card sent in one game does not hold the next one back', async () => {
  const first = view({ ply: 0, playable: [H4.id, H10.id, S9.id] });
  const root = show(first);
  await press(root, '10');
  show(view({ ply: 1, hand: [H4, S9], trick: [{ by: 'me', card: H10 }], event: { seq: 10, kind: 'play', by: 'me', card: H10 } }), 'b');
  show(view({ ply: 0, playable: [H4.id, H10.id, S9.id], event: { seq: 1, kind: 'deal' } }));
  expect(live(root).filter((l) => l.includes('play.french_card'))).toHaveLength(3);
  expect(middle(root)).toEqual([]);
});

test('whoever the clock took out is told so, instead of holding nothing', () => {
  const seats = people.map((p) => ({ user_id: p.user_id, cards: p.user_id === 'me' ? 0 : 3, place: 0, gone: p.user_id === 'me' }));
  const root = show(view({ seats, hand: [], event: { seq: 9, kind: 'left', by: 'me' } }), 'b');
  expect(words(root)).toContain('play.late_out');
  expect(words(root)).not.toContain('play.ev_left ME');
});

const ended = (over: Partial<BurroView>, there = people): PlayTable =>
  ({ people: there, match: { over: true, view: view({ phase: 'over', hand: [], ...over }) } }) as unknown as PlayTable;
const result = (t: PlayTable): string => {
  act(() => { made = create(<BurroResult table={t} me="me" />); });
  return words(made!.root);
};

test('the Burro keeps their name after going home', () => {
  rememberPeople(people);
  const seats = people.map((p, i) => ({ user_id: p.user_id, cards: 0, place: i === 2 ? 0 : i + 1, gone: false }));
  const text = result(ended({ seats, burro: 'c', standings: ['me', 'b', 'd', 'c'] }, people.filter((p) => p.user_id !== 'c')));
  expect(text).toContain('play.burro_is C');
  expect(text.split(' / ')).toContain('C');
});

test('at the end, whoever the clock took out is not told that the others left', () => {
  const seats = people.slice(0, 2).map((p) => ({ user_id: p.user_id, cards: 0, place: 0, gone: p.user_id === 'me' }));
  const text = result(ended({ seats, standings: ['b', 'me'] }));
  expect(text).toContain('play.late_out');
  expect(text).not.toContain('play.burro_left');
});
