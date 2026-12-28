import { describe, expect, mock, test } from 'bun:test';

import type { PlayTable } from '../data/api/play';

mock.module('react-native', () => ({ AppState: { addEventListener: () => ({ remove: () => {} }), currentState: 'active' } }));
const began: unknown[][] = [];
const never = async () => ({});
// What the server says next, and who sat down.
let answers: { can_run: boolean; can_sit: boolean; table: PlayTable | null }[] = [];
const sat: string[] = [];
const chose: [string, string[]][] = [];
const isWebTable = (t: { web?: unknown } | null | undefined) => !!t?.web;
mock.module('@/data/api/play', () => ({
  isWebTable, choosePlayers: async (id: string, ids: string[]) => void chose.push([id, ids]), changeSeat: never, joinWebTable: async (id: string, watch: boolean) => (sat.push(`${id}${watch ? ' to watch' : ''}`), {}), closeTable: never, getTable: never, heartbeatTable: never, joinTable: async (id: string) => (sat.push(id), { status: 'in' }), leaveTable: never, openAtPlace: async (...all: unknown[]) => (began.push(all), { table: null }), placeGame: async () => (answers.length > 1 ? answers.shift() : answers[0]),
}));
mock.module('@/data/api/client', () => ({ ApiError: class extends Error {} }));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));

const { emptyPlace, holdPlace, PLACE_SEATS, refreshPlace, reducePlace, seatedAt, shouldSit, withTable } = await import('../data/play-place');

const table = (over: Partial<PlayTable> = {}) =>
  ({ id: 't1', version: 1, people: [], now: new Date().toISOString(), ...over }) as unknown as PlayTable;
const people = (...ids: string[]) => ids.map((user_id, seat) => ({ user_id, seat })) as unknown as PlayTable['people'];
const call = { ...emptyPlace('call', 'chat-1'), canRun: true, canSit: true };
const opened = (t: PlayTable | null, over = {}) => ({ kind: 'call', place_id: 'chat-1', table_id: t?.id ?? 't1', table: t, ...over });

describe('the game of a call or a live', () => {
  test('appears for everyone there, and only for them', () => {
    expect(reducePlace(call, 'play.place', opened(table())).table?.id).toBe('t1');
    expect(reducePlace(call, 'play.place', opened(table(), { place_id: 'chat-2' }))).toBe(call);
    expect(reducePlace(call, 'play.place', opened(table(), { kind: 'live' }))).toBe(call);
  });

  test('a late update does not bring a closed game back, a new game does come up', () => {
    const on = reducePlace(call, 'play.place', opened(table({ version: 3 })));
    const off = reducePlace(on, 'play.place', opened(null));
    expect(off.table).toBeNull();
    expect(reducePlace(off, 'play.place', opened(table({ version: 4 }))).table).toBeNull();
    expect(reducePlace(off, 'play.place', opened(table({ id: 't2' }))).table?.id).toBe('t2');
  });

  test('closing the last game says nothing about the one on screen', () => {
    const on = reducePlace(call, 'play.place', opened(table({ id: 't2' })));
    expect(reducePlace(on, 'play.place', opened(null, { table_id: 't1' })).table?.id).toBe('t2');
  });

  test('an older picture never undoes a move', () => {
    const on = withTable(call, table({ version: 5 }));
    expect(withTable(on, table({ version: 4 })).table?.version).toBe(5);
    expect(reducePlace(on, 'play.table', { table: table({ version: 6 }) }).table?.version).toBe(6);
    expect(reducePlace(on, 'play.table', { table: table({ id: 'other', version: 9 }) })).toBe(on);
  });

  test('sits down by itself while there is room', () => {
    const on = withTable(call, table({ people: people('a') }));
    expect(shouldSit(on, 'me')).toBe(true);
    expect(shouldSit(withTable(call, table({ people: people('a', 'me') })), 'me')).toBe(false);
    const full = Array.from({ length: PLACE_SEATS }, (_, i) => `p${i}`);
    expect(shouldSit(withTable(call, table({ people: people(...full) })), 'me')).toBe(false);
    expect(shouldSit(call, 'me')).toBe(false);
  });

  test('who got up stays up, until the next game', () => {
    const up = { ...withTable(call, table({ people: people('a') })), standing: true };
    expect(shouldSit(up, 'me')).toBe(false);
    expect(withTable(up, table({ version: 2, people: people('a') })).standing).toBe(true);
    expect(shouldSit(withTable(up, table({ id: 't2', people: people('a') })), 'me')).toBe(true);
  });

  test('a viewer of a live never takes a seat', () => {
    const live = { ...emptyPlace('live', 'l1'), canRun: false, canSit: false };
    const on = reducePlace(live, 'play.place', { kind: 'live', place_id: 'l1', table_id: 't1', table: table({ people: people('host') }) });
    expect(on.table?.id).toBe('t1');
    expect(shouldSit(on, 'viewer')).toBe(false);
    expect(seatedAt(on, 'viewer')).toBe(false);
  });

  test('called to the stage while a game waits, one sits down even if the server was a moment late', async () => {
    const on = table({ people: people('host') });
    const off = { can_run: false, can_sit: false, table: on };
    answers = [off];
    const release = holdPlace('live', 'l9', () => false);
    await Bun.sleep(10);
    expect(sat).toEqual([]);
    answers = [off, { ...off, can_sit: true }];
    await refreshPlace('live', 'l9', true);
    expect(sat).toEqual(['t1']);
    release();
  });

  test('a game that runs in a page takes the place of the other, and everybody in a call is at its table', () => {
    const page = (over: object) => ({ ...table({ id: 'w1', people: people('a', 'b') }), game: 'web:trumuno', web: { id: 'trumuno', build: 'x', name: 'Trumuno', seats: 2 }, ...over }) as never;
    const house = withTable(call, table({ people: people('a') }));
    const on = reducePlace(house, 'play.web.place', { kind: 'call', place_id: house.id, table_id: 'w1', table: page({}) });
    expect([on.table, on.page?.id]).toEqual([null, 'w1']);
    // The two seats are taken, and one more comes to watch. Whoever got up watches too.
    expect(shouldSit(on, 'me')).toBe(true);
    expect(shouldSit({ ...on, standing: true }, 'me')).toBe(true);
    expect(shouldSit({ ...on, canSit: false }, 'me')).toBe(false);
    expect(seatedAt(on, 'b')).toBe(true);
    const later = reducePlace(on, 'play.table', { table: page({ version: 5 }) });
    expect(later.page?.version).toBe(5);
    expect(reducePlace(later, 'play.table', { table: page({ version: 4 }) }).page?.version).toBe(5);
    const over = reducePlace(later, 'play.web.place', { kind: 'call', place_id: house.id, table_id: 'w1', table: null });
    expect([over.table, over.page]).toEqual([null, null]);
    expect(reducePlace(over, 'play.web.place', { kind: 'call', place_id: house.id, table_id: 'w1', table: page({ version: 6 }) }).page).toBeNull();
  });

  test('a reaction shows once, and only at its table', () => {
    const on = withTable(call, table());
    const r = { id: 'r1', table_id: 't1', user_id: 'a', reaction: '🔥' };
    const once = reducePlace(on, 'play.reaction', r);
    expect(once.reactions).toHaveLength(1);
    expect(reducePlace(once, 'play.reaction', r)).toBe(once);
    expect(reducePlace(on, 'play.reaction', { ...r, id: 'r2', table_id: 'tx' })).toBe(on);
  });
});

