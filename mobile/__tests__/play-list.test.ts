import { expect, mock, test } from 'bun:test';
import { MAKA } from '../data/play-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { foldsFor, isTableGame, isTileOut, peopleIn, tableFor, tileLines, tilesFor } = await import('../data/play-list');
type Fold = import('../data/play-list').Fold;
type PlayCard = import('../data/api/play').PlayCard;

let made = 0;
const card = (game: PlayCard['game'], people: string[], status: PlayCard['status'] = 'lobby', can: PlayCard['can'] = people.includes('a') ? 'in' : 'join') =>
  ({ id: `t${(made += 1)}`, game, status, can, people: people.map((user_id) => ({ user_id })) }) as PlayCard;
const ids = (folds: Fold[]) => folds.map((f) => f.id);

test('the order, and two truths and a lie only where it is played', () => {
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', truths: true }))).toEqual([MAKA, 'chess', 'checkers', 'connect4', 'truths']);
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', truths: false }))).not.toContain('truths');
});

test('bowling comes after Maka, and only where a chat carries it', () => {
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', truths: true, bowling: true }))).toEqual([MAKA, 'bowling', 'chess', 'checkers', 'connect4', 'truths']);
  // Over a call or a live nobody asks for it.
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', truths: true }))).not.toContain('bowling');
  expect(isTableGame('burro')).toBe(true);
  expect(isTableGame('bowling')).toBe(false);
  expect(isTableGame('chess')).toBe(true);
});

test('alone, every game lacks one person', () => {
  expect(foldsFor({ people: 1, tables: [], me: 'a', truths: true }).every((f) => f.lacks === 1)).toBe(true);
  expect(foldsFor({ people: 2, tables: [], me: 'a', truths: true }).every((f) => f.lacks === 0)).toBe(true);
  // Between two people a game for four is not a game that lacks somebody.
  const two = (people: number | undefined) => foldsFor({ people, tables: [], me: 'a', truths: true, offered: ['sueca', 'burro'] }).map((f) => f.id);
  expect(two(2)).toEqual(['burro', 'truths']);
  expect([two(undefined), two(3)].map((l) => l.includes('sueca'))).toEqual([true, true]);
});

test('an open table says who waits, and how many are missing once I sit', () => {
  const [maka, chess] = foldsFor({
    people: 5,
    me: 'a',
    truths: false,
    tables: [card(MAKA, ['b']), card('chess', ['b', 'c'], 'playing'), card('chess', ['d'])],
  });
  expect(maka.table).toMatchObject({ state: 'waiting', missing: 0 });
  // The one that waits, not the one that plays.
  expect(chess.table).toMatchObject({ state: 'waiting' });
  expect(chess.table!.people[0].user_id).toBe('d');
});

test('my own table comes before the others', () => {
  const [maka] = foldsFor({ people: 5, me: 'a', truths: false, tables: [card(MAKA, ['b']), card(MAKA, ['a'])] });
  expect(maka.table).toMatchObject({ state: 'mine', missing: 1 });
});

test('a table open when everyone else has left is still one to go back to', () => {
  // Alone in the group, with a table of mine: nobody is told there is nobody.
  const [maka] = foldsFor({ people: 1, me: 'a', truths: false, tables: [card(MAKA, ['a'])] });
  expect(maka.table?.state).toBe('mine');
});

test('only a table I can sit at is offered: nobody waits for whoever may not come in', () => {
  // Sent away from it, or apart from someone there; and no room left.
  for (const can of ['closed', 'full'] as const) {
    const shut = card('chess', ['b'], 'lobby', can);
    expect(foldsFor({ people: 5, me: 'a', truths: false, tables: [shut] })[1].table).toBeUndefined();
    const free = card('chess', ['c']);
    expect(foldsFor({ people: 5, me: 'a', truths: false, tables: [shut, free] })[1].table?.id).toBe(free.id);
  }
});

test('the card in the chat offers the same table as the list', () => {
  const tables = [card('chess', ['b', 'c'], 'playing'), card('chess', ['d']), card(MAKA, ['a'])];
  expect(tableFor('chess', tables, 'a')?.id).toBe(foldsFor({ people: 5, me: 'a', truths: false, tables })[1].table!.id);
  expect(tableFor('checkers', tables, 'a')).toBeUndefined();
});

test('while nobody knows how many are in the group, no game says that people are missing', () => {
  expect(foldsFor({ people: undefined, tables: [], me: 'a', truths: true }).every((f) => f.lacks === 0)).toBe(true);
});

test('a game the server does not offer yet is not on the list', () => {
  const at = (offered?: readonly string[]) => ids(foldsFor({ people: 5, tables: [], me: 'a', truths: true, offered: offered as never }));
  expect(at()).not.toContain('burro');
  expect(at([MAKA, 'burro', 'chess'])).toEqual([MAKA, 'burro', 'chess', 'truths']);
});

test('who counts as people in a group: not its bots, and nothing until they have loaded', () => {
  expect(peopleIn(undefined)).toBeUndefined();
  expect(peopleIn([])).toBeUndefined();
  expect(peopleIn([{}, { isBot: true }, {}])).toBe(2);
});

