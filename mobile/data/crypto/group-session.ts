import nacl from 'tweetnacl';

import './prng';

import { fetchSenderKeys, getGroup, publishSenderKeys, requestSenderKeys } from '@/data/api/groups';
import { getCurrentUser } from '@/data/auth-store';
import { excludedFromGroupKey } from '@/data/bot-store';
import { getDB } from '@/data/db';
import { getSecret, setSecret } from '@/data/db/secrets';
import { mirrorGroupKey } from '@/data/push-keys';

import { b64urlToBytes, bytesToB64url, utf8Decode, utf8Encode } from './encoding';
import { envelopeFingerprint, firstOpening } from './replay';
import { takeRequestSlot } from './key-request-policy';
import {
  E2EEUnavailable,
  asE2EEUnavailable,
  decryptFromPeer,
  encryptForPeerOrFail,
  forgetIdentityCheck,
  forgetIdentityChecks,
  keepUpWithAll,
  messageKey,
  nonceFromCounter,
  renewUnprovenSession,
} from './session';

/**
 * Group encryption, by sender keys.
 *
 * Groups had none at all — the send path excluded them outright, so every
 * group message arrived at the server readable.
 *
 * Pairwise X3DH does not fit a group: encrypting each message once per member
 * means N ciphertexts on the wire and N ratchets to keep in step, and it gets
 * worse with every member. Instead each member holds one symmetric key for
 * the group, encrypts each message once with it, and seals that key to each
 * other member over the pairwise session that already exists. The server
 * moves sealed blobs it cannot open.
 *
 * The cost, stated plainly: a sender key does not ratchet forward like the
 * pairwise session does, so someone who obtains it can read everything sent
 * under it until the next rotation. Membership changes force a rotation,
 * which is what makes leaving a group mean anything.
 */

const GROUP_PREFIX = 'soc1g.';
const KEY_PREFIX = 'e2ee.group.v1.';

type GroupKeyRecord = {
  chatId: string;
  epoch: number;
  /** Base64url root key, 32 bytes. */
  key: string;
  /** Our send counter under this key. */
  sendN: number;
  /**
   * Members this key was sealed to. Absent on keys made before it was kept,
   * which are then offered to everyone once.
   */
  sentTo?: string[];
  /** The end of the envelope a member's key came in, to know when there is another one. */
  from?: string;
  /** Keys the same member had before in this epoch, newest first. */
  old?: string[];
  /** The first of them. What was seen of its messages is kept without its name. */
  first?: string;
};

type GroupEnvelopeHeader = {
  v: 1;
  /** Sender's user id — which sender key opens this. */
  s: string;
  e: number;
  n: number;
};

/**
 * Storage key, namespaced by account like the pairwise sessions.
 *
 * Two accounts on one phone share one store; keyed by group alone, signing in
 * as someone else would load a key that account never received and fail every
 * message in the thread.
 */
function storeKey(chatId: string, senderId: string, epoch: number) {
  const self = getCurrentUser()?.id ?? 'anon';
  return `${KEY_PREFIX}${self}.${chatId}.${senderId}.${epoch}`;
}

export function isGroupEnvelope(content: string): boolean {
  return content.startsWith(GROUP_PREFIX);
}

/**
 * Current key epoch per group, as last seen from the server.
 *
 * Held in memory so sending does not cost a round trip to ask which
 * generation is current. Refreshed by syncGroupKeys, which the chat screen
 * runs on open and again whenever a message arrives that it cannot read —
 * the two moments when being a generation behind actually matters.
 */
const epochCache = new Map<string, number>();

export async function groupEpoch(chatId: string): Promise<number> {
  const known = epochCache.get(chatId);
  if (known != null) return known;
  try {
    const res = await fetchSenderKeys(chatId);
    epochCache.set(chatId, res.epoch);
    return res.epoch;
  } catch (err) {
    // Named rather than raw: this is the call that failed with a bare
    // http_404 when the endpoint was missing, and "failed" told nobody
    // anything.
    throw asE2EEUnavailable(err);
  }
}

/** Drop cached epochs — call on logout so nothing outlives the account. */
export function clearGroupKeyCache(): void {
  epochCache.clear();
}

/**
 * Forget the cached epoch for one group.
 *
 * Called when the membership changes. Holding a stale epoch is not a
 * cosmetic problem: the sender would keep encrypting under the generation
 * the removed member still holds, so removing someone would not actually
 * stop them reading.
 */
