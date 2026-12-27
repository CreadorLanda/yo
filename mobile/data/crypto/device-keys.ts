import * as SecureStore from 'expo-secure-store';
import nacl from 'tweetnacl';

// tweetnacl has no random source in React Native without this.
import './prng';

import { myKeyCount, uploadKeys, type UploadKeysRequest } from '@/data/api/keys';
import { getCurrentUser } from '@/data/auth-store';

import { deleteSecret, getSecret, setSecret } from '@/data/db/secrets';

import { b64urlToBytes, bytesToB64url } from './encoding';
import {
  dhPublicOf,
  encodePublishedIdentity,
  newSigningKeyPair,
  signSpkEd25519,
} from './identity';

const KEYS_STORE = 'e2ee.device_keys.v1';

/**
 * Storage key for this account's material, namespaced by the signed-in user.
 *
 * One device, several accounts. Sharing a single slot meant whoever signed in
 * next adopted the previous account's identity and republished it as their
 * own — the two became indistinguishable to peers. Wiping the slot on logout
 * fixed that but broke the other direction: switching back regenerated a
 * fresh identity, so every message sent to the old one was undecryptable.
 *
 * Namespacing settles both. Each account keeps its own identity across sign
 * -outs, and no account can ever pick up another's.
 */
function keysStoreFor(): string {
  const self = getCurrentUser()?.id ?? 'anon';
  return `${KEYS_STORE}.${self}`;
}
const OTK_TARGET = 40;
const OTK_REFILL_BELOW = 10;

export type DeviceKeyMaterial = {
  /** X25519 identity (long-lived). Used for DH and envelope `ik`. */
  identityPublic: string;
  identitySecret: string;
  /**
   * Ed25519 identity used only to sign the signed pre-key. Optional on
   * material saved before #760; loadDeviceKeys fills it in.
   */
  signingPublic?: string;
  signingSecret?: string;
  /** Current signed pre-key (X25519) + Ed25519 signature over the public key. */
  signedPreKeyId: number;
  signedPreKeyPublic: string;
  signedPreKeySecret: string;
  signedPreKeySignature: string;
  /** Remaining private OTKs keyed by key_id (public already uploaded). */
  oneTimeSecrets: Record<string, string>;
  /**
   * One-time keys already spent, kept so the same envelope can be opened
   * more than once.
   *
   * "One-time" governs how often a key may be *handed out*, not how often a
   * message encrypted under it may be read. Deleting the secret on first use
   * conflated the two: every chat re-open re-decrypts the same history, and
   * the second pass found nothing, so a thread that opened correctly once
   * was permanently unreadable afterwards.
   */
  usedOtkSecrets?: Record<string, string>;
  nextOtkId: number;
  uploadedAt?: string;
  /**
   * Key sets this phone used before a backup was restored over them (see
   * key-backup.ts). Never published; only tried when a handshake does not
   * open with the current keys.
   */
  retired?: RetiredKeys[];
};

/** An earlier identity's private half, kept only for opening old handshakes. */
export type RetiredKeys = {
  identityPublic: string;
  identitySecret: string;
  signedPreKeySecret: string;
  otk: Record<string, string>;
};

/** How many spent one-time keys to keep before dropping the oldest. */
const USED_OTK_RETAIN = 60;

let cached: DeviceKeyMaterial | null = null;
/** Which account `cached` belongs to — see loadDeviceKeys. */
let cachedFor: string | null = null;

function keyPairB64() {
  const kp = nacl.box.keyPair();
  return {
    publicKey: bytesToB64url(kp.publicKey),
    secretKey: bytesToB64url(kp.secretKey),
  };
}

/** Published `identity_key`: X25519 public || Ed25519 signing public. */
export function publishedIdentityOf(m: DeviceKeyMaterial): string {
  if (!m.signingPublic) throw new Error('local_keys_missing');
  return encodePublishedIdentity(b64urlToBytes(m.identityPublic), b64urlToBytes(m.signingPublic));
}

/**
 * Devices that predate Ed25519 SPK signatures get a signing key now and
 * must republish. The X25519 identity stays, so existing sessions keep
 * their DH identity; peers see the published identity grow and re-check.
 */
