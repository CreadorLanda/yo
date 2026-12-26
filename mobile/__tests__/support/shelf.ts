import { mock } from 'bun:test';

import { Unreachable, type Shelf } from '../../data/creations/files';
import { hashOf } from './creations';

/** The disk of a phone, `<id>/<hash>/<path>`, and what the server hands out, by address. `hold` keeps a file on its way until it is let go. */
export const disk = new Map<string, string>();
export const web = new Map<string, string>();
export const way = { hold: null as Promise<void> | null };
const bytes = (t: string) => new TextEncoder().encode(t);

export function shelves(): void {
  mock.module('../../data/creations/shelf', () => ({
    shelfOf: (id: string, hash: string, url: string): Shelf => {
      const at = (p: string) => `${id}/${hash}/${p}`;
      const coming = (p: string) => `${id}/${hash}/.coming/${p}`;
      return {
        has: async (p) => disk.has(at(p)),
        bring: async (p) => {
          // The manifest is looked at before the question, and the rest comes after it.
          if (way.hold && !p.startsWith('zwo-')) await way.hold;
          const text = web.get(url + p);
          if (text === undefined) throw new Unreachable();
          disk.set(coming(p), text);
          return { size: bytes(text).length, hash: hashOf(text) };
        },
        borrow: async () => false,
        settle: async (p) => {
          disk.set(at(p), disk.get(coming(p))!);
          disk.delete(coming(p));
        },
        discard: async (p) => void disk.delete(coming(p)),
        read: async (p) => (disk.has(at(p)) ? bytes(disk.get(at(p))!) : null),
        address: at,
        digest: async (b) => hashOf(new TextDecoder().decode(b)),
        drop: async () => {},
      };
    },
    dropShelves: () => {},
    sweepShelves: () => {},
  }));
}