test('bowling, played in messages, is offered only to whoever may write', async () => {
  expect(await Bun.file('components/chat/chat-games.tsx').text()).toContain('bowling: canWrite');
});

const all = [MAKA, 'chess', 'checkers', 'connect4', 'truths'] as const;
const six = [MAKA, 'bowling', 'chess', 'checkers', 'connect4', 'truths'] as const;
/** The room under a chat's header and over the strip that closes the list. */
const under = (tall: number) => tall - 80 - 44;

test('the six games fit on a common phone and on a small one, two by two', () => {
  for (const [w, h] of [[360, 640], [390, 844], [411, 914]]) {
    const { rows, height, scrolls } = tilesFor({ width: w, space: under(h), ids: six, fontScale: 1 });
    expect(scrolls, `${w} by ${h}`).toBe(false);
    expect(rows).toEqual([[MAKA, 'bowling'], ['chess', 'checkers'], ['connect4', 'truths']]);
    expect(height).toBeGreaterThanOrEqual(132);
  }
});

test('an odd game out is the first, across the whole width', () => {
  expect(tilesFor({ width: 390, space: under(844), ids: all, fontScale: 1 }).rows).toEqual([[MAKA], ['chess', 'checkers'], ['connect4', 'truths']]);
  expect(tilesFor({ width: 390, space: under(844), ids: all.slice(0, 4), fontScale: 1 }).rows).toEqual([[MAKA, 'chess'], ['checkers', 'connect4']]);
});

test('a tile never gets taller than it is worth, nor lower than its words', () => {
  const tall = tilesFor({ width: 390, space: 2000, ids: six, fontScale: 1 });
  expect(tall.scrolls).toBe(false);
  expect(tall.height).toBeLessThan(240);
  const low = tilesFor({ width: 700, space: 200, ids: six, fontScale: 1 });
  expect(low.scrolls).toBe(true);
  expect(low.height).toBe(132);
});

test('a wide screen puts three in a row, and very large type one', () => {
  expect(tilesFor({ width: 640, space: 900, ids: six, fontScale: 1 }).rows.map((r) => r.length)).toEqual([3, 3]);
  const large = tilesFor({ width: 390, space: under(844), ids: six, fontScale: 1.6 });
  expect(large.rows).toHaveLength(6);
  expect(large.scrolls).toBe(true);
});

test('every game is there once, in order, whatever the screen', () => {
  for (const ids of [all, six, all.slice(0, 4)])
    for (const width of [320, 390, 640])
      for (const fontScale of [1, 1.3, 2]) expect(tilesFor({ width, space: 500, ids, fontScale }).rows.flat()).toEqual([...ids]);
});

test('the line under a name has two lines of room where one would cut it', () => {
  const tile = (screen: number) => (screen - 12 * 2 - 12) / 2;
  expect(tileLines(tile(390), 1)).toBe(1);
  expect(tileLines(tile(360), 1)).toBe(1);
  // "Needs one more person", the reason a game is off, was cut on these.
  expect(tileLines(tile(360), 1.15)).toBe(2);
  expect(tileLines(tile(390), 1.3)).toBe(2);
  expect(tileLines(tile(320), 1)).toBe(2);
});

test('with the list open every game has its pieces, those further down too', () => {
  const tile = { h: 160, tall: 700, up: true };
  // Half of it has to be out while the cloth is on its way.
  expect(isTileOut({ ...tile, ay: 100, top: 80 })).toBe(false);
  expect(isTileOut({ ...tile, ay: 500, top: 80 })).toBe(true);
  // The last one begins below the screen: whoever scrolls to it finds it whole.
  expect(isTileOut({ ...tile, ay: 500, top: 860 })).toBe(false);
  expect(isTileOut({ ...tile, ay: 700, top: 860 })).toBe(true);
  expect(isTileOut({ ...tile, up: false, ay: 700, top: 860 })).toBe(true);
  expect(isTileOut({ ...tile, up: false, ay: 90, top: 860 })).toBe(false);
});

test('Kota is in the list once the server offers it, after the card games', () => {
  const at = (offered: readonly string[]) => ids(foldsFor({ people: 5, tables: [], me: 'a', truths: false, offered: offered as never }));
  expect(at([MAKA, 'life', 'sueca', 'chess'])).toEqual([MAKA, 'sueca', 'life', 'chess']);
  expect(at([MAKA, 'chess'])).toEqual([MAKA, 'chess']);
});

test('two truths and a lie is offered nowhere for now', async () => {
  expect(ids(foldsFor({ people: 5, tables: [], me: 'a', bowling: true }))).not.toContain('truths');
  for (const file of ['components/chat/chat-games.tsx', 'components/play/games-button.tsx', 'app/call/[id].tsx']) {
    expect(await Bun.file(file).text(), file).not.toMatch(/truths/i);
  }
  expect(await Bun.file('app/channel/[id].tsx').text()).not.toContain("key: 'game'");
});

test('the Games screen has every game of a chat: those in a page, and bowling', async () => {
  const home = await Bun.file('app/play/index.tsx').text();
  for (const part of ['<WebPoster', 'game="bowling"', '<Poster']) expect(home).toContain(part);
});
