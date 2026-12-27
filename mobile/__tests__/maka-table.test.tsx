import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { MakaCard, MakaView, PlayMove, PlayPerson } from '../data/api/play';
import { MAKA } from '../data/play-model';

/** The table of Maka: what is sent, and what is seen to happen to whom. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const plain = { duration: () => plain, delay: () => plain };
let still = false;
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView',
  Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
}));
mock.module('react-native-gesture-handler', () => {
  const pan: unknown = new Proxy({}, { get: () => () => pan });
  return { Gesture: { Pan: () => pan }, GestureDetector: ({ children }: { children: React.ReactNode }) => children };
});
mock.module('react-native-reanimated', () => ({
  default: { View: 'Moving' }, LinearTransition: plain, FadeIn: plain, FadeInDown: plain, ZoomIn: plain,
  Easing: new Proxy({}, { get: () => () => 0 }),
  useSharedValue: (v: unknown) => { const r = React.useRef({ value: v, set(to: unknown) { this.value = to; }, get() { return this.value; } }); return r.current; },
  useAnimatedStyle: (f: () => object) => f(), runOnJS: (f: unknown) => f, runOnUI: (f: unknown) => f, cancelAnimation: () => {},
  withTiming: (v: unknown) => v, withSpring: (v: unknown) => v, withDelay: (_: number, v: unknown) => v, withSequence: (...v: unknown[]) => v.at(-1), withRepeat: (v: unknown) => v,
}));
mock.module('react-native-svg', () => ({ default: 'Svg', G: 'G', Path: 'Path' }));
mock.module('expo-haptics', () => ({ selectionAsync: async () => {}, impactAsync: async () => {}, notificationAsync: async () => {}, ImpactFeedbackStyle: {}, NotificationFeedbackType: {} }));
mock.module('../components/play/maka-card', () => ({ MakaCardView: 'Card', ForceMark: 'Force', MAKA_FORCES: ['r', 'y', 'g', 'b'], cardHeight: (w: number) => w * 1.5 }));
mock.module('../components/play/french-card', () => ({ CardBack: 'Back' }));
mock.module('../components/play/bits', () => ({ TableButton: 'Button' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../hooks/use-reduce-motion', () => ({ useReduceMotion: () => still }));
mock.module('../i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join(' ')}` : k) }));
const { MakaTable } = await import('../components/play/maka-table');

const card = (id: number, value: string, color?: MakaCard['color']): MakaCard => ({ id, value, ...(color ? { color } : {}) });
const people = ['me', 'ana', 'rui'].map((user_id, seat) => ({ user_id, name: user_id.toUpperCase(), username: user_id, seat })) as PlayPerson[];
const HAND = [card(1, '5', 'r'), card(2, '7', 'g'), card(3, 'wild')];
const view = (over: Partial<MakaView> = {}): MakaView => ({
  seats: people.map((p) => ({ user_id: p.user_id, cards: 3, called: false })), hand: HAND, playable: [1, 3], can_draw: true, can_pass: false, can_call: false, exposed: '',
  top: card(40, '9', 'r'), color: 'r', dir: 1, deck_size: 60, event: { seq: 5, kind: 'pass', by: 'rui' }, ...over,
});

let sent: PlayMove[] = [];
let answer: (ok: boolean) => void = () => {};
let made: ReturnType<typeof create> | null = null;
const FACES: Record<string, { x: number; y: number; w: number; h: number }> = { ana: { x: 0, y: -120, w: 100, h: 110 }, rui: { x: 110, y: -120, w: 100, h: 110 } };
const show = (v: MakaView, turn = 'me', over = false): ReactTestInstance => {
  const el = (
    <MakaTable view={v} me="me" people={people} turn={turn} over={over} width={390} height={440} seatAt={(id) => FACES[id]}
      onMove={(m) => { sent.push(m); return new Promise((ok) => { answer = ok; }); }} />
  );
  act(() => { if (made) made.update(el); else made = create(el); });
  return made!.root;
};
const all = (root: ReactTestInstance, type: string) => root.findAll((n) => (n.type as unknown) === type);
const press = (root: ReactTestInstance, label: string) => {
  const it = all(root, 'Pressable').find((n) => !n.props.disabled && String(n.props.accessibilityLabel).includes(label));
  if (!it) throw new Error(`nothing to press for ${label}`);
  act(() => { it.props.onPressIn?.(); it.props.onPress(); });
};
const byId = (root: ReactTestInstance, id: string) => root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
/** What popped up, and over whom. */
const stamps = (root: ReactTestInstance) => byId(root, 'maka-stamp').map((n) => ({ says: all(n, 'Text').map((x) => [x.props.children].flat().join('')).join('') || all(n, 'Icon')[0]?.props.name, ...[n.props.style].flat(5).find((s: { left?: number }) => s?.left !== undefined) }));
const middle = (id: string) => ({ left: FACES[id].x + 50 - 90, top: FACES[id].y + 55 - 26 });

