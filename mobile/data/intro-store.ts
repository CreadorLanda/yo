import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { getCurrentUser } from './auth-store';
import { introDue, readSeen, seenAfter, wholeDeck, type IntroDeck, type IntroOffer } from './intro-cards';

/**
 * The cards on screen, if any, and what this device has already shown to each
 * account. What was seen stays after signing out: whoever comes back to the
 * same phone is not introduced to the app again.
 */
let open: IntroOffer | null = null;
let offered: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const keyOf = (userId: string) => `zwo.intro.v1.${userId}`;

/** Shows whoever is signed in what they are due, at most once while the app is open. */
export async function offerIntro(now = Date.now()): Promise<void> {
  const me = getCurrentUser();
  if (!me?.id || open || offered === me.id) return;
  offered = me.id;
  let seen;
  try {
    seen = readSeen(await SecureStore.getItemAsync(keyOf(me.id)));
  } catch {
    return;
  }
  const due = seen && introDue(me.created_at, seen, now);
  if (!due || open || getCurrentUser()?.id !== me.id) return;
  open = due;
  emit();
}

/** Asked for in the settings: the whole deck, seen or not. */
export function openIntro(deck: IntroDeck): void {
  open = wholeDeck(deck);
  emit();
}

export async function closeIntro(): Promise<void> {
  const was = open;
  if (!was) return;
  open = null;
  emit();
  const id = getCurrentUser()?.id;
  if (!id) return;
  try {
    const seen = readSeen(await SecureStore.getItemAsync(keyOf(id))) ?? { welcome: false, news: [] };
    await SecureStore.setItemAsync(keyOf(id), JSON.stringify(seenAfter(was.deck, seen)));
  } catch {
    /* seen twice at worst */
  }
}

/** Signing out takes the cards away without saying they were seen. */
export function resetIntro(): void {
  offered = null;
  if (!open) return;
  open = null;
  emit();
}

export const openedIntro = (): IntroOffer | null => open;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useIntro = (): IntroOffer | null => useSyncExternalStore(subscribe, openedIntro, openedIntro);
