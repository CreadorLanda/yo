import { bytesToHex } from '@noble/hashes/utils';
import { CryptoDigestAlgorithm, digest } from 'expo-crypto';

import { Unreachable, type Shelf } from '@/data/creations/files';

/**
 * The same as `shelf.ts` for a browser, which has no folders. The address of a
 * file has the hash of its version in it, so the browser keeps it by itself:
 * what is held here is only which ones were checked.
 */
const checked = new Set<string>();

const hex = async (bytes: Uint8Array): Promise<string> => bytesToHex(new Uint8Array(await digest(CryptoDigestAlgorithm.SHA256, bytes as Uint8Array<ArrayBuffer>)));

export function shelfOf(id: string, hash: string, url: string): Shelf {
  const name = (path: string) => `${id}/${hash}/${path}`;
  const fetched = async (path: string): Promise<Uint8Array> => {
    const res = await fetch(url + path).catch(() => null);
    if (!res?.ok) throw new Unreachable();
    return new Uint8Array(await res.arrayBuffer());
  };
  return {
    has: async (path) => checked.has(name(path)),
    bring: async (path) => {
      const bytes = await fetched(path);
      return { size: bytes.length, hash: await hex(bytes) };
    },
    borrow: async () => false,
    settle: async (path) => void checked.add(name(path)),
    discard: async () => {},
    read: (path) => fetched(path),
    address: (path) => url + path,
    digest: hex,
    drop: async () => {
      for (const key of [...checked]) if (key.startsWith(name(''))) checked.delete(key);
    },
  };
}

export function dropShelves(id: string): void {
  for (const key of [...checked]) if (key.startsWith(`${id}/`)) checked.delete(key);
}
export function sweepShelves(_keep: ReadonlyMap<string, readonly string[]>): void {}
export function wipeShelves(): void {
  checked.clear();
}
