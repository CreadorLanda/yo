import * as SecureStore from 'expo-secure-store';

/**
 * Which one-off PIN reminders this device has already shown, per account.
 *
 * Device-local bookkeeping only — it records that a card was seen, never a
 * PIN. Keyed by user id so signing in as someone else on the same phone
 * starts with their own (empty) history instead of inheriting a stranger's
 * silence.
 */

const KEY = 'account-pin.reminders.v1';

type Stored = { userId: string; shown: string[] };

async function read(userId: string): Promise<Set<string>> {
  try {
    const raw = await SecureStore.getItemAsync(KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as Stored;
    if (parsed.userId !== userId || !Array.isArray(parsed.shown)) return new Set();
    return new Set(parsed.shown);
  } catch {
    return new Set();
  }
}

export async function getShownPinReminders(userId: string): Promise<Set<string>> {
  return read(userId);
}

export async function markPinReminderShown(userId: string, stage: string): Promise<void> {
  try {
    const shown = await read(userId);
    shown.add(stage);
    await SecureStore.setItemAsync(KEY, JSON.stringify({ userId, shown: [...shown] } satisfies Stored));
  } catch {
    /* a reminder seen twice beats a sign-out that hangs on bookkeeping */
  }
}

export async function clearPinReminderState(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(KEY);
  } catch {
    /* already gone */
  }
}
