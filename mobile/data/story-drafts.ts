import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { bootstrapAuth, getCurrentUser } from './auth-store';
import { getDraftKey, open, seal } from './story-drafts-crypto';
import { openStream, sealStream, type ByteSink, type ByteSource } from './story-drafts-stream';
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
 * Nothing here is sent anywhere. The list and the media are written in
 * document storage as ciphertext ([story-drafts-crypto]): the camera and the
 * picker hand back cache URIs the system reclaims, so the bytes are copied
 * next to the list, and they are encrypted because that folder is part of
 * iCloud / Google backups. Per account, so signing in as someone else never
 * shows the previous person's drafts.
 */

const DIR_NAME = 'story-drafts';
const TMP_DIR_NAME = 'story-drafts-tmp';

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

/** Decrypted copies live in the cache: never backed up, and rebuilt on demand. */
function tmpDir(): Directory {
  return new Directory(Paths.cache, TMP_DIR_NAME);
}

function listFile(acc: string): File {
  return new File(dir(), `${acc.replace(/[^a-zA-Z0-9_-]/g, '_')}.sealed`);
}

function ensure(d: Directory) {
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

function remove(uri: string) {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}

/** Read a file piece by piece, never the whole of it. */
async function withSource<T>(file: File, run: (src: ByteSource) => Promise<T>): Promise<T> {
  const handle = file.open();
  try {
    return await run({ size: handle.size ?? 0, read: (n) => handle.readBytes(n) });
  } finally {
    handle.close();
  }
}

async function withSink<T>(file: File, run: (sink: ByteSink) => Promise<T>): Promise<T> {
  if (!file.exists) file.create();
  const handle = file.open();
  try {
    return await run({ write: (b) => handle.writeBytes(b) });
  } finally {
    handle.close();
  }
}

function writeBytes(file: File, bytes: Uint8Array) {
  if (!file.exists) file.create();
  file.write(bytes);
}

/** Write the list. Throws, so a save that did not reach the disk is not reported as saved. */
async function persist(acc: string) {
  ensure(dir());
  const key = await getDraftKey();
  writeBytes(listFile(acc), seal(new TextEncoder().encode(JSON.stringify(drafts)), key));
}

/** Load this account's drafts once. A missing, unreadable or foreign-key file reads as empty. */
export function bootstrapStoryDrafts(): Promise<void> {
  if (loadedFor === account()) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    try {
      await bootstrapAuth();
      const who = account();
      let next: StoryDraft[] = [];
      try {
        const file = listFile(who);
        if (file.exists) {
          const plain = open(await file.bytes(), await getDraftKey());
          if (plain) next = parseDrafts(JSON.parse(new TextDecoder().decode(plain)));
        }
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
  const acc = account();
  const before = drafts;
  const id = newDraftId();
  let sealed: File | null = null;
  try {
    ensure(dir());
    const key = await getDraftKey();
    let localMediaUri = input.localMediaUri;
    let mediaExt: string | undefined;
    if (localMediaUri) {
      mediaExt = extensionOf(localMediaUri);
      sealed = new File(dir(), `${id}.sealed`);
      // A video is sealed a piece at a time: one piece in memory, the thread
      // handed back between pieces.
      const target = sealed;
      await withSource(new File(localMediaUri), (src) => withSink(target, (sink) => sealStream(src, sink, key)));
      localMediaUri = sealed.uri;
    }
    const draft: StoryDraft = { id, savedAt: Date.now(), mediaExt, input: { ...input, localMediaUri } };
    drafts = addDraft(drafts, draft);
    await persist(acc);
    // Media of drafts pushed out by the cap.
    const kept = new Set(draftMediaUris(drafts));
    draftMediaUris(before).forEach((u) => kept.has(u) || remove(u));
    emit();
    return draft;
  } catch {
    drafts = before;
    if (sealed) remove(sealed.uri);
    return null;
  }
}

/** Decrypt a draft's media into the cache. Null when there is none or it cannot be read. */
async function materialize(draft: StoryDraft): Promise<string | null> {
  const uri = draft.input.localMediaUri;
  if (!uri || !isOwnMedia(uri)) return null;
  const out = new File(tmpDir(), `${draft.id}${draft.mediaExt ?? ''}`);
  try {
    const key = await getDraftKey();
    ensure(tmpDir());
    if (out.exists) out.delete();
    const ok = await withSource(new File(uri), (src) => withSink(out, (sink) => openStream(src, sink, key)));
    if (!ok) {
      remove(out.uri);
      return null;
    }
    return out.uri;
  } catch {
    remove(out.uri);
    return null;
  }
}

/** A file URI the profile can draw, or null for a draft without media. */
export function draftPreviewUri(draft: StoryDraft): Promise<string | null> {
  return materialize(draft);
}

/** Throw a saved story away, and its media with it. */
export async function discardStoryDraft(id: string): Promise<void> {
  const draft = drafts.find((d) => d.id === id);
  if (!draft) return;
  const before = drafts;
  drafts = removeDraft(drafts, id);
  try {
    await persist(account());
  } catch {
    drafts = before;
    emit();
    return;
  }
  if (draft.input.localMediaUri) remove(draft.input.localMediaUri);
  remove(new File(tmpDir(), `${draft.id}${draft.mediaExt ?? ''}`).uri);
  emit();
}

/**
 * Post a saved story. It leaves the saved list only after the server has
 * confirmed it: a failed upload leaves the draft where it was.
 */
export async function postStoryDraft(id: string): Promise<boolean> {
  const draft = drafts.find((d) => d.id === id);
  if (!draft) return false;
  let input = draft.input;
  if (input.localMediaUri) {
    const uri = await materialize(draft);
    if (!uri) return false;
    input = { ...input, localMediaUri: uri };
  }
  queueStoryPublish(input, { onPublished: () => void discardStoryDraft(id) });
  return true;
}

/** Drop the in-memory list on sign-out. The files stay: they belong to the account. */
export function resetStoryDrafts(): void {
  drafts = [];
  loadedFor = null;
  loading = null;
  emit();
}
