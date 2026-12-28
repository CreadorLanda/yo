import { beforeEach, expect, mock, test } from 'bun:test';

/**
 * Signing out against a stand-in for the database library that behaves as
 * SQLCipher does: a file opens with the key it was made with and no other
 * ("file is not a database"), and it is not in the documents folder.
 */
type File = { key: string; rows: Map<string, string> };
const disk = new Map<string, File>();
const keychain = new Map<string, string>();
let failDelete = false;

mock.module('@/data/outbox-files', () => ({ whereNow: (uri: string) => uri }));
mock.module('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  getItemAsync: async (k: string) => keychain.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void keychain.set(k, v),
  deleteItemAsync: async (k: string) => void keychain.delete(k),
}));
let made = 0;
mock.module('expo-crypto', () => ({ getRandomBytes: (n: number) => new Uint8Array(n).fill((made += 1)) }));
mock.module('expo-file-system/legacy', () => ({ documentDirectory: 'file:///documents/', deleteAsync: async () => {} }));
mock.module('@op-engineering/op-sqlite', () => ({
  isSQLCipher: () => true,
  open: ({ name, encryptionKey }: { name: string; encryptionKey: string }) => {
    let closed = false;
    const file = () => {
      if (closed) throw new Error('database is closed');
      if (!disk.has(name)) disk.set(name, { key: encryptionKey, rows: new Map() });
      const f = disk.get(name)!;
      if (f.key !== encryptionKey) throw new Error('file is not a database');
      return f;
    };
    const execute = async (sql: string, args: string[] = []) => {
      const { rows } = file();
      if (sql.startsWith('INSERT INTO secrets')) rows.set(args[0], args[1]);
      if (sql.startsWith('DELETE FROM secrets')) rows.clear();
      if (sql.startsWith('SELECT value')) return { rows: rows.has(args[0]) ? [{ value: rows.get(args[0]) }] : [] };
      return { rows: [] };
    };
    return {
      execute,
      transaction: async (run: (tx: { execute: typeof execute }) => Promise<void>) => run({ execute }),
      close: () => (closed = true),
      delete: () => {
        if (failDelete) throw new Error('db file not found');
        closed = true;
        disk.delete(name);
      },
    };
  },
}));

const { wipeLocalHistory } = await import('@/data/db/messages');
const { getSecret, setSecret } = await import('@/data/db/secrets');
const KEYS = 'e2ee.device_keys.v1.ana';

beforeEach(async () => {
  failDelete = false;
  await setSecret(KEYS, '{"identitySecret":"keep-me-not"}');
});

test('logout completo limpa os segredos, o ficheiro e a chave SQLCipher', async () => {
  const before = keychain.get('db.sqlcipher.key.v1');
  await wipeLocalHistory();
  expect(disk.size).toBe(0);
  expect(keychain.has('db.sqlcipher.key.v1')).toBe(false);
  expect(await getSecret(KEYS)).toBeNull();
  expect(keychain.get('db.sqlcipher.key.v1')).not.toBe(before);
});

test('quem entra a seguir tem uma base de dados que abre', async () => {
  await wipeLocalHistory();
  await setSecret(KEYS, 'novas');
  expect(await getSecret(KEYS)).toBe('novas');
});

test('o que é escrito enquanto se sai não fica com a chave que vai fora', async () => {
  const leaving = wipeLocalHistory();
  await Promise.all([leaving, ...Array.from({ length: 5 }, (_, i) => setSecret(`k${i}`, 'v').catch(() => {}))]);
  expect([...disk.values()].every((f) => f.key === keychain.get('db.sqlcipher.key.v1'))).toBe(true);
  await setSecret(KEYS, 'novas');
  expect(await getSecret(KEYS)).toBe('novas');
});

test('se o ficheiro não puder ser apagado, a chave fica com ele', async () => {
  failDelete = true;
  await wipeLocalHistory().catch(() => {});
  // Emptied, and still a database.
  expect(await getSecret(KEYS)).toBeNull();
  await setSecret(KEYS, 'novas');
  expect(await getSecret(KEYS)).toBe('novas');
});