export function invalidateGroupEpoch(chatId: string): void {
  epochCache.delete(chatId);
  // Another epoch may be somebody's new phone, and what tells of that may have been missed.
  forgetIdentityChecks();
}

/**
 * The server says that somebody has other keys: a new phone, or the app installed
 * again. Their groups are in another epoch, and what is sealed for them has to be
 * for who they are now.
 */
export function onKeysChanged(userId: string): void {
  forgetIdentityCheck(userId);
  epochCache.clear();
}

async function loadKey(
  chatId: string,
  senderId: string,
  epoch: number,
): Promise<GroupKeyRecord | null> {
  const raw = await getSecret(storeKey(chatId, senderId, epoch));
  if (!raw) return null;
  try {
    const rec = JSON.parse(raw) as GroupKeyRecord;
    return isRootKey(rec.key) ? rec : null;
  } catch {
    return null;
  }
}

/**
 * Whether a string is a group key: 32 bytes in base64url.
 *
 * Opening a sealed key never throws. When it fails it returns the sentence
 * shown in place of a message, and that sentence used to be saved as the key:
 * the sender stayed unreadable for good, because a key was "already there".
 * Checked on reading as well, so phones that saved one recover.
 */
function isRootKey(key: unknown): key is string {
  return typeof key === 'string' && /^[A-Za-z0-9_-]{43}$/.test(key);
}

async function saveKey(senderId: string, rec: GroupKeyRecord): Promise<void> {
  await setSecret(storeKey(rec.chatId, senderId, rec.epoch), JSON.stringify(rec));
  mirrorGroupKey(rec.chatId, senderId, rec.epoch, rec.key);
}

/**
 * Our own sending key for this group at this epoch, creating and
 * distributing it the first time.
 *
 * Distribution happens before the key is used, not after: a key nobody has
 * received produces messages nobody can read, and the sender has no way to
 * find that out.
 */
async function ownKey(
  chatId: string,
  epoch: number,
  members: { user_id: string; username?: string }[],
): Promise<GroupKeyRecord> {
  const me = getCurrentUser()?.id;
  if (!me) throw new E2EEUnavailable('local_keys_missing');

  const existing = await loadKey(chatId, me, epoch);
  if (existing) {
    await deliverToMissing(chatId, me, existing, members);
    return existing;
  }

  const rec: GroupKeyRecord = {
    chatId,
    epoch,
    key: bytesToB64url(nacl.randomBytes(32)),
    sendN: 0,
  };

  // Sealed to each member with the pairwise session — the same envelope a
  // direct message uses, so the server sees the same opaque string here as
  // it does there.
  // ADR 0002: a bot in privacy mode never holds the group key. The server
  // drops such entries too; leaving them out here saves sealing them.
  const excluded = await excludedFromGroupKey(chatId);
  // Somebody may have another phone since our last session with them, and a key
  // sealed for the old one opens for nobody.
  const { lost } = await keepUpWithAll(members.filter((m) => m.user_id !== me && !excluded.has(m.user_id)));
  const entries: { user_id: string; ciphertext: string }[] = [];
  rec.sentTo = [];
  for (const m of members) {
    if (m.user_id === me || excluded.has(m.user_id) || lost.has(m.user_id)) continue;
    try {
      entries.push({
        user_id: m.user_id,
        ciphertext: await encryptForPeerOrFail(m.user_id, rec.key, {
          peerUsername: m.username,
          checked: true,
        }),
      });
    } catch {
      // One member without a usable session must not stop the group. They
      // will not be able to read us until their next key exchange, which is
      // better than nobody being able to.
      continue;
    }
  }
  if (entries.length === 0) {
    // Nobody could be reached. Sending now would produce messages no one can
    // open, which is worse than not sending.
    throw new E2EEUnavailable('peer_has_no_keys');
  }

  try {
    await publishSenderKeys(chatId, epoch, entries);
  } catch (err) {
    throw asE2EEUnavailable(err);
  }
  // Saved only after the distribution lands. Storing it first would leave us
  // encrypting under a key the others were never given.
  rec.sentTo = entries.map((e) => e.user_id);
  await saveKey(me, rec);
  return rec;
}

/** Last attempt per group and member, so an unreachable member is not re-tried on every send. */
const lastOffer = new Map<string, number>();
const OFFER_EVERY_MS = 5 * 60_000;

