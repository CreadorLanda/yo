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
import { queueStoryPublish, removeStoryLocal, type StoryPublishInput } from './story-store';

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
/** Drafts being posted: one tap is one story, until the server answers. */
let publishing: ReadonlySet<string> = new Set();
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

/** The list is written here first and moved over the real one, so a crash cannot leave half a list. */
function listTmpFile(acc: string): File {
  return new File(dir(), `${acc.replace(/[^a-zA-Z0-9_-]/g, '_')}.sealed.tmp`);
}

/** The decrypted copy handed to the publisher: apart from the preview's, so neither rewrites the other. */
function postCopy(draft: StoryDraft): File {
  return new File(tmpDir(), `${draft.id}.post${draft.mediaExt ?? ''}`);
}

function musicPostCopy(draft: StoryDraft): File {
  return new File(tmpDir(), `${draft.id}.music.post${draft.musicExt ?? ''}`);
}

function overlayPostCopy(draft: StoryDraft): File {
  return new File(tmpDir(), `${draft.id}.overlay.post.png`);
}

function partPostCopy(draft: StoryDraft, i: number): File {
  return new File(tmpDir(), `${draft.id}.part${i}.post${draft.partExts?.[i] ?? ''}`);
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
  const tmp = listTmpFile(acc);
  try {
    if (tmp.exists) tmp.delete();
    writeBytes(tmp, seal(new TextEncoder().encode(JSON.stringify(drafts)), key));
    const main = listFile(acc);
    try {
      tmp.move(main);
    } catch (e) {
      // Not every platform moves over an existing file: clear the way and
      // go again, putting the old list back if that fails too. If the app
      // dies between the delete and the move, the finished temp file is read
      // on the next start.
      if (!main.exists) throw e;
      const old = await main.bytes();
      main.delete();
      try {
        tmp.move(main);
      } catch (e2) {
        writeBytes(main, old);
        throw e2;
      }
    }
  } catch (e) {
    remove(tmp.uri);
    throw e;
  }
}

/** The list from the real file, or from the finished temp file left by an interrupted write. */
async function readList(acc: string): Promise<StoryDraft[] | null> {
  const key = await getDraftKey();
  for (const file of [listFile(acc), listTmpFile(acc)]) {
    try {
      if (!file.exists) continue;
      const plain = open(await file.bytes(), key);
      if (plain) return parseDrafts(JSON.parse(new TextDecoder().decode(plain)));
    } catch {
      /* try the next one */
    }
  }
  return null;
}

