/**
 * Web fallback key-value store for cryptographic material.
 *
 * The native app keeps secrets inside the SQLCipher-encrypted local database
 * (`data/db/secrets`), which is keyed from the OS keystore. The web build has
 * no local database (`@op-engineering/op-sqlite` is native-only; see #297),
 * so `getDB()` rejects and nothing can persist. Issue #298: the web client
 * then never publishes E2EE keys.
 *
 * On web we persist secrets in `localStorage` when available, otherwise in
 * process memory. NOTE (honest trade-off): localStorage is not encrypted at
 * rest and is scoped to the origin; any script running on the origin can read
 * it. Native remains the stronger platform. This is the minimum needed for
 * `ensureKeysPublished` to run on web after sign-in and for keys to survive a
 * reload, not a claim of parity with SQLCipher.
 */

export type WebStorage = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
};

export type WebSecretStore = {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
};

export function createWebSecretStore(storage: WebStorage | null, prefix = 'yo-secret:'): WebSecretStore {
  const memory = new Map<string, string>();
  const k = (key: string) => prefix + key;
  return {
    get(key) {
      if (storage) {
        try {
          return storage.getItem(k(key));
        } catch {
          /* fall through to memory */
        }
      }
      return memory.get(k(key)) ?? null;
    },
    set(key, value) {
      memory.set(k(key), value);
      if (storage) {
        try {
          storage.setItem(k(key), value);
        } catch {
          /* keep in-memory copy */
        }
      }
    },
    remove(key) {
      memory.delete(k(key));
      if (storage) {
        try {
          storage.removeItem(k(key));
        } catch {
          /* ignore */
        }
      }
    },
  };
}

/** `localStorage` if reachable, else null (SSR/private mode), never throws. */
export function defaultWebStorage(): WebStorage | null {
  try {
    const s = (globalThis as { localStorage?: WebStorage }).localStorage;
    if (s && typeof s.getItem === 'function' && typeof s.setItem === 'function') return s;
  } catch {
    /* ignore */
  }
  return null;
}
