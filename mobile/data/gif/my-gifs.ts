import { Directory, File, Paths } from 'expo-file-system';
import { useSyncExternalStore } from 'react';

import { getCurrentUser } from '@/data/auth-store';
import { GIF_MAX_BYTES, type GifFile } from '@/data/gif/read-gif';

/**
 * The GIFs a person sent from their phone, to send again (#751).
 *
 * They stay on this phone, like the winks (#680): copies in the app's own
 * storage, one folder for each account, with a list of their names beside
 * them. The last one used comes first, and the oldest makes room. They go
 * when the session does.
 */
export const MY_GIFS_CAP = 24;
export type MyGif = GifFile & { id: string; file: string };

const LIST = 'list.json';
const SAFE = /^[a-z0-9-]{1,60}\.(gif|webp)$/;

let gifs: MyGif[] = [];
let loadedFor: string | null = null;
const listeners = new Set<() => void>();

function folder(): Directory | null {
  const who = getCurrentUser()?.id?.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  try {
    return who ? new Directory(Paths.document, `gifs-${who}`) : null;
  } catch {
    // A browser has no folders: there are none of one's own there.
    return null;
  }
}

function isMine(it: unknown): it is MyGif {
  const g = it as Partial<MyGif> | null;
  return typeof g?.id === 'string' && typeof g.file === 'string' && SAFE.test(g.file) && typeof g.mark === 'string' &&
    (g.mime === 'image/gif' || g.mime === 'image/webp') && Number(g.w) > 0 && Number(g.h) > 0;
}

export function myGifs(): MyGif[] {
  const dir = folder();
  const at = dir?.uri ?? '';
  if (loadedFor !== at) {
    loadedFor = at;
    gifs = [];
    try {
      const file = dir && new File(dir, LIST);
      const list: unknown = file?.exists ? JSON.parse(file.textSync()) : [];
      if (Array.isArray(list)) gifs = list.filter(isMine).slice(0, MY_GIFS_CAP);
    } catch {
      /* a damaged list is an empty one */
    }
  }
  return gifs;
}

export function useMyGifs(): MyGif[] {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, myGifs);
}

export function gifFileUri(gif: MyGif): string | null {
  const dir = folder();
  return dir && new File(dir, gif.file).uri;
}

function put(next: MyGif[]) {
  const dir = folder();
  if (!dir) return;
  for (const gone of gifs.filter((g) => !next.includes(g))) {
    try {
      new File(dir, gone.file).delete();
    } catch {
      /* already gone */
    }
  }
  gifs = next;
  try {
    const file = new File(dir, LIST);
    file.create({ overwrite: true });
    file.write(JSON.stringify(gifs));
  } catch {
    /* the list in memory still works for this session */
  }
  listeners.forEach((l) => l());
}

/** Keeps a copy of one, and says whether it is here now. One that already was only moves to the front. */
export function keepGif(uri: string, it: GifFile): boolean {
  const dir = folder();
  if (!dir || it.bytes > GIF_MAX_BYTES) return false;
  const all = myGifs();
  const had = all.find((g) => g.mark === it.mark);
  if (had) {
    put([had, ...all.filter((g) => g !== had)]);
    return true;
  }
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const file = `${id}.${it.mime === 'image/gif' ? 'gif' : 'webp'}`;
  try {
    if (!dir.exists) dir.create({ intermediates: true });
    new File(uri).copy(new File(dir, file));
  } catch {
    // One that was sent went all the same: it is only not here for next time.
    return false;
  }
  put([{ ...it, id, file }, ...all].slice(0, MY_GIFS_CAP));
  return true;
}

/** Takes one off this phone. In the chats it was sent to it stays. */
export function forgetGif(id: string): void {
  put(myGifs().filter((g) => g.id !== id));
}

/** With the session go everyone's: by then nobody may be signed in to say whose they were. */
export function resetMyGifs(): void {
  gifs = [];
  loadedFor = null;
  try {
    for (const it of new Directory(Paths.document).list()) {
      if (it instanceof Directory && it.name.startsWith('gifs-')) it.delete();
    }
  } finally {
    listeners.forEach((l) => l());
  }
}
