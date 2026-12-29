import { expect, mock, test } from 'bun:test';

let ran: [string, unknown[]][] = [];
const tx = { execute: async (sql: string, args: unknown[] = []) => void ran.push([sql.trim().split(/\s+/).slice(0, 2).join(' '), args]) };
mock.module('@/data/db/index', () => ({ getDB: async () => ({ transaction: async (f: (t: typeof tx) => Promise<void>) => f(tx) }) }));
mock.module('@/data/db', () => ({ getDB: async () => ({ transaction: async (f: (t: typeof tx) => Promise<void>) => f(tx) }) }));
const { saveCachedChats } = await import('@/data/db/chats');
const chat = (id: string) => ({ id, type: 'direct', created_at: 'x' }) as never;

test('only what changed is written', async () => {
  const [a, b, c] = [chat('a'), chat('b'), chat('c')];
  await saveCachedChats([a, b, c], false);
  expect(ran.filter(([s]) => s === 'INSERT INTO')).toHaveLength(3);
  ran = [];
  // A message in the third: it comes first, and the others go down one place.
  await saveCachedChats([chat('c'), a, b], false, [a, b, c]);
  expect(ran.filter(([s]) => s === 'INSERT INTO').map(([, args]) => args[0])).toEqual(['c']);
  expect(ran.filter(([s]) => s === 'UPDATE chats').map(([, args]) => args)).toEqual([[1, 'a'], [2, 'b']]);
  ran = [];
  await saveCachedChats([chat('a'), b, c], false, [a, b, c]);
  expect(ran.map(([s]) => s)).toEqual(['DELETE FROM', 'INSERT INTO']);
});
