import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import {
  acceptCollab,
  addCollabMembers,
  createCollab,
  deleteCollab,
  listMyCollabs,
  removeCollabMember,
  type StoryCollabDTO,
} from '@/data/api/stories';
import { createCollabList } from '@/data/collab-list';
import { refreshStories } from '@/data/story-store';

/**
 * The collaborative stories you are in or invited to. Plain module over
 * useSyncExternalStore, like the other stores: the screen reads it, and each
 * action replaces the entry with what the server answers. The list itself,
 * and how it drops answers meant for an account that has signed out, is in
 * collab-list.
 */
const list = createCollabList(
  {
    list: listMyCollabs,
    create: createCollab,
    addMembers: addCollabMembers,
    accept: acceptCollab,
    removeMember: removeCollabMember,
    end: deleteCollab,
  },
  () => void refreshStories().catch(() => {}),
);

/**
 * A collab leaves the list when it ends, like a story leaves the feed: a timer
 * set for the next one to end, and a check when the app comes back to the
 * front, since timers stop in the background.
 */
let expiryTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleExpiry() {
  if (expiryTimer) clearTimeout(expiryTimer);
  expiryTimer = null;
  const next = list.nextExpiry();
  if (next === null) return;
  // A timer this long is held back on Android; an hour is enough to notice.
  const wait = Math.min(Math.max(0, next - Date.now()) + 500, 60 * 60 * 1000);
  expiryTimer = setTimeout(() => {
    expiryTimer = null;
    list.dropExpired();
    scheduleExpiry();
  }, wait);
}

list.subscribe(scheduleExpiry);
AppState.addEventListener('change', (state) => {
  if (state === 'active') list.dropExpired();
});

export function useCollabs(): StoryCollabDTO[] {
  return useSyncExternalStore(list.subscribe, list.current);
}

export function collabsLoaded(): boolean {
  return list.loaded();
}

export const refreshCollabs = (): Promise<void> => list.refresh();

/** The new collab, or null when the account changed while it was created. */
export const startCollab = (title: string, collaboratorIds: string[]): Promise<StoryCollabDTO | null> =>
  list.start(title, collaboratorIds);

export const inviteToCollab = (id: string, userIds: string[]): Promise<void> => list.invite(id, userIds);

/** Say yes to an invite: from then on you can add to the story. */
export const acceptCollabInvite = (id: string): Promise<boolean> => list.accept(id);

/**
 * The owner removing someone drops what they added from the story; leaving,
 * or declining an invite, takes the collab off your list.
 */
export const removeFromCollab = (id: string, userId: string, leaving: boolean): Promise<void> =>
  list.remove(id, userId, leaving);

export const endCollab = (id: string): Promise<void> => list.end(id);

/** Drop everything on sign-out: the list belongs to the account that fetched it. */
export function resetCollabStore(): void {
  list.reset();
}

/**
 * Someone changed a collaborative story you are in (an invite, an answer, a
 * new part, its end): refetch, so the screen and the badge follow without a
 * pull (#654). Returns true when the event was ours, like the other handlers.
 */
export function handleCollabEvent(type: string | undefined): boolean {
  if (type !== 'story.collab') return false;
  void list.refresh().catch(() => {});
  return true;
}

/** Invites waiting for an answer: the badge on the Stories tab's button. */
export function usePendingCollabInvites(): number {
  return useSyncExternalStore(list.subscribe, () => list.current().filter((c) => c.invited).length);
}
