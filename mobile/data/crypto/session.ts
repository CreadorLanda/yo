import * as SecureStore from 'expo-secure-store';
import nacl from 'tweetnacl';

// tweetnacl has no random source in React Native without this.
import './prng';

import {
  bundleForUsername,
  identitiesOf,
  identityForUsername,
  MOST_IDENTITIES,
  type PreKeyBundle,
} from '@/data/api/keys';
import { ApiError } from '@/data/api/client';
import { getCurrentUser } from '@/data/auth-store';

import {
  getIdentityPublic,
  getIdentitySecret,
  getSignedPreKeySecret,
  takeOtkSecret,
  peekOtkSecret,
  retiredKeySets,
} from './device-keys';
import { dhPublicOf, parsePublishedIdentity, sameDhIdentity, verifySpkSignature } from './identity';
import { envelopeFingerprint, firstOpening } from './replay';
import { mergeSession } from './key-backup';
import { b64urlToBytes, bytesToB64url, utf8Decode, utf8Encode } from './encoding';
import { deleteSecret, getSecret, setSecret } from '@/data/db/secrets';
import { mirrorDirectSession } from '@/data/push-keys';

import { DIRECT_ENVELOPE_VERSION, openDirect, sealDirect } from './primitives';

export { messageKey, nonceFromCounter } from './primitives';

const SESSION_PREFIX = 'e2ee.session.v1.';
const ENVELOPE_PREFIX = 'soc1.';

export type SessionRecord = {
  peerUserId: string;
  peerIdentityPublic: string;
  /** Shared 32-byte key (base64url). */
  rootKey: string;
  /** Monotonic send counter for simple ratchet. */
  sendN: number;
  recvN: number;
  /**
   * The peer came back with another identity and wrote first, so the session
   * already follows the new one. Kept until the chat has said so.
   */
  identityChanged?: boolean;
  establishedAt: string;
  /**
   * The handshake the peer needs in order to derive this same root.
   *
   * Persisted, and repeated on every outbound message until the peer proves
   * they have the session by sending something we can open. It used to live
   * in a process-local Map and ride only on message zero, which lost it to
   * any reload between establishing a session and sending — the peer then
   * received envelopes it had no way to build a session from, forever.
   *
   * Only public material: the ephemeral secret is consumed deriving the root
   * and is never needed again.
   */
  handshake?: {
    ek: string;
    otkId?: number;
    spkId?: number;
  };
  /**
   * Roots this conversation previously used, newest first.
   *
   * There is one root per session, but a conversation can legitimately go
   * through several: both sides initiating before either has received turns
   * up two, and any re-key adds another. Whoever adopts the other's root
   * then cannot read what it sent under its own — which reads as "I can see
   * their messages but not mine", with nothing obviously wrong.
   *
   * Keeping the old ones costs a few hundred bytes and makes history
   * readable across every re-key the conversation has been through.
   */
  pastRoots?: string[];
};

/** How many superseded roots to keep for reading history. */
const PAST_ROOT_RETAIN = 6;

export type EnvelopeHeader = {
  /**
   * 2: one key per sender and a random nonce in front of the body (#676).
   * 1: the old shared key and counter nonce, still read for history.
   */
  v: 1 | 2;
  /** Sender identity public (X25519). */
  ik: string;
  /** Ephemeral public for this message (first msg) or omitted for ratchet. */
  ek?: string;
  /** Optional OTK id the sender consumed from the recipient's bundle. */
  otk_id?: number;
  spk_id?: number;
  n: number; // message number
};

/**
 * Storage key for a peer's session, namespaced by the signed-in account.
 *
 * Two accounts on one device share one keychain. Keyed by peer alone, account
 * B would load the session account A had established with a shared peer and
 * decrypt with an identity the peer never ratcheted against — every message
 * in that thread fails. Logging out cannot fix that on its own, because
 * SecureStore has no way to enumerate keys for deletion. Namespacing makes
 * the collision impossible instead of relying on a cleanup that cannot run.
 */
function sessionKey(peerUserId: string) {
  const self = getCurrentUser()?.id ?? 'anon';
  return `${SESSION_PREFIX}${self}.${peerUserId}`;
}

/**
 * In-memory session cache.
 *
 * Every decrypt used to hit SecureStore, which on Android is a serialized
 * round trip to the keystore. Opening a 50-message thread meant 50 of them
 * back to back, and the chat list did the same per row — that is where the
 * lag came from once encryption actually started running.
 *
 * Sessions are small and rarely change, so keeping them in memory for the
 * life of the process is safe. Cleared on logout via clearSessionCache().
 */
const sessionCache = new Map<string, SessionRecord | null>();

// A direct-message counter is part of the cryptographic state. Serialise
// sends per account and peer so two rapid sends cannot both read the same
// counter and reuse the same secretbox nonce. The generation also prevents a
// send that was waiting across logout from running under the next account.
const peerSendLocks = new Map<string, Promise<unknown>>();
let sessionGeneration = 0;