/** Load this account's drafts once. A missing, unreadable or foreign-key file reads as empty. */
export function bootstrapStoryDrafts(): Promise<void> {
  if (loadedFor === account()) return Promise.resolve();
  if (loading) return loading;
  loading = (async () => {
    try {
      await bootstrapAuth();
      const who = account();
      const next = (await readList(who).catch(() => null)) ?? [];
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

/** Ids being posted now, for the UI to show \"posting\" and disable the button. */
export function usePublishingDrafts(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, () => publishing);
}

function setPublishing(id: string, on: boolean) {
  const next = new Set(publishing);
  if (on) next.add(id);
  else next.delete(id);
  publishing = next;
  emit();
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
  let sealedMusic: File | null = null;
  const sealedParts: File[] = [];
  let sealedOverlay: File | null = null;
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
    // The track is the person's own file too, sealed the same way.
    let music = input.music;
    let musicExt: string | undefined;
    if (music) {
      musicExt = extensionOf(music.uri) || extensionOf(music.name);
      sealedMusic = new File(dir(), `${id}.music.sealed`);
      const target = sealedMusic;
      await withSource(new File(music.uri), (src) => withSink(target, (sink) => sealStream(src, sink, key)));
      music = { ...music, uri: sealedMusic.uri };
    }
    // Each file of a story still to be put together. The one the card shows
    // is among them and is already sealed: it is not kept twice.
    let render = input.render;
    let partExts: string[] | undefined;
    if (render) {
      const sources: typeof render.sources = [];
      partExts = [];
      for (const [i, src] of render.sources.entries()) {
        partExts.push(extensionOf(src.uri));
        if (sealed && src.uri === input.localMediaUri) {
          sources.push({ ...src, uri: sealed.uri });
          continue;
        }
        const target = new File(dir(), `${id}.part${i}.sealed`);
        sealedParts.push(target);
        await withSource(new File(src.uri), (from) => withSink(target, (sink) => sealStream(from, sink, key)));
        sources.push({ ...src, uri: target.uri });
      }
      render = { ...render, sources };
    }
    // Its words and stickers as a picture, for the other apps it goes to.
    let shareOut = input.shareOut;
    if (shareOut?.overlayUri) {
      sealedOverlay = new File(dir(), `${id}.overlay.sealed`);
      const target = sealedOverlay;
      await withSource(new File(shareOut.overlayUri), (src) => withSink(target, (sink) => sealStream(src, sink, key)));
      shareOut = { ...shareOut, overlayUri: sealedOverlay.uri };
    }
    const draft: StoryDraft = {
      id,
      savedAt: Date.now(),
      mediaExt,
      musicExt,
      partExts,
      input: { ...input, localMediaUri, music, render, shareOut },
    };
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
    if (sealedMusic) remove(sealedMusic.uri);
    sealedParts.forEach((f) => remove(f.uri));
    if (sealedOverlay) remove(sealedOverlay.uri);
    return null;
  }
}

/** Decrypt a draft's media into the cache. Null when there is none or it cannot be read. */
async function materialize(
  draft: StoryDraft,
  out = new File(tmpDir(), `${draft.id}${draft.mediaExt ?? ''}`),
  uri = draft.input.localMediaUri,
): Promise<string | null> {
  if (!uri || !isOwnMedia(uri)) return null;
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
  draftMediaUris([draft]).forEach(remove);
  remove(new File(tmpDir(), `${draft.id}${draft.mediaExt ?? ''}`).uri);
  remove(postCopy(draft).uri);
  remove(musicPostCopy(draft).uri);
  draft.input.render?.sources.forEach((_, i) => remove(partPostCopy(draft, i).uri));
  emit();
}

export type PostDraftResult = 'started' | 'busy' | 'missing' | 'unreadable';

/**
 * Post a saved story. It leaves the saved list only after the server has
 * confirmed it: a failed upload leaves the draft where it was, and a second
 * tap while it is going is refused rather than posting it twice.
 */
export async function postStoryDraft(id: string): Promise<PostDraftResult> {
  if (publishing.has(id)) return 'busy';
  const draft = drafts.find((d) => d.id === id);
  if (!draft) return 'missing';
  setPublishing(id, true);
  let input = draft.input;
  const copy = draft.input.localMediaUri ? postCopy(draft) : null;
  const musicCopy = draft.input.music ? musicPostCopy(draft) : null;
  const finish = () => {
    if (copy) remove(copy.uri);
    if (musicCopy) remove(musicCopy.uri);
    draft.input.render?.sources.forEach((_, i) => remove(partPostCopy(draft, i).uri));
    setPublishing(id, false);
  };
  try {
    if (copy) {
      const uri = await materialize(draft, copy);
      if (!uri) {
        finish();
        return 'unreadable';
      }
      input = { ...input, localMediaUri: uri };
    }
    if (musicCopy && draft.input.music) {
      const uri = await materialize(draft, musicCopy, draft.input.music.uri);
      if (!uri) {
        finish();
        return 'unreadable';
      }
      input = { ...input, music: { ...draft.input.music, uri } };
    }
    if (draft.input.shareOut?.overlayUri) {
      const uri = await materialize(draft, overlayPostCopy(draft), draft.input.shareOut.overlayUri);
      if (!uri) {
        finish();
        return 'unreadable';
      }
      input = { ...input, shareOut: { ...draft.input.shareOut, overlayUri: uri } };
    }
    const { render } = draft.input;
    if (render) {
      const sources: typeof render.sources = [];
      for (const [i, src] of render.sources.entries()) {
        const uri = await materialize(draft, partPostCopy(draft, i), src.uri);
        if (!uri) {
          finish();
          return 'unreadable';
        }
        sources.push({ ...src, uri });
      }
      input = { ...input, render: { ...render, sources } };
    }
    queueStoryPublish({ ...input, clientId: `draft_${id}` }, {
      onPublished: (shared) => {
        finish();
        // Still on its way to the other apps.
        void shared.finally(() => remove(overlayPostCopy(draft).uri));
        void discardStoryDraft(id);
      },
      onFailed: (localId) => {
        // The draft stays saved and can be posted again, so the failed card
        // (whose retry would need the copy just deleted) goes.
        finish();
        remove(overlayPostCopy(draft).uri);
        removeStoryLocal(localId);
      },
    });
    return 'started';
  } catch {
    finish();
    remove(overlayPostCopy(draft).uri);
    return 'unreadable';
  }
}

/** Drop the in-memory list on sign-out. The files stay: they belong to the account. */
export function resetStoryDrafts(): void {
  drafts = [];
  publishing = new Set();
  loadedFor = null;
  loading = null;
  emit();
}
