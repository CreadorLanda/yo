import { afterEach, beforeEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create, type ReactTestInstance } from 'react-test-renderer';

import type { PlayPerson, PlayTable, SuecaView } from '../data/api/play';

/** Sueca before the cards are dealt, and the match that waits for a fourth. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let patched: unknown[] = [];
let moved: unknown[] = [];
let asked: { onPress?: () => void }[][] = [];
mock.module('react-native', () => ({ View: 'View', Pressable: 'Pressable', Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default }, StyleSheet: { create: (s: unknown) => s } }));
mock.module('../components/play/bits', () => ({ TableButton: 'Button', plural: (k: string, n: number) => `${k} ${n}` }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../components/ui/avatar', () => ({ Avatar: 'Avatar' }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../data/dialog-store', () => ({ appAlert: (_t: string, _b: string, buttons: { onPress?: () => void }[]) => asked.push(buttons) }));
mock.module('../data/api/play', () => ({
  patchTable: async (_id: string, change: unknown) => void patched.push(change),
  playMove: async (_id: string, move: unknown) => void moved.push(move),
}));
mock.module('../i18n', () => ({ t: (k: string, o?: object) => (o ? `${k} ${Object.values(o).join(' ')}` : k) }));
const { changeGame, GameOptions } = await import('../components/play/table-options');
const { forTwo, leaveKey, waitingMatch } = await import('../data/play-model');

const people = ['me', 'b', 'c', 'd', 'e'].map((user_id, seat) => ({ user_id, name: user_id.toUpperCase(), username: user_id, seat })) as PlayPerson[];
const table = (over: Partial<PlayTable> = {}): PlayTable =>
  ({ id: 't', game: 'sueca', status: 'lobby', host_id: 'me', min_players: 4, max_players: 4, options: { short: false, points: true }, people: people.slice(0, 4), ...over }) as unknown as PlayTable;
const stopped = (away: string[], there: string[]) =>
  table({
    people: people.filter((p) => there.includes(p.user_id)),
    match: { over: false, view: { phase: 'wait', games: [2, 1], can_back: away.includes('me'), seats: people.slice(0, 4).map((p) => ({ user_id: p.user_id, cards: 0, away: away.includes(p.user_id) })) } as unknown as SuecaView } as PlayTable['match'],
  });

let made: ReturnType<typeof create> | null = null;
const show = (t: PlayTable, host = true): ReactTestInstance => {
  act(() => { made = create(<GameOptions table={t} me="me" host={host} onFail={() => {}} />); });
  return made!.root;
};
const label = (n: ReactTestInstance) => String(n.props.accessibilityLabel ?? n.props.label ?? '');
const live = (root: ReactTestInstance) => root.findAll((n) => ['Pressable', 'Button'].includes(n.type as unknown as string));
const press = (root: ReactTestInstance, what: string) => act(() => { live(root).find((n) => label(n).includes(what))!.props.onPress(); });
const words = (root: ReactTestInstance) => root.findAll((n) => (n.type as unknown) === 'Text').map((n) => [n.props.children].flat(3).join('')).join(' / ');

beforeEach(() => { patched = []; moved = []; asked = []; });
afterEach(() => { act(() => made?.unmount()); made = null; });

test('the host sees the two pairs and goes round the three ways to make them', () => {
  const root = show(table({ people }));
  expect(words(root)).toContain('ME + C');
  expect(words(root)).toContain('B + D');
  press(root, 'play.pairs_change');
  expect(patched).toEqual([{ seats: ['me', 'c', 'd', 'b', 'e'] }]);
});

test('the others only read what was chosen, and pairs show up with the fourth person', () => {
  const root = show(table({ people: people.slice(0, 3) }), false);
  expect(live(root)).toEqual([]);
  expect(words(root)).toBe('play.long_match_hint. play.points_seen_hint.');
});

test('a choice keeps the other one as it was', () => {
  press(show(table()), 'play.short_match');
  expect(patched).toEqual([{ options: { short: true, points: true } }]);
});

test('a match without a fourth says how it stands and how many are missing', () => {
  const root = show(stopped([], ['me', 'b', 'c']));
  expect(words(root)).toContain('2 / ME + C / 1 / B');
  expect(words(root)).toContain('play.match_waits 1');
  expect(live(root)).toEqual([]);
});

test('whoever went quiet comes back from the waiting room, and the others know who it waits for', () => {
  press(show(stopped(['me'], ['me', 'b', 'c', 'd'])), 'play.back_in');
  expect(moved).toEqual([{ type: 'back' }]);
  act(() => made!.unmount());
  expect(words(show(stopped(['d'], ['me', 'b', 'c', 'd'])))).toContain('play.match_waits_for D');
});

test('another game is not chosen over a match that waits without asking', () => {
  changeGame(stopped([], ['me', 'b', 'c']), 'chess', () => {});
  expect(patched).toEqual([]);
  asked[0].at(-1)!.onPress!();
  changeGame(table(), 'chess', () => {});
  expect(patched).toEqual([{ game: 'chess' }, { game: 'chess' }]);
});

test('what a room knows of Sueca', () => {
  expect(waitingMatch(table())).toBeNull();
  expect(waitingMatch(stopped([], ['me']))?.games).toEqual([2, 1]);
  expect(leaveKey(table())).toBe('play.leave_body_lasting');
  expect(leaveKey(table({ game: 'burro' }))).toBe('play.leave_body');
  expect([forTwo('sueca'), forTwo('burro'), forTwo('chess')]).toEqual([false, true, true]);
});
