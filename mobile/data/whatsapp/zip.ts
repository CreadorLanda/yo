import { inflateSync, strFromU8 } from 'fflate';

/**
 * Reading a zip a piece at a time.
 *
 * An export with photos and videos takes hundreds of megabytes, more than a
 * phone gives an app: the list at its end says where each file is, and only
 * the one being read is ever in memory.
 */

export type Bytes = {
  size: number;
  read(offset: number, length: number): Uint8Array;
};

export type ZipEntry = {
  name: string;
  /** Unpacked. */
  size: number;
  packed: number;
  method: number;
  offset: number;
};

const END = 0x06054b50;
const END64_AT = 0x07064b50;
const END64 = 0x06064b50;
const ENTRY = 0x02014b50;
const LOCAL = 0x04034b50;
/** The end record is 22 bytes, after which a comment of up to 65535 may follow. */
const TAIL = 22 + 65_535;
const MAX_LIST = 32 << 20;

const u16 = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u32 = (b: Uint8Array, i: number) => (b[i] | (b[i + 1] << 8) | (b[i + 2] << 16) | (b[i + 3] << 24)) >>> 0;
const u64 = (b: Uint8Array, i: number) => u32(b, i) + u32(b, i + 4) * 2 ** 32;

export function listZip(src: Bytes): ZipEntry[] {
  const from = Math.max(0, src.size - TAIL);
  const tail = src.read(from, src.size - from);
  let at = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tail[i] === 0x50 && u32(tail, i) === END) {
      at = i;
      break;
    }
  }
  if (at < 0) throw new Error('not_a_zip');

  let length = u32(tail, at + 12);
  let start = u32(tail, at + 16);
  // Bigger than the old numbers can say: the real ones are in a second record.
  if (at >= 20 && u32(tail, at - 20) === END64_AT) {
    const rec = src.read(u64(tail, at - 12), 56);
    if (rec.length < 56 || u32(rec, 0) !== END64) throw new Error('bad_zip');
    length = u64(rec, 40);
    start = u64(rec, 48);
  }
  if (length > MAX_LIST || start + length > src.size) throw new Error('bad_zip');

  const list = src.read(start, length);
  const out: ZipEntry[] = [];
  let i = 0;
  while (i + 46 <= list.length && u32(list, i) === ENTRY) {
    const flags = u16(list, i + 8);
    const nameLen = u16(list, i + 28);
    const extraLen = u16(list, i + 30);
    const entry: ZipEntry = {
      name: decodeName(list.subarray(i + 46, i + 46 + nameLen)),
      method: u16(list, i + 10),
      packed: u32(list, i + 20),
      size: u32(list, i + 24),
      offset: u32(list, i + 42),
    };
    readBigSizes(entry, list.subarray(i + 46 + nameLen, i + 46 + nameLen + extraLen));
    // Folders, and what a password closed, are not files to read.
    if (!entry.name.endsWith('/') && !(flags & 1) && !entry.name.includes('__MACOSX/')) out.push(entry);
    i += 46 + nameLen + extraLen + u16(list, i + 32);
  }
  return out;
}

function decodeName(b: Uint8Array): string {
  try {
    return strFromU8(b);
  } catch {
    return strFromU8(b, true);
  }
}

function readBigSizes(e: ZipEntry, extra: Uint8Array): void {
  let i = 0;
  while (i + 4 <= extra.length) {
    const id = u16(extra, i);
    const len = u16(extra, i + 2);
    if (id === 1) {
      let at = i + 4;
      const next = () => {
        const v = u64(extra, at);
        at += 8;
        return v;
      };
      if (e.size === 0xffffffff) e.size = next();
      if (e.packed === 0xffffffff) e.packed = next();
      if (e.offset === 0xffffffff) e.offset = next();
      return;
    }
    i += 4 + len;
  }
}

/** One file, unpacked. Null when it is bigger than `max` or packed in a way we do not read. */
export function readEntry(src: Bytes, e: ZipEntry, max: number): Uint8Array | null {
  if (e.size > max || e.packed > max + 65_536) return null;
  const head = src.read(e.offset, 30);
  if (head.length < 30 || u32(head, 0) !== LOCAL) throw new Error('bad_zip');
  const data = src.read(e.offset + 30 + u16(head, 26) + u16(head, 28), e.packed);
  if (data.length !== e.packed) throw new Error('bad_zip');
  if (e.method === 0) return data;
  if (e.method !== 8) return null;
  // The size it declares is all the room it gets, whatever it holds.
  const out = inflateSync(data, { out: new Uint8Array(e.size) });
  return out.length === e.size ? out : null;
}

export function bytesOf(data: Uint8Array): Bytes {
  return { size: data.length, read: (offset, length) => data.subarray(offset, offset + length) };
}
