import { sha256 } from '@noble/hashes/sha2';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';
import nacl from 'tweetnacl';

import { HANDLE, isCreationId, isPath, isRaw, readAge, readKind, RELEASE, type Age, type Kind, type Sealed } from '@/data/creations/model';

/**
 * The seal of a version, and the list of what is off (docs/tech/creators.md,
 * section 3). It is what makes "what was reviewed is what runs" true on the
 * phone and not only on the server: nothing that a creator made opens before
 * this file says that it may. Pure.
 *
 * The server signs text, and that very text travels. It is checked before it is
 * read, so a signature over something else never gets as far as being parsed.
 */
export type Channel = 'public' | 'beta' | 'dev';

export type Seal = {
  id: string;
  kind: Kind;
  release: string;
  /** Which version this is, whatever number it carries. */
  build: string;
  channel: Channel;
  /** The handle of who made it. */
  creator: string;
  hash: string;
  size: number;
  permissions: string[];
  network: string[];
  age: Age;
  /** By path. A map, since a file may be called `__proto__`. */
  files: ReadonlyMap<string, { hash: string; size: number }>;
  sealedAt: number;
  expiresAt: number | null;
};

/**
 * `key`: signed by nobody this app trusts. `signature`: not what was signed.
 * `shape`: signed, and no seal. `tree`: its files are not the ones of its hash.
 * `other`: the seal of something else. `expired`: its time to be tested is over.
 */
export type Refusal = 'key' | 'signature' | 'shape' | 'tree' | 'other' | 'expired';

/** The public keys this app trusts, by the first 8 hex digits of their SHA-256. */
export type Keys = ReadonlyMap<string, Uint8Array>;

const KEYS_MOST = 8;
const FILES_MOST = 2000;
const DAY = 86_400_000;
/** Ninety days, and one for clocks that do not agree. */
const BETA_LASTS = 91 * DAY;
const HASH = /^[a-f0-9]{64}$/;
const BUILD = /^[a-z0-9-]{8,64}$/i;

/** Null for anything that is not base64, in either of its alphabets. */
export function fromBase64(text: string): Uint8Array | null {
  const plain = text.trim().replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  if (!/^[A-Za-z0-9+/]*$/.test(plain) || plain.length % 4 === 1) return null;
  const all = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  const out = new Uint8Array(Math.floor((plain.length * 3) / 4));
  let bits = 0;
  let held = 0;
  let at = 0;
  for (const c of plain) {
    held = (held << 6) | all.indexOf(c);
    bits += 6;
    if (bits < 8) continue;
    bits -= 8;
    out[at++] = (held >> bits) & 255;
  }
  return out;
}

export const keyName = (key: Uint8Array): string => bytesToHex(sha256(key)).slice(0, 8);

export function readKeys(list: unknown): Keys {
  const raw = typeof list === 'string' ? list.split(',') : Array.isArray(list) ? list : [];
  const keys = new Map<string, Uint8Array>();
  for (const text of raw.slice(0, KEYS_MOST)) {
    const key = typeof text === 'string' ? fromBase64(text) : null;
    if (key?.length === nacl.sign.publicKeyLength) keys.set(keyName(key), key);
  }
  return keys;
}

/**
 * Which keys to trust. The ones built into the app, and then no others: a server
 * that was broken into must not be able to bring its own. Only a development
 * build with none of them takes the server's word for it.
 */
export function trusted({ built, told, development }: { built: string | undefined; told?: unknown; development: boolean }): Keys {
  const own = readKeys(built);
  return own.size || !development ? own : readKeys(told);
}

type Read = { ok: true; value: Record<string, unknown> } | { ok: false; why: 'key' | 'signature' | 'shape' };

/** The text of something signed, read only when a key we trust signed it for this very purpose. */
function readSigned(purpose: string, { text, signature, key }: { text: string; signature: string; key: string }, keys: Keys): Read {
  const by = keys.get(key);
  if (!by) return { ok: false, why: 'key' };
  const sign = fromBase64(signature);
  if (sign?.length !== nacl.sign.signatureLength) return { ok: false, why: 'signature' };
  if (!nacl.sign.detached.verify(utf8ToBytes(`${purpose}\n${text}`), sign, by)) return { ok: false, why: 'signature' };
  try {
    const value: unknown = JSON.parse(text);
    return isRaw(value) ? { ok: true, value } : { ok: false, why: 'shape' };
  } catch {
    return { ok: false, why: 'shape' };
  }
}

/** One line for each file, in byte order of the path: `path NUL size NUL sha256 LF`. */
export function treeHash(files: Iterable<readonly [path: string, file: { hash: string; size: number }]>): string {
  // Paths have only plain letters in them, whose order is the one of their bytes.
  const lines = [...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([path, { hash, size }]) => `${path}\0${size}\0${hash}\n`);
  return bytesToHex(sha256(utf8ToBytes(lines.join(''))));
}

/** A date as the server writes them, in UTC. */
const when = (v: unknown): number | null => {
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,9})?Z$/.test(v)) return null;
  const at = Date.parse(v);
  return Number.isFinite(at) ? at : null;
};

const texts = (v: unknown, most: number): string[] | null =>
  Array.isArray(v) && v.length <= most && v.every((t) => typeof t === 'string' && t.length <= 253) ? (v as string[]) : null;

