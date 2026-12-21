import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { rememberPlayed } from '@/data/msn-fun';

/**
 * Winks on this device (#126): whether they play by themselves when read, and
 * which ones already have.
 *
 * Both are device-local. Playing animations is about this screen, the way
 * reduced motion is, and the list of played winks only exists so the same one
 * does not play again after a restart. It holds message ids, never content.
 */

const AUTOPLAY_KEY = 'zwo.winks.autoplay.v1';
const PLAYED_KEY = 'zwo.winks.played.v1';

let autoplay = true;
let played: string[] = [];
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Read what is stored, once. Safe to call from anywhere, any number of times. */
export function bootstrapWinkPrefs(): Promise<void> {
  if (loaded) return loaded;
  loaded = (async () => {
    try {
      const [rawAutoplay, rawPlayed] = await Promise.all([
        SecureStore.getItemAsync(AUTOPLAY_KEY),
        SecureStore.getItemAsync(PLAYED_KEY),
      ]);
      if (rawAutoplay === '0') autoplay = false;
      const list = rawPlayed ? (JSON.parse(rawPlayed) as unknown) : [];
      if (Array.isArray(list)) played = list.filter((id): id is string => typeof id === 'string');
    } catch {
      // Unreadable storage: winks play, and at worst one plays twice.
    }
    emit();
  })();
  return loaded;
}

export function getWinkAutoplay(): boolean {
  return autoplay;
}

/** On by default. Off: winks wait in the thread for "Play again". */
export function useWinkAutoplay(): boolean {
  return useSyncExternalStore(subscribe, getWinkAutoplay);
}

export async function setWinkAutoplay(on: boolean): Promise<void> {
  autoplay = on;
  emit();
  try {
    await SecureStore.setItemAsync(AUTOPLAY_KEY, on ? '1' : '0');
  } catch {
    /* kept for this session at least */
  }
}

export function wasWinkPlayed(messageId: string): boolean {
  return played.includes(messageId);
}

export function markWinksPlayed(messageIds: string[]): void {
  if (messageIds.length === 0) return;
  played = rememberPlayed(played, messageIds);
  SecureStore.setItemAsync(PLAYED_KEY, JSON.stringify(played)).catch(() => {});
}

/** Sign-out: another account on this phone starts with its own list. */
export async function resetWinkPlayed(): Promise<void> {
  played = [];
  try {
    await SecureStore.deleteItemAsync(PLAYED_KEY);
  } catch {
    /* already gone */
  }
}
