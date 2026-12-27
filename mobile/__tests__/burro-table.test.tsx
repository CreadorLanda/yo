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
mock.module('../components/play/table-theme', () => ({ useTable: () => ({ gold: 'gold' }), useTableStyles: (make: (c: object) => unknown) => make({}) }));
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
  hand: [H4, H10, S9], phase: 'lead', ply: 7, suit: '', trick: [], stock: 20, discard: 8, playable: [], can_draw: false, must_take: false, can_give: false,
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

test('with nothing to draw it is the table that is taken, and the stock is not offered', async () => {
  const root = show(view({ phase: 'follow', suit: 'c', hand: [H4], playable: [], can_draw: true, must_take: true, stock: 0, trick: [{ by: 'd', card: card('c', 7) }] }));
  expect(words(root)).toContain('play.take_table play.suit_c');
  expect(words(root)).not.toContain('play.must_draw');
  expect(live(root)).toEqual(['play.pick_up']);
  await press(root, 'play.pick_up');
  expect(sent).toEqual([{ type: 'draw', ply: 7 }]);
});

test('with a card that follows there is drawing too, and it does not ask for it', async () => {
  const may = view({ phase: 'follow', suit: 'h', playable: [H4.id, H10.id], may_draw: true, trick: [{ by: 'd', card: card('h', 7) }] });
  const root = show(may);
  expect(words(root)).toContain('play.follow_or_draw play.suit_h');
  expect(all(root, 'Button')[0].props).toMatchObject({ label: 'play.draw_go', tone: 'quiet' });
  // With the pile gone it is the table.
  show({ ...may, stock: 0 });
  expect(words(root)).toContain('play.follow_or_take play.suit_h');
  // Not with the tap that was still asking for a card.
  await press(root, 'play.pick_up');
  expect(sent).toEqual([]);
  await wait(650);
  await press(root, 'play.pick_up');
  expect(sent).toEqual([{ type: 'draw', ply: 7 }]);
});

test('the seven is held right after the ace', () => {
  const root = show(view({ hand: [13, 7, 2, 14, 12].map((r) => card('h', r)) }));
  const row = root.findAll((n) => (n.type as { name?: string }).name === 'HandCard').sort((a, b) => a.props.left - b.props.left);
  expect(row.map((n) => n.findAll((x) => (x.type as unknown) === 'Card')[0].props.card.rank)).toEqual([14, 7, 13, 12, 2]);
});

/** Where the cards in the middle go when they leave it. */
const goes = (root: ReactTestInstance) => root.findAll((n) => (n.type as { name?: string }).name === 'TrickCard').map((n) => n.props.to as { x: number; y: number });
/** Where a card of my hand comes from, if it moves at all, and whether it comes face down. */
const comes = (root: ReactTestInstance, id: number) => {
  const arrive = root.findAll((n) => (n.type as { name?: string }).name === 'Arrive' && n.findAll((x) => (x.type as unknown) === 'Card' && x.props.card.id === id).length > 0 && n.findAll((x) => (x.type as unknown) === 'Pressable').length > 0)[0];
  return arrive.props as { from?: { x: number; y: number }; faceDown?: number; delay: number };
};

test('when someone else takes the table it says so, and the cards go to them and not to the stock', async () => {
  const cards = [{ by: 'd', card: card('h', 5) }, { by: 'me', card: card('h', 9) }];
  const root = show(view({ phase: 'follow', suit: 'h', trick: cards, event: { seq: 9, kind: 'play', by: 'me' } }), 'b');
  const stock = goes(root)[0];
  show(view({ playable: [H4.id], last_trick: { cards, winner: 'me', seq: 10, taker: 'b' }, event: { seq: 10, kind: 'take', by: 'b', count: 2 } }));
  expect(middle(root)).toEqual(cards.map((p) => p.card.id));
  expect(words(root)).toContain('play.table_taken B');
  expect(words(root)).not.toContain('play.trick_won');
  expect(goes(root)[0]).not.toEqual(stock);
  // Nobody won anything: no card has a ring.
  expect(root.findAll((n) => (n.type as { name?: string }).name === 'TrickCard' && !!n.props.ring)).toHaveLength(0);
  await wait(1800);
  expect(middle(root)).toEqual([]);
});

