/**
 * Stickers made while offline, or while the server was not answering.
 *
 * A sticker is made on the device, so it never needs the network to exist. The
 * file is kept first (see sticker-outbox.ts) and this list says which files
 * are still waiting to be uploaded. Pure, so the rules run under the test
 * runner: what counts as worth retrying, when to give up, what to do next.
 */

export type PendingSticker = {
  id: string;
  /** A file in the app's own storage, not the cache: the system may empty that. */
  fileUri: string;
  mime: 'image/webp';
  createdAt: number;
  /** Tries the server answered with a failure. Only these count towards giving up. */
  attempts: number;
  /** Tries that got no answer at all (offline, no signal). They only slow the next try down. */
  misses?: number;
  /** Not before this time (ms): the backoff after a failed try. */
  retryAt?: number;
  /**
   * The upload went through and this is its media id: a retry only has to save
   * it. Without this, a save that failed after an upload sent the file again
   * and left the first copy orphaned on the server.
   */
  mediaId?: string;
  /** Set when the server refused it for good; kept so the person can see and delete it. */
  rejected?: boolean;
};

/**
 * The queue file for one account. A sticker made by one person must never go
 * up under another's login, so each account has its own list and only the
 * signed-in one is ever sent. The id is reduced to safe file-name characters.
 */
export function queueFileName(userId: string | null | undefined): string | null {
  if (!userId) return null;
  const safe = userId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return safe ? `queue-${safe}.json` : null;
}

/** Tries before a sticker is left alone until the person asks again. */
export const MAX_ATTEMPTS = 8;

/**
 * Whether a failed upload is worth another try. No answer at all, a busy or
 * overloaded server and a timeout are; the server saying the file or the
 * request is wrong (4xx other than timeout and rate limit) is not, and trying
 * again would only repeat it. Auth failures are refreshed by the client before
 * they get here, so a 401/403 is not retried either.
 */
export function isRetryable(error: { status?: number } | null | undefined): boolean {
  const status = error?.status;
  if (status === undefined || status === null) return true; // no response: offline, DNS, reset
  if (status === 408 || status === 425 || status === 429) return true;
  return status >= 500;
}

/** How long to wait after the nth failed try: 15 s, 30 s, 1 min ... capped at 30 min. */
export function backoffMs(failures: number): number {
  const n = Math.max(1, Math.floor(failures));
  return Math.min(15_000 * 2 ** (n - 1), 30 * 60_000);
}

export function enqueue(list: readonly PendingSticker[], item: Omit<PendingSticker, 'attempts'>): PendingSticker[] {
  if (list.some((p) => p.id === item.id)) return [...list];
  return [...list, { ...item, attempts: 0 }];
}

/** Stickers a flush should try now, oldest first. */
export function dueForUpload(list: readonly PendingSticker[], now = Date.now()): PendingSticker[] {
  return list
    .filter((p) => !p.rejected && p.attempts < MAX_ATTEMPTS && (p.retryAt ?? 0) <= now)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function remove(list: readonly PendingSticker[], id: string): PendingSticker[] {
  return list.filter((p) => p.id !== id);
}

/**
 * Records a failed try. A refusal for good marks it rejected. No answer at all
 * (offline) is not the sticker's fault and does not count towards giving up:
 * a few app switches on a train must not leave it stuck. It only waits longer
 * before the next try. An answer that says "try later" counts, and also waits.
 */
export function recordFailure(
  list: readonly PendingSticker[],
  id: string,
  error: { status?: number } | null | undefined,
  now = Date.now(),
): PendingSticker[] {
  return list.map((p) => {
    if (p.id !== id) return p;
    if (!isRetryable(error)) return { ...p, rejected: true };
    const answered = error?.status !== undefined && error?.status !== null;
    const attempts = p.attempts + (answered ? 1 : 0);
    const misses = (p.misses ?? 0) + (answered ? 0 : 1);
    return { ...p, attempts, misses, retryAt: now + backoffMs(attempts + misses) };
  });
}

/** The upload went through: remember its media id so only the save is retried. */
export function withMedia(list: readonly PendingSticker[], id: string, mediaId: string): PendingSticker[] {
  return list.map((p) => (p.id === id ? { ...p, mediaId } : p));
}

/** The person asked to try again: stickers that gave up get a fresh run. Refused ones stay refused. */
export function resetAttempts(list: readonly PendingSticker[]): PendingSticker[] {
  return list.map((p) => (p.rejected ? p : { ...p, attempts: 0, misses: 0, retryAt: 0 }));
}

/** What the stickers screen says about the queue. */
export function pendingSummary(list: readonly PendingSticker[]): { waiting: number; stuck: number; rejected: number } {
  let waiting = 0;
  let stuck = 0;
  let rejected = 0;
  for (const p of list) {
    if (p.rejected) rejected += 1;
    else if (p.attempts >= MAX_ATTEMPTS) stuck += 1;
    else waiting += 1;
  }
  return { waiting, stuck, rejected };
}

/** Reads the saved list back, dropping anything that is not the right shape. */
export function parsePending(raw: string | null | undefined): PendingSticker[] {
  if (!raw) return [];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const out: PendingSticker[] = [];
  for (const item of value as Record<string, unknown>[]) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.id !== 'string' || typeof item.fileUri !== 'string') continue;
    if (typeof item.createdAt !== 'number') continue;
    out.push({
      id: item.id,
      fileUri: item.fileUri,
      mime: 'image/webp',
      createdAt: item.createdAt,
      attempts: typeof item.attempts === 'number' && item.attempts >= 0 ? Math.floor(item.attempts) : 0,
      ...(typeof item.misses === 'number' && item.misses > 0 ? { misses: Math.floor(item.misses) } : {}),
      ...(typeof item.retryAt === 'number' && item.retryAt > 0 ? { retryAt: item.retryAt } : {}),
      ...(typeof item.mediaId === 'string' && item.mediaId ? { mediaId: item.mediaId } : {}),
      ...(item.rejected === true ? { rejected: true } : {}),
    });
  }
  return out;
}
