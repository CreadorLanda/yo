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
  }))
  mock.module(`../components/play/${file}`, () => ({ ...Object.fromEntries(parts.map((p) => [p, p])), reactionText: () => '' }));
mock.module('../components/play/table-theme', () => ({ useTable: () => ({}), useTableStyles: (make: (c: object) => unknown) => make({}), Floating: 'Floating' }));
mock.module('../components/ui/text', () => ({ Text: 'Text' }));
mock.module('../data/play-offered', () => ({ useOffered: () => [] }));
mock.module('../hooks/use-play-ahead', () => ({ usePlayAhead: (table: PlayTable) => ({ table, move: async () => true }) }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
for (const [file, name] of [['burro-table', 'BurroTable'], ['ludo-table', 'LudoTable'], ['irrites-table', 'IrritesTable'], ['sueca-table', 'SuecaTable'], ['maka-table', 'MakaTable'], ['duel-table', 'DuelTable'], ['life-table', 'LifeTable']])
  mock.module(`../components/play/${file}`, () => ({ [name]: (n: Parameters<typeof shows>[0]) => shows(n), SideMark: 'SideMark', burroFoot: () => 0, ludoFoot: () => 0, suecaFoot: () => 0, handHeight: () => 0, duelHeight: () => 430, LifeMark: 'LifeMark', lifeHeight: () => 0 }));
const { TableMain } = await import('../components/play/table-view');
const { MAKA } = await import('../data/play-model');

type Drawn = { w: number; h: number; face?: { x: number; y: number; w: number; h: number } };
/** Each time the table was drawn: in what room, and where it thinks somebody's face is. */
let drawn: Drawn[] = [];
const shows = (n: { width: number; height: number; seatAt?: (id: string) => Drawn['face'] }) => {
  drawn.push({ w: n.width, h: n.height, face: n.seatAt?.('b') });
  return null;
};

type Style = Record<string, number | string | undefined>;
const flat = (style: unknown): Style => Object.assign({}, ...[style].flat(3).filter(Boolean));
/** A phone that lays the faces and the table out in the room there really is, and says so at once. */
const phone = (w: number, h: number, over = 0) => ({
  createNodeMock: (it: { type: unknown; props: { style?: unknown } }) => {
    if (it.type !== 'View') return null;
    const style = flat(it.props.style);
    const faces = style.paddingHorizontal !== undefined;
    if (faces) laidFaces = { w: Number(style.width ?? w), h: Number(style.height ?? h) };
    return {
      measureLayout: (_: unknown, done: (...n: number[]) => void) => {
        if (faces) return done(0, 0, laidFaces.w, laidFaces.h);
        const beside = laidFaces.w > 0 && laidFaces.w < w;
        done(0, 0, beside ? w - laidFaces.w : w, h - over - (beside ? 0 : laidFaces.h));
      },
    };
  },
});
let laidFaces = { w: 0, h: 0 };

const person = (user_id: string, seat: number) => ({ user_id, name: user_id, username: user_id, seat });
const people = ['me', 'b'].map(person);
const table = (game: string, on: boolean, more: string[] = []) =>
  ({ id: 't', game, people: [...people, ...more.map((id, i) => person(id, 2 + i))], requests: [], max_players: 4, status: on ? 'playing' : 'lobby', match: on ? { turn: 'me', over: false, view: { seats: people.map((p) => ({ user_id: p.user_id, cards: 7 })), players: ['me', 'b'] } } : null }) as unknown as PlayTable;
const main = (t: PlayTable, { w = 360, h = 560, wide = false } = {}) => <TableMain table={t} me="me" media={{}} skew={0} reactions={[]} width={w} space={h} wide={wide} onMove={async () => true} />;
let made: ReturnType<typeof create> | null = null;
afterEach(() => { act(() => made?.unmount()); made = null; drawn = []; laidFaces = { w: 0, h: 0 }; });

for (const game of ['sueca', 'burro', 'ludo', MAKA, 'chess']) {
  test(`${game}: the table is there from the first moment, once, in the room it has`, () => {
    act(() => { made = create(main(table(game, false)), phone(360, 560)); });
    laidFaces = { w: 0, h: 0 };
    act(() => made!.update(main(table(game, true))));
    expect(drawn).toHaveLength(1);
    expect(drawn[0].w).toBe(360);
    expect(drawn[0].h).toBe(560 - laidFaces.h);
    if (game === MAKA || game === 'chess') expect(laidFaces.h).toBeGreaterThanOrEqual(100);
  });
}

test('beside the faces too', () => {
  act(() => { made = create(main(table('chess', true), { w: 1000, h: 600, wide: true }), phone(1000, 600)); });
  expect(drawn).toHaveLength(1);
  expect(drawn[0]).toMatchObject({ w: 660, h: 600 });
});

test('and under those who only watch', () => {
  act(() => { made = create(main(table('sueca', true, ['c'])), phone(360, 560, 60)); });
  expect(drawn).toHaveLength(1);
  expect(drawn[0]).toMatchObject({ w: 360, h: 500 });
});

test('a room that is not what was worked out is put right', () => {
  act(() => { made = create(main(table('sueca', true)), phone(360, 560, 18)); });
  expect(drawn.at(-1)!.h).toBe(542);
});

// The cards are dealt towards the faces as the table comes: later is too late to know where they are.
for (const [where, w, h] of [['a phone', 360, 560], ['a wide screen', 1000, 600]] as const)
  test(`on ${where}, a match that is already dealt knows where the faces are`, () => {
    const wide = w > h;
    act(() => { made = create(main(table(MAKA, true), { w, h, wide }), phone(w, h)); });
    const face = drawn[0].face!;
    // Two faces share the room: the other person has the first half, over the table or to its left.
    const middle = face.x + face.w / 2 + (wide ? 340 + 10 : 0);
    expect(face.w).toBeGreaterThan(60);
    expect(middle).toBeGreaterThan(0);
    expect(middle).toBeLessThan((wide ? 340 : 360) / 2 + 1);
    expect(face).toEqual(drawn.at(-1)!.face!);
  });

test('on a wide screen, a match that begins knows it too', () => {
  act(() => { made = create(main(table(MAKA, false), { w: 1000, h: 600, wide: true }), phone(1000, 600)); });
  act(() => made!.update(main(table(MAKA, true), { w: 1000, h: 600, wide: true })));
  // The faces take 340: further left than that is off the screen.
  expect(drawn[0].face!.x).toBeGreaterThan(-351);
});
