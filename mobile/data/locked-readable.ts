/**
 * Moving keychain items to "readable after the first unlock" (iPhone).
 *
 * The session was stored readable only while the phone is unlocked, so a call
 * answered from the lock screen had no session and opened nothing. The keychain
 * keeps the rule an item was created with: writing a new value to an existing
 * item does not change it, so the item is removed and created again.
 *
 * Pure: the storage is passed in, so a failure half way is tested here and not
 * on somebody's phone.
 */
export type LockedReadableStore = {
  get: (key: string) => Promise<string | null>;
  /** Creates (or updates) the item, readable after the first unlock. */
  set: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
};

export async function makeReadableWhileLocked(
  store: LockedReadableStore,
  keys: readonly string[],
  marker: string,
): Promise<void> {
  if ((await store.get(marker)) === '1') return;
  for (const key of keys) {
    const value = await store.get(key);
    if (value == null) continue;
    await store.remove(key);
    try {
      await store.set(key, value);
    } catch {
      // The value is in hand and nowhere else: losing it signs the person out.
      await store.set(key, value);
    }
  }
  await store.set(marker, '1');
}
