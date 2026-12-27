import nacl from 'tweetnacl';

import { b64urlToBytes, bytesToB64url, utf8Decode, utf8Encode } from '@/data/crypto/encoding';

/**
 * What the phones at a table say to each other, sealed with the key of the
 * table. The server passes it on, and has no key (docs/tech/creators.md, 6.1).
 *
 * Each phone seals with a key of its own, made from the one of the table and
 * its address, so what one said opens for nobody as said by another. Inside
 * goes a number that only grows, for each time a phone opened its game, so
 * nothing is heard twice. Pure: luck is given to it.
 *
 *   1 | which key, 4 | nonce, 24 | box of: what it is, 1 | session, 6 | number, 6 | part, 2 | of, 2 | text
 */
export type TableKey = {
  /** Made from the two below, so that nobody can pass a key on as newer than it is. */
  kid: string;
  key: Uint8Array;
  /** The version that the table had when it was made. A new one is made when somebody leaves for good. */
  gen: number;
};

/** What is inside: something of the room (room.ts), or how somebody is shown to the game. */
export type Inside = 'room' | 'card';
const KINDS: readonly Inside[] = ['room', 'card'];

const VERSION = 1;
const KID = 4;
const FRONT = 1 + KID + nacl.secretbox.nonceLength;
const HEAD = 1 + 6 + 6 + 2 + 2;
const LEAST = FRONT + nacl.secretbox.overheadLength + HEAD;
/** LiveKit passes on more, and says that past 15 KB it may not arrive. */
const PART_MOST = 14_000;
/** What is larger than the whole of a room is nothing of ours. */
const PARTS_MOST = 96;
/** What came fast may be this far behind what came last. */
const LATE = 512;
const SESSIONS_MOST = 64;

const named = (key: Uint8Array, gen: number): Uint8Array => nacl.hash(join(utf8Encode(`zwo.game.kid\n${gen}\n`), key)).slice(0, KID);

function join(...parts: Uint8Array[]): Uint8Array {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
}

/** Null when it is no key. */
export const keyFrom = (key: Uint8Array, gen: number): TableKey | null =>
  key.length === nacl.secretbox.keyLength && Number.isSafeInteger(gen) && gen >= 0 ? { kid: bytesToB64url(named(key, gen)), key, gen } : null;
export const makeKey = (gen: number, random = nacl.randomBytes): TableKey => keyFrom(random(nacl.secretbox.keyLength), gen)!;
/** In a live everybody who watches sees the moves, and anybody may make this. */
export const openKey = (table: string): TableKey => keyFrom(nacl.hash(utf8Encode(`zwo.game.live\n${table}`)).slice(0, nacl.secretbox.keyLength), 0)!;

/** The key of one phone at one table. */
const keyOf = (table: string, who: string, key: Uint8Array): Uint8Array =>
  nacl.hash(join(utf8Encode(`zwo.game\n${table}\n${who}\n`), key)).slice(0, nacl.secretbox.keyLength);

export function sealer({ table, who, random = nacl.randomBytes }: { table: string; who: string; random?: (n: number) => Uint8Array }) {
  const session = random(6);
  let n = 0;
  let last: { kid: string; front: Uint8Array; key: Uint8Array } | null = null;
  return {
    /** In as many packets as it takes, to be sent in this order. */
    seal({ kid, key }: TableKey, inside: Inside, text: string): Uint8Array[] {
      if (last?.kid !== kid) last = { kid, front: join(new Uint8Array([VERSION]), b64urlToBytes(kid)), key: keyOf(table, who, key) };
      const bytes = utf8Encode(text);
      const of = Math.max(1, Math.ceil(bytes.length / PART_MOST));
      return Array.from({ length: of }, (_, i) => {
        const part = bytes.subarray(i * PART_MOST, (i + 1) * PART_MOST);
        const plain = new Uint8Array(HEAD + part.length);
        const view = new DataView(plain.buffer);
        plain[0] = KINDS.indexOf(inside);
        plain.set(session, 1);
        n++;
        view.setUint16(7, Math.floor(n / 2 ** 32));
        view.setUint32(9, n % 2 ** 32);
        view.setUint16(13, i);
        view.setUint16(15, of);
        plain.set(part, HEAD);
        const nonce = random(nacl.secretbox.nonceLength);
        return join(last!.front, nonce, nacl.secretbox(plain, nonce, last!.key));
      });
    },
  };
}

type Sender = {
  session: string;
  most: number;
  seen: Set<number>;
  /** Sessions that ended. One of them that comes back is somebody who recorded it. */
  past: string[];
  /** Something large that is on its way. */
  parts: { first: number; of: number; got: Uint8Array[] } | null;
};
export type Opened = { inside: Inside; text: string };

export function opener({ table }: { table: string }) {
  const senders = new Map<string, Sender>();
  /** Made once for each phone and key. */
  const keys = new Map<string, Uint8Array>();
  return {
    /** Which key it takes, or null when it is not one of these packets. */
    kidOf: (bytes: Uint8Array): string | null => (bytes.length >= LEAST && bytes[0] === VERSION ? bytesToB64url(bytes.slice(1, 1 + KID)) : null),
    /** What somebody said. Null for what is not theirs, came before, or is not whole yet. */
    open(who: string, { kid, key }: TableKey, bytes: Uint8Array): Opened | null {
      if (bytes.length < LEAST) return null;
      const name = `${kid} ${who}`;
      let own = keys.get(name);
      if (!own) keys.set(name, (own = keyOf(table, who, key)));
      const plain = nacl.secretbox.open(bytes.subarray(FRONT), bytes.subarray(1 + KID, FRONT), own);
      if (!plain || plain.length < HEAD) return null;
      const view = new DataView(plain.buffer, plain.byteOffset, plain.byteLength);
      const inside = KINDS[plain[0]];
      const session = bytesToB64url(plain.slice(1, 7));
      const n = view.getUint16(7) * 2 ** 32 + view.getUint32(9);
      const [i, of] = [view.getUint16(13), view.getUint16(15)];
      if (!inside || of < 1 || of > PARTS_MOST || i >= of) return null;
      let s = senders.get(who);
      if (s?.session !== session) {
        if (s?.past.includes(session)) return null;
        senders.set(who, (s = { session, most: 0, seen: new Set(), past: s ? [...s.past, s.session].slice(-SESSIONS_MOST) : [], parts: null }));
      }
      if (n <= s.most - LATE || s.seen.has(n)) return null;
      s.seen.add(n);
      if (n > s.most) {
        s.most = n;
        if (s.seen.size > 2 * LATE) for (const old of s.seen) if (old <= n - LATE) s.seen.delete(old);
      }
      const part = plain.subarray(HEAD);
      if (of === 1) return read(inside, [part]);
      // The parts of one thing are sealed one after the other, and come in that order.
      if (i === 0) s.parts = { first: n, of, got: [part] };
      else if (s.parts && s.parts.of === of && s.parts.got.length === i && n === s.parts.first + i) s.parts.got.push(part);
      else s.parts = null;
      if (s.parts?.got.length !== of) return null;
      const { got } = s.parts;
      s.parts = null;
      return read(inside, got);
    },
  };
}

function read(inside: Inside, parts: Uint8Array[]): Opened | null {
  try {
    return { inside, text: utf8Decode(parts.length === 1 ? parts[0] : join(...parts)) };
  } catch {
    return null;
  }
}