function withPeerSendLock<T>(
  peerUserId: string,
  run: (assertActive: () => void) => Promise<T>,
): Promise<T> {
  const accountId = getCurrentUser()?.id;
  if (!accountId) return Promise.reject(new Error('session_missing'));
  const generation = sessionGeneration;
  const key = `${accountId}:${peerUserId}`;
  const assertActive = () => {
    if (generation !== sessionGeneration || getCurrentUser()?.id !== accountId) {
      throw new Error('session_invalidated');
    }
  };
  const execute = () => {
    assertActive();
    return run(assertActive);
  };
  const previous = peerSendLocks.get(key) ?? Promise.resolve();
  const next = previous.then(execute, execute);
  peerSendLocks.set(key, next.catch(() => undefined));
  return next;
}

export async function loadSession(peerUserId: string): Promise<SessionRecord | null> {
  // Cache under the namespaced key too — keyed by peer alone it would carry
  // account A's session into account B for the life of the process, which is
  // the same collision the storage key namespacing exists to prevent.
  const k = sessionKey(peerUserId);
  if (sessionCache.has(k)) return sessionCache.get(k) ?? null;

  const raw = await SecureStore.getItemAsync(k);
  let parsed: SessionRecord | null = null;
  if (raw) {
    try {
      parsed = JSON.parse(raw) as SessionRecord;
    } catch {
      parsed = null;
    }
  }
  sessionCache.set(k, parsed);
  return parsed;
}

/** Drop cached sessions — call on logout so nothing outlives the account. */
export function clearSessionCache(): void {
  sessionGeneration += 1;
  indexed = null;
  sessionCache.clear();
  peerSendLocks.clear();
  checkedAt.clear();
}

/**
 * Delete this account's pairwise sessions from the keychain.
 *
 * SecureStore cannot list keys, so the session index is the only roster.
 * Called on explicit logout, while the signed-in user id is still known.
 */
export async function clearAllSessions(): Promise<void> {
  const peers = [...(await sessionIndex())];
  for (const peer of peers) {
    await clearSession(peer);
  }
  await deleteSecret(sessionIndexKey()).catch(() => {});
  indexed = null;
  clearSessionCache();
}

/**
 * The peers this account has a session with. The keychain cannot list its
 * own keys, and a key backup needs to find every session, so each new peer is
 * noted here. Sessions from before the index are found from the chat list.
 */
function sessionIndexKey() {
  return `e2ee.session_index.v1.${getCurrentUser()?.id ?? 'anon'}`;
}
let indexed: { key: string; peers: Set<string> } | null = null;

async function sessionIndex(): Promise<Set<string>> {
  const key = sessionIndexKey();
  if (indexed?.key === key) return indexed.peers;
  let peers = new Set<string>();
  try {
    const raw = await getSecret(key);
    if (raw) peers = new Set(JSON.parse(raw) as string[]);
  } catch {
    /* a fresh index */
  }
  indexed = { key, peers };
  return peers;
}

async function noteSessionPeer(peerUserId: string): Promise<void> {
  const peers = await sessionIndex();
  if (peers.has(peerUserId)) return;
  peers.add(peerUserId);
  await setSecret(sessionIndexKey(), JSON.stringify([...peers])).catch(() => {});
}

/** Every session this phone has, for a key backup. */
export async function exportSessions(extraPeers: Iterable<string>): Promise<SessionRecord[]> {
  const peers = new Set([...(await sessionIndex()), ...extraPeers]);
  const out: SessionRecord[] = [];
  for (const peer of peers) {
    const s = await loadSession(peer);
    if (s) out.push(s);
  }
  return out;
}

/** Fold a restored session into this phone's (see key-backup.ts). */
export async function importSession(restored: SessionRecord): Promise<void> {
  await withPeerSendLock(restored.peerUserId, async (assertActive) => {
    const merged = mergeSession(await loadSession(restored.peerUserId), restored);
    assertActive();
    await saveSession(merged);
  });
}

async function saveSession(s: SessionRecord): Promise<void> {
  const k = sessionKey(s.peerUserId);
  await SecureStore.setItemAsync(k, JSON.stringify(s));
  void noteSessionPeer(s.peerUserId);
  mirrorDirectSession(s.peerUserId, s.rootKey, s.pastRoots);
  // Keep the cache honest: a stale entry here would decrypt with the old
  // key and silently fail every message after a rekey.
  sessionCache.set(k, s);
}

/**
 * The label below is part of key derivation, not branding. Renaming it
 * changes every derived key and makes existing sessions — and every
 * message already encrypted under them — undecryptable. It stays as-is
 * regardless of what the product is called. DO NOT RENAME.
 */
/**
 * Derive a purpose-bound secret from an existing session root.
 *
 * Used for call media keys. The label separates purposes: a key derived for
 * a call must not equal the one protecting messages, so that compromising
 * one does not hand over the other.
 */
