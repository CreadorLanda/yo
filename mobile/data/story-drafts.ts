import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { bootstrapAuth, getCurrentUser } from './auth-store';
import {
  addDraft,
  draftMediaUris,
  newDraftId,
  parseDrafts,
  removeDraft,
  type StoryDraft,
} from './story-drafts-model';
import { queueStoryPublish, type StoryPublishInput } from './story-store';

/**
 * Stories saved on this device, not on the server, until they are posted.
 *
 * Nothing here is sent anywhere. The list is a JSON file and the media is
 * copied next to it in document storage: the camera and the picker hand back
 * cache URIs the system reclaims, and a saved story whose picture is gone is
 * worse than none. Per account, so signing in as someone else never shows
 * the previous person's drafts.
 */

const DIR_NAME = 'story-drafts';

let drafts: StoryDraft[] = [];
let loadedFor: string | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  drafts = [...drafts];
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function account(): string {
  return getCurrentUser()?.id ?? 'anonymous';
}

function dir(): Directory {
  return new Directory(Paths.document, DIR_NAME);
}

function listFile(acc = account()): File {
  return new File(dir(), `${acc.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`);
}

function ensureDir() {
  const d = dir();
  if (!d.exists) d.create({ intermediates: true });
}

function extensionOf(uri: string): string {
  const clean = uri.split('?')[0];
  const dot = clean.lastIndexOf('.');
  const ext = dot < 0 ? '' : clean.slice(dot).toLowerCase();
  return /^\.[a-z0-9]{2,5}$/.test(ext) ? ext : '';
}

function isOwnMedia(uri: string): boolean {
  return uri.startsWith('file://') && uri.includes(`/${DIR_NAME}/`);
}

function deleteMedia(uri: string) {
  if (!isOwnMedia(uri)) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}

/** Write the list. Throws, so a save that did not reach the disk is not reported as saved. */
function persist() {
  ensureDir();
  const file = listFile();
  if (!file.exists) file.create();
  file.write(JSON.stringify(drafts));
}

/** Load this account's drafts once. A corrupt file reads as empty. */
export function bootstrapStoryDrafts(): Promise<void> {
  const acc = account();
  if (loadedFor === acc) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    try {
      await bootstrapAuth();
      const who = account();
      let next: StoryDraft[] = [];
      try {
        const file = listFile(who);
        if (file.exists) next = parseDrafts(JSON.parse(await file.text()));
      } catch {
        next = [];
      }
      if (account() !== who) return;
      drafts = next;
      loadedFor = who;
      emit();
    } finally {
      loading = null;
    }
  })();
  return loading;
}

export function useStoryDrafts(): StoryDraft[] {
  return useSyncExternalStore(subscribe, () => drafts);
}

export function getStoryDrafts(): StoryDraft[] {
  return drafts;
}

/**
 * Save a story to this device. Resolves to the draft, or null when the media
 * could not be copied or the list not written: the caller must then keep the
 * editor open rather than let the person lose the story.
 */
export async function saveStoryDraft(input: StoryPublishInput): Promise<StoryDraft | null> {
  await bootstrapStoryDrafts();
  const before = drafts;
  try {
    ensureDir();
    let localMediaUri = input.localMediaUri;
    if (localMediaUri && !isOwnMedia(localMediaUri)) {
      const target = new File(dir(), `${newDraftId()}${extensionOf(localMediaUri)}`);
      new File(localMediaUri).copy(target);
      localMediaUri = target.uri;
    }
    const draft: StoryDraft = {
      id: newDraftId(),
      savedAt: Date.now(),
      input: { ...input, localMediaUri },
    };
    drafts = addDraft(drafts, draft);
    persist();
    // Media of drafts pushed out by the cap.
    const kept = new Set(draftMediaUris(drafts));
    draftMediaUris(before).forEach((u) => kept.has(u) || deleteMedia(u));
    emit();
    return draft;
  } catch {
    drafts = before;
    return null;
  }
}

/** Throw a saved story away. */
export function discardStoryDraft(id: string) {
  const draft = drafts.find((d) => d.id === id);
  if (!draft) return;
  const before = drafts;
  drafts = removeDraft(drafts, id);
  try {
    persist();
  } catch {
    drafts = before;
    emit();
    return;
  }
  if (draft.input.localMediaUri) deleteMedia(draft.input.localMediaUri);
  emit();
}

/**
 * Post a saved story. It leaves the saved list only after the server has
 * confirmed it: a failed upload leaves the draft where it was.
 */
export function postStoryDraft(id: string): boolean {
  const draft = drafts.find((d) => d.id === id);
  if (!draft) return false;
  queueStoryPublish(draft.input, { onPublished: () => discardStoryDraft(id) });
  return true;
}

/** Drop the in-memory list on sign-out. Files stay: they belong to the account. */
export function resetStoryDrafts(): void {
  drafts = [];
  loadedFor = null;
  loading = null;
  emit();
}
