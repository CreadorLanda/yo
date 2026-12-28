import { beforeEach, expect, mock, test } from 'bun:test';
import { MAKA } from '../data/play-model';

const calls: string[] = [];
const bodies: unknown[] = [];
/** What each address answers: a value, or an error to throw. */
let answers: Record<string, unknown> = {};
const answer = async (method: string, path: string) => {
  calls.push(`${method} ${path}`);
  const found = answers[path];
  if (found === undefined || found instanceof Error) throw found ?? new Error(`nothing at ${path}`);
  return found;
};
mock.module('@/data/api/client', () => ({
  api: { post: (path: string, body?: unknown) => (bodies.push(body), answer('POST', path)), get: (path: string) => answer('GET', path) },
  ApiError: class extends Error {},
}));
const went: string[] = [];
mock.module('expo-router', () => ({ router: { push: (path: string) => went.push(path) } }));
const shown: string[] = [];
mock.module('@/data/play-store', () => ({ showTable: (t: { id: string }) => shown.push(t.id) }));

mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
const { goToGame } = await import('../data/play-meet');

const told: [string, boolean][] = [];
const tell = (game: string, opened: boolean) => void told.push([game, opened]);
const MEET = '/api/play/chats/c1';

beforeEach(() => {
  calls.length = went.length = shown.length = told.length = 0;
  answers = {};
});

test('a tap that opens a table tells the chat, whether it was on the list or on a card', async () => {
  answers[MEET] = { id: 't1', opened: true };
  await goToGame({ chatId: 'c1', game: 'chess', tell });
  expect(told).toEqual([['chess', true]]);
  expect([shown, went]).toEqual([['t1'], ['/play/t1']]);
});

test('a tap that finds a table tells nobody that it opened one', async () => {
  answers[MEET] = { id: 't1', opened: false };
  await goToGame({ chatId: 'c1', game: 'chess', tell });
  expect(told).toEqual([['chess', false]]);
});

test('the table that was shown is the one to sit at, not the fullest one', async () => {
  answers['/api/play/tables/mine/join'] = { requested: false, table: { id: 'mine' } };
  answers[MEET] = { id: 'other', opened: false };
  await goToGame({ chatId: 'c1', game: 'chess', seat: 'mine', tell });
  expect(went).toEqual(['/play/mine']);
  expect(calls).toEqual(['POST /api/play/tables/mine/join']);
});

test('if it closed or filled up meanwhile, another table will do, without an error', async () => {
  answers['/api/play/tables/gone/join'] = new Error('no_table');
  answers[MEET] = { id: 't2', opened: true };
  await goToGame({ chatId: 'c1', game: MAKA, seat: 'gone', tell });
  expect(went).toEqual(['/play/t2']);
  expect(told).toEqual([[MAKA, true]]);
});

test('without a network it says so, and nobody is told or taken anywhere', async () => {
  await expect(goToGame({ chatId: 'c1', game: MAKA, seat: 'gone', tell })).rejects.toThrow();
  expect([told, went, shown]).toEqual([[], [], []]);
});

test('the list and the card go the same way, and the chat decides who may tell', async () => {
  for (const file of ['components/chat/chat-games.tsx', 'components/play/chat-game-card.tsx']) {
    const src = await Bun.file(file).text();
    expect(src).toContain('goToGame(');
    expect(src).not.toContain('meetInChat');
  }
  const chat = await Bun.file('app/chat/[id].tsx').text();
  expect(chat).toContain('sendsCard({ opened, canWrite: canCompose, gameAllowed })');
});

test('in a group the opponent is chosen, and is called to the table', async () => {
  const { rivalAsked } = await import('../data/opponent');
  answers = { [MEET]: { id: 't9', opened: true }, '/api/play/tables/t9/invite': {} };
  bodies.length = 0;
  const going = goToGame({ chatId: 'c1', game: 'chess', tell, rivals: [{ id: 'landa', name: 'Landa' }, { id: 'bia', name: 'Bia' }] });
  await Promise.resolve();
  rivalAsked()!.answer(['landa']);
  await going;
  expect(bodies).toEqual([{ game: 'chess', players: ['me', 'landa'] }, { user_ids: ['landa'] }]);
  expect(went).toEqual(['/play/t9']);
});