export function deriveSharedSecret(root: Uint8Array, label: string): Uint8Array {
  return hkdfLike(root, label);
}

function hkdfLike(ikm: Uint8Array, info: string): Uint8Array {
  // Simple expand: hash(ikm || info) then hash again for 32 bytes.
  const infoBytes = utf8Encode(info);
  const buf = new Uint8Array(ikm.length + infoBytes.length);
  buf.set(ikm, 0);
  buf.set(infoBytes, ikm.length);
  return nacl.hash(buf).slice(0, 32);
}

/**
 * Derive the local-only root used by saved messages.
 *
 * A self-chat has no remote device that needs an X3DH handshake. Binding its
 * root to the account's persistent device identity and signed pre-key lets a
 * later history load rebuild the session after the cached session record is
 * gone, while keeping the plaintext and root out of the server.
 */
async function establishSelfSession(peerUserId: string): Promise<SessionRecord> {
  const identitySecret = await getIdentitySecret();
  const signedPreKeySecret = await getSignedPreKeySecret();
  const identityPublic = await getIdentityPublic();
  if (!identitySecret || !signedPreKeySecret || !identityPublic) {
    throw new Error('local_keys_missing');
  }

  const material = new Uint8Array(identitySecret.length + signedPreKeySecret.length);
  material.set(identitySecret, 0);
  material.set(signedPreKeySecret, identitySecret.length);
  return {
    peerUserId,
    peerIdentityPublic: identityPublic,
    rootKey: bytesToB64url(hkdfLike(material, 'Socialize-self-chat-v1')),
    sendN: 0,
    recvN: 0,
    establishedAt: new Date().toISOString(),
  };
}

/**
 * X3DH-lite: DH(IKa, SPKb) || DH(EKa, IKb) || DH(EKa, SPKb) [|| DH(EKa, OTKb)]
 */
function deriveRoot(
  aliceIkSecret: Uint8Array,
  aliceEkSecret: Uint8Array,
  bobIkPublic: Uint8Array,
  bobSpkPublic: Uint8Array,
  bobOtkPublic?: Uint8Array,
): Uint8Array {
  const dh1 = nacl.scalarMult(aliceIkSecret, bobSpkPublic);
  const dh2 = nacl.scalarMult(aliceEkSecret, bobIkPublic);
  const dh3 = nacl.scalarMult(aliceEkSecret, bobSpkPublic);
  let cat = new Uint8Array(dh1.length + dh2.length + dh3.length);
  cat.set(dh1, 0);
  cat.set(dh2, dh1.length);
  cat.set(dh3, dh1.length + dh2.length);
  if (bobOtkPublic) {
    const dh4 = nacl.scalarMult(aliceEkSecret, bobOtkPublic);
    const next = new Uint8Array(cat.length + dh4.length);
    next.set(cat, 0);
    next.set(dh4, cat.length);
    cat = next;
  }
  return hkdfLike(cat, 'Socialize-X3DH-v1');
}

/** Initiator: fetch peer bundle and establish a session. */
export async function establishSessionAsInitiator(
  peerUserId: string,
  peerUsername: string,
): Promise<SessionRecord> {
  const existing = await loadSession(peerUserId);
  if (existing) return existing;
  const session = await newInitiatorSession(peerUserId, peerUsername);
  await saveSession(session);
  return session;
}

/** A session from the peer's current bundle, not stored yet. */
async function newInitiatorSession(peerUserId: string, peerUsername: string): Promise<SessionRecord> {
  const ikSecret = await getIdentitySecret();
  const ikPublic = await getIdentityPublic();
  if (!ikSecret || !ikPublic) {
    throw new Error('local_keys_missing');
  }

  const bundle: PreKeyBundle = await bundleForUsername(peerUsername);
  // They go by another name now, and somebody else by this one.
  if (isSomebodyElse(bundle, peerUserId)) throw new Error('session_missing');
  // An app from before the signed identity. Told apart from a signature that
  // does not verify: this one goes away when they update.
  if (!parsePublishedIdentity(bundle.identity_key)) throw new Error('peer_outdated');
  if (
    !verifySpkSignature(
      bundle.identity_key,
      bundle.signed_pre_key.public_key,
      bundle.signed_pre_key.signature,
    )
  ) {
    throw new Error('spk_signature_invalid');
  }
  const bobIk = dhPublicOf(bundle.identity_key);
  if (!bobIk) throw new Error('spk_signature_invalid');
  const bobSpk = b64urlToBytes(bundle.signed_pre_key.public_key);
  const bobOtk = bundle.one_time_pre_key
    ? b64urlToBytes(bundle.one_time_pre_key.public_key)
    : undefined;

  const ek = nacl.box.keyPair();
  const root = deriveRoot(ikSecret, ek.secretKey, bobIk, bobSpk, bobOtk);

  return {
    peerUserId,
    peerIdentityPublic: bundle.identity_key,
    rootKey: bytesToB64url(root),
    sendN: 0,
    recvN: 0,
    establishedAt: new Date().toISOString(),
    // Stored, not stashed in memory: this has to survive a restart, because
    // without it the peer can never derive the matching root.
    handshake: {
      ek: bytesToB64url(ek.publicKey),
      otkId: bundle.one_time_pre_key?.key_id,
      spkId: bundle.signed_pre_key.key_id,
    },
  };
}

