import { useSyncExternalStore } from 'react';

import { listMoments, mapStoryDTO, setMoment, type MomentVisibility } from '@/data/api/stories';
import type { Story } from '@/data/mock';

/**
 * Moments: stories their authors keep on their profiles, of any age.
 *
 * One list per author, keyed by user id or `me`. The story viewer plays the
 * same list the grid shows, so opening a moment never mixes it into the
 * stories feed (where an expired story would not belong).
 */
export type MomentsState = { moments: Story[]; loading: boolean; loaded: boolean; error: boolean };

const EMPTY: MomentsState = { moments: [], loading: false, loaded: false, error: false };
const byAuthor = new Map<string, MomentsState>();
const listeners = new Set<() => void>();

function get(author: string): MomentsState {
  return byAuthor.get(author) ?? EMPTY;
}

function set(author: string, next: Partial<MomentsState>) {
  byAuthor.set(author, { ...get(author), ...next });
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useMoments(author: string | undefined): MomentsState {
  return useSyncExternalStore(subscribe, () => (author ? get(author) : EMPTY));
}

/** Whether an author's moments have been fetched at least once. */
export function getMomentsLoaded(author: string): boolean {
  return get(author).loaded;
}

/** The newest page. Older pages are not fetched yet: a page is 30 moments. */
export async function refreshMoments(author: string): Promise<void> {
  if (get(author).loading) return;
  set(author, { loading: true, error: false });
  try {
    const list = await listMoments(author);
    set(author, { moments: list.map(mapStoryDTO), loading: false, loaded: true });
  } catch {
    set(author, { loading: false, error: true });
  }
}

/**
 * Take one of my moments off my profile. The story itself stays up until it
 * expires. Optimistic: the tile goes at once and comes back if the server
 * refuses.
 */
export async function removeMyMoment(id: string): Promise<void> {
  const before = get('me').moments;
  set('me', { moments: before.filter((m) => m.id !== id) });
  try {
    await setMoment(id, '');
  } catch (e) {
    set('me', { moments: before });
    throw e;
  }
}

/** Change who sees one of my moments on my profile. */
export async function changeMyMomentAudience(id: string, visibility: MomentVisibility): Promise<void> {
  const before = get('me').moments;
  set('me', { moments: before.map((m) => (m.id === id ? { ...m, momentVisibility: visibility } : m)) });
  try {
    await setMoment(id, visibility);
  } catch (e) {
    set('me', { moments: before });
    throw e;
  }
}
