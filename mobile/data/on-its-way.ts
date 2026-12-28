import { Directory, File, Paths } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';

import { getCurrentUser } from '@/data/auth-store';
import { dropOnItsWay, listOnItsWay, putOnItsWay } from '@/data/db/on-its-way';
import { localFiles, withFiles } from '@/data/uris';

/**
 * What is being published, written on the phone until it is known to have
 * arrived: the system closes an app that is behind another one, and with it went
 * the upload, the picture of it and any word of what had happened (#815).
 *
 * Its files are copied: those of the camera and of the picker are in a cache that
 * may be emptied. Where there is no database, as in a browser, nothing is kept,
 * and publishing goes on as it is.
 */
export type Published = 'post' | 'story' | 'channel';

const FOLDER = 'on-its-way';
const root = () => new Directory(Paths.document, FOLDER);
const folderOf = (id: string) => new Directory(root(), id.replace(/[^\w-]/g, '_'));

function clear(dir: Directory): void {
  try {
    if (dir.exists) dir.delete();
  } catch {
    /* taken by the next sweep */
  }
}

/** Being written down now: its folder is there before its row is. */
const writing = new Set<string>();

/** Writes it down, and gives it back with the copies in the place of its files. As it came, if it could not be. */
export async function keepOnItsWay<T>(kind: Published, id: string, what: T): Promise<T> {
  const account = getCurrentUser()?.id;
  if (!account) return what;
  writing.add(id);
  let dir: Directory | undefined;
  try {
    // A browser has no folders, and throws.
    dir = folderOf(id);
    const copies = new Map<string, string>();
    for (const uri of localFiles(what)) {
      if (!dir.exists) dir.create({ intermediates: true });
      const ext = /\.[a-z0-9]{2,5}$/i.exec(uri.split('?')[0])?.[0] ?? '';
      const to = new File(dir, `${copies.size}${ext}`).uri;
      await FileSystem.copyAsync({ from: uri, to });
      copies.set(uri, to);
    }
    const kept = withFiles(what, (uri) => copies.get(uri) ?? uri);
    await putOnItsWay(account, { id, kind, json: JSON.stringify(kept), at: new Date().toISOString() });
    return kept;
  } catch {
    if (dir) clear(dir);
    return what;
  } finally {
    writing.delete(id);
  }
}

/**
 * It arrived, or was given up on. Its files stay until the app opens again: they
 * are what is on the screen, and the server's copy would blink in their place.
 */
export const forgetOnItsWay = (id: string): Promise<void> => dropOnItsWay(id).catch(() => {});

/** The files of what is not on its way any more. Not when the rows cannot be read: they would seem to be of nothing. */
export async function sweepOnItsWay(): Promise<void> {
  const account = getCurrentUser()?.id;
  if (!account) return;
  try {
    const kept = new Set((await listOnItsWay(account)).map((r) => folderOf(r.id).uri));
    if (!root().exists) return;
    for (const dir of root().list()) {
      if (dir instanceof Directory && !kept.has(dir.uri) && ![...writing].some((id) => folderOf(id).uri === dir.uri)) clear(dir);
    }
  } catch {
    /* the next time */
  }
}

/**
 * What the app was closed on, oldest first. An iPhone gives the app another folder
 * with each version, so the files are looked for where that folder is now.
 */
export async function leftOnItsWay<T>(kind: Published): Promise<{ id: string; at: string; what: T }[]> {
  const account = getCurrentUser()?.id;
  if (!account) return [];
  const rows = await listOnItsWay(account).catch(() => []);
  if (rows.length === 0) return [];
  const here = root().uri;
  return rows.flatMap((r) => {
    if (r.kind !== kind) return [];
    try {
      const what = withFiles(JSON.parse(r.json) as T, (uri) => {
        const at = uri.lastIndexOf(`/${FOLDER}/`);
        return at < 0 ? uri : `${here}${uri.slice(at + FOLDER.length + 2)}`;
      });
      return [{ id: r.id, at: r.at, what }];
    } catch {
      return [];
    }
  });
}

/** Signed out for good. */
export function clearOnItsWay(): void {
  try {
    clear(root());
  } catch {
    /* no folders here */
  }
}