/**
 * Seal our key to members who do not have it yet.
 *
 * The key used to be handed out once, when it was made. A member who had no
 * session with us at that moment was skipped and never offered it again, so
 * none of our messages could be opened on their side until the next member
 * change rotated the epoch. Best effort: a send never waits on this failing.
 */
async function deliverToMissing(
  chatId: string,
  me: string,
  rec: GroupKeyRecord,
  members: { user_id: string; username?: string }[],
  /** Someone asked for it: answer now, whatever the last attempt was (#584). */
  force = false,
): Promise<void> {
  // A member who asked has said they do not have it, whatever we recorded:
  // they may have reinstalled since we sealed it to them.
  const have = new Set(force ? [] : (rec.sentTo ?? []));
  const now = Date.now();
  const due = members.filter((m) => {
    if (m.user_id === me) return false;
    if (force) return true;
    if (have.has(m.user_id)) return false;
    const last = lastOffer.get(`${chatId}.${m.user_id}`) ?? 0;
    return now - last >= OFFER_EVERY_MS;
  });
  if (due.length === 0) return;
  try {
    const excluded = await excludedFromGroupKey(chatId);
    const { lost } = await keepUpWithAll(due.filter((m) => !excluded.has(m.user_id)));
    const entries: { user_id: string; ciphertext: string }[] = [];
    for (const m of due) {
      lastOffer.set(`${chatId}.${m.user_id}`, now);
      if (excluded.has(m.user_id) || lost.has(m.user_id)) continue;
      try {
        entries.push({
          user_id: m.user_id,
          ciphertext: await encryptForPeerOrFail(m.user_id, rec.key, { peerUsername: m.username, checked: true }),
        });
      } catch {
        continue;
      }
    }
    if (entries.length === 0) return;
    await publishSenderKeys(chatId, rec.epoch, entries);
    rec.sentTo = [...new Set([...(rec.sentTo ?? []), ...entries.map((e) => e.user_id)])];
    await saveKey(me, rec);
  } catch {
    // Next send tries again once the interval has passed.
  }
}

/**
 * Someone in the group said they cannot open what we wrote (#584): seal our
 * key to them now. Does nothing when we have no key for the current epoch
 * yet, because the first send makes one and gives it to every member.
 */
export async function answerKeyRequest(chatId: string, requesterId: string): Promise<void> {
  const me = getCurrentUser()?.id;
  if (!me || requesterId === me) return;
  try {
    const epoch = await groupEpoch(chatId);
    if (!(await loadKey(chatId, me, epoch))) return;
    const username = (await getGroup(chatId)).members?.find((m) => m.user_id === requesterId)?.username;
    // The key we sealed did not open for them. They may have other keys now, or
    // never have answered under our session: sealing it again the same way would
    // not open either.
    forgetIdentityCheck(requesterId);
    const { changed } = await keepUpWithAll([{ user_id: requesterId, username }]);
    if (!changed.size) await renewUnprovenSession(requesterId, async () => username).catch(() => false);
    await withSendLock(chatId, async () => {
      // Read again: a message sent meanwhile moved its counter on, and writing back
      // the one from before would seal two messages with the same nonce.
      const now = await loadKey(chatId, me, epoch);
      if (now) await deliverToMissing(chatId, me, now, [{ user_id: requesterId, username }], true);
    });
  } catch {
    // Best effort: they ask again, or get it at our next send.
  }
}

/**
 * On opening a group: hand our key to members who still lack it, for senders
 * who were offline when they asked. Throttled like every other offer.
 */
export async function offerOwnKey(
  chatId: string,
  members: { user_id: string; username?: string }[],
): Promise<void> {
  const me = getCurrentUser()?.id;
  if (!me) return;
  try {
    const epoch = await groupEpoch(chatId);
    await withSendLock(chatId, async () => {
      const rec = await loadKey(chatId, me, epoch);
      if (rec) await deliverToMissing(chatId, me, rec, members);
    });
  } catch {
    // Next open tries again.
  }
}

const lastRequest = new Map<string, number>();

/**
 * A group message is still unreadable after syncing: ask its sender for the
 * key (#584). Their app answers if it is online; otherwise they see the
 * request the next time they open the group. Never throws, never waits.
 */