beforeEach(() => { sent = []; still = false; });
afterEach(() => { act(() => made?.unmount()); made = null; });

test('a tap plays a card; one of any colour asks for it first, and a second tap puts it down', () => {
  const root = show(view());
  press(root, 'play.force_r');
  expect(sent).toEqual([{ type: 'play', card: 1 }]);
  press(root, 'play.value_wild');
  expect(sent).toHaveLength(1);
  press(root, 'play.value_wild');
  expect(all(root, 'Pressable').some((n) => n.props.accessibilityLabel === 'play.force_b')).toBe(false);
  press(root, 'play.value_wild');
  press(root, 'play.force_b');
  expect(sent[1]).toEqual({ type: 'play', card: 3, color: 'b' });
});

test('equal cards may go down together, and only if I want', () => {
  const twos = [card(1, '2', 'r'), card(2, '2', 'g'), card(4, '2', 'b'), card(3, 'wild')];
  const root = show(view({ hand: twos, playable: [1, 3], sets: true }));
  press(root, 'play.force_r');
  expect(sent).toEqual([]);
  // One way for each colour that can end on top: not the red one, the only one that can go first.
  const ways = all(root, 'Pressable').map((n) => String(n.props.accessibilityLabel)).filter((l) => l.startsWith('play.set_'));
  expect(ways).toEqual(['play.set_one, play.force_r', 'play.set_all 3, play.force_g', 'play.set_all 3, play.force_b']);
  press(root, 'play.set_all 3, play.force_g');
  expect(sent).toEqual([{ type: 'play', card: 1, more: [4, 2] }]);
});

test('only the one that was touched, and no question from a server that does not know sets', () => {
  const twos = [card(1, '2', 'r'), card(2, '2', 'g')];
  const root = show(view({ hand: twos, playable: [1], sets: true }));
  press(root, 'play.force_r');
  press(root, 'play.set_one');
  expect(sent).toEqual([{ type: 'play', card: 1 }]);
  act(() => made?.unmount());
  made = null;
  press(show(view({ hand: twos, playable: [1] })), 'play.force_r');
  expect(sent).toHaveLength(2);
  expect(sent[1]).toEqual({ type: 'play', card: 1 });
});

test('the pile stays where it is while a colour is chosen', () => {
  const root = show(view());
  const before = byId(root, 'maka-pile')[0];
  press(root, 'play.value_wild');
  expect(byId(root, 'maka-pile')[0]).toBe(before);
});

test('one card is asked for at a time', async () => {
  const root = show(view({ playable: [] }));
  press(root, 'play.draw_card');
  expect(sent).toEqual([{ type: 'draw' }]);
  expect(() => press(root, 'play.draw_card')).toThrow();
  await act(async () => { answer(false); });
  press(root, 'play.draw_card');
  expect(sent).toHaveLength(2);
});

test('whoever is given cards is seen to get them, from the deck to their face', () => {
  const root = show(view(), 'rui');
  show(view({ top: card(41, '+4'), color: 'b', event: { seq: 6, kind: 'play', by: 'rui', card: card(41, '+4'), target: 'ana', count: 4 } }));
  expect(stamps(root)).toEqual([expect.objectContaining({ says: '+4', ...middle('ana') })]);
  expect(byId(root, 'flight')).toHaveLength(4);
});

test('who misses a turn and who has one card left are told on their face', () => {
  const root = show(view(), 'rui');
  show(view({ event: { seq: 6, kind: 'play', by: 'ana', card: card(41, 'skip', 'r'), target: 'rui' } }));
  expect(stamps(root)).toEqual([expect.objectContaining({ says: 'ban', ...middle('rui') })]);
  show(view({ event: { seq: 7, kind: MAKA, by: 'ana' } }));
  expect(stamps(root)).toEqual([expect.objectContaining({ says: 'play.call_maka', ...middle('ana') })]);
});

test('what is done to me is told over my cards', () => {
  const root = show(view(), 'rui');
  show(view({ top: card(41, '+2', 'g'), color: 'g', event: { seq: 6, kind: 'play', by: 'rui', card: card(41, '+2', 'g'), target: 'me', count: 2 } }));
  const [mark] = stamps(root);
  expect(mark).toMatchObject({ says: '+2', left: 195 - 90 });
  expect(Number(mark.top)).toBeGreaterThan(200);
});

