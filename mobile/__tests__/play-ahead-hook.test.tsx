import { afterEach, expect, test } from 'bun:test';
import React from 'react';
import { act, create } from 'react-test-renderer';

import type { Connect4View, PlayMove, PlayTable } from '../data/api/play';
import { usePlayAhead } from '../hooks/use-play-ahead';

/** What is on screen between my move and the server’s answer. */
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const table = (board: string, plies: number, more: object = {}) =>
  ({
    id: 't', version: plies, game: 'connect4', status: 'playing', people: [],
    match: { turn: plies % 2 ? 'you' : 'me', over: false, view: { players: ['me', 'you'], side: 0, bank_ms: [1, 1], draw_by: -1, plies, board, last: -1, legal: plies % 2 ? [] : [0, 1] }, ...more },
  }) as unknown as PlayTable;
const empty = '.'.repeat(42);
const mine = '.'.repeat(35) + '0' + '.'.repeat(6);

let seen: ReturnType<typeof usePlayAhead>;
let made: ReturnType<typeof create> | null = null;
const sent: PlayMove[] = [];
let answer: (ok: boolean) => void = () => {};
const onMove = (m: PlayMove) => { sent.push(m); return new Promise<boolean>((ok) => { answer = ok; }); };
function Page({ t }: { t: PlayTable }) { seen = usePlayAhead(t, 'me', 0, onMove); return null; }
const show = (t: PlayTable) => act(() => { if (made) made.update(<Page t={t} />); else made = create(<Page t={t} />); });
const board = () => (seen.table.match!.view as Connect4View).board;
afterEach(() => { act(() => made?.unmount()); made = null; sent.length = 0; });

test('it is there at once, stamped with its turn, and stays when the server agrees', async () => {
  show(table(empty, 4));
  act(() => { void seen.move({ type: 'drop', col: 0 }); });
  expect(board()).toBe(mine);
  expect(sent).toEqual([{ type: 'drop', col: 0, ply: 4 }]);
  await act(async () => answer(true));
  expect(board()).toBe(mine); // answered, and the table is still on its way
  const next = table(mine, 5);
  show(next);
  expect(seen.table).toBe(next);
});

test('refused, it goes back', async () => {
  show(table(empty, 4));
  let ok: boolean | undefined;
  act(() => { void seen.move({ type: 'drop', col: 0 }).then((r) => { ok = r; }); });
  await act(async () => answer(false));
  expect([board(), ok]).toEqual([empty, false]);
});

test('an update about something else does not take it back', () => {
  show(table(empty, 4));
  act(() => { void seen.move({ type: 'drop', col: 0 }); });
  show({ ...table(empty, 4), people: [], version: 9 } as PlayTable);
  expect(board()).toBe(mine);
});

test('what cannot be told here is sent as it is, and shown when it comes', () => {
  const t = table(empty, 4);
  show(t);
  act(() => { void seen.move({ type: 'resign' }); });
  expect([sent, seen.table]).toEqual([[{ type: 'resign' }], t]);
});

test('it is not made again when the turn comes round', async () => {
  show(table(empty, 4));
  act(() => { void seen.move({ type: 'drop', col: 0 }); });
  await act(async () => answer(true));
  show(table(mine, 5));
  const back = table(mine.slice(0, 41) + '1', 6);
  show(back);
  expect(seen.table).toBe(back);
});

test('a new game at the table forgets what was on its way', () => {
  show(table(empty, 4));
  act(() => { void seen.move({ type: 'drop', col: 0 }); });
  const again = table(empty, 0);
  show(again);
  expect(seen.table).toBe(again);
});

test('an old move that fails late does not take a newer one off the board', async () => {
  show(table(empty, 4));
  act(() => { void seen.move({ type: 'drop', col: 0 }); });
  const first = answer;
  // The server had it after all, and the other one has answered.
  show(table(mine.slice(0, 41) + '1', 6));
  act(() => { void seen.move({ type: 'drop', col: 1 }); });
  const mineNow = board();
  expect(mineNow).not.toBe(mine.slice(0, 41) + '1');
  await act(async () => first(false));
  expect(board()).toBe(mineNow);
  await act(async () => answer(false));
  expect(board()).toBe(mine.slice(0, 41) + '1');
});
