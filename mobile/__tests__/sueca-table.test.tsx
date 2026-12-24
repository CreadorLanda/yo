import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { FrenchCard, PlayMove, PlayPerson, PlayTable, SuecaView } from '../data/api/play';

/** The table of Sueca as someone meets it: what may be touched, what it sends, and how a hand ends. */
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
  default: { View: 'Moving' }, LinearTransition: plain, FadeIn: plain, FadeInDown: plain, FadeOut: plain,
  Easing: { out: () => 0, in: () => 0, inOut: () => 0, cubic: 0, quad: 0 },
  useSharedValue: shared, useAnimatedStyle: (f: () => object) => f(), withTiming: (v: unknown) => v, withDelay: (_: number, v: unknown) => v, withSpring: (v: unknown) => v, runOnJS: (f: unknown) => f, runOnUI: (f: unknown) => f,
}));
mock.module('../components/play/french-card', () => ({ FrenchCardView: 'Card', CardBack: 'Back', SuitMark: 'Suit', Donkey: 'Donkey' }));
mock.module('../components/play/bits', () => ({ TableButton: 'Button' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../components/ui/avatar', () => ({ Avatar: 'Avatar' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => false }));
mock.module('../i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join(' ')}` : k) }));
const { SuecaTable } = await import('../components/play/sueca-table');
const { SuecaResult } = await import('../components/play/sueca-result');

const card = (suit: FrenchCard['suit'], rank: number): FrenchCard => ({ id: 'hdsc'.indexOf(suit) * 13 + rank - 1, suit, rank });
const people = ['me', 'b', 'c', 'd'].map((user_id, seat) => ({ user_id, name: user_id.toUpperCase(), username: user_id, seat })) as PlayPerson[];
const [H4, H7, S2] = [card('h', 4), card('h', 7), card('s', 2)];
const view = (over: Partial<SuecaView> = {}): SuecaView => ({
  seats: people.map((p) => ({ user_id: p.user_id, cards: 3, away: false })),
  hand: [H4, H7, S2], phase: 'play', ply: 30, dealer: 'd', trump: 's', trump_card: card('s', 5), trick: [], playable: [], can_next: false, can_back: false,
  points: [20, 34], tricks: [3, 4], games: [1, 2], target: 4, stake: 1, played: [], event: { seq: 40, kind: 'play', by: 'd' }, ...over,
});

let sent: PlayMove[] = [];
let accept = true;
let made: ReturnType<typeof create> | null = null;
const table = (v: SuecaView, turn: string | undefined, over: boolean, me: string) => (
  <SuecaTable
    view={v} me={me} people={people} turn={turn} over={over} width={390} height={640}
    face={(p, w, h) => React.createElement('Face', { id: p.user_id, w, h })}
    onMove={async (m) => { sent.push(m); return accept; }}
  />
);
/** `turn` null: it is nobody's. */
const show = (v: SuecaView, turn: string | null = 'me', over = false, me = 'me'): ReactTestInstance => {
  act(() => {
    if (made) made.update(table(v, turn ?? undefined, over, me));
    else made = create(table(v, turn ?? undefined, over, me));
  });
  return made!.root;
};
const all = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type);
const label = (n: ReactTestInstance) => String(n.props.accessibilityLabel ?? n.props.label ?? '');
const touch = (root: ReactTestInstance) =>
  root.findAll((n) => ['Pressable', 'Button'].includes(n.type as unknown as string) && !n.props.disabled && !!n.props.onPress);
const live = (root: ReactTestInstance) => touch(root).map(label);
const press = async (root: ReactTestInstance, what: string) => {
  const it = touch(root).find((n) => label(n).includes(what));
  if (!it) throw new Error(`nothing to press for ${what} among ${live(root).join(' | ')}`);
  await act(async () => { await it.props.onPress(); });
};
const words = (root: ReactTestInstance) => all(root, 'Text').map((n) => [n.props.children].flat().join('')).join(' / ');
const labels = (root: ReactTestInstance) => root.findAll((n) => typeof n.type === 'string' && !!n.props.accessibilityLabel).map(label);
const middle = (root: ReactTestInstance) => root.findAll((n) => n.props.testID === 'trick-card').map((n) => n.findAll((x) => (x.type as unknown) === 'Card')[0].props.card.id);
const wait = async (ms: number) => { await act(async () => { await new Promise((r) => setTimeout(r, ms)); }); };

beforeEach(() => { sent = []; accept = true; });
afterEach(() => { act(() => made?.unmount()); made = null; });

test('only the cards the server allows can be played, and the move names its turn', async () => {
  const root = show(view({ trick: [{ by: 'd', card: card('h', 13) }], playable: [H4.id, H7.id] }));
  expect(live(root)).toHaveLength(2);
  expect(words(root)).toContain('play.follow_suit play.suit_h');
  await press(root, 'play.french_card 7');
  expect(sent).toEqual([{ type: 'play', card: H7.id, ply: 30 }]);
  expect(middle(root)).toContain(H7.id);
  expect(live(root)).toEqual([]);
});

test('without the suit any card goes, and the table says so', () => {
  const root = show(view({ trick: [{ by: 'd', card: card('c', 13) }], playable: [H4.id, H7.id, S2.id] }));
  expect(live(root)).toHaveLength(3);
  expect(words(root)).toContain('play.any_card play.suit_c');
});

test('my partner sits across, and each pair has its count', () => {
  const root = show(view());
  const face = (id: string) => all(root, 'Face').find((f) => f.props.id === id)!;
  expect(face('c').props.w).toBeGreaterThan(40);
  expect(labels(root)).toContain('play.us, play.games_of 1 4, play.points_n 20');
  expect(labels(root)).toContain('play.them, play.games_of 2 4, play.points_n 34');
  show(view({ points: undefined }));
  expect(labels(root)).toContain('play.us, play.games_of 1 4');
});

test('someone in the other pair sees the counts the other way round', () => {
  const root = show(view({ hand: [] }), 'me', false, 'b');
  expect(labels(root)).toContain('play.us, play.games_of 2 4, play.points_n 34');
});

test('a finished trick says who took it and what it was worth', async () => {
  const early = [{ by: 'b', card: card('h', 5) }, { by: 'c', card: card('h', 13) }, { by: 'd', card: card('h', 3) }];
  const root = show(view({ trick: early, playable: [H4.id, H7.id] }));
  const cards = [...early, { by: 'me', card: H7 }];
  show(view({ hand: [H4, S2], last_trick: { cards, winner: 'me', seq: 41 }, event: { seq: 41, kind: 'play', by: 'me', card: H7 }, playable: [H4.id, S2.id], ply: 31 }));
  expect(middle(root)).toEqual(cards.map((p) => p.card.id));
  expect(words(root)).toContain('play.trick_won_you: play.points_n 14');
  await wait(1800);
  expect(middle(root)).toEqual([]);
});

test('after the last trick the count of the hand takes the place of the cards, and anyone goes on', async () => {
  const before = [{ by: 'b', card: card('h', 5) }, { by: 'c', card: card('h', 13) }, { by: 'd', card: card('h', 3) }];
  const root = show(view({ hand: [H7], trick: before, playable: [H7.id] }));
  const result = { points: [74, 46] as [number, number], tricks: [6, 4] as [number, number], pair: 0 as const, games: 1 };
  const end = view({
    hand: [], phase: 'count', ply: 31, can_next: true, points: [74, 46], games: [2, 2], result, played: [result],
    last_trick: { cards: [...before, { by: 'me', card: H7 }], winner: 'me', seq: 41 }, event: { seq: 41, kind: 'play', by: 'me' },
  });
  show(end, null);
  expect(words(root)).not.toContain('play.hand_won');
  // The trick is still being looked at, and it is nobody's turn.
  expect(words(root)).not.toContain('play.turn_of');
  expect(words(root)).not.toContain('play.your_turn');
  await wait(1800);
  expect(words(root)).toContain('play.hand_won');
  expect(words(root)).toContain('play.hand_worth_one 1');
  await press(root, 'play.next_hand');
  expect(sent).toEqual([{ type: 'next', ply: 31 }]);
});

test('a tie, all the tricks, and cards that were shown', () => {
  const hand = { points: [60, 60] as [number, number], tricks: [5, 5] as [number, number], pair: -1 as const, games: 0 };
  let root = show(view({ hand: [], phase: 'count', result: hand, played: [hand], stake: 2 }), null);
  expect(words(root)).toContain('play.hand_tie');
  expect(labels(root)).toContain('play.stake_a11y 1');
  act(() => made!.unmount());
  made = null;
  const all10 = { points: [0, 120] as [number, number], tricks: [0, 10] as [number, number], pair: 1 as const, games: 4, shown: { by: 'b', cards: [card('s', 14), card('s', 7)] } };
  root = show(view({ hand: [], phase: 'count', result: all10, played: [all10] }), null);
  expect(words(root)).toContain('play.hand_lost');
  expect(words(root)).toContain('play.all_tricks play.hand_worth_other 4');
  expect(words(root)).toContain('play.shown B');
});

test('whoever was away takes their cards back', async () => {
  const root = show(view({ can_back: true, seats: people.map((p) => ({ user_id: p.user_id, cards: 3, away: p.user_id === 'me' })) }), 'b');
  expect(words(root)).toContain('play.away_you');
  await press(root, 'play.back_in');
  expect(sent[0].type).toBe('back');
  // Back on their own turn, the cards are theirs to play: coming back is no turn, so the count of turns stays.
  show(view({ playable: [H4.id, H7.id, S2.id] }));
  expect(live(root)).toHaveLength(3);
});

test('someone watching sees both pairs by name and touches nothing', () => {
  const root = show(view({ hand: [] }), 'b', false, 'z');
  expect(live(root)).toEqual([]);
  expect(labels(root)).toContain('ME + C, play.games_of 1 4, play.points_n 20');
  expect(all(root, 'Face').map((f) => f.props.id)).toEqual(['b', 'c', 'd', 'me']);
});

test('the hands of a match are told to whoever watched it by the names of the pairs', () => {
  const played = [{ points: [74, 46], tricks: [6, 4], pair: 0, games: 1 }, { points: [30, 90], tricks: [2, 8], pair: 1, games: 1 }, { points: [60, 60], tricks: [5, 5], pair: -1, games: 0 }] as SuecaView['played'];
  const end = view({ phase: 'over', hand: [], games: [4, 1], played });
  const at = { game: 'sueca', people, match: { over: true, winner: 'me', winners: ['me', 'c'], view: end } } as unknown as PlayTable;
  const heard = (me: string) => {
    let r!: ReturnType<typeof create>;
    act(() => { r = create(<SuecaResult table={at} me={me} />); });
    const out = labels(r.root).filter((l) => l.includes(', '));
    act(() => r.unmount());
    return out;
  };
  expect(heard('me')).toEqual(['74, 46. play.hand_won', '30, 90. play.hand_lost', '60, 60. play.hand_tie']);
  expect(heard('z')).toEqual(['74, 46. play.match_won_by ME + C', '30, 90. play.match_won_by B + D', '60, 60. play.hand_tie']);
});

/** What moves a card of the trick inside its place there. */
const inside = (root: ReactTestInstance, id: number) => {
  const it = root.findAll((n) => n.props.testID === 'trick-card' && typeof n.type === 'string').find((n) => all(n, 'Card').some((c) => c.props.card.id === id))!;
  return JSON.stringify(it.findAll((n) => (n.type as unknown) === 'Moving' && n !== it).map((n) => n.props.style));
};
test('the card I took a trick with stays where it lies when I lead the next at once', async () => {
  const root = show(view({ playable: [H7.id], hand: [H7, S2] }));
  await press(root, 'play.suit_h');
  show(view({ trick: [{ by: 'me', card: H7 }], hand: [S2], ply: 31, event: { seq: 41, kind: 'play', by: 'me' } }), 'b');
  const cards = [{ by: 'me', card: H7 }, { by: 'b', card: H4 }, { by: 'c', card: card('h', 3) }, { by: 'd', card: card('h', 2) }];
  show(view({ hand: [S2], playable: [S2.id], ply: 34, last_trick: { cards, winner: 'me', seq: 44 }, event: { seq: 44, kind: 'play', by: 'd' } } as Partial<SuecaView>));
  const lies = inside(root, H7.id);
  expect(lies).not.toContain('translateY');
  await press(root, 'play.suit_s');
  expect(inside(root, H7.id)).toBe(lies);
});