/**
 * Responder: peer sent an envelope with header.ek — derive session from
 * our SPK/OTK secrets + their IK/EK.
 */
/**
 * Derive the responder's root from an envelope header, without storing
 * anything.
 *
 * Kept separate from establishSessionAsResponder so a *candidate* root can be
 * tested against the ciphertext before it is allowed to replace a working
 * session. Committing first and checking later means a derivation that turns
 * out to be wrong has already destroyed the session that worked.
 */
async function deriveResponderRoot(header: EnvelopeHeader): Promise<Uint8Array | null> {
  if (!header.ek || !header.ik) return null;

  // Never treat our own outbound envelope as an inbound handshake. Its `ik`
  // and `ek` are ours, so this would derive a root from our own keys on both
  // sides of every DH — garbage that matches nothing.
  const ownIk = await getIdentityPublic();
  if (ownIk && header.ik === ownIk) return null;

  const spkSecret = await getSignedPreKeySecret();
  const ikSecret = await getIdentitySecret();
  if (!spkSecret || !ikSecret) return null;
  return deriveRootWith(header, ikSecret, spkSecret, takeOtkSecret);
}

/**
 * The same derivation with each key set this phone used before a backup was
 * restored. Unproven candidates: the caller keeps one only if it opens the
 * message in hand.
 */
async function retiredResponderRoots(header: EnvelopeHeader): Promise<Uint8Array[]> {
  if (!header.ek || !header.ik) return [];
  const out: Uint8Array[] = [];
  for (const set of await retiredKeySets()) {
    if (header.ik === set.identityPublic) continue;
    const root = await deriveRootWith(
      header,
      b64urlToBytes(set.identitySecret),
      b64urlToBytes(set.signedPreKeySecret),
      async (id) => (set.otk[String(id)] ? b64urlToBytes(set.otk[String(id)]) : peekOtkSecret(id)),
    );
    if (root) out.push(root);
  }
  return out;
}

async function deriveRootWith(
  header: EnvelopeHeader,
  ikSecret: Uint8Array,
  spkSecret: Uint8Array,
  otkSecretFor: (keyId: number) => Promise<Uint8Array | null>,
): Promise<Uint8Array | null> {
  if (!header.ek || !header.ik) return null;

  const aliceIk = b64urlToBytes(header.ik);
  const aliceEk = b64urlToBytes(header.ek);

  // Mirror of initiator DHs with roles swapped:
  // dh1 = DH(SPKb, IKa) = DH(IKa, SPKb)
  // dh2 = DH(IKb, EKa)
  // dh3 = DH(SPKb, EKa)
  // dh4 = DH(OTKb, EKa)
  const dh1 = nacl.scalarMult(spkSecret, aliceIk);
  const dh2 = nacl.scalarMult(ikSecret, aliceEk);
  const dh3 = nacl.scalarMult(spkSecret, aliceEk);
  let cat = new Uint8Array(dh1.length + dh2.length + dh3.length);
  cat.set(dh1, 0);
  cat.set(dh2, dh1.length);
  cat.set(dh3, dh1.length + dh2.length);

  if (header.otk_id != null) {
    const otkSecret = await otkSecretFor(header.otk_id);
    // The initiator folded this DH into its root key. Deriving without it
    // does not fail here — it silently produces a *different* root key, so
    // every message in the thread then fails to open with no indication of
    // why. Refusing the session is the honest outcome: the sender can fetch
    // a fresh bundle, whereas a mismatched session is unrecoverable.
    if (!otkSecret) return null;
    const dh4 = nacl.scalarMult(otkSecret, aliceEk);
    const next = new Uint8Array(cat.length + dh4.length);
    next.set(cat, 0);
    next.set(dh4, cat.length);
    cat = next;
  }

  return hkdfLike(cat, 'Socialize-X3DH-v1');
}

/**
 * Responder: peer sent an envelope with header.ek — derive session from
 * our SPK/OTK secrets + their IK/EK.
 */
export async function establishSessionAsResponder(
  peerUserId: string,
  header: EnvelopeHeader,
): Promise<SessionRecord | null> {
  const existing = await loadSession(peerUserId);
  if (existing) return existing;

  const root = await deriveResponderRoot(header);
  if (!root || !header.ik) return null;

  const session: SessionRecord = {
    peerUserId,
    peerIdentityPublic: header.ik,
    rootKey: bytesToB64url(root),
    sendN: 0,
    recvN: 0,
    establishedAt: new Date().toISOString(),
  };
  await saveSession(session);
  return session;
}

