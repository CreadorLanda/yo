/**
 * Pure retry policy for the offline outbox — no database, no network, no
 * React Native import, so it can be unit tested on its own. data/outbox.ts
 * is where the actual retrying happens; this only answers "give up?" and
 * "how long to wait?".
 */

/** First wait after a failed attempt, and the longest one. */
const MIN_RETRY_MS = 2_000;
const MAX_RETRY_MS = 60_000;

/**
 * A send is only given up on when the server answered and said no for good:
 * a 4xx that is not "sign in again" (401), "too slow" (408) or "slow down"
 * (429). No answer at all (no network, timeout, 5xx) is not a verdict on the
 * message, so it keeps waiting for the network, like WhatsApp's clock.
 */
export function isDefinitiveFailure(err: unknown): boolean {
  const status = (err as { status?: unknown } | null)?.status;
  if (typeof status !== 'number') return false;
  return status >= 400 && status < 500 && status !== 401 && status !== 408 && status !== 429;
}

/** Wait before the next automatic attempt: 2 s, 4 s, 8 s … up to 60 s. */
export function retryDelayMs(attempts: number): number {
  const n = Math.max(1, attempts);
  return Math.min(MAX_RETRY_MS, MIN_RETRY_MS * 2 ** Math.min(n - 1, 6));
}

/**
 * The next queued send to attempt, oldest first. A message that gave up
 * (`failed`) waits for a manual tap and is skipped: it must not hold back
 * everything written after it (#364). Retrying it later sends it then, out
 * of order, which is what the person asked for by tapping.
 */
export function nextToSend<T extends { status: string }>(queue: T[]): T | undefined {
  return queue.find((m) => m.status !== 'failed');
}