async function ensureSigningKeys(m: DeviceKeyMaterial): Promise<DeviceKeyMaterial> {
  if (m.signingPublic && m.signingSecret && m.signedPreKeySignature) {
    // Asked before every direct send, and signing is slow on a phone.
    if (m.signedPreKeySignature === checkedSignature) return m;
    try {
      // Re-sign if the stored signature is the old MAC or is otherwise stale.
      const expected = signSpkEd25519(m.signingSecret, m.signedPreKeyPublic);
      if (expected === m.signedPreKeySignature) {
        checkedSignature = expected;
        return m;
      }
    } catch {
      /* regenerate below */
    }
  }
  const signing = m.signingPublic && m.signingSecret
    ? { publicKey: m.signingPublic, secretKey: m.signingSecret }
    : newSigningKeyPair();
  const next: DeviceKeyMaterial = {
    ...m,
    signingPublic: signing.publicKey,
    signingSecret: signing.secretKey,
    signedPreKeySignature: signSpkEd25519(signing.secretKey, m.signedPreKeyPublic),
    uploadedAt: undefined,
  };
  await persist(next);
  return next;
}

/**
 * First id for a fresh one-time key pool.
 *
 * Starting at 1 every time made ids collide across generations: an envelope
 * addressed to otk_id 5 of a discarded pool would find id 5 of the *current*
 * pool, a completely unrelated key. That does not fail — it derives a
 * different root key and every message in the thread comes back "cannot
 * decrypt" with nothing to point at. A random 31-bit base makes a stale id
 * miss instead, which surfaces as a re-key rather than silent corruption.
 */
function freshOtkBase(): number {
  const b = nacl.randomBytes(4);
  return (((b[0] << 23) | (b[1] << 15) | (b[2] << 7) | b[3]) >>> 0) % 0x7fff0000 + 1;
}

function generateFresh(): DeviceKeyMaterial {
  const identity = keyPairB64();
  const signing = newSigningKeyPair();
  const spk = keyPairB64();
  const spkId = 1;
  const secrets: Record<string, string> = {};
  let nextOtkId = freshOtkBase();
  for (let i = 0; i < OTK_TARGET; i++) {
    const otk = keyPairB64();
    secrets[String(nextOtkId)] = otk.secretKey;
    nextOtkId += 1;
  }

  return {
    identityPublic: identity.publicKey,
    identitySecret: identity.secretKey,
    signingPublic: signing.publicKey,
    signingSecret: signing.secretKey,
    signedPreKeyId: spkId,
    signedPreKeyPublic: spk.publicKey,
    signedPreKeySecret: spk.secretKey,
    signedPreKeySignature: signSpkEd25519(signing.secretKey, spk.publicKey),
    oneTimeSecrets: secrets,
    nextOtkId,
  };
}

/**
 * Persist the key material to the encrypted database.
 *
 * This deliberately does not swallow failures. The old SecureStore write did
 * — it exceeded the 2048-byte cap, warned, and returned — so the identity was
 * only ever in memory. Everything worked until the app restarted, at which
 * point every inbound envelope decrypted to "missing keys" because the
 * private half of the published bundle no longer existed.
 */
async function persist(m: DeviceKeyMaterial): Promise<void> {
  await setSecret(keysStoreFor(), JSON.stringify(m));
  // Only cache once the write succeeded. Caching first is what let a failed
  // persist masquerade as a working session.
  cached = m;
  cachedFor = getCurrentUser()?.id ?? 'anon';
}

/** The signature last found to be right, so it is not made again to compare. */
let checkedSignature: string | null = null;

/**
 * Shared by concurrent callers. Material from before the signing key gets one
 * on its way in, and two callers at once would each make their own: peers
 * then saw this phone's identity change from one to the other.
 */
let loading: { self: string; run: Promise<DeviceKeyMaterial | null> } | null = null;

