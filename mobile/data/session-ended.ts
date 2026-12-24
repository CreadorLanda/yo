/**
 * The server said this phone's session is over.
 *
 * Told apart from "no answer" on purpose: a request that got nothing back says
 * nothing about the session. Without this the app stayed open looking signed
 * in, with every request refused: no messages, no channels, nothing sent, and
 * no word about why.
 *
 * Kept free of imports so the API client can report it without a cycle.
 */
let ended = false;
const listeners = new Set<() => void>();

export function reportSessionEnded(): void {
  if (ended) return;
  ended = true;
  listeners.forEach((l) => l());
}

/** Signed in again: the next end is news. */
export function sessionStarted(): void {
  ended = false;
}

/** Called once per ended session, also when it ended before this listened. */
export function onSessionEnded(listener: () => void): () => void {
  listeners.add(listener);
  if (ended) listener();
  return () => void listeners.delete(listener);
}
