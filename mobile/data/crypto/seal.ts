import nacl from 'tweetnacl';

import { b64urlToBytes, bytesToB64url, utf8Decode, utf8Encode } from './encoding';

/**
 * What the server closed for this person's phones and cannot open again: the
 * first words of a message on Instagram or Facebook (#337). Its half is
 * server/internal/crypto/seal.go, and the two have to agree on every byte.
 *
 *   public(32) | salt(16) | slots(1) | slots × key of the text, closed for a phone(48) | text, closed
 */
const PREFIX = 'zs1.';
/** Part of the keys. DO NOT RENAME: everything closed before would not open. */
const LABEL = 'zwo-seal-v1';
const SALT = 16;
const SLOT = 32 + nacl.secretbox.overheadLength;
/** Every key closes one thing, once. */
const NONCE = new Uint8Array(nacl.secretbox.nonceLength);

/** The slow half of opening one, the same for everything closed in one go. */
const shared = new Map<string, Uint8Array>();
const REMEMBERED = 50;

function sharedWith(publicKey: Uint8Array, secret: Uint8Array, phone: string): Uint8Array {
  const key = `${phone}|${bytesToB64url(publicKey)}`;
  let out = shared.get(key);
  if (!out) {
    out = nacl.scalarMult(secret, publicKey);
    if (shared.size >= REMEMBERED) shared.delete(shared.keys().next().value!);
    shared.set(key, out);
  }
  return out;
}

/** Null when it was not closed for this key, or is not one of these. */
export function openWith(sealed: string, publicB64: string, secretB64: string): string | null {
  if (!sealed.startsWith(PREFIX)) return null;
  try {
    const raw = b64urlToBytes(sealed.slice(PREFIX.length));
    const from = raw.slice(0, 32);
    const salt = raw.slice(32, 32 + SALT);
    const slots = raw[32 + SALT];
    const rest = raw.slice(32 + SALT + 1);
    if (!slots || rest.length < slots * SLOT + nacl.secretbox.overheadLength) return null;
    const dh = sharedWith(from, b64urlToBytes(secretB64), publicB64);
    const label = utf8Encode([LABEL, bytesToB64url(from), publicB64, bytesToB64url(salt)].join('|'));
    const both = new Uint8Array(dh.length + label.length);
    both.set(dh, 0);
    both.set(label, dh.length);
    const wrap = nacl.hash(both).slice(0, 32);
    for (let i = 0; i < slots; i++) {
      const key = nacl.secretbox.open(rest.slice(i * SLOT, (i + 1) * SLOT), NONCE, wrap);
      if (!key) continue;
      const text = nacl.secretbox.open(rest.slice(slots * SLOT), NONCE, key);
      return text ? utf8Decode(text) : null;
    }
  } catch {
    // Cut short, or not base64.
  }
  return null;
}

export function forgetSealed(): void {
  shared.clear();
}
