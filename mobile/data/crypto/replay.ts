import nacl from 'tweetnacl';

import { getCurrentUser } from '@/data/auth-store';
import { getSecret, setSecret } from '@/data/db/secrets';

import { bytesToB64url } from './encoding';

/**
 * Sliding receive window for envelope counters.
 *
 * Direct sessions and group sender keys both number messages with `n`.
 * Accepting a counter already seen lets a captured envelope be injected
 * again. A strict "must be max+1" rule drops messages that the network
 * reordered by a few places. The window keeps the last WINDOW counters
 * and refuses anything older.
 *
 * Self-chat can legitimately seal two different bodies at the same `n`
 * after the local session is lost and the counter restarts. Those are
 * kept as a set of SHA-512 digests per `n`. A digest already in the set
 * is a replay. A new digest is accepted only while `n` is still inside
 * the window — the window check is never skipped.
 */

export const REPLAY_WINDOW = 64;

export type ReplayWindow = {
  max: number;
  seen: number[];
  /** SHA-512 digests (truncated) of bodies already opened at each counter. */
  digests?: Record<string, string[]>;
};

export function emptyReplayWindow(): ReplayWindow {
  return { max: -1, seen: [], digests: {} };
}

export function replayWindowOf(raw: ReplayWindow | undefined | null): ReplayWindow {
  if (!raw || !Number.isInteger(raw.max) || !Array.isArray(raw.seen)) return emptyReplayWindow();
  return {
    max: raw.max,
    seen: raw.seen.filter((n) => Number.isInteger(n) && n >= 0),
    digests: raw.digests ?? {},
  };
}

/** Cryptographic digest of an envelope body. Truncated SHA-512, 32 bytes. */
export function envelopeFingerprint(body: Uint8Array): string {
  return bytesToB64url(nacl.hash(body).slice(0, 32));
}

const liveEnvelopes = new Map<string, string>();

/**
 * Live delivery of the same envelope twice is a replay even when the UI
 * re-opens history with `{ history: true }`. Returns false when this exact
 * ciphertext already came in as another message. The same message twice is
 * not one: two screens of a chat can both be listening.
 */
export function acceptLiveEnvelope(content: string, messageId: string | number): boolean {
  const as = liveEnvelopes.get(content);
  if (as !== undefined) return as === String(messageId);
  liveEnvelopes.set(content, String(messageId));
  if (liveEnvelopes.size > 4_000) {
    const first = liveEnvelopes.keys().next().value;
    if (first) liveEnvelopes.delete(first);
  }
  return true;
}

export function clearLiveEnvelopes(): void {
  liveEnvelopes.clear();
  windows.clear();
  turns.clear();
}

const WINDOWS_STORE = 'e2ee.replay.v1.';
const windows = new Map<string, ReplayWindow>();
const turns = new Map<string, Promise<unknown>>();

/**
 * Whether this body is being opened for the first time, and remember that it
 * was.
 *
 * `scope` names the key it opened with and who sealed it: counters start over
 * with a new key, so one window across two would refuse the new one's first
 * messages for being behind the old one's last.
 *
 * Kept apart from the key itself, in the encrypted database. A window is
 * larger than the keychain reliably holds, and a key record written back for
 * its window alone would undo a send counter that moved on in between.
 */
export function firstOpening(scope: string, n: number, body: Uint8Array): Promise<boolean> {
  const key = `${WINDOWS_STORE}${getCurrentUser()?.id ?? 'anon'}.${scope}`;
  const run = async () => {
    let window = windows.get(key);
    if (!window) {
      const raw = await getSecret(key).catch(() => null);
      window = replayWindowOf(raw ? (JSON.parse(raw) as ReplayWindow) : null);
    }
    const fingerprint = envelopeFingerprint(body);
    if (!canAcceptCounter(window, n, fingerprint)) return false;
    const next = rememberCounter(window, n, fingerprint);
    windows.set(key, next);
    // Without the database (the browser has none) it holds until the app closes.
    await setSecret(key, JSON.stringify(next)).catch(() => {});
    return true;
  };
  const turn = (turns.get(key) ?? Promise.resolve()).then(run, run);
  turns.set(key, turn.catch(() => undefined));
  return turn;
}

function digestsAt(window: ReplayWindow, n: number): string[] {
  return window.digests?.[String(n)] ?? [];
}

/** Whether this counter and body may be accepted. Does not record it. */
export function canAcceptCounter(window: ReplayWindow, n: number, digest?: string): boolean {
  if (!Number.isInteger(n) || n < 0) return false;
  if (window.max >= 0 && n <= window.max - REPLAY_WINDOW) return false;
  const known = digestsAt(window, n);
  if (digest && known.includes(digest)) return false;
  if (window.seen.includes(n)) {
    // Same counter, new body: only if we can tell it apart from every
    // digest already stored. Never overwrite or drop an earlier digest.
    return Boolean(digest) && known.length > 0 && !known.includes(digest!);
  }
  return true;
}

/** Record `n` after the envelope opened. Appends the digest; never replaces one. */
export function rememberCounter(window: ReplayWindow, n: number, digest?: string): ReplayWindow {
  const max = Math.max(window.max, n);
  const floor = max - REPLAY_WINDOW + 1;
  const seen = [...window.seen.filter((x) => x >= floor && x !== n), n];
  const digests: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(window.digests ?? {})) {
    if (Number(k) >= floor) digests[k] = [...v];
  }
  if (digest) {
    const prev = digests[String(n)] ?? [];
    digests[String(n)] = prev.includes(digest) ? prev : [...prev, digest];
  }
  return { max, seen, digests };
}
