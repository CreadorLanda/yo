import { expect, test } from 'bun:test';

import { clearGameLies, clearLies, deleteLie, lieKey, loadLie, saveLie, type LieStore } from '../data/game-secrets';

function memoryStore(): LieStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => void data.set(k, v),
    remove: async (k) => void data.delete(k),
  };
}

test('a saved lie survives a reload (a new read of the same store)', async () => {
  const store = memoryStore();
  await saveLie(store, 'seed1', 2, { lieIndex: 1, nonce: 'abc' });
  expect(await loadLie(store, 'seed1', 2)).toEqual({ lieIndex: 1, nonce: 'abc' });
});

test('secrets are per game and per round', async () => {
  const store = memoryStore();
  await saveLie(store, 'seed1', 1, { lieIndex: 0, nonce: 'a' });
  expect(await loadLie(store, 'seed1', 2)).toBeNull();
  expect(await loadLie(store, 'seed2', 1)).toBeNull();
});

test('keys only use characters SecureStore allows', () => {
  expect(lieKey('a:b/c d', 3)).toMatch(/^[A-Za-z0-9._-]+$/);
});

test('delete removes the secret and its index entry', async () => {
  const store = memoryStore();
  await saveLie(store, 's', 1, { lieIndex: 0, nonce: 'a' });
  await saveLie(store, 's', 2, { lieIndex: 2, nonce: 'b' });
  await deleteLie(store, 's', 1);
  expect(await loadLie(store, 's', 1)).toBeNull();
  expect(await loadLie(store, 's', 2)).not.toBeNull();
});

test('clear wipes every secret and the index (sign-out, game over)', async () => {
  const store = memoryStore();
  await saveLie(store, 's', 1, { lieIndex: 0, nonce: 'a' });
  await saveLie(store, 't', 1, { lieIndex: 1, nonce: 'b' });
  await clearLies(store);
  expect(store.data.size).toBe(0);
});

test('corrupt stored values read as lost, not as a crash', async () => {
  const store = memoryStore();
  store.data.set(lieKey('s', 1), '{nope');
  expect(await loadLie(store, 's', 1)).toBeNull();
  store.data.set(lieKey('s', 2), JSON.stringify({ lieIndex: 'x', nonce: 1 }));
  expect(await loadLie(store, 's', 2)).toBeNull();
});

test('finishing one game keeps the secrets of another running game', async () => {
  const store = memoryStore();
  await saveLie(store, 'gameA', 1, { lieIndex: 0, nonce: 'a' });
  await saveLie(store, 'gameA', 2, { lieIndex: 1, nonce: 'b' });
  await saveLie(store, 'gameB', 3, { lieIndex: 2, nonce: 'c' });
  await clearGameLies(store, 'gameA');
  expect(await loadLie(store, 'gameA', 1)).toBeNull();
  expect(await loadLie(store, 'gameA', 2)).toBeNull();
  expect(await loadLie(store, 'gameB', 3)).toEqual({ lieIndex: 2, nonce: 'c' });
  // The index still knows gameB, so sign-out can wipe it.
  await clearLies(store);
  expect(await loadLie(store, 'gameB', 3)).toBeNull();
});
