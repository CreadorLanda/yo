import { hkdf } from '@noble/hashes/hkdf';
import { scryptAsync } from '@noble/hashes/scrypt';
import { sha256 } from '@noble/hashes/sha256';
import nacl from 'tweetnacl';

import type { DeviceKeyMaterial, RetiredKeys } from './device-keys';
import { utf8Decode, utf8Encode } from './encoding';
import type { SessionRecord } from './session';

/**
 * The cryptography of a PIN key backup, with nothing from React Native so it
 * can be tested on its own. The flow lives in data/key-backup-store.
 *
 * The PIN is stretched with scrypt into two halves. `authKey` goes to the
 * server, which checks it, counts wrong ones and makes each wait longer.
 * `pinKey` never leaves the phone. The key that seals the backup needs both
 * `pinKey` and the server's share, which the server computes from a secret
 * outside its database and hands out only after a right PIN. So neither a
 * stolen database nor this phone's network traffic is enough to guess the PIN
 * offline; every guess has to go through the server's count.
 */

/** scrypt with N = 2^14, r = 8, p = 1: about a second on a mid-range phone. */
export const DEFAULT_KDF = 'scrypt:14:8:1';

export const PIN_LENGTH = 6;

export function isValidPin(pin: string): boolean {
  return new RegExp(`^\\d{${PIN_LENGTH}}$`).test(pin);
}

export function parseKdf(kdf: string): { N: number; r: number; p: number } | null {
  const m = /^scrypt:(\d{1,2}):(\d{1,2}):(\d)$/.exec(kdf);
  if (!m) return null;
  const logN = Number(m[1]);
  const r = Number(m[2]);
  const p = Number(m[3]);
  // Bounded so a server cannot make the phone spin or run out of memory.
  if (logN < 10 || logN > 17 || r < 1 || r > 16 || p < 1 || p > 4) return null;
  return { N: 2 ** logN, r, p };
}

export async function stretchPin(
  pin: string,
  salt: Uint8Array,
  kdf: string,
): Promise<{ authKey: Uint8Array; pinKey: Uint8Array }> {
  const params = parseKdf(kdf);
  if (!params) throw new Error('unsupported_kdf');
  const out = await scryptAsync(utf8Encode(pin), salt, { ...params, dkLen: 64, asyncTick: 20 });
  return { authKey: out.slice(0, 32), pinKey: out.slice(32, 64) };
}

export function sealingKey(pinKey: Uint8Array, serverKey: Uint8Array): Uint8Array {
  const ikm = new Uint8Array(pinKey.length + serverKey.length);
  ikm.set(pinKey, 0);
  ikm.set(serverKey, pinKey.length);
  return hkdf(sha256, ikm, undefined, 'zwo-key-backup-v1/seal', 32);
}

/** What a backup holds. Group keys are keyed without the account prefix. */
export type BackupPayload = {
  v: 1;
  createdAt: string;
  /** Lets whichever phone holds the keys update the backup later. */
  writeToken: string;
  device: DeviceKeyMaterial;
  sessions: SessionRecord[];
  groupKeys: Record<string, string>;
  /** Of the conversations brought from WhatsApp (#771), by import id. */
  importKeys?: Record<string, string>;
};

export function sealBackup(payload: BackupPayload, key: Uint8Array): Uint8Array {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const box = nacl.secretbox(utf8Encode(JSON.stringify(payload)), nonce, key);
  const out = new Uint8Array(nonce.length + box.length);
  out.set(nonce, 0);
  out.set(box, nonce.length);
  return out;
}

export function openBackup(sealed: Uint8Array, key: Uint8Array): BackupPayload | null {
  const n = nacl.secretbox.nonceLength;
  if (sealed.length <= n) return null;
  const plain = nacl.secretbox.open(sealed.slice(n), sealed.slice(0, n), key);
  if (!plain) return null;
  try {
    const parsed = JSON.parse(utf8Decode(plain)) as BackupPayload;
    return parsed?.v === 1 && parsed.device ? parsed : null;
  } catch {
    return null;
  }
}

/** How many superseded roots a merged session keeps. */
const MERGED_ROOTS = 16;

/**
 * A restored session folded into the one this phone already has. The current
 * root stays (the peer may already be using it); the restored roots join the
 * old ones, so history from either phone opens.
 */
export function mergeSession(current: SessionRecord | null, restored: SessionRecord): SessionRecord {
  if (!current) return restored;
  const roots = [...(current.pastRoots ?? []), restored.rootKey, ...(restored.pastRoots ?? [])];
  const pastRoots = [...new Set(roots)].filter((r) => r !== current.rootKey).slice(0, MERGED_ROOTS);
  return {
    ...current,
    sendN: Math.max(current.sendN, restored.sendN),
    pastRoots,
  };
}

/** How many earlier key sets a phone keeps for opening old handshakes. */
export const RETIRED_KEEP = 4;

function retire(m: DeviceKeyMaterial): RetiredKeys {
  return {
    identityPublic: m.identityPublic,
    identitySecret: m.identitySecret,
    signedPreKeySecret: m.signedPreKeySecret,
    otk: { ...(m.usedOtkSecrets ?? {}), ...m.oneTimeSecrets },
  };
}

/**
 * The restored identity becomes this phone's again, so peers keep the safety
 * number they know. The fresh one this phone made after signing in is kept as
 * retired, to open what was sent to it in between. The fresh pool of one-time
 * keys stays the one on offer: the restored ones may already have been handed
 * out from the old phone, so they are kept for reading only.
 */
export function mergeDeviceMaterial(
  current: DeviceKeyMaterial | null,
  restored: DeviceKeyMaterial,
): DeviceKeyMaterial {
  if (!current || current.identityPublic === restored.identityPublic) {
    return { ...restored, uploadedAt: undefined };
  }
  const retired = [retire(current), retire(restored), ...(current.retired ?? []), ...(restored.retired ?? [])]
    .filter((r, i, all) => all.findIndex((o) => o.identityPublic === r.identityPublic && o.signedPreKeySecret === r.signedPreKeySecret) === i)
    .slice(0, RETIRED_KEEP);
  return {
    ...restored,
    oneTimeSecrets: { ...current.oneTimeSecrets },
    usedOtkSecrets: { ...(current.usedOtkSecrets ?? {}) },
    nextOtkId: current.nextOtkId,
    retired,
    // Publish again: the server holds the fresh identity for this phone.
    uploadedAt: undefined,
  };
}
