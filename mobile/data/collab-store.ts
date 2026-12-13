import { useSyncExternalStore } from 'react';

import {
  addCollabMembers,
  createCollab,
  deleteCollab,
  listMyCollabs,
  removeCollabMember,
  type StoryCollabDTO,
} from '@/data/api/stories';
import { refreshStories } from '@/data/story-store';

/**
 * The collaborative stories you may add to. Plain module over
 * useSyncExternalStore, like the other stores: the screen reads it, and each
 * action replaces the entry with what the server answers.
 */
let collabs: StoryCollabDTO[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useCollabs(): StoryCollabDTO[] {
  return useSyncExternalStore(subscribe, () => collabs);
}

export function collabsLoaded(): boolean {
  return loaded;
}

export async function refreshCollabs(): Promise<void> {
  collabs = (await listMyCollabs()) ?? [];
  loaded = true;
  emit();
}

function put(c: StoryCollabDTO) {
  collabs = [c, ...collabs.filter((x) => x.id !== c.id)];
  emit();
}

export async function startCollab(title: string, collaboratorIds: string[]): Promise<StoryCollabDTO> {
  const c = await createCollab({ title: title.trim(), collaborator_ids: collaboratorIds });
  put(c);
  return c;
}

export async function inviteToCollab(id: string, userIds: string[]): Promise<void> {
  const c = await addCollabMembers(id, userIds);
  collabs = collabs.map((x) => (x.id === c.id ? c : x));
  emit();
}

/**
 * The owner removing someone drops what they added from the story, so the feed
 * is read again. Leaving takes the collab off this list, and what you added
 * stays in the story.
 */
export async function removeFromCollab(id: string, userId: string, leaving: boolean): Promise<void> {
  await removeCollabMember(id, userId);
  if (leaving) {
    collabs = collabs.filter((x) => x.id !== id);
  } else {
    collabs = collabs.map((x) =>
      x.id === id ? { ...x, contributors: x.contributors.filter((p) => p.user_id !== userId) } : x,
    );
    void refreshStories().catch(() => {});
  }
  emit();
}

export async function endCollab(id: string): Promise<void> {
  await deleteCollab(id);
  collabs = collabs.filter((x) => x.id !== id);
  emit();
  void refreshStories().catch(() => {});
}

/** Drop everything on sign-out: the list belongs to the account that fetched it. */
export function resetCollabStore(): void {
  collabs = [];
  loaded = false;
  emit();
}
