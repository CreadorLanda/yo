/**
 * The author's secret for a round: which statement is the lie, and the nonce
 * its commitment was made with. Only the author's device ever holds it, and it
 * has to survive a restart or a reload: without it the round can never be
 * revealed.
 *
 * Logic here takes the storage as a parameter so it is testable as plain
 * functions; `secureLieStore` is the real thing (SecureStore, like the other
 * device secrets). A key per game and round, plus an index so everything can be
 * wiped on sign-out.
 */

export type Lie = { lieIndex: number; nonce: string };

export interface LieStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

const INDEX_KEY = 'zwo_game_lie_index';
// SecureStore keys: letters, digits, '.', '-' and '_' only.
const safe = (s: string) => s.replace(/[^A-Za-z0-9]/g, '');
export const lieKey = (seed: string, round: number) => `zwo_game_lie_${safe(seed)}_${round}`;

async function readIndex(store: LieStore): Promise<string[]> {
  try {
    const raw = await store.get(INDEX_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveLie(store: LieStore, seed: string, round: number, lie: Lie): Promise<void> {
  const key = lieKey(seed, round);
  await store.set(key, JSON.stringify(lie));
  const index = await readIndex(store);
  if (!index.includes(key)) await store.set(INDEX_KEY, JSON.stringify([...index, key]));
}

export async function loadLie(store: LieStore, seed: string, round: number): Promise<Lie | null> {
  try {
    const raw = await store.get(lieKey(seed, round));
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<Lie>;
    return Number.isInteger(v.lieIndex) && typeof v.nonce === 'string' && v.nonce
      ? { lieIndex: v.lieIndex as number, nonce: v.nonce }
      : null;
  } catch {
    return null;
  }
}

export async function deleteLie(store: LieStore, seed: string, round: number): Promise<void> {
  const key = lieKey(seed, round);
  await store.remove(key);
  const index = await readIndex(store);
  if (index.includes(key)) await store.set(INDEX_KEY, JSON.stringify(index.filter((k) => k !== key)));
}

/** The secrets of one game only (by seed): finishing it must not touch another chat's. */
export async function clearGameLies(store: LieStore, seed: string): Promise<void> {
  const prefix = `zwo_game_lie_${safe(seed)}_`;
  const index = await readIndex(store);
  const mine = index.filter((k) => k.startsWith(prefix));
  await Promise.all(mine.map((k) => store.remove(k)));
  if (mine.length) await store.set(INDEX_KEY, JSON.stringify(index.filter((k) => !k.startsWith(prefix))));
}

/** Every stored secret of every game — on sign-out only. */
export async function clearLies(store: LieStore): Promise<void> {
  const index = await readIndex(store);
  await Promise.all(index.map((k) => store.remove(k)));
  await store.remove(INDEX_KEY);
}

/** The real store. Loaded lazily to keep the native module out of pure tests. */
export const secureLieStore: LieStore = {
  async get(key) {
    const SecureStore = await import('expo-secure-store');
    return SecureStore.getItemAsync(key);
  },
  async set(key, value) {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.setItemAsync(key, value);
  },
  async remove(key) {
    const SecureStore = await import('expo-secure-store');
    await SecureStore.deleteItemAsync(key);
  },
};