export function requestMissingGroupKey(chatId: string, content: string): void {
  const me = getCurrentUser()?.id;
  if (!me || !isGroupEnvelope(content)) return;
  const rest = content.slice(GROUP_PREFIX.length);
  const dot = rest.indexOf('.');
  if (dot < 0) return;
  let header: GroupEnvelopeHeader;
  try {
    header = JSON.parse(utf8Decode(b64urlToBytes(rest.slice(0, dot)))) as GroupEnvelopeHeader;
  } catch {
    return;
  }
  // Our own messages after a reinstall are not something a member can send us.
  if (!header.s || header.s === me) return;
  // Only this generation can be answered: a key from before the last
  // membership change was never meant for someone who joined after it.
  const current = epochCache.get(chatId);
  if (current != null && header.e !== current) return;
  if (!takeRequestSlot(lastRequest, `${chatId}.${header.s}`, Date.now())) return;
  requestSenderKeys(chatId, [header.s]).catch(() => {});
}

/**
 * Serialises encryption per group.
 *
 * The counter is read, used, incremented and written back. Two sends racing
 * would both read the same n and encrypt under the same key and nonce — and
 * reusing a nonce with secretbox leaks the xor of the two plaintexts to
 * anyone holding both messages. Forwarding to several chats at once, or a
 * fast double tap, is enough to hit it.
 */
const sendLocks = new Map<string, Promise<unknown>>();

function withSendLock<T>(chatId: string, run: () => Promise<T>): Promise<T> {
  const prev = sendLocks.get(chatId) ?? Promise.resolve();
  const next = prev.then(run, run);
  // Swallow here only: the caller still gets the real rejection from `next`.
  sendLocks.set(
    chatId,
    next.catch(() => undefined),
  );
  return next;
}

/** Encrypt a body for a group, or refuse. */
export async function encryptForGroup(
  chatId: string,
  plaintext: string,
  members: { user_id: string; username?: string }[],
  epoch: number,
): Promise<string> {
  const me = getCurrentUser()?.id;
  if (!me) throw new E2EEUnavailable('local_keys_missing');

  return withSendLock(chatId, async () => {
    let at = epoch;
    let rec: GroupKeyRecord;
    try {
      rec = await ownKey(chatId, at, members);
    } catch (err) {
      // The group went on to another epoch while this phone was not listening. Asked
      // again it was the same old one, and the message stayed on its clock (#814).
      if ((err as { cause?: { code?: unknown } } | null)?.cause?.code !== 'stale_key_epoch') throw err;
      invalidateGroupEpoch(chatId);
      at = await groupEpoch(chatId);
      if (at === epoch) throw err;
      rec = await ownKey(chatId, at, members);
    }
    const root = b64urlToBytes(rec.key);
    const n = rec.sendN;
    const boxed = nacl.secretbox(utf8Encode(plaintext), nonceFromCounter(n), messageKey(root, n));
    if (!boxed) throw new E2EEUnavailable('failed');

    // Written before the envelope is handed out, so a counter is never
    // reused even if the send that follows fails.
    rec.sendN = n + 1;
    await saveKey(me, rec);

    const header: GroupEnvelopeHeader = { v: 1, s: me, e: at, n };
    return `${GROUP_PREFIX}${bytesToB64url(utf8Encode(JSON.stringify(header)))}.${bytesToB64url(boxed)}`;
  });
}

/**
 * Pull every sender key addressed to us in this group and store it.
 *
 * Called when a message turns up that we have no key for. The alternative —
 * a realtime announcement whenever someone distributes — would need the hub
 * wired into the groups module for a signal that arrives moments before the
 * message that implies it anyway.
 */
export async function syncGroupKeys(chatId: string): Promise<number> {
  const res = await fetchSenderKeys(chatId);
  epochCache.set(chatId, res.epoch);
  for (const k of res.keys ?? []) {
    const have = await loadKey(chatId, k.user_id, k.epoch);
    const from = k.ciphertext.slice(-32);
    // One we have is looked at again only when it came in another envelope, and in
    // the epoch in use: the same person may have made another key, on another phone.
    if (have && (k.epoch !== res.epoch || have.from === from || neverOpened.has(from))) continue;
    let key: string;
    try {
      // Sealed with the pairwise session, so opening it is an ordinary
      // direct-message decrypt. Read from where the server keeps it, which can
      // be long after the direct messages that came later: not a live message.
      key = await decryptFromPeer(k.user_id, k.ciphertext, { history: true });
    } catch {
      continue;
    }
    if (!isRootKey(key)) {
      // Nothing is lost while there is another one, so this one is not tried at every sync.
      if (have) neverOpened.add(from);
      continue;
    }
    const old = have ? [have.key, ...(have.old ?? [])].filter((o) => o !== key).slice(0, OLD_KEYS) : [];
    const first = have ? (have.first ?? have.key) : key;
    await saveKey(k.user_id, { chatId, epoch: k.epoch, key, sendN: 0, from, ...(old.length ? { old, first } : {}) });
  }
  return res.epoch;
}

