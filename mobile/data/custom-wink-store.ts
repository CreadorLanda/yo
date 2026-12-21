import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { getCurrentUser } from './auth-store';
import {
  addToLibrary,
  parseLibrary,
  removeFromLibrary,
  winkFolderName,
  type CustomWinkMime,
  type SavedWink,
} from './custom-wink';

/**
 * The winks a person made (#680), kept on this phone.
 *
 * Like the recently used stickers, they are not synced: the file is the
 * person's own picture or video, and the server only ever holds an encrypted
 * copy for as long as it takes to deliver one wink. Each account has its own
 * folder, so a wink made under one login is never offered under another.
 *
 * The files live in the app's own storage, not the cache, which the system
 * may empty. The list beside them holds file names, not paths: the app's
 * storage can move on an update, and a name inside the folder still finds it.
 */

const LIST = 'library.json';

let winks: SavedWink[] = [];
let loadedFor: string | null | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function folder(): Directory | null {
  const name = winkFolderName(getCurrentUser()?.id);
  return name ? new Directory(Paths.document, name) : null;
}

function load() {
  const who = getCurrentUser()?.id ?? null;
  if (loadedFor === who) return;
  loadedFor = who;
  try {
    const dir = folder();
    const file = dir ? new File(dir, LIST) : null;
    winks = file && file.exists ? parseLibrary(file.textSync()) : [];
  } catch {
    winks = [];
  }
  // No emit: this runs while a screen reads the list, and the reader already
  // gets the new list from this call.
}

function persist() {
  const dir = folder();
  if (!dir) return;
  try {
    if (!dir.exists) dir.create({ intermediates: true });
    const file = new File(dir, LIST);
    file.create({ overwrite: true });
    file.write(JSON.stringify(winks));
  } catch {
    /* the list in memory still works for this session */
  }
}

function deleteQuietly(dir: Directory, name: string | undefined) {
  if (!name) return;
  try {
    const f = new File(dir, name);
    if (f.exists) f.delete();
  } catch {
    /* already gone */
  }
}

const extFor = (mime: CustomWinkMime) =>
  mime === 'video/mp4' ? 'mp4' : mime === 'image/gif' ? 'gif' : mime === 'image/png' ? 'png' : mime === 'image/jpeg' ? 'jpg' : 'webp';

export type PreparedWink = {
  uri: string;
  mime: CustomWinkMime;
  w: number;
  h: number;
  ms: number;
  bytes: number;
  /** A still frame of a video, for the tray. */
  thumbUri?: string;
};

/** Keep a finished wink in the person's library. Throws WinkPrepareError('library_full') at the cap. */
export function saveWink(prepared: PreparedWink, name?: string): SavedWink {
  load();
  const dir = folder();
  if (!dir) throw new Error('signed_out');
  if (!dir.exists) dir.create({ intermediates: true });
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const file = `${id}.${extFor(prepared.mime)}`;
  const wink: SavedWink = {
    id,
    file,
    mime: prepared.mime,
    w: prepared.w,
    h: prepared.h,
    ms: prepared.ms,
    bytes: prepared.bytes,
    ...(name ? { name } : {}),
    createdAt: Date.now(),
  };
  // Checked before any file is copied, so a full library leaves nothing behind.
  const next = addToLibrary(winks, wink);
  new File(prepared.uri).copy(new File(dir, file));
  if (prepared.thumbUri) {
    try {
      const thumb = `${id}-thumb.jpg`;
      new File(prepared.thumbUri).copy(new File(dir, thumb));
      wink.thumb = thumb;
    } catch {
      /* the tray falls back to an icon */
    }
  }
  winks = next;
  persist();
  emit();
  return wink;
}

/** Delete a wink and its files. Winks already sent are not affected. */
export function deleteWink(id: string): void {
  load();
  const dir = folder();
  const wink = winks.find((w) => w.id === id);
  if (dir && wink) {
    deleteQuietly(dir, wink.file);
    deleteQuietly(dir, wink.thumb);
  }
  winks = removeFromLibrary(winks, id);
  persist();
  emit();
}

/** Where a saved wink's file, or its still frame, is on this phone. */
export function winkFileUri(wink: SavedWink, which: 'file' | 'thumb' = 'file'): string | null {
  const dir = folder();
  const name = which === 'thumb' ? wink.thumb : wink.file;
  if (!dir || !name) return null;
  return new File(dir, name).uri;
}

export function useSavedWinks(): SavedWink[] {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return winks;
    },
  );
}