test('what was there when the table opened does not happen again, and with less motion nothing flies', () => {
  const gave = view({ event: { seq: 6, kind: 'play', by: 'rui', card: card(41, '+2', 'g'), target: 'ana', count: 2 } });
  let root = show(gave);
  expect([stamps(root).length, byId(root, 'flight').length]).toEqual([0, 0]);
  act(() => made?.unmount());
  made = null;
  still = true;
  root = show(view());
  show(gave);
  // The mark is news. The cards on their way are only how it looks.
  expect([stamps(root).length, byId(root, 'flight').length]).toEqual([1, 0]);
});

test('the cards are dealt to everyone', () => {
  const root = show(view({ event: { seq: 1, kind: 'deal' } }));
  expect(new Set(byId(root, 'flight').map((n) => String(n.props.nativeID).split(' ')[1]))).toEqual(new Set(['ana', 'rui']));
});

const flat = (n: ReactTestInstance) => Object.assign({}, ...[n.props.style].flat(9).filter(Boolean)) as Record<string, number> & { transform?: Record<string, number>[] };
/** Where the middle of a card of mine is across the table, with all that moves it, and whether it has left the hand. */
function across(root: ReactTestInstance, label: string) {
  const it = all(root, 'Pressable').find((n) => String(n.props.accessibilityLabel).includes(label))!;
  let x = all(it, 'Card')[0].props.width / 2;
  let [moved, inRow, row]: [number, boolean, number | null] = [0, false, null];
  for (let n: ReactTestInstance | null = it; n && row === null; n = n.parent) {
    const s = flat(n);
    if ((n.type as unknown) === 'Moving' && !inRow) {
      moved += s.transform?.find((t) => 'translateX' in t)?.translateX ?? 0;
      if (s.left !== undefined) { x += s.left; inRow = true; }
    } else if (inRow && (n.type as unknown) === 'View' && s.width) row = s.width;
  }
  return { middle: (390 - row!) / 2 + x + moved, moved, away: !!it.props.disabled };
}

const many = (n: number) => Array.from({ length: n }, (_, i) => card(i + 1, String(i % 10), 'r'));
const mine = (n: number) => { const hand = many(n); return show(view({ hand, playable: hand.map((c) => c.id) })); };

for (const n of [9, 5, 4, 3, 2])
  test(`thrown out of ${n} cards it comes down on the pile, however the others close up`, () => {
    const root = mine(n);
    press(root, 'play.card_a11y 1 ');
    const it = across(root, 'play.card_a11y 1 ');
    expect([Math.round(it.middle), it.away]).toEqual([195, true]);
  });

test('a hand that stops scrolling lets the one that was thrown get there first', async () => {
  let n = 9;
  const scrolls = () => all(made!.root, 'ScrollView').length > 0;
  for (mine(n); !scrolls(); mine(n)) n += 1;
  press(made!.root, 'play.card_a11y 1 ');
  expect(across(made!.root, 'play.card_a11y 1 ').moved).not.toBe(0);
  await act(async () => { await new Promise((r) => setTimeout(r, 600)); });
  expect(scrolls()).toBe(false);
});

test('each card has its own moment on the table, and with less motion there is none', () => {
  const plays = [['+4', 'gives'], ['skip', 'skips'], ['wild', 'colour'], ['7', 'card']] as const;
  const moments = (root: ReactTestInstance) => root.findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith('maka-moment-')).map((n) => n.props.testID);
  const root = show(view(), 'rui');
  plays.forEach(([value, does], i) => {
    show(view({ top: card(50 + i, value), event: { seq: 6 + i, kind: 'play', by: 'rui', card: card(50 + i, value), ...(does === 'gives' || does === 'skips' ? { target: 'ana' } : {}) } }));
    expect(moments(root)).toEqual([`maka-moment-${does}`]);
  });
  show(view({ dir: -1, event: { seq: 20, kind: 'play', by: 'rui', card: card(60, 'reverse', 'r') } }));
  expect(moments(root)).toEqual(['maka-moment-turns']);
  show(view({ event: { seq: 21, kind: MAKA, by: 'ana' } }));
  expect(moments(root)).toEqual(['maka-moment-maka']);
  act(() => made?.unmount());
  made = null;
  still = true;
  show(view());
  expect(moments(show(view({ event: { seq: 22, kind: 'play', by: 'rui', card: card(61, '+4'), target: 'ana', count: 4 } })))).toEqual([]);
});