export async function loadDeviceKeys(): Promise<DeviceKeyMaterial | null> {
  // The cache is process-wide but the material is per-account, so a switch
  // without a restart would otherwise hand the new account the old one's keys.
  const self = getCurrentUser()?.id ?? 'anon';
  if (cached && cachedFor === self) return cached;
  if (loading?.self === self) return loading.run;
  cached = null;

  const run = readDeviceKeys(self).finally(() => {
    if (loading?.run === run) loading = null;
  });
  loading = { self, run };
  return run;
}

async function readDeviceKeys(self: string): Promise<DeviceKeyMaterial | null> {
  const raw = await getSecret(keysStoreFor());
  if (raw) {
    let stored: DeviceKeyMaterial;
    try {
      stored = JSON.parse(raw) as DeviceKeyMaterial;
    } catch {
      return null;
    }
    const ready = await ensureSigningKeys(stored);
    // Written by someone else in the meantime (a restored backup): that one.
    if (cached && cachedFor === self) return cached;
    cached = ready;
    cachedFor = self;
    return ready;
  }

  // One-time carry-over for installs that predate the move. Small pools did
  // fit under the cap, so some devices genuinely have material here worth
  // keeping — regenerating would orphan every session already established.
  return migrateFromSecureStore();
}

/**
 * Adopt material left in either pre-namespacing location: the original
 * SecureStore slot, or the un-namespaced row in the secrets table.
 *
 * The claim is first-come. Both old locations were shared by every account on
 * the device, so handing the same material to a second account would recreate
 * exactly the shared-identity bug namespacing exists to prevent. Deleting on
 * adoption means the first account to sign in keeps it and the rest generate
 * their own.
 */
async function migrateFromSecureStore(): Promise<DeviceKeyMaterial | null> {
  let legacy: string | null = null;
  try {
    legacy = (await getSecret(KEYS_STORE)) ?? (await SecureStore.getItemAsync(KEYS_STORE));
  } catch {
    return null;
  }
  if (!legacy) return null;

  try {
    const parsed = JSON.parse(legacy) as DeviceKeyMaterial;
    await persist(parsed);
    // Only drop the originals once the new copy is safely written.
    await deleteSecret(KEYS_STORE).catch(() => {});
    await SecureStore.deleteItemAsync(KEYS_STORE).catch(() => {});
    return ensureSigningKeys(parsed);
  } catch {
    return null;
  }
}

/**
 * Forget this account's identity entirely.
 *
 * Called on explicit logout (#760): leftover identity material must not
 * stay readable to the next account on this device. A session the server
 * ended does not call this, so the same person can sign back in.
 *
 * Also used for account deletion, and for recovering a device whose
 * material is corrupt.
 */
export async function clearDeviceKeys(): Promise<void> {
  cached = null;
  cachedFor = null;
  await deleteSecret(keysStoreFor());
  // Legacy locations, from before the material moved and was namespaced.
  await deleteSecret(KEYS_STORE);
  await SecureStore.deleteItemAsync(KEYS_STORE).catch(() => {});
}

/**
 * Ensure identity + SPK + OTK pool exist and are published to the server.
 * Call after login / session restore.
 */
/**
 * Republish this often even when nothing changed, so a server that lost the
 * bundle is not left without one forever. The keys themselves do not expire.
 */
const REPUBLISH_AFTER_MS = 24 * 60 * 60 * 1000;

/** Shared by concurrent callers, so two sends do not both upload. */
let publishInFlight: Promise<DeviceKeyMaterial> | null = null;

/**
 * Make sure this device's public keys are on the server.
 *
 * Called before every direct send, and it used to do the full job every
 * time: derive 40 public keys from their secrets — 40 scalar multiplications,
 * measured at 53 ms on a laptop and several times that on a phone — read and
 * rewrite the encrypted database, and POST the whole bundle. That was the
 * delay between pressing send in a direct chat and the message moving, and
 * it is why groups felt instant by comparison: the group path never called
 * this at all.
 *
 * `uploadedAt` was already being written on every successful upload and had
 * never been read. It is the gate.
 */
export async function ensureKeysPublished(): Promise<DeviceKeyMaterial> {
  if (publishInFlight) return publishInFlight;
  publishInFlight = publishKeys();
  try {
    return await publishInFlight;
  } finally {
    publishInFlight = null;
  }
}

