import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import nacl from 'tweetnacl';

import './crypto/prng';
import { b64urlToBytes, bytesToB64url } from './crypto/encoding';

/**
 * Saved stories are encrypted on disk.
 *
 * Document storage is copied into iCloud and Google backups, and Expo has no
 * way to mark a file as excluded from them without a new native module. So
 * what is written there is ciphertext: the key sits in the OS keystore with
 * a this-device-only policy, which is not part of those backups. A restored
 * backup holds files nobody can read, which is the same as "only on this
 * device".
 */

const KEY_NAME = 'story.drafts.key.v1';
const NONCE = nacl.secretbox.nonceLength;

let cached: Uint8Array | null = null;

export async function getDraftKey(): Promise<Uint8Array> {
  if (cached) return cached;
  const existing = await SecureStore.getItemAsync(KEY_NAME);
  if (existing) {
    cached = b64urlToBytes(existing);
    return cached;
  }
  const key = Crypto.getRandomBytes(nacl.secretbox.keyLength);
  await SecureStore.setItemAsync(KEY_NAME, bytesToB64url(key), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  cached = key;
  return key;
}

export function resetDraftKeyCache() {
  cached = null;
}

/** nonce || box. A fresh nonce per file, so the key can be reused. */
export function seal(plain: Uint8Array, key: Uint8Array): Uint8Array {
  const nonce = nacl.randomBytes(NONCE);
  const box = nacl.secretbox(plain, nonce, key);
  const out = new Uint8Array(NONCE + box.length);
  out.set(nonce, 0);
  out.set(box, NONCE);
  return out;
}

/** Null when the key is wrong or the bytes were changed. */
export function open(blob: Uint8Array, key: Uint8Array): Uint8Array | null {
  if (blob.length <= NONCE) return null;
  try {
    return nacl.secretbox.open(blob.slice(NONCE), blob.slice(0, NONCE), key);
  } catch {
    return null;
  }
}