const isSize = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function readFiles(raw: unknown): Map<string, { hash: string; size: number }> | null {
  if (!isRaw(raw)) return null;
  const files = new Map<string, { hash: string; size: number }>();
  const folded = new Set<string>();
  for (const [path, file] of Object.entries(raw)) {
    if (!isPath(path) || !Array.isArray(file) || file.length !== 2 || typeof file[0] !== 'string' || !HASH.test(file[0]) || !isSize(file[1])) return null;
    // On an iPhone two names that differ only in case are one file, and the second would be written over the first.
    const plain = path.toLowerCase();
    if (folded.has(plain) || files.size >= FILES_MOST) return null;
    folded.add(plain);
    files.set(path, { hash: file[0], size: file[1] });
  }
  return files.size ? files : null;
}

function readSeal(raw: Record<string, unknown>): Seal | null {
  const kind = readKind(raw.kind);
  const age = readAge(raw.age_rating);
  const files = readFiles(raw.files);
  const permissions = texts(raw.permissions, 32);
  const network = texts(raw.network, 10);
  const sealedAt = when(raw.sealed_at);
  const channel = (['public', 'beta', 'dev'] as const).find((c) => c === raw.channel);
  if (raw.format !== 'zwo.seal' || raw.version !== 1 || !kind || !age || !files || !permissions || !network) return null;
  if (sealedAt === null || !channel || !isCreationId(raw.id) || !isSize(raw.size)) return null;
  if (typeof raw.release !== 'string' || !RELEASE.test(raw.release) || typeof raw.build !== 'string' || !BUILD.test(raw.build)) return null;
  if (typeof raw.creator !== 'string' || !HANDLE.test(raw.creator) || typeof raw.hash !== 'string' || !HASH.test(raw.hash)) return null;
  const ends = raw.expires_at === null || raw.expires_at === undefined ? null : when(raw.expires_at);
  if (ends === null && raw.expires_at !== null && raw.expires_at !== undefined) return null;
  // A test that never ends would be a way round the review.
  if (channel === 'beta' && (ends === null || ends - sealedAt > BETA_LASTS)) return null;
  return {
    id: raw.id, kind, release: raw.release, build: raw.build, channel, creator: raw.creator, hash: raw.hash, size: raw.size,
    permissions, network, age, files, sealedAt, expiresAt: ends,
  };
}

/** The files of a seal that was opened before, when what it is of was installed: they are only read again here. */
export function sealFiles(sealed: Sealed): ReadonlyMap<string, { hash: string; size: number }> {
  return readFiles((JSON.parse(sealed.seal) as { files: unknown }).files) ?? new Map();
}

export const hasExpired = (seal: Pick<Seal, 'expiresAt'>, now: number): boolean => seal.expiresAt !== null && now >= seal.expiresAt;

/** What a version says of itself, once it is known who says it. `id`: the one that was asked for. */
export function openSeal(sealed: Sealed, { id, channels, keys, now }: { id: string; channels: readonly Channel[]; keys: Keys; now: number }): { ok: true; seal: Seal } | { ok: false; why: Refusal } {
  const read = readSigned('zwo.seal.v1', { text: sealed.seal, signature: sealed.signature, key: sealed.key }, keys);
  if (!read.ok) return read;
  const seal = readSeal(read.value);
  if (!seal) return { ok: false, why: 'shape' };
  // A true seal of something else, or of a version that is only for testing, says nothing of this one.
  if (seal.id !== id || !channels.includes(seal.channel)) return { ok: false, why: 'other' };
  if (treeHash(seal.files) !== seal.hash) return { ok: false, why: 'tree' };
  if (hasExpired(seal, now)) return { ok: false, why: 'expired' };
  return { ok: true, seal };
}

/** Whether a folder is the one of this seal: the page of a game is opened by its address, and that is all there is to check. */
export function isFolderOf(url: string, seal: Pick<Seal, 'id' | 'hash'>): boolean {
  const [, id, hash] = /\/[mg]\/([a-z0-9.-]+)\/([a-f0-9]+)(?:-[a-z0-9]+)?\/$/.exec(url) ?? [];
  return id === seal.id && hash === seal.hash;
}

export type OffItem = { id: string; build: string; reason: string };
/** What was switched off everywhere. It only ever goes forward. */
export type OffList = { seq: number; at: number; items: OffItem[] };

const OFF_MOST = 20_000;

export function openOffList(signed: { list: string; signature: string; key: string }, keys: Keys): OffList | null {
  const read = readSigned('zwo.revoked.v1', { text: signed.list, signature: signed.signature, key: signed.key }, keys);
  if (!read.ok) return null;
  const { seq, at, items } = read.value;
  const said = when(at);
  if (!isSize(seq) || said === null || !Array.isArray(items) || items.length > OFF_MOST) return null;
  const off: OffItem[] = [];
  for (const it of items) {
    // One line that cannot be read makes a list that cannot be trusted to be whole.
    if (!isRaw(it) || !isCreationId(it.id) || typeof it.build !== 'string' || !(it.build === '*' || BUILD.test(it.build))) return null;
    off.push({ id: it.id, build: it.build, reason: typeof it.reason === 'string' ? it.reason.slice(0, 500) : '' });
  }
  return { seq, at: said, items: off };
}

/** The list to go by. An older one, or the same number with other things in it, is not taken. */
export const laterOffList = (was: OffList | null, now: OffList | null): OffList | null => (now && (!was || now.seq > was.seq) ? now : was);

/** The reason of a test that its creator took back. The team writes every other one, in words. */
export const TAKEN_BACK = 'withdrawn';

/** Why this version is off, or null while it is not. */
export function offReason(list: OffList | null, id: string, build: string): string | null {
  return list?.items.find((it) => it.id === id && (it.build === '*' || it.build.toLowerCase() === build.toLowerCase()))?.reason ?? null;
}
