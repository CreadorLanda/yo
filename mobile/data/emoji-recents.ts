import * as SecureStore from 'expo-secure-store';

import { getCurrentUser } from './auth-store';
import { withRecent } from './composer-emoji';

/** The emojis this person used last, on this phone only, like the recent stickers. */

const keyOf = () => `emojis.recents.v1.${getCurrentUser()?.id ?? 'anonymous'}`;

let recent: readonly string[] = [];
/** Whose they are: another account on the same phone has its own. */
let readFor: string | null = null;
const keep = (next: readonly string[]) => void (recent = next);

export async function loadEmojiRecents(): Promise<void> {
  const key = keyOf();
  if (readFor === key) return;
  readFor = key;
  keep([]);
  try {
    const kept: unknown = JSON.parse((await SecureStore.getItemAsync(key)) ?? '[]');
    // What was used while this was being read is newer.
    if (readFor === key && Array.isArray(kept)) keep([...recent].reverse().reduce(withRecent, kept.filter((e): e is string => typeof e === 'string')));
  } catch {
    /* start with none */
  }
}

export function noteEmoji(emoji: string): void {
  keep(withRecent(recent, emoji));
  void SecureStore.setItemAsync(keyOf(), JSON.stringify(recent)).catch(() => {});
}

export const recentEmojis = () => recent;

/** On sign-out, from memory only. */
export function forgetEmojis(): void {
  readFor = null;
  keep([]);
}
