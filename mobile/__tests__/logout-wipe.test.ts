import { expect, mock, test } from 'bun:test';

const secrets = new Map<string, string>([
  ['e2ee.device_keys.v1.ana', '{"identitySecret":"keep-me-not"}'],
  ['e2ee.group.v1.ana.chat.rui.1', '{"key":"group"}'],
]);
const tables: Record<string, unknown[]> = {
  messages: [1],
  chats: [1],
  sync_cursors: [1],
  outbox: [1],
  secrets: [...secrets.keys()],
};
let dbKey: string | null = 'sqlcipher-key';
let closed = false;

mock.module('@/data/db', () => ({
  DB_NAME: 'socialize.db',
  getDB: async () => ({
    transaction: async (fn: (tx: { execute: (sql: string) => Promise<void> }) => Promise<void>) => {
      await fn({
        execute: async (sql: string) => {
          const m = /DELETE FROM (\w+)/.exec(sql);
          if (m) {
            tables[m[1]] = [];
            if (m[1] === 'secrets') secrets.clear();
          }
        },
      });
    },
  }),
  closeDB: async () => {
    closed = true;
  },
}));
mock.module('@/data/db/key', () => ({
  clearDatabaseKey: async () => {
    dbKey = null;
  },
}));
mock.module('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///tmp/',
  deleteAsync: async () => {},
}));

const { wipeLocalHistory } = await import('@/data/db/messages');

test('logout completo limpa secrets e a chave SQLCipher', async () => {
  await wipeLocalHistory();
  expect(tables.messages).toEqual([]);
  expect(tables.secrets).toEqual([]);
  expect(secrets.size).toBe(0);
  expect(closed).toBe(true);
  expect(dbKey).toBeNull();
});
