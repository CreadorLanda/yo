import { bytesToHex } from '@noble/hashes/utils';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import { Unreachable, type Shelf } from '@/data/creations/files';

/**
 * The files of what was installed, on the disk of the phone: a folder for each
 * version, under one for each creation. Kept by their place in it and never by
 * a whole address, since an iPhone moves the app's folder at each update.
 */
const ROOT = 'creations';
/** What is on its way. No path of a package may begin with a dot, so none of them has this name. */
const COMING = '.coming';

const hex = async (bytes: Uint8Array): Promise<string> => bytesToHex(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, bytes as Uint8Array<ArrayBuffer>)));

const folderOf = (...parts: string[]) => new Directory(Paths.document, ROOT, ...parts);

function makeRoom(file: File): void {
  const parent = file.parentDirectory;
  if (!parent.exists) parent.create({ intermediates: true, idempotent: true });
}

/** `url`: where the files of this version are on the server. */
export function shelfOf(id: string, hash: string, url: string): Shelf {
  const folder = folderOf(id, hash);
  const at = (path: string) => new File(folder, ...path.split('/'));
  const coming = (path: string) => new File(folder, COMING, path.replace(/\//g, '+'));
  const discard = async (path: string) => {
    const file = coming(path);
    if (file.exists) file.delete();
  };
  return {
    has: async (path) => at(path).exists,
    bring: async (path) => {
      const file = coming(path);
      makeRoom(file);
      try {
        await File.downloadFileAsync(url + path, file, { idempotent: true });
      } catch {
        await discard(path);
        throw new Unreachable();
      }
      const bytes = await file.bytes();
      return { size: bytes.length, hash: await hex(bytes) };
    },
    borrow: async (path, from) => {
      try {
        const had = new File(from.shelf.address(from.path));
        if (!had.exists) return false;
        await discard(path);
        const file = coming(path);
        makeRoom(file);
        had.copy(file);
        return true;
      } catch {
        return false;
      }
    },
    settle: async (path) => {
      const place = at(path);
      makeRoom(place);
      if (place.exists) place.delete();
      coming(path).move(place);
    },
    discard,
    read: async (path) => {
      const file = at(path);
      return file.exists ? file.bytes() : null;
    },
    address: (path) => at(path).uri,
    digest: hex,
    drop: async () => {
      if (folder.exists) folder.delete();
    },
  };
}

/** Everything of one creation, whatever versions of it there are. */
export function dropShelves(id: string): void {
  try {
    const folder = folderOf(id);
    if (folder.exists) folder.delete();
  } catch {
    /* it was not there */
  }
}

/** What is not one of these versions goes: an update that took its place, or one that never ended. */
export function sweepShelves(keep: ReadonlyMap<string, readonly string[]>): void {
  try {
    const root = folderOf();
    if (!root.exists) return;
    for (const creation of root.list()) {
      const hashes = keep.get(creation.name);
      if (!hashes) creation.delete();
      else if (creation instanceof Directory) for (const version of creation.list()) if (!hashes.includes(version.name)) version.delete();
    }
  } catch {
    // What is left over takes room, and nothing else.
  }
}

/** Sign-out. */
export function wipeShelves(): void {
  sweepShelves(new Map());
}
