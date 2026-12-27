import { unzlibSync, zlibSync } from 'fflate';
import nacl from 'tweetnacl';

// Installs the random source tweetnacl needs.
import '@/data/crypto/prng';
import { utf8Decode, utf8Encode } from '@/data/crypto/encoding';

import type { AskRecord } from './ask';
import { ROW_KINDS, type RowKind } from './kinds';

/**
 * What an imported conversation is once sealed (#771).
 *
 * Every import has a key of its own, made on the phone. The server gets the
 * description and the parts closed with it; the key travels only inside the
 * PIN key backup, which is itself sealed. Each piece says which import and
 * which place it is from, so the server cannot answer with another one.
 *
 *   nonce(24) | secretbox(zlib(JSON))
 */

export { FILE_KINDS, ROW_KINDS, type RowKind } from './kinds';

export type ImportPerson = {
  name: string;
  /** The one who imported. */
  me?: boolean;
  /** The Zwo account this is, when the person said so. */
  userId?: string;
};

export type ImportMeta = {
  v: 1;
  source: 'whatsapp';
  kind: 'direct' | 'group';
  title: string;
  /** The chat it is shown in, or null for one kept on its own. */
  chatId: string | null;
  /** The people of a chat being asked whether this is theirs, and what they said. */
  ask?: AskRecord;
  people: ImportPerson[];
  count: number;
  files: number;
  /** Of the first and last message, in milliseconds. */
  first: number;
  last: number;
  importedAt: string;
};

/** A message of an import. `sender` is a place in `people`, -1 for a notice. */
export type ImportRow = {
  seq: number;
  at: number;
  sender: number;
  kind: RowKind;
  text: string;
  /** Its attachment's name; without one, a kind of file means it was left out. */
  file?: string;
  edited?: boolean;
};

/** Where an attachment is, and what opens it. */
export type FileInfo = {
  mime: string;
  size: number;
  /** Uploaded and sealed: the media id with its key. */
  id?: string;
  key?: string;
  nonce?: string;
  /** Only on this phone, when it did not fit in the copy. */
  uri?: string;
  w?: number;
  h?: number;
  ms?: number;
};

type WireRow = (string | number)[];
type WireFile = { n: string } & FileInfo;
export type Part = { rows: ImportRow[]; files: { name: string; info: FileInfo }[] };

const toWire = (r: ImportRow): WireRow => {
  const out: WireRow = [r.at, r.sender, ROW_KINDS.indexOf(r.kind), r.text, r.file ?? '', r.edited ? 1 : 0];
  while (out[out.length - 1] === '' || out[out.length - 1] === 0) {
    if (out.length <= 3) break;
    out.pop();
  }
  return out;
};

function fromWire(w: WireRow, seq: number): ImportRow | null {
  const [at, sender, kind, text = '', file = '', edited = 0] = w;
  // A kind a newer app added: the words are still worth showing.
  const known = ROW_KINDS[Number(kind)] ?? 'text';
  if (typeof at !== 'number' || typeof sender !== 'number') return null;
  return {
    seq,
    at,
    sender,
    kind: known,
    text: String(text),
    ...(file ? { file: String(file) } : {}),
    ...(edited ? { edited: true } : {}),
  };
}

function seal(value: unknown, key: Uint8Array): Uint8Array {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const box = nacl.secretbox(zlibSync(utf8Encode(JSON.stringify(value))), nonce, key);
  const out = new Uint8Array(nonce.length + box.length);
  out.set(nonce, 0);
  out.set(box, nonce.length);
  return out;
}

function open(sealed: Uint8Array, key: Uint8Array): unknown {
  const n = nacl.secretbox.nonceLength;
  if (sealed.length <= n) return null;
  const plain = nacl.secretbox.open(sealed.slice(n), sealed.slice(0, n), key);
  if (!plain) return null;
  try {
    return JSON.parse(utf8Decode(unzlibSync(plain)));
  } catch {
    return null;
  }
}

export function sealMeta(id: string, meta: ImportMeta, key: Uint8Array): Uint8Array {
  return seal({ i: id, ...meta }, key);
}

export function openMeta(id: string, sealed: Uint8Array, key: Uint8Array): ImportMeta | null {
  const v = open(sealed, key) as ({ i?: string } & ImportMeta) | null;
  if (!v || v.i !== id || v.v !== 1 || !Array.isArray(v.people)) return null;
  const { i: _, ...meta } = v;
  return meta;
}

/** `first` is the number of its first message: the rest follow it. */
export function sealPart(id: string, n: number, part: Part, key: Uint8Array): Uint8Array {
  return seal(
    {
      i: id,
      n,
      ...(part.rows.length ? { s: part.rows[0].seq, m: part.rows.map(toWire) } : {}),
      ...(part.files.length ? { f: part.files.map(({ name, info }): WireFile => ({ n: name, ...info })) } : {}),
    },
    key,
  );
}

export function openPart(id: string, n: number, sealed: Uint8Array, key: Uint8Array): Part | null {
  const v = open(sealed, key) as { i?: string; n?: number; s?: number; m?: WireRow[]; f?: WireFile[] } | null;
  if (!v || v.i !== id || v.n !== n) return null;
  const first = v.s ?? 0;
  return {
    rows: (v.m ?? []).map((w, i) => fromWire(w, first + i)).filter((r): r is ImportRow => !!r),
    files: (v.f ?? []).map(({ n: name, ...info }) => ({ name, info })),
  };
}

/** The most a part may weigh, sealed: the server takes a little more. */
export const MAX_PART_BYTES = 600 * 1024;
export const ROWS_PER_PART = 2000;
/** How much text goes in one part before it is squeezed. */
const TEXT_PER_PART = 1_500_000;

/** How many of these rows, from the first, go in the next part. */
export function rowsForPart(rows: ImportRow[]): number {
  let chars = 0;
  let n = 0;
  for (const r of rows) {
    chars += r.text.length + 40;
    if (n > 0 && (n >= ROWS_PER_PART || chars > TEXT_PER_PART)) break;
    n++;
  }
  return n;
}

/**
 * Seal as many of these rows as fit. Text that does not get smaller (long
 * links, codes) is tried again with half of them.
 */
export function sealRows(id: string, n: number, rows: ImportRow[], key: Uint8Array): { data: Uint8Array; taken: number } {
  let taken = rowsForPart(rows);
  for (;;) {
    const data = sealPart(id, n, { rows: rows.slice(0, taken), files: [] }, key);
    if (data.length <= MAX_PART_BYTES || taken <= 1) return { data, taken };
    taken = Math.ceil(taken / 2);
  }
}