async function publishKeys(): Promise<DeviceKeyMaterial> {
  let material = await loadDeviceKeys();
  if (!material) {
    material = generateFresh();
    await persist(material);
  } else {
    material = await ensureSigningKeys(material);
  }
  if (
    material.uploadedAt &&
    Date.now() - Date.parse(material.uploadedAt) < REPUBLISH_AFTER_MS
  ) {
    // Already published and nothing has changed. A failed upload leaves
    // uploadedAt untouched, so an offline attempt still retries on the next
    // send rather than being remembered as done.
    return material;
  }

  // Build public OTK list from secrets (derive public via nacl.box.keyPair.fromSecretKey)
  const otkPublics: { key_id: number; public_key: string }[] = [];
  for (const [id, secretB64] of Object.entries(material.oneTimeSecrets)) {
    const secret = b64urlToBytes(secretB64);
    const kp = nacl.box.keyPair.fromSecretKey(secret);
    otkPublics.push({ key_id: Number(id), public_key: bytesToB64url(kp.publicKey) });
  }

  const body: UploadKeysRequest = {
    identity_key: publishedIdentityOf(material),
    signed_pre_key: {
      key_id: material.signedPreKeyId,
      public_key: material.signedPreKeyPublic,
      signature: material.signedPreKeySignature,
    },
    one_time_pre_keys: otkPublics,
  };

  try {
    const res = await uploadKeys(body);
    material = {
      ...material,
      uploadedAt: new Date().toISOString(),
    };
    await persist(material);
    if (res.one_time_remaining < OTK_REFILL_BELOW) {
      await refillOneTimeKeys(material);
    }
  } catch (err) {
    // Offline or unauthenticated. The local keys stay, and uploadedAt is
    // deliberately not stamped, so the next call retries.
    //
    // Logged rather than swallowed whole: an account whose bundle never
    // reaches the server cannot be messaged by anyone, and the sender is the
    // only one who sees an error — "this person has not set up encryption".
    // Silence here meant the failure showed up on someone else's phone.
    console.warn('[e2ee] key publish failed, will retry:', err);
  }
  return material;
}

async function refillOneTimeKeys(material: DeviceKeyMaterial): Promise<void> {
  const newOtks: { key_id: number; public_key: string }[] = [];
  const secrets = { ...material.oneTimeSecrets };
  let next = material.nextOtkId;
  for (let i = 0; i < OTK_TARGET; i++) {
    const otk = keyPairB64();
    secrets[String(next)] = otk.secretKey;
    newOtks.push({ key_id: next, public_key: otk.publicKey });
    next += 1;
  }
  const updated: DeviceKeyMaterial = {
    ...material,
    oneTimeSecrets: secrets,
    nextOtkId: next,
  };
  await persist(updated);
  try {
    await uploadKeys({
      identity_key: publishedIdentityOf(updated),
      signed_pre_key: {
        key_id: updated.signedPreKeyId,
        public_key: updated.signedPreKeyPublic,
        signature: updated.signedPreKeySignature,
      },
      one_time_pre_keys: newOtks,
    });
  } catch {
    /* keep local */
  }
}

/**
 * Safety number digits from our identity public key (and optional peer).
 *
 * Two people read it to each other, so both phones have to arrive at the same
 * one: the X25519 half of each identity, which is all that either side of a
 * session is sure to have, in an order that does not depend on whose phone
 * this is.
 */
export function safetyNumber(
  localIdentityPublic: string,
  peerIdentityPublic?: string,
): string {
  const half = (key: string) => dhPublicOf(key) ?? b64urlToBytes(key);
  const [a, b = new Uint8Array(0)] = [localIdentityPublic, ...(peerIdentityPublic ? [peerIdentityPublic] : [])]
    .map(half)
    .sort((x, y) => (bytesToB64url(x) < bytesToB64url(y) ? -1 : 1));
  const joined = new Uint8Array(a.length + b.length);
  joined.set(a, 0);
  joined.set(b, a.length);
  const hash = nacl.hash(joined);
  // 60 digits as 12 groups of 5 — match product doc shape.
  let digits = '';
  for (let i = 0; i < 30; i++) {
    digits += String(hash[i % hash.length] % 10);
  }
  // Expand to 60 by hashing again
  const hash2 = nacl.hash(hash);
  for (let i = 0; i < 30; i++) {
    digits += String(hash2[i % hash2.length] % 10);
  }
  return digits.match(/.{1,12}/g)?.join(' ') ?? digits;
}

