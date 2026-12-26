import nacl from 'tweetnacl';

import { b64urlToBytes, bytesToB64url } from './encoding';

/**
 * Published identity: X25519 (DH) || Ed25519 (SPK signatures).
 *
 * The wire field is still `identity_key`. Old 32-byte X25519 values cannot
 * verify a signed pre-key, so a handshake that sees one is refused.
 *
 * This Ed25519 key is only for identity and signed pre-keys. It is not the
 * gallery / mod package signing key (#753).
 */

export const X25519_PUBLIC_BYTES = 32;
export const ED25519_PUBLIC_BYTES = 32;
export const PUBLISHED_IDENTITY_BYTES = X25519_PUBLIC_BYTES + ED25519_PUBLIC_BYTES;
export const ED25519_SECRET_BYTES = 64;
export const ED25519_SIGNATURE_BYTES = 64;

export type PublishedIdentity = {
  dhPublic: Uint8Array;
  signPublic: Uint8Array;
};

export function encodePublishedIdentity(dhPublic: Uint8Array, signPublic: Uint8Array): string {
  if (dhPublic.length !== X25519_PUBLIC_BYTES || signPublic.length !== ED25519_PUBLIC_BYTES) {
    throw new Error('identity_key_invalid');
  }
  const out = new Uint8Array(PUBLISHED_IDENTITY_BYTES);
  out.set(dhPublic, 0);
  out.set(signPublic, X25519_PUBLIC_BYTES);
  return bytesToB64url(out);
}

/** Split a published identity. Legacy 32-byte keys have no signing half. */
export function parsePublishedIdentity(identityKey: string): PublishedIdentity | null {
  let raw: Uint8Array;
  try {
    raw = b64urlToBytes(identityKey);
  } catch {
    return null;
  }
  if (raw.length !== PUBLISHED_IDENTITY_BYTES) return null;
  return {
    dhPublic: raw.slice(0, X25519_PUBLIC_BYTES),
    signPublic: raw.slice(X25519_PUBLIC_BYTES),
  };
}

/** X25519 half used for DH, envelopes and legacy comparisons. */
export function dhPublicOf(identityKey: string): Uint8Array | null {
  const parsed = parsePublishedIdentity(identityKey);
  if (parsed) return parsed.dhPublic;
  try {
    const raw = b64urlToBytes(identityKey);
    return raw.length === X25519_PUBLIC_BYTES ? raw : null;
  } catch {
    return null;
  }
}

/** Whether two identities, whole or only the X25519 half, share that half. */
export function sameDhIdentity(a: string, b: string): boolean {
  const x = dhPublicOf(a);
  const y = dhPublicOf(b);
  return !!x && !!y && bytesToB64url(x) === bytesToB64url(y);
}

export function signSpkEd25519(signingSecretB64: string, spkPublicB64: string): string {
  const secret = b64urlToBytes(signingSecretB64);
  const msg = b64urlToBytes(spkPublicB64);
  if (secret.length !== ED25519_SECRET_BYTES || msg.length !== X25519_PUBLIC_BYTES) {
    throw new Error('spk_signature_invalid');
  }
  return bytesToB64url(nacl.sign.detached(msg, secret));
}

/**
 * True only when `signature` is a 64-byte Ed25519 signature of the SPK
 * public key under the Ed25519 half of `identityKey`. Empty, truncated,
 * legacy MAC and tampered values all fail.
 */
export function verifySpkSignature(
  identityKey: string,
  spkPublicB64: string,
  signatureB64: string | undefined | null,
): boolean {
  if (!signatureB64) return false;
  const identity = parsePublishedIdentity(identityKey);
  if (!identity) return false;
  let spk: Uint8Array;
  let sig: Uint8Array;
  try {
    spk = b64urlToBytes(spkPublicB64);
    sig = b64urlToBytes(signatureB64);
  } catch {
    return false;
  }
  if (spk.length !== X25519_PUBLIC_BYTES || sig.length !== ED25519_SIGNATURE_BYTES) return false;
  try {
    return nacl.sign.detached.verify(spk, sig, identity.signPublic);
  } catch {
    return false;
  }
}

export function newSigningKeyPair(): { publicKey: string; secretKey: string } {
  const kp = nacl.sign.keyPair();
  return { publicKey: bytesToB64url(kp.publicKey), secretKey: bytesToB64url(kp.secretKey) };
}
