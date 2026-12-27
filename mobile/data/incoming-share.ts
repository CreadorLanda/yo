import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { onShared, takeShared, type Shared, type SharedFile } from '@/modules/shared-files';

import { importWaits, setIncomingImport, takeSharedExport } from './incoming-imports';
import { fileNameOf } from './incoming-sticker-files';

/**
 * What another app shared with this one, waiting for the person to say where
 * it goes: "Send to… › ZwoSocial" on Android, a file opened with ZwoSocial on
 * an iPhone.
 */
export type IncomingShare = Shared & {
  /** Another one starts from the beginning, with nothing ticked. */
  id: number;
  /** The system is still handing the files over: a long video takes a while. */
  receiving?: boolean;
};

let waiting: IncomingShare | null = null;
let count = 0;
let opened = 0;
/** When the last file was opened: the next ones of the same share come right after it. */
let openedAt = 0;
const TOGETHER_MS = 3000;
let show: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(next: IncomingShare | null): void {
  waiting = next;
  listeners.forEach((l) => l());
}

export function useIncomingShare(): IncomingShare | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => waiting,
    () => waiting,
  );
}

/** Where an iPhone's files are kept meanwhile; Android's module uses the same folder. */
const folder = () => new Directory(Paths.cache, 'shared-in');

/**
 * A file the system opened the app with. It is moved out of the inbox, which
 * is part of the phone's backup and which nobody empties. Several can arrive
 * one after another: they are one share.
 */
export function receiveOpened(url: string): void {
  const name = fileNameOf(url);
  const now = Date.now();
  const before = waiting && now - openedAt < TOGETHER_MS ? waiting : null;
  openedAt = now;
  let file: SharedFile = { uri: url, name, mimeType: null, size: 0 };
  try {
    const into = new Directory(folder(), `${now}-${opened++}`);
    into.create({ intermediates: true, idempotent: true });
    const moved = new File(into, name);
    new File(url).move(moved);
    file = { ...file, uri: moved.uri, size: moved.size };
  } catch {
    /* it is read where it is */
  }
  set({ id: before?.id ?? ++count, files: [...(before?.files ?? []), file], text: null });
  show?.();
}

/** Done with it. A story still being made keeps its files, until the app is next started. */
export function finishShare(keepFiles = false): void {
  const files = waiting?.files ?? [];
  set(null);
  if (keepFiles) return;
  for (const { uri } of files) {
    try {
      // Only what is in the folder: each file has one of its own in there.
      if (uri.startsWith(folder().uri)) new File(uri).parentDirectory.delete();
    } catch {
      /* it is a cache, and the system empties it too */
    }
  }
}

let stop: (() => void) | null = null;

/**
 * Take what is shared with the app from now on, and what it was opened with.
 * A conversation exported from WhatsApp is not for somebody else: it goes to
 * the import screen (#771).
 */
export function startReceivingShares(open: () => void, failed: () => void, importing: () => void): () => void {
  show = open;
  const take = async (told: boolean) => {
    if (told) {
      set({ id: ++count, files: [], text: null, receiving: true });
      open();
    }
    const shared = await takeShared();
    if (shared && takeSharedExport(shared.files)) {
      // The screen that asks where to is open already: it gives way to the other.
      set(null);
      if (!told) importing();
    } else if (shared && (shared.files.length > 0 || shared.text?.trim())) {
      set({ ...shared, id: ++count });
      if (!told) open();
    } else if (told) {
      set(null);
      failed();
    }
  };
  stop?.();
  const off = onShared(() => void take(true));
  stop = () => {
    off();
    if (show === open) show = null;
  };
  // An iPhone opened by a file has it here already.
  if (waiting) open();
  else if (importWaits()) importing();
  else {
    // What an earlier run left behind, before the new files go in its place.
    try {
      if (folder().exists) folder().delete();
    } catch {
      /* in the way of nothing */
    }
    void take(false);
  }
  return stop;
}

/** What waited was for the account that is gone. */
export function resetIncomingShare(): void {
  finishShare();
  setIncomingImport(null);
}