/** Consume a local OTK secret by id (after peer used that public key). */
/**
 * Retrieve the private half of a one-time key, retiring it from the live
 * pool on first use but keeping the secret available afterwards.
 *
 * Returning null here means refusing the session outright, so this must only
 * happen when the key genuinely never existed — not merely because it was
 * used before. Re-decrypting history is routine: it happens on every chat
 * open, on every cache miss, and whenever a stale session is rebuilt from
 * the envelope header.
 */
export async function takeOtkSecret(keyId: number): Promise<Uint8Array | null> {
  const material = await loadDeviceKeys();
  if (!material) return null;
  const id = String(keyId);

  const live = material.oneTimeSecrets[id];
  if (live) {
    const remaining = { ...material.oneTimeSecrets };
    delete remaining[id];

    // Retire it: still readable, no longer offered to anyone new.
    const used = { ...(material.usedOtkSecrets ?? {}), [id]: live };
    const keys = Object.keys(used);
    if (keys.length > USED_OTK_RETAIN) {
      for (const stale of keys.slice(0, keys.length - USED_OTK_RETAIN)) {
        delete used[stale];
      }
    }

    await persist({ ...material, oneTimeSecrets: remaining, usedOtkSecrets: used });
    return b64urlToBytes(live);
  }

  const spent = material.usedOtkSecrets?.[id];
  return spent ? b64urlToBytes(spent) : null;
}

export async function getIdentitySecret(): Promise<Uint8Array | null> {
  const m = await loadDeviceKeys();
  return m ? b64urlToBytes(m.identitySecret) : null;
}

export async function getIdentityPublic(): Promise<string | null> {
  const m = await loadDeviceKeys();
  return m?.identityPublic ?? null;
}

/** Composite identity published to the server (X25519 || Ed25519). */
export async function getPublishedIdentity(): Promise<string | null> {
  const m = await loadDeviceKeys();
  if (!m?.signingPublic) return null;
  return publishedIdentityOf(m);
}

export async function getSignedPreKeySecret(): Promise<Uint8Array | null> {
  const m = await loadDeviceKeys();
  return m ? b64urlToBytes(m.signedPreKeySecret) : null;
}

/** Best-effort top-up check. */
export async function maybeRefillKeys(): Promise<void> {
  try {
    const count = await myKeyCount();
    if (count.one_time_remaining < OTK_REFILL_BELOW) {
      const m = await loadDeviceKeys();
      if (m) await refillOneTimeKeys(m);
    }
  } catch {
    /* ignore */
  }
}

/**
 * Put restored material in place of this phone's, and publish it. Used by
 * the PIN key backup once the restored keys have been merged with these.
 */
export async function replaceDeviceKeys(m: DeviceKeyMaterial): Promise<void> {
  await persist(m);
  await ensureKeysPublished();
}

/** Earlier key sets, for a handshake the current keys cannot open. */
export async function retiredKeySets(): Promise<RetiredKeys[]> {
  return (await loadDeviceKeys())?.retired ?? [];
}

/**
 * A one-time key's secret from anywhere this phone still has it, without
 * spending it. For retired key sets only: a restored phone offers its fresh
 * pool, so a handshake made with an older identity can name a key from it.
 */
export async function peekOtkSecret(keyId: number): Promise<Uint8Array | null> {
  const m = await loadDeviceKeys();
  if (!m) return null;
  const id = String(keyId);
  const found =
    m.oneTimeSecrets[id] ?? m.usedOtkSecrets?.[id] ?? m.retired?.find((r) => r.otk[id])?.otk[id];
  return found ? b64urlToBytes(found) : null;
}