export function isEnvelope(content: string): boolean {
  return content.startsWith(ENVELOPE_PREFIX);
}

/** Encrypt plaintext for peer. May include X3DH header on first message. */
export async function encryptForPeer(
  peerUserId: string,
  plaintext: string,
  opts?: { peerUsername?: string },
): Promise<string> {
	return withPeerSendLock(peerUserId, async (assertActive) => {
		let session = await loadSession(peerUserId);
		assertActive();
		if (!session && getCurrentUser()?.id === peerUserId) {
			session = await establishSelfSession(peerUserId);
			await saveSession(session);
		} else if (!session && opts?.peerUsername) {
			session = await establishSessionAsInitiator(peerUserId, opts.peerUsername);
		}
		if (!session) {
			throw new Error('session_missing');
		}

		const ikPublic = await getIdentityPublic();
		assertActive();
		if (!ikPublic) throw new Error('local_keys_missing');

		const root = b64urlToBytes(session.rootKey);
		const n = session.sendN;
		// Keyed by our identity, so it can never equal the key the peer uses
		// for the same counter (#676).
		const boxed = sealDirect(utf8Encode(plaintext), root, ikPublic, n);

		const header: EnvelopeHeader = {
			v: DIRECT_ENVELOPE_VERSION,
			ik: ikPublic,
			n,
		};
		// Repeat the handshake until the peer proves they can decrypt, rather than
		// sending it once on message zero. Anything can drop the first message —
		// a reload, a chat never opened, the parallel decrypt below racing past
		// it — and every message after that was unrecoverable for the peer.
		if (session.handshake) {
			header.ek = session.handshake.ek;
			if (session.handshake.otkId != null) header.otk_id = session.handshake.otkId;
			if (session.handshake.spkId != null) header.spk_id = session.handshake.spkId;
		}

		session.sendN = n + 1;
		await saveSession(session);
		assertActive();

		const headerB64 = bytesToB64url(utf8Encode(JSON.stringify(header)));
		const bodyB64 = bytesToB64url(boxed);
		return `${ENVELOPE_PREFIX}${headerB64}.${bodyB64}`;
	});
}

/** Decrypt an envelope. Falls back to raw content if not encrypted. */
export type DecryptOpts = {
  /**
   * History re-reads the same envelope after a cache miss. Live delivery
   * leaves this unset so a captured counter cannot be injected again.
   */
  history?: boolean;
};

export function decryptFromPeer(
  peerUserId: string,
  content: string,
  opts?: DecryptOpts,
): Promise<string> {
  return withPeerSendLock(peerUserId, (assertActive) =>
    decryptFromPeerLocked(peerUserId, content, assertActive, opts),
  );
}

