import { afterEach, expect, mock, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

import type { PlayTable } from '../data/api/play';

/** A match begins with its table already there: nobody sees the room without it. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const plain = { duration: () => plain };
mock.module('react-native', () => ({
  View: 'View', Pressable: 'Pressable', ScrollView: 'ScrollView', Platform: { OS: 'android', select: (o: Record<string, unknown>) => o.default },
  StyleSheet: { create: (s: unknown) => s, absoluteFill: {}, absoluteFillObject: {} },
}));
mock.module('react-native-reanimated', () => ({ default: { View: 'Moving' }, LinearTransition: plain, FadeInDown: plain }));
mock.module('expo-haptics', () => ({}));
mock.module('expo-keep-awake', () => ({ activateKeepAwakeAsync: async () => {}, deactivateKeepAwake: async () => {} }));
mock.module('@expo/vector-icons/Ionicons', () => ({ default: 'Icon' }));
mock.module('../components/play/bits', () => ({ plural: (k: string) => k }));
for (const [file, parts] of Object.entries({
  'burro-result': ['BurroResult'], 'ludo-result': ['LudoResult'], 'sueca-result': ['SuecaResult'], cheer: ['Cheer'], 'face-tile': ['FaceTile'], 'game-art': ['GameMark'], 'maka-card': ['MakaCardView'],
  'burro-table': ['BurroTable'], 'ludo-table': ['LudoTable'], 'sueca-table': ['SuecaTable'], 'maka-table': ['MakaTable'], 'duel-table': ['DuelTable', 'SideMark'],
}))
  mock.module(`../components/play/${file}`, () => ({ ...Object.fromEntries(parts.map((p) => [p, p])), burroFoot: () => 0, ludoFoot: () => 0, suecaFoot: () => 0, handHeight: () => 0, duelHeight: () => 430, reactionText: () => '' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}), Floating: 'Floating' }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../data/play-offered', () => ({ useOffered: () => [] }));
mock.module('../hooks/use-play-ahead', () => ({ usePlayAhead: (table: PlayTable) => ({ table, move: async () => true }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
const { TableMain } = await import('../components/play/table-view');
const { MAKA } = await import('../data/play-model');

const people = ['me', 'b'].map((user_id, seat) => ({ user_id, name: user_id, username: user_id, seat }));
const table = (game: string, on: boolean) =>
  ({ id: 't', game, people, requests: [], max_players: 4, status: on ? 'playing' : 'lobby', match: on ? { turn: 'me', over: false, view: { seats: people.map((p) => ({ user_id: p.user_id, cards: 7 })), players: ['me', 'b'] } } : null }) as unknown as PlayTable;
const main = (t: PlayTable, wide = false) => <TableMain table={t} me="me" media={{}} skew={0} reactions={[]} width={360} space={560} wide={wide} onMove={async () => true} />;
let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; });

for (const [game, shows] of [['sueca', 'SuecaTable'], ['burro', 'BurroTable'], ['ludo', 'LudoTable'], [MAKA, 'MakaTable'], ['chess', 'DuelTable']])
  test(`${game}: the table is there from the first moment, in the room it will have`, () => {
    act(() => { made = create(main(table(game, false))); });
    act(() => made!.update(main(table(game, true))));
    const [it] = made!.root.findAll((n) => (n.type as unknown) === shows);
    expect(it).toBeDefined();
    const row = made!.root.findAll((n) => (n.type as unknown) === 'View' && [n.props.style].flat().some((s) => s?.height && s?.paddingHorizontal === undefined)).map((n) => [n.props.style].flat().find((s) => s?.height).height);
    // What the faces over it leave. Round a table they sit at it.
    expect(it.props.width).toBe(360);
    expect(it.props.height).toBe(560 - (row[0] ?? 0));
    if (shows === 'MakaTable' || shows === 'DuelTable') expect(row[0]).toBeGreaterThanOrEqual(100);
  });
