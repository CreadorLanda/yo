import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

import type { PlaceGame } from '../data/play-place';

/** A game in a call or a live: what its table is given of the little height there is. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
let given: number[] = [];
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {} },
}));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/play/bits', () => ({ plural: (k: string) => k, TableButton: 'TableButton' }));
mock.module('../components/play/consent', () => ({ playError: () => '' }));
mock.module('../components/play/table-options', () => ({ changeGame: () => {}, GameOptions: 'GameOptions' }));
mock.module('../components/play/last-move', () => ({ useLastMove: (x: unknown) => x }));
mock.module('../components/play/table-view', () => ({
  GameRow: 'GameRow', ReactionTray: 'ReactionTray', ResultCard: 'ResultCard', useAtTheTable: () => {}, useFading: () => {},
  TableMain: ({ space }: { space: number }) => (given.push(space), null),
}));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}) }));
mock.module('../components/web-games/place', () => ({ WebPlace: 'WebPlace' }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../data/api/play', () => ({ reactAtTable: async () => {}, startGame: async () => {} }));
mock.module('../data/api/client', () => ({ ApiError: class extends Error {} }));
mock.module('../data/dialog-store', () => ({ appAlert: () => {} }));
mock.module('../data/play-send', () => ({ sendMove: async () => {} }));
mock.module('../data/play-place', () => ({ changeRival: async () => {}, rivalsOf: () => [], closePlace: async () => {}, dropPlaceReaction: () => {}, PLACE_SEATS: 6, rereadPlace: async () => {}, seatedAt: () => true, sitAtPlace: async () => {}, standAtPlace: async () => {} }));
mock.module('../data/toast-store', () => ({ showToast: () => {} }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
const { PlaceTable } = await import('../components/play/place-table');

const place = (status: string, over?: boolean) =>
  ({ canRun: true, canSit: true, skew: 0, reactions: [], table: { id: 't', game: 'sueca', status, people: [], min_players: 4, match: over === undefined ? null : { turn: 'me', over } } }) as unknown as PlaceGame;
const at = (p: PlaceGame) => <PlaceTable place={p} me="me" media={{}} room={null} />;
let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; given = []; });

test('a match that begins has the height the lobby took under it, from the first moment', () => {
  act(() => { made = create(at(place('lobby')), { createNodeMock: () => ({ measureLayout: (_: unknown, done: (...n: number[]) => void) => done(0, 0, 360, 640) }) }); });
  // Under the table: the games to choose from, and the button.
  const foot = () => made!.root.findAll((n) => (n.type as unknown) === 'View' && !!n.props.onLayout).at(-1)!;
  act(() => foot().props.onLayout({ nativeEvent: { layout: { height: 180 } } }));
  expect(given.at(-1)).toBe(640 - 44 - 180);
  given = [];
  act(() => made!.update(at(place('playing', false))));
  expect(given).toEqual([596]);
  // At the end the result is there, and takes its own.
  act(() => made!.update(at(place('lobby', true))));
  act(() => foot().props.onLayout({ nativeEvent: { layout: { height: 200 } } }));
  expect(given.at(-1)).toBe(640 - 44 - 200);
});

test('a game that runs in a page has a place of its own, and not the table of the others', () => {
  const page = { id: 'w', web: { id: 'trumuno', build: 'b', name: 'Trumuno', seats: 2 }, people: [] };
  act(() => { made = create(at({ ...place('lobby'), table: null, page } as unknown as PlaceGame), { createNodeMock: () => null }); });
  expect(made!.root.findByType('WebPlace' as never).props.table).toBe(page);
  expect(given).toEqual([]);
});
