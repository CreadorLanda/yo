import nacl from 'tweetnacl';

import { utf8Encode } from './encoding';

/**
 * Purpose-bound expansion for message keys. Kept independent from storage and
 * transport so the recovery proof can exercise the production construction.
 */
function hkdfLike(ikm: Uint8Array, info: string): Uint8Array {
  const infoBytes = utf8Encode(info);
  const buf = new Uint8Array(ikm.length + infoBytes.length);
  buf.set(ikm, 0);
  buf.set(infoBytes, ikm.length);
  return nacl.hash(buf).slice(0, 32);
}

/**
 * Counter-indexed key, used by group sender keys and by `v: 1` direct
 * envelopes.
 *
 * Safe for a group sender key, which only one person ever encrypts with. It is
 * NOT safe for a direct session on its own: both people hold the same root
 * and both count from zero, so it gave both directions the same key and the
 * same nonce (#676). Direct chats only read `v: 1` now and send `v: 2`.
 */
export function messageKey(root: Uint8Array, n: number): Uint8Array {
  return hkdfLike(root, `msg-${n}`);
}

export function nonceFromCounter(n: number): Uint8Array {
  const nonce = new Uint8Array(24);
  const view = new DataView(nonce.buffer);
  view.setUint32(0, n, false);
  view.setUint32(4, 0x534f4349 /* SOCI */, false);
  return nonce;
}

/** Envelope version of the direct-chat construction below. */
export const DIRECT_ENVELOPE_VERSION = 2;

const NONCE_BYTES = nacl.secretbox.nonceLength;

/**
 * Direct-chat message key, one per sender (#676).
 *
 * Both people in a conversation share one root, so the key has to say who is
 * sending: the sender's identity key goes into the label. Each direction then
 * has its own keys, and our own sent messages still open from history,
 * because the header names the identity that sealed them.
 *
 * The label is part of key derivation: changing it makes every `v: 2`
 * message unreadable. DO NOT RENAME.
 */
export function directMessageKey(
  root: Uint8Array,
  senderIdentity: string,
  n: number,
): Uint8Array {
  return hkdfLike(root, `zwo-dm-v2|${senderIdentity}|${n}`);
}

/**
 * Seal a direct message: a fresh random nonce, then the secretbox.
 *
 * The nonce is random rather than counted so it never repeats under a key
 * even when a counter does, for instance in a self-chat whose session record
 * was lost and rebuilt from the same deterministic root.
 */
export function sealDirect(
  plaintext: Uint8Array,
  root: Uint8Array,
  senderIdentity: string,
  n: number,
): Uint8Array {
  const nonce = nacl.randomBytes(NONCE_BYTES);
  const boxed = nacl.secretbox(plaintext, nonce, directMessageKey(root, senderIdentity, n));
  const out = new Uint8Array(nonce.length + boxed.length);
  out.set(nonce, 0);
  out.set(boxed, nonce.length);
  return out;
}

/** Header fields the direct-chat open path reads. */
export type DirectHeaderFields = { v?: number; ik?: string; n: number };

/**
 * Open a direct envelope body under one candidate root, by its version.
 *
 * `v: 1`, and envelopes with no version, are history sealed before #676 and
 * are read the old way. Any version we do not know is refused.
 */
export function openDirect(
  body: Uint8Array,
  root: Uint8Array,
  header: DirectHeaderFields,
): Uint8Array | null {
  if (!Number.isInteger(header.n) || header.n < 0) return null;
  if (header.v === DIRECT_ENVELOPE_VERSION) {
    if (!header.ik || body.length < NONCE_BYTES + nacl.secretbox.overheadLength) return null;
    return nacl.secretbox.open(
      body.subarray(NONCE_BYTES),
      body.subarray(0, NONCE_BYTES),
      directMessageKey(root, header.ik, header.n),
    );
  }
  if (header.v === undefined || header.v === 1) {
    return nacl.secretbox.open(body, nonceFromCounter(header.n), messageKey(root, header.n));
  }
  return null;
}