test('when I take it the cards come to my hand from where they lay, and are not in two places', () => {
  const [H7, H12] = [card('h', 7), card('h', 12)];
  const cards = [{ by: 'c', card: H7 }, { by: 'd', card: H12 }];
  const before = view({ phase: 'follow', suit: 'h', hand: [S9], can_draw: true, trick: cards, stock: 1 });
  const root = show(before);
  // One came from the stock on the way.
  const D3 = card('d', 3);
  show(view({ hand: [S9, D3, H7, H12], stock: 0, last_trick: { cards, winner: 'd', seq: 10, taker: 'me' }, event: { seq: 10, kind: 'take', by: 'me', count: 1 } }), 'd');
  expect(middle(root)).toEqual([]);
  expect(words(root)).toContain('play.table_taken_you');
  const [drawn, first, second] = [D3, H7, H12].map((c) => comes(root, c.id));
  expect(drawn.faceDown).toBeGreaterThan(0);
  // They were face up on the table, each at its own place, and leave it after the one from the stock.
  for (const it of [first, second]) {
    expect(it.from).toBeDefined();
    expect(it.faceDown).toBeUndefined();
    expect(it.delay).toBeGreaterThan(drawn.delay);
  }
  expect(first.from).not.toEqual(second.from);
});

test('the next trick is not held back by a table I took', () => {
  const cards = [{ by: 'c', card: card('h', 7) }];
  const root = show(view({ phase: 'follow', suit: 'h', hand: [S9], can_draw: true, trick: cards }));
  const taken = { hand: [S9, card('h', 7)], stock: 0, last_trick: { cards, winner: 'c', seq: 10, taker: 'me' } };
  show(view({ ...taken, event: { seq: 10, kind: 'take', by: 'me', count: 0 } }), 'c');
  show(view({ ...taken, phase: 'follow', suit: 's', trick: [{ by: 'c', card: card('s', 4) }], playable: [S9.id], event: { seq: 11, kind: 'play', by: 'c' } }), 'd');
  expect(middle(root)).toEqual([card('s', 4).id]);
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

test('when the game ends after I took the table, its cards are in my hand and nowhere else', () => {
  const cards = [{ by: 'c', card: card('h', 7) }];
  const seats = people.map((p) => ({ user_id: p.user_id, cards: p.user_id === 'me' ? 2 : 0, place: 0, gone: p.user_id !== 'me' }));
  const root = show(view({ seats, phase: 'over', hand: [S9, card('h', 7)], last_trick: { cards, winner: 'c', seq: 8, taker: 'me' }, event: { seq: 9, kind: 'left', by: 'c' } }), '', true);
  expect(middle(root)).toEqual([]);
});

test('a card just taken can be played back before the taken trick has gone, and is on the table once', async () => {
  const said: string[] = [];
  const error = console.error;
  console.error = (...all: unknown[]) => { said.push(all.join(' ')); };
  try {
    const [H5, H9, H2] = [card('h', 5), card('h', 9), card('h', 2)];
    const cards = [{ by: 'd', card: H5 }, { by: 'c', card: H9 }];
    const root = show(view({ phase: 'follow', suit: 'h', trick: cards, event: { seq: 9, kind: 'play', by: 'c' } }), 'b');
    // What happened in between did not reach this phone.
    show(view({ phase: 'follow', suit: 'h', trick: [{ by: 'c', card: H2 }, { by: 'b', card: H5 }], last_trick: { cards, winner: 'c', seq: 10, taker: 'b' }, event: { seq: 12, kind: 'play', by: 'b' } }), 'd');
    await wait(1250);
    expect([...middle(root)].sort()).toEqual([H9.id, H2.id, H5.id].sort());
    // It comes from whoever plays it now, and does not jump from where it lay.
    const again = root.findAll((n) => (n.type as { name?: string }).name === 'TrickCard' && n.findAll((x) => (x.type as unknown) === 'Card')[0].props.card.id === H5.id);
    expect(again.map((n) => !!n.props.leaving)).toEqual([false]);
    await wait(500);
    expect(middle(root)).toEqual([H2.id, H5.id]);
    expect(said.filter((e) => e.includes('same key'))).toEqual([]);
  } finally {
    console.error = error;
  }
});

test('with a hand that scrolls, the table I took still goes to it', async () => {
  const [H7, H12] = [card('h', 7), card('h', 12)];
  const long = (['d', 's'] as const).flatMap((suit) => Array.from({ length: 13 }, (_, i) => card(suit, i + 2)));
  const cards = [{ by: 'c', card: H7 }, { by: 'd', card: H12 }];
  const root = show(view({ phase: 'follow', suit: 'h', hand: long, can_draw: true, must_take: true, trick: cards, stock: 0 }));
  const stock = goes(root)[0];
  show(view({ hand: [...long, H7, H12], stock: 0, last_trick: { cards, winner: 'd', seq: 10, taker: 'me' }, event: { seq: 10, kind: 'take', by: 'me' } }), 'd');
  // At once: they are in the hand already.
  expect(middle(root)).toEqual([H7.id, H12.id]);
  expect(root.findAll((n) => (n.type as { name?: string }).name === 'TrickCard').every((n) => n.props.leaving)).toBe(true);
  expect(goes(root)[0].y).toBeGreaterThan(stock.y);
  await wait(1800);
  expect(middle(root)).toEqual([]);
});
