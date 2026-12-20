import { useSyncExternalStore } from 'react';

import { me, patchMe } from '@/data/api/users';

/**
 * Resharing a story you were mentioned in (#655), and the author's side of
 * it: whether the people they mention may.
 *
 * The default lives on the account, so every device agrees; this module only
 * keeps the last answer for the editor to start from.
 */

let reshareDefault = true;
let loaded = false;
let loading: Promise<boolean> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The account's default, as last read. On until the server says otherwise. */
export function getStoryReshareDefault(): boolean {
  return reshareDefault;
}

export function useStoryReshareDefault(): boolean {
  return useSyncExternalStore(subscribe, getStoryReshareDefault);
}

/** Read the default once per session; later calls answer from memory. */
export function loadStoryReshareDefault(force = false): Promise<boolean> {
  if (loaded && !force) return Promise.resolve(reshareDefault);
  if (loading) return loading;
  loading = me()
    .then((u) => {
      reshareDefault = u.story_mention_reshare !== false;
      loaded = true;
      emit();
      return reshareDefault;
    })
    .catch(() => reshareDefault)
    .finally(() => {
      loading = null;
    });
  return loading;
}

/** What a fresh read of the account (`me()`) said, so nobody asks again. */
export function noteStoryReshareDefault(on: boolean): void {
  loaded = true;
  if (on === reshareDefault) return;
  reshareDefault = on;
  emit();
}

/** Change the default. Optimistic; put back and rethrown when the server refuses. */
export async function setStoryReshareDefault(on: boolean): Promise<void> {
  const before = reshareDefault;
  reshareDefault = on;
  emit();
  try {
    await patchMe({ story_mention_reshare: on });
    loaded = true;
  } catch (e) {
    reshareDefault = before;
    emit();
    throw e;
  }
}

export function resetStoryReshare(): void {
  reshareDefault = true;
  loaded = false;
  loading = null;
  emit();
}