async function decryptFromPeerLocked(
  peerUserId: string,
  content: string,
  assertActive: () => void,
  opts?: DecryptOpts,
): Promise<string> {
  if (!isEnvelope(content)) return content;

  const rest = content.slice(ENVELOPE_PREFIX.length);
  const dot = rest.indexOf('.');
  if (dot < 0) return content;
  let header: EnvelopeHeader;
  try {
    header = JSON.parse(utf8Decode(b64urlToBytes(rest.slice(0, dot)))) as EnvelopeHeader;
  } catch {
    return content;
  }
  const body = b64urlToBytes(rest.slice(dot + 1));

  let session = await loadSession(peerUserId);
  assertActive();
	if (!session && peerUserId === getCurrentUser()?.id) {
		session = await establishSelfSession(peerUserId);
		assertActive();
		await saveSession(session);
	} else if (!session && header.ek) {
    session = await establishSessionAsResponder(peerUserId, header);
    assertActive();
  }
  if (!session) {
    return '[encrypted message — missing keys]';
  }

  let openedWith = session.rootKey;
  let opened = openDirect(body, b64urlToBytes(openedWith), header);

  // Then anything this conversation used before. Our own older messages were
  // encrypted under whichever root was current at the time, and adopting the
  // peer's root must not make them unreadable.
  if (!opened) {
    for (const old of session.pastRoots ?? []) {
      opened = openDirect(body, b64urlToBytes(old), header);
      if (opened) {
        openedWith = old;
        break;
      }
    }
  }

  // A session that cannot open an envelope carrying a full handshake may be
  // stale rather than the message corrupt: the peer re-keyed and derived a
  // new root while we kept the old one.
  //
  // The candidate is proved against this very ciphertext before it is stored.
  // Replacing the session first and checking afterwards meant a single
  // unreadable message — one left over from an older key generation, sitting
  // at the top of the thread — destroyed a working session and took every
  // later message with it. deriveResponderRoot also refuses our own outbound
  // envelopes, whose ik/ek are ours and would derive pure noise.
  if (!opened && header.ek && header.ik) {
    let candidate = await deriveResponderRoot(header);
    assertActive();
    if (candidate) opened = openDirect(body, candidate, header);
    // Sent to a key set this phone had before a backup was restored.
    if (!opened) {
      for (const old of await retiredResponderRoots(header)) {
        opened = openDirect(body, old, header);
        if (opened) {
          candidate = old;
          break;
        }
      }
      assertActive();
    }
    if (candidate && opened) {
      const root = bytesToB64url(candidate);
      const superseded = [session.rootKey, ...(session.pastRoots ?? [])]
        .filter((r) => r !== root)
        .slice(0, PAST_ROOT_RETAIN);
      openedWith = root;
      // An envelope names only the X25519 half. From the same person, the
      // whole identity already known is worth more.
      const same = sameDhIdentity(header.ik, session.peerIdentityPublic);
      session = {
        peerUserId,
        peerIdentityPublic: same ? session.peerIdentityPublic : header.ik,
        ...(same && !session.identityChanged ? {} : { identityChanged: true }),
        rootKey: root,
        // Carry the send counter forward. Resetting it would reuse nonces
        // under the new root only if it were also reused for sending, but
        // more practically it makes our next message collide with one the
        // peer has already seen at that index.
        sendN: session.sendN,
        recvN: session.recvN,
        establishedAt: new Date().toISOString(),
        pastRoots: superseded,
      };
      assertActive();
      await saveSession(session);
      // It may be an old message, from a phone they had before the one that was
      // last asked about: who they are now is asked again before writing.
      if (!same) checkedAt.delete(sessionKey(peerUserId));
    }
  }

  if (!opened) {
    return '[encrypted message — cannot decrypt]';
  }

  // One window per sender: both sides count from zero, so a shared one would
  // take our own history for a replay of the peer's.
  const root = envelopeFingerprint(b64urlToBytes(openedWith)).slice(0, 12);
  const senderIk = (header.ik || session.peerIdentityPublic).slice(0, 12);
  const fresh = await firstOpening(`direct.${peerUserId}.${senderIk}.${root}`, header.n, body);
  if (!fresh && !opts?.history) {
    return '[encrypted message — replay rejected]';
  }

  // Opening proves the peer holds this root, so our own handshake has landed
  // and no longer needs repeating on every message we send.
  // Only the root in use, and only from them: something from their old phone opens
  // with an older one, and says nothing of whether the new phone has this.
  let dirty = false;
  if (session.handshake && openedWith === session.rootKey && header.ik !== (await getIdentityPublic())) {
    session.handshake = undefined;
    dirty = true;
  }

  if (header.n >= session.recvN) {
    session.recvN = header.n + 1;
    dirty = true;
  }
  if (dirty) {
    assertActive();
    await saveSession(session);
  }
  // Sessions saved before the notification extension existed are copied for it
  // the first time their thread is read (#477).
  mirrorDirectSession(peerUserId, session.rootKey, session.pastRoots);
  return utf8Decode(opened);
}

/**
 * Drop the stored session if the peer no longer publishes the identity it
 * was established against.
 *
 * A session is bound to one identity. When the peer reinstalls, signs in
 * again, or regenerates their keys, everything we encrypt under the old
 * session is undecryptable for them — and nothing on this side notices,
 * because encryption keeps succeeding. The receiver just sees "missing
 * keys" forever while the sender believes the thread is healthy.
 *
 * Returns true when the peer's identity changed, so callers can tell the
 * difference between that and "checked, fine": a stale session was discarded,
 * or the peer wrote first with the new identity and the session follows it.
 */
export async function ensurePeerIdentityCurrent(
  peerUserId: string,
  peerUsername: string,
): Promise<boolean> {
  const session = await loadSession(peerUserId);
  if (!session) return false;

  let current: string;
  try {
    const now = await identityForUsername(peerUsername);
    if (isSomebodyElse(now, peerUserId)) return false;
    current = now.identity_key;
  } catch {
    // Offline, or the peer has published nothing yet. Keeping the session is
    // the safer default: discarding it on a network blip would force a
    // needless re-key and burn one of their one-time keys.
    return false;
  }

  try {
    // Keeps the old roots: what they sent from the old phone may not be read yet.
    await follow(peerUserId, peerUsername, current);
  } catch {
    // Other keys, and no session with them yet. The next message tries again.
    return true;
  }
  return withPeerSendLock(peerUserId, async (assertActive) => {
    const kept = await loadSession(peerUserId);
    if (!kept) return false;
    const changed = !!kept.identityChanged;
    const learned = !parsePublishedIdentity(kept.peerIdentityPublic) && !!parsePublishedIdentity(current);
    if (changed || learned) {
      if (learned) kept.peerIdentityPublic = current;
      delete kept.identityChanged;
      assertActive();
      await saveSession(kept);
    }
    return changed;
  });
}

/** When each peer was last seen to publish the identity our session is for. */
const checkedAt = new Map<string, number>();
/** A check is good for this long. A `keys.changed` from the server ends it at once. */
const CHECK_EVERY_MS = 5 * 60_000;

