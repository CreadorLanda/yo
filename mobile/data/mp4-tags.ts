/**
 * Takes the tags out of an MP4 or M4A file, in place.
 *
 * They say more than the sound does: a video's carry the place it was filmed,
 * a bought song's the name and email of who bought it. A song under a story is
 * downloaded by whoever sees it, so it goes without them.
 *
 * Each box of tags is renamed to `free`, which players skip, and its content
 * zeroed. Nothing moves, so the addresses the file holds stay right.
 */
export type OpenFile = {
  size: number;
  read(at: number, length: number): Uint8Array;
  write(at: number, bytes: Uint8Array): void;
};

const HOLDERS = new Set(['moov', 'trak']);
const TAGS = new Set(['udta', 'meta', 'uuid']);
const CHUNK = 64 * 1024;
const FREE = Uint8Array.of(0x66, 0x72, 0x65, 0x65);

/** How many boxes were emptied. */
export function blankMp4Tags(file: OpenFile): number {
  const first = file.read(0, 8);
  if (first.length < 8 || kind(first) !== 'ftyp') return 0;
  return walk(file, 0, file.size);
}

function walk(file: OpenFile, from: number, to: number): number {
  let done = 0;
  let at = from;
  while (at + 8 <= to) {
    const head = file.read(at, 16);
    if (head.length < 8) return done;
    let size = u32(head, 0);
    let skip = 8;
    if (size === 1) {
      if (head.length < 16) return done;
      size = u32(head, 8) * 2 ** 32 + u32(head, 12);
      skip = 16;
    } else if (size === 0) {
      size = to - at;
    }
    // A box that does not fit where it is: not a file to be writing in.
    if (size < skip || at + size > to) return done;
    const name = kind(head);
    if (HOLDERS.has(name)) {
      done += walk(file, at + skip, at + size);
    } else if (TAGS.has(name)) {
      for (let p = at + skip; p < at + size; p += CHUNK) {
        file.write(p, new Uint8Array(Math.min(CHUNK, at + size - p)));
      }
      file.write(at + 4, FREE);
      done += 1;
    }
    at += size;
  }
  return done;
}

function u32(b: Uint8Array, i: number): number {
  return ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
}

function kind(b: Uint8Array): string {
  return String.fromCharCode(b[4], b[5], b[6], b[7]);
}
