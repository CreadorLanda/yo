import * as SecureStore from 'expo-secure-store';

import {
  dmItemKey,
  dmItemValue,
  groupItemKey,
  groupItemValue,
  indexWith,
  lockChanges,
  lockItemKey,
  parseIndex,
  PUSH_ACCESS_GROUP,
  PUSH_INDEX_KEY,
  PUSH_KEYCHAIN_SERVICE,
} from '@/data/push-keys-policy';

/**
 * The copy of keys the iPhone notification extension reads (#477); see
 * push-keys-policy for what it holds and why.
 *
 * Readable after the first unlock, which is the point: the extension runs with
 * the phone locked. That is weaker than the app's own storage, which opens only
 * while unlocked, and it never leaves this device (no backup, no new phone).
 *
 * Everything here is best effort and iOS only. A failure costs one generic
 * "New message" and must never reach a send or a read.
 */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: PUSH_KEYCHAIN_SERVICE,
  accessGroup: PUSH_ACCESS_GROUP,
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

// react-native is read lazily and guarded: this module is reached from the
// crypto code, which unit tests load outside React Native.
let iosCache: boolean | null = null;
function isIOS(): boolean {
  if (iosCache == null) {
    try {
      iosCache = (require('react-native') as typeof import('react-native')).Platform.OS === 'ios';
    } catch {
      iosCache = false;
    }
  }
  return iosCache;
}

// One writer at a time: the index is read, changed and written back.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(run: () => Promise<T>): Promise<T | void> {
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next.catch(() => undefined);
}

// What this run already copied, so reading a thread does not rewrite it.
const written = new Map<string, string>();
let lockedNow: Set<string> | null = null;

async function put(key: string, value: string): Promise<void> {
  if (written.get(key) === value) return;
  const { index, dropped } = indexWith(parseIndex(await SecureStore.getItemAsync(PUSH_INDEX_KEY, OPTIONS)), key);
  await SecureStore.setItemAsync(key, value, OPTIONS);
  await SecureStore.setItemAsync(PUSH_INDEX_KEY, JSON.stringify(index), OPTIONS);
  written.set(key, value);
  for (const old of dropped) {
    written.delete(old);
    await SecureStore.deleteItemAsync(old, OPTIONS).catch(() => undefined);
  }
}

export function mirrorDirectSession(peerUserId: string, rootKey: string, pastRoots?: string[]): void {
  if (!isIOS()) return;
  void serial(() => put(dmItemKey(peerUserId), dmItemValue(rootKey, pastRoots)));
}

export function mirrorGroupKey(chatId: string, senderId: string, epoch: number, key: string): void {
  if (!isIOS()) return;
  void serial(() => put(groupItemKey(chatId, senderId, epoch), groupItemValue(key)));
}

/** Keeps the locked-chat markers in step with the chats locked on this device. */
export function mirrorLockedChats(ids: Iterable<string>): void {
  if (!isIOS()) return;
  const now = new Set(ids);
  const { add, remove } = lockChanges(lockedNow ?? [], now);
  lockedNow = now;
  void serial(async () => {
    for (const id of add) await put(lockItemKey(id), '1');
    for (const id of remove) {
      await SecureStore.deleteItemAsync(lockItemKey(id), OPTIONS);
      written.delete(lockItemKey(id));
      const index = parseIndex(await SecureStore.getItemAsync(PUSH_INDEX_KEY, OPTIONS)).filter((k) => k !== lockItemKey(id));
      await SecureStore.setItemAsync(PUSH_INDEX_KEY, JSON.stringify(index), OPTIONS);
    }
  });
}

/** On sign-out: nothing of this account stays readable to the extension. */
export function clearPushKeys(): void {
  if (!isIOS()) return;
  written.clear();
  lockedNow = null;
  void serial(async () => {
    for (const key of parseIndex(await SecureStore.getItemAsync(PUSH_INDEX_KEY, OPTIONS))) {
      await SecureStore.deleteItemAsync(key, OPTIONS).catch(() => undefined);
    }
    await SecureStore.deleteItemAsync(PUSH_INDEX_KEY, OPTIONS);
  });
}