const isChecked = (peerUserId: string) => Date.now() - (checkedAt.get(sessionKey(peerUserId)) ?? -Infinity) < CHECK_EVERY_MS;

/** Something may have been missed: the socket was closed, or a group is in another epoch. */
export function forgetIdentityChecks(): void {
  checkedAt.clear();
}

/** Whether an answer about a username is of another account than the one meant. */
const isSomebodyElse = (answer: { user_id?: string }, peerUserId: string) => !!answer.user_id && answer.user_id !== peerUserId;

/** Somebody has other keys now, as far as the server says: ask before sealing for them again. */
export function forgetIdentityCheck(peerUserId: string): void {
  checkedAt.delete(sessionKey(peerUserId));
}

/**
 * Seal for who the peer is now.
 *
 * `ensurePeerIdentityCurrent` runs when a chat is opened. An answer from a
 * notification, a share or a message that waited for the network open none, and
 * were sealed for a phone the peer no longer has: they saw a sealed message, and
 * the sender saw two ticks (#812).
 *
 * Without an answer the session stays as it is, for the reason given there, and
 * the next message asks again.
 */
async function keepUpWith(peerUserId: string, peerUsername: string): Promise<void> {
  if (isChecked(peerUserId) || !(await loadSession(peerUserId))) return;
  let current: string;
  try {
    const now = await identityForUsername(peerUsername);
    if (isSomebodyElse(now, peerUserId)) return;
    current = now.identity_key;
  } catch {
    return;
  }
  await follow(peerUserId, peerUsername, current);
}

/**
 * The same for the members of a group, in one request. A server from before
 * cannot answer it, and then it is as it was: their next message brings the
 * session up to date. `changed` had other keys, and `lost` has, and no session
 * could be made with them: what is sealed for those now opens for nobody.
 */
export async function keepUpWithAll(peers: { user_id: string; username?: string }[]): Promise<{ changed: Set<string>; lost: Set<string> }> {
  const due: { user_id: string; username: string }[] = [];
  for (const p of peers) {
    if (p.username && !isChecked(p.user_id) && (await loadSession(p.user_id))) due.push({ user_id: p.user_id, username: p.username });
  }
  const [changed, lost] = [new Set<string>(), new Set<string>()];
  for (let i = 0; i < due.length; i += MOST_IDENTITIES) {
    let found: { user_id: string; identity_key: string }[];
    try {
      found = (await identitiesOf(due.slice(i, i + MOST_IDENTITIES).map((p) => p.user_id))).identities;
    } catch {
      break;
    }
    for (const f of found) {
      const username = due.find((p) => p.user_id === f.user_id)?.username;
      if (!username) continue;
      try {
        if (await follow(f.user_id, username, f.identity_key)) changed.add(f.user_id);
      } catch {
        lost.add(f.user_id);
      }
    }
  }
  return { changed, lost };
}

/**
 * Takes up a session with the identity the peer publishes, if ours is for another
 * one. The old roots are kept, for what was sealed under them, and the chat says
 * that the keys changed when it is next opened.
 */
async function follow(peerUserId: string, peerUsername: string, current: string): Promise<boolean> {
  return withPeerSendLock(peerUserId, async (assertActive) => {
    const old = await loadSession(peerUserId);
    const changed = !!old && !identitiesMatch(current, old.peerIdentityPublic);
    if (changed) {
      // Until there is a session with the new ones, every message asks again.
      checkedAt.delete(sessionKey(peerUserId));
      const fresh = await newInitiatorSession(peerUserId, peerUsername);
      // The two answers are of two people, or of two moments. Neither is believed.
      if (!identitiesMatch(current, fresh.peerIdentityPublic)) throw new Error('identity_moved');
      assertActive();
      await saveSession({
        ...fresh,
        identityChanged: true,
        pastRoots: [old.rootKey, ...(old.pastRoots ?? [])].slice(0, PAST_ROOT_RETAIN),
      });
    }
    assertActive();
    checkedAt.set(sessionKey(peerUserId), Date.now());
    return changed;
  });
}

/**
 * Same published identity, including the Ed25519 half when both have one.
 *
 * Without it there is nothing to compare: a session from before the signing
 * key, or one the peer started, knows only the X25519 half. Those are most of
 * the conversations people have, and calling them changed dropped a session
 * that worked and raised a warning about nobody.
 */
function identitiesMatch(current: string, stored: string): boolean {
  if (current === stored) return true;
  if (!sameDhIdentity(current, stored)) return false;
  const cur = parsePublishedIdentity(current);
  const old = parsePublishedIdentity(stored);
  return !cur || !old || bytesToB64url(cur.signPublic) === bytesToB64url(old.signPublic);
}

