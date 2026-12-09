import { useSyncExternalStore } from 'react';

import type { PickablePerson } from '@/components/ui/people-picker';
import {
  getCloseFriends,
  patchCloseFriends,
  putCloseFriends,
  type CloseFriendsDTO,
} from '@/data/api/stories';

/**
 * Your close-friends list: who is on it, and the ring colour, name and emoji
 * its stories carry.
 *
 * The server picks the colour at random the first time the list is read; the
 * author can change it. `null` is "not loaded yet".
 */
export type CloseFriends = {
  name: string;
  emoji: string;
  color: string;
  friends: PickablePerson[];
};

let state: CloseFriends | null = null;
const listeners = new Set<() => void>();

function set(next: CloseFriends | null) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function getState(): CloseFriends | null {
  return state;
}

export function useCloseFriends(): CloseFriends | null {
  return useSyncExternalStore(subscribe, getState, getState);
}

function fromDTO(d: CloseFriendsDTO): CloseFriends {
  return {
    name: d.name ?? '',
    emoji: d.emoji ?? '',
    color: d.color,
    friends: (d.friends ?? []).map((f) => ({
      id: f.id,
      name: f.display_name || f.username,
      username: f.username,
      avatarUri: f.avatar_uri,
    })),
  };
}

export async function refreshCloseFriends(): Promise<CloseFriends | null> {
  try {
    const res = await getCloseFriends();
    if (res) set(fromDTO(res));
  } catch {
    // Kept as it was: the share step still works, it just cannot show the list.
  }
  return state;
}

/** Replaces who is on the list. Throws when the server refuses. */
export async function saveCloseFriends(people: PickablePerson[]): Promise<void> {
  const res = await putCloseFriends(people.map((p) => p.id));
  if (res) set(fromDTO(res));
}

/** Changes the colour, name or emoji. Throws when the server refuses. */
export async function saveCloseLook(look: { name?: string; emoji?: string; color?: string }): Promise<void> {
  const res = await patchCloseFriends(look);
  if (res) set(fromDTO(res));
}

/** Signing out forgets the list. */
export function resetCloseFriends() {
  set(null);
}
