import * as SecureStore from 'expo-secure-store';

/**
 * The media keys of the recent direct chats, readable on a locked iPhone.
 *
 * A call answered from the lock screen has to be decrypted there, and the
 * session its key comes from opens only while the phone is unlocked. So the
 * key of the call, and nothing else, is kept here readable after the first
 * unlock: it opens that chat's calls, not its messages. iOS only, never leaves
 * the device, and is erased on sign-out.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};
const INDEX_KEY = 'call.key.index';
const itemKey = (chatId: string) => `call.key.${chatId}`;

/** Most chats kept. The index stays under the 2 KB the storage is meant for. */
export const MAX_CALL_KEYS = 50;

/** The kept list after `chats` (newest first) were seen, and what falls out. */
export function nextIndex(old: string[], chats: string[]): { index: string[]; dropped: string[] } {
  const all = [...new Set([...chats, ...old])];
  return { index: all.slice(0, MAX_CALL_KEYS), dropped: all.slice(MAX_CALL_KEYS) };
}

function parse(raw: string | null): string[] {
  try {
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

// One writer at a time: the index is read, changed and written back.
let queue: Promise<unknown> = Promise.resolve();
function serial(run: () => Promise<void>): Promise<void> {
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

// What this run already wrote, so every refresh of the list does not rewrite it.
const written = new Map<string, string>();

/** Keep these keys, newest chat first. */
export function saveCallKeys(userId: string, keys: { chatId: string; key: string }[]): Promise<void> {
  const changed = keys.filter((k) => written.get(k.chatId) !== k.key);
  if (changed.length === 0) return Promise.resolve();
  return serial(async () => {
    const old = parse(await SecureStore.getItemAsync(INDEX_KEY, OPTIONS));
    const { index, dropped } = nextIndex(old, keys.map((k) => k.chatId));
    // The index first: an item it does not name could never be erased.
    await SecureStore.setItemAsync(INDEX_KEY, JSON.stringify(index), OPTIONS);
    for (const { chatId, key } of changed) {
      if (!index.includes(chatId)) continue;
      await SecureStore.setItemAsync(itemKey(chatId), JSON.stringify({ u: userId, k: key }), OPTIONS);
      written.set(chatId, key);
    }
    for (const chatId of dropped) {
      written.delete(chatId);
      await SecureStore.deleteItemAsync(itemKey(chatId), OPTIONS).catch(() => undefined);
    }
  });
}

/** The key kept for this chat by this account, or null. */
export async function savedCallKey(userId: string, chatId: string): Promise<string | null> {
  try {
    const raw = await SecureStore.getItemAsync(itemKey(chatId), OPTIONS);
    const v = raw ? (JSON.parse(raw) as { u?: string; k?: string }) : null;
    return v?.u === userId && v.k ? v.k : null;
  } catch {
    return null;
  }
}

export function clearCallKeys(): Promise<void> {
  written.clear();
  return serial(async () => {
    for (const chatId of parse(await SecureStore.getItemAsync(INDEX_KEY, OPTIONS))) {
      await SecureStore.deleteItemAsync(itemKey(chatId), OPTIONS).catch(() => undefined);
    }
    await SecureStore.deleteItemAsync(INDEX_KEY, OPTIONS);
  }).catch(() => undefined);
}