/**
 * Start over with a peer who says they cannot open what we sealed for them.
 *
 * Only while our handshake is unproven: they have never answered under it, so
 * it may rest on a pre-key they no longer hold (a reinstall leaves the old
 * ones on the server), and repeating it would fail for ever. A session they
 * have used is left alone. The old root is kept, for what they may still send
 * under it. Returns true when a new session replaced the old one.
 */
export async function renewUnprovenSession(
  peerUserId: string,
  peerUsername: () => Promise<string | undefined>,
): Promise<boolean> {
  if (!(await loadSession(peerUserId))?.handshake) return false;
  const username = await peerUsername();
  if (!username) return false;
  return withPeerSendLock(peerUserId, async (assertActive) => {
    const old = await loadSession(peerUserId);
    if (!old?.handshake) return false;
    const fresh = await newInitiatorSession(peerUserId, username);
    assertActive();
    await saveSession({
      ...fresh,
      // Said when the chat is next opened. A request for a key must not take it back,
      // nor may the server give another identity here without a word.
      ...(old.identityChanged || !identitiesMatch(fresh.peerIdentityPublic, old.peerIdentityPublic) ? { identityChanged: true } : {}),
      pastRoots: [old.rootKey, ...(old.pastRoots ?? [])].slice(0, PAST_ROOT_RETAIN),
    });
    return true;
  });
}

export async function clearSession(peerUserId: string): Promise<void> {
  const k = sessionKey(peerUserId);
  await SecureStore.deleteItemAsync(k);
  sessionCache.delete(k);
}

/**
 * Why a message could not be encrypted.
 *
 * The three send paths used to catch the failure and send the plaintext
 * instead, each with a comment guessing that the peer had no bundle yet.
 * Nobody had checked: the error was swallowed before it could be read, so
 * the guess had never been either confirmed or contradicted. A reason that
 * is never recorded is a reason nobody can act on.
 */
export class E2EEUnavailable extends Error {
  constructor(
    readonly reason:
      | 'peer_has_no_keys'
      // Their app publishes no signed identity yet. Only they can fix it.
      | 'peer_outdated'
      | 'peer_unknown'
      | 'offline'
      | 'local_keys_missing'
      // The endpoint answered in a way that means the server is wrong, not
      // the peer — a missing route, a rejected body. Worth its own reason
      // because the fix is on the server, not on anyone's phone.
      | 'server'
      | 'failed',
    readonly cause?: unknown,
  ) {
    super(`e2ee_unavailable:${reason}`);
  }
}

/**
 * Encrypt for a peer, or refuse.
 *
 * There is no plaintext path out of here. A messenger that quietly downgrades
 * when encryption fails offers a promise it does not keep — and the person
 * affected is the one who never finds out, since the sender's screen looks
 * identical either way.
 */
export async function encryptForPeerOrFail(
  peerUserId: string,
  plaintext: string,
  opts?: { peerUsername?: string; /** `keepUpWithAll` has just been asked about them. */ checked?: boolean },
): Promise<string> {
  const toMyself = getCurrentUser()?.id === peerUserId;
  if (!opts?.peerUsername && !toMyself) {
    // Without a username there is no bundle to fetch, so a first message to
    // this peer can never be encrypted. Worth naming separately: it is a bug
    // in whatever opened the chat, not a problem with the peer.
    const existing = await loadSession(peerUserId);
    if (!existing) throw new E2EEUnavailable('peer_unknown');
  }
  try {
    if (opts?.peerUsername && !opts.checked && !toMyself) await keepUpWith(peerUserId, opts.peerUsername);
    return await encryptForPeer(peerUserId, plaintext, opts);
  } catch (err) {
    throw new E2EEUnavailable(classify(err), err);
  }
}

/**
 * Turn any failure into one that names itself.
 *
 * A group send that hit a missing endpoint reported `send blocked: failed
 * [Error: http_404]` — the reason was the fallback, because the group path
 * threw the raw API error and only the pairwise path was classified. "failed"
 * says nothing, and a 404 on an endpoint is a very different problem from a
 * peer without keys.
 */
export function asE2EEUnavailable(err: unknown): E2EEUnavailable {
  if (err instanceof E2EEUnavailable) return err;
  return new E2EEUnavailable(classify(err), err);
}

function classify(err: unknown): E2EEUnavailable['reason'] {
  const msg = err instanceof Error ? err.message : '';
  if (msg === 'local_keys_missing') return 'local_keys_missing';
  if (msg === 'session_missing') return 'peer_unknown';
  if (msg === 'peer_outdated') return 'peer_outdated';
  if (err instanceof ApiError) {
    // 404 is the peer having published nothing yet — an old client, or an
    // account that has not opened the app since key publishing existed.
    if (err.status === 404) return 'peer_has_no_keys';
    // 5xx and network-level codes are the server's problem, not the peer's.
    if (err.status >= 500 || err.status === 0) return 'offline';
    return 'server';
  }
  // fetch rejects rather than resolving when the request never left.
  if (err instanceof TypeError) return 'offline';
  return 'failed';
}