/** How many keys of one member in one epoch are kept besides the last. */
const OLD_KEYS = 4;
const neverOpened = new Set<string>();

/**
 * Decrypt a group envelope.
 *
 * Returns null when the key is missing, so the caller can sync and retry once
 * rather than this function silently returning the ciphertext — which is how
 * an unreadable message ends up rendered as gibberish instead of as a message
 * that needs a key.
 */
export async function decryptFromGroup(
  chatId: string,
  content: string,
  opts?: { history?: boolean },
): Promise<string | null> {
  if (!isGroupEnvelope(content)) return content;

  const rest = content.slice(GROUP_PREFIX.length);
  const dot = rest.indexOf('.');
  if (dot < 0) return null;

  let header: GroupEnvelopeHeader;
  try {
    header = JSON.parse(utf8Decode(b64urlToBytes(rest.slice(0, dot)))) as GroupEnvelopeHeader;
  } catch {
    return null;
  }

  const rec = await loadKey(chatId, header.s, header.e);
  if (!rec) return null;

  const body = b64urlToBytes(rest.slice(dot + 1));
  let opened: Uint8Array | null = null;
  let key = rec.key;
  for (key of [rec.key, ...(rec.old ?? [])]) {
    opened = nacl.secretbox.open(body, nonceFromCounter(header.n), messageKey(b64urlToBytes(key), header.n));
    if (opened) break;
  }
  if (!opened) return null;
  // Counters begin again with each key, and so does what was seen of them.
  const first = rec.first ?? rec.key;
  const scope = `group.${chatId}.${header.s}.${header.e}`;
  const fresh = await firstOpening(key === first ? scope : `${scope}.${envelopeFingerprint(b64urlToBytes(key)).slice(0, 12)}`, header.n, body);
  if (!fresh && !opts?.history) return null;
  // Keys saved before the notification extension existed are copied for it the
  // first time a message under them is read (#477).
  mirrorGroupKey(chatId, header.s, header.e, rec.key);
  return utf8Decode(opened);
}

/**
 * How far an own sending key restored from a backup jumps ahead. The counter
 * picks the nonce and message key, and the old phone may have sent more after
 * the backup was made; starting well past it means none is used twice.
 */
const RESTORED_SEND_SKIP = 1_000_000;

/** Every group key this account holds, keyed without the account prefix. */
export async function exportGroupKeys(): Promise<Record<string, string>> {
  const prefix = `${KEY_PREFIX}${getCurrentUser()?.id ?? 'anon'}.`;
  const db = await getDB();
  const res = await db.execute('SELECT key, value FROM secrets WHERE key LIKE ?', [`${prefix}%`]);
  const out: Record<string, string> = {};
  for (const row of (res.rows ?? []) as { key: string; value: string }[]) {
    out[row.key.slice(prefix.length)] = row.value;
  }
  return out;
}

/** Add restored group keys this phone does not have. Returns how many. */
export async function importGroupKeys(keys: Record<string, string>): Promise<number> {
  const me = getCurrentUser()?.id;
  if (!me) return 0;
  let added = 0;
  for (const [rest, value] of Object.entries(keys)) {
    // chatId.senderId.epoch; ids are UUIDs, so the dots are unambiguous.
    const parts = rest.split('.');
    if (parts.length !== 3) continue;
    const [chatId, senderId, epochText] = parts;
    const epoch = Number(epochText);
    if (!Number.isInteger(epoch)) continue;
    if (await loadKey(chatId, senderId, epoch)) continue;
    let rec: GroupKeyRecord;
    try {
      rec = JSON.parse(value) as GroupKeyRecord;
    } catch {
      continue;
    }
    if (!rec?.key || rec.chatId !== chatId || rec.epoch !== epoch) continue;
    if (senderId === me) rec = { ...rec, sendN: rec.sendN + RESTORED_SEND_SKIP };
    await saveKey(senderId, rec);
    added += 1;
  }
  return added;
}
