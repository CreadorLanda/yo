import { expect, test } from 'bun:test';
import { createWebSecretStore, type WebStorage } from '../data/db/web-secrets';

function memoryStorage(): WebStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

test('set/get/remove round-trip, namespaced', () => {
  const storage = memoryStorage();
  const store = createWebSecretStore(storage);
  store.set('keys', '{"a":1}');
  expect(store.get('keys')).toBe('{"a":1}');
  expect(storage.data.get('yo-secret:keys')).toBe('{"a":1}'); // not under a bare key
  expect(store.get('other')).toBeNull();
  store.remove('keys');
  expect(store.get('keys')).toBeNull();
});

test('falls back to in-memory when storage throws', () => {
  const throwing: WebStorage = {
    getItem() { throw new Error('denied'); },
    setItem() { throw new Error('denied'); },
    removeItem() { throw new Error('denied'); },
  };
  const store = createWebSecretStore(throwing);
  store.set('k', 'v');
  expect(store.get('k')).toBe('v'); // memory copy
  store.remove('k');
  expect(store.get('k')).toBeNull();
});

test('works with no storage at all (SSR/private mode)', () => {
  const store = createWebSecretStore(null);
  store.set('k', 'v');
  expect(store.get('k')).toBe('v');
});