describe('against whom', () => {
  const rivals = [{ id: 'landa', name: 'Landa' }, { id: 'bia', name: 'Bia' }];
  const { askRival, playersWith, rivalAsked } = require('../data/opponent') as typeof import('../data/opponent');
  const { startPlace, changeRival, rivalsOf } = require('../data/play-place') as typeof import('../data/play-place');
  /** What the sheet on the screen has to answer with. */
  const sheet = async () => {
    await Promise.resolve();
    return rivalAsked()!;
  };

  test('with two others in the call it is asked, and only those two sit', async () => {
    began.length = 0;
    const going = startPlace('call', 'c', 'web:trumuno', { seats: 2, rivals });
    (await sheet()).answer(['bia']);
    await going;
    expect(began).toEqual([['call', 'c', 'web:trumuno', undefined, ['me', 'bia']]]);
  });

  test('whoever thinks better of it opens nothing, and whoever does not mind leaves it to whoever comes', async () => {
    began.length = 0;
    let going = startPlace('call', 'c', 'chess', { rivals });
    (await sheet()).answer(null);
    await going;
    expect(began).toEqual([]);
    going = startPlace('call', 'c', 'chess', { rivals });
    (await sheet()).answer([]);
    await going;
    expect(began).toEqual([['call', 'c', 'chess', undefined, undefined]]);
  });

  test('nobody is asked about a game for many, nor with one other person', async () => {
    began.length = 0;
    await startPlace('call', 'c', 'web:leba', { seats: 8, rivals });
    await startPlace('call', 'c', 'chess', { rivals: rivals.slice(0, 1) });
    expect(began.map((b) => b[4])).toEqual([undefined, undefined]);
    expect(playersWith('me', [])).toBeUndefined();
    expect(await askRival([])).toEqual([]);
  });

  test('another opponent, from among those who watch', async () => {
    const web = { ...table({ host_id: 'me', max_players: 2, status: 'lobby', people: people('me', 'landa', 'bia') }), web: { id: 'trumuno', seats: 2 } };
    const p = { ...call, page: web } as unknown as typeof call;
    expect(rivalsOf(p).map((r) => r.id)).toEqual(['landa', 'bia']);
    expect(rivalsOf({ ...p, canRun: false })).toEqual([]);
    // Whoever was chosen did not come: the one who is here may have the seat.
    const two = { ...web, people: people('me', 'landa') };
    expect(rivalsOf({ ...p, page: two } as unknown as typeof call)).toEqual([]);
    expect(rivalsOf({ ...p, page: { ...two, players: ['me', 'landa'] } } as unknown as typeof call)).toEqual([]);
    expect(rivalsOf({ ...p, page: { ...two, players: ['me', 'bia'] } } as unknown as typeof call).map((r) => r.id)).toEqual(['landa']);
    expect(rivalsOf({ ...p, page: { ...web, host_id: 'landa' } } as unknown as typeof call)).toEqual([]);
    chose.length = 0;
    const going = changeRival(p, rivalsOf(p));
    (await sheet()).answer(['bia']);
    await going;
    expect(chose).toEqual([['t1', ['me', 'bia']]]);
  });
});
