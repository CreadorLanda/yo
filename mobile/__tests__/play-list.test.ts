import { expect, mock, test } from 'bun:test';
import { MAKA } from '../data/play-model';

mock.module('react-native', () => ({ Platform: { select: (o: Record<string, unknown>) => o.default, OS: 'android' } }));
const { foldHeights, foldsFor, peopleIn, tableFor, TIGHT } = await import('../data/play-list');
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

test('alone, every game lacks one person', () => {
  expect(foldsFor({ people: 1, tables: [], me: 'a', truths: true }).every((f) => f.lacks === 1)).toBe(true);
  expect(foldsFor({ people: 2, tables: [], me: 'a', truths: true }).every((f) => f.lacks === 0)).toBe(true);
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

test('who counts as people in a group: not its bots, and nothing until they have loaded', () => {
  expect(peopleIn(undefined)).toBeUndefined();
  expect(peopleIn([])).toBeUndefined();
  expect(peopleIn([{}, { isBot: true }, {}])).toBe(2);
});

test('two truths and a lie is sent as messages, so it is offered only to whoever may write', async () => {
  expect(await Bun.file('components/chat/chat-games.tsx').text()).toContain('truths: canWrite');
});

const all = [MAKA, 'chess', 'checkers', 'connect4', 'truths'] as const;

test('at 640 tall it fits; with large type or a lower screen it scrolls', () => {
  expect(foldHeights({ space: 640 - 80 - 44, ids: all, fontScale: 1 }).scrolls).toBe(false);
  expect(foldHeights({ space: 640 - 80 - 44, ids: all, fontScale: 1.5 }).scrolls).toBe(true);
  expect(foldHeights({ space: 480 - 80 - 44, ids: all, fontScale: 1 }).scrolls).toBe(true);
});

test('what fits fills the space, and what scrolls gives each game its least', () => {
  for (const space of [516, 700, 1100]) {
    for (const ids of [all, all.slice(0, 4)]) {
      const { rows, scrolls } = foldHeights({ space, ids, fontScale: 1 });
      expect(scrolls).toBe(false);
      expect(rows.reduce((s, r) => s + r.h, 0)).toBeCloseTo(space, 5);
      expect(rows.flatMap((r) => r.ids)).toEqual([...ids]);
      expect(rows[2].ids).toEqual(['checkers', 'connect4']);
    }
  }
  const { rows } = foldHeights({ space: 356, ids: all, fontScale: 1 });
  expect(rows.map((r) => r.h)).toEqual([112, 112, 118, 72]);
});

test('with very large type the two that share a row take one each', () => {
  const { rows } = foldHeights({ space: 700, ids: all, fontScale: 1.6 });
  expect(rows.map((r) => r.ids)).toEqual([[MAKA], ['chess'], ['checkers'], ['connect4'], ['truths']]);
});

test('the lowest fold has room for its name and both its lines, in any room there is', () => {
  const ids = foldsFor({ people: 6, tables: [], me: undefined, truths: true }).map((f) => f.id);
  // Its margin above, the name, and two lines of 20 with what parts them.
  const least = (tight: boolean) => (tight ? 17 + 21 : 23 + 28) + 3 + 20 + 2 + 20;
  for (let space = 500; space <= 900; space += 5) {
    const last = foldHeights({ space, ids, fontScale: 1 }).rows.at(-1)!;
    expect(last.ids).toEqual(['truths']);
    expect(`${space}: ${last.h >= least(space < TIGHT)}`).toBe(`${space}: true`);
  }
});
