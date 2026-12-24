/**
 * Which bubbles rise in from the composer when they are sent.
 *
 * A message on its way has a temporary id, `tmp_<ms>` or `tmp-<ms>` (stickers),
 * made when it was sent. Only that one plays, only in its first moments, and
 * only once: the list rebuilds rows as it scrolls, and an old bubble coming
 * back into view, or a failed one still waiting for a retry, must not rise
 * again.
 */
const WINDOW_MS = 1500;
const played = new Set<string>();

/** When the message was sent, from its temporary id; null for any other id. */
export function sentAt(id: string): number | null {
  const m = /^tmp[-_](\d+)$/.exec(id);
  return m ? Number(m[1]) : null;
}

/** True the first time a just-sent bubble is drawn; it is then spent. */
export function takeEntrance(id: string, now = Date.now()): boolean {
  const at = sentAt(id);
  if (at == null || now - at > WINDOW_MS || played.has(id)) return false;
  spend(id);
  return true;
}

/** How late a message may get here and still be one that is arriving now. */
const ARRIVAL_MS = 8000;

/**
 * True the first time a message from someone else is drawn, when it got here
 * with the conversation open. What was already in it, or came all together when
 * the network did, is simply there.
 */
export function takeArrival(id: string, sentAtIso: string | undefined, openedAt: number, now = Date.now()): boolean {
  if (!sentAtIso || sentAt(id) != null || played.has(id)) return false;
  const at = Date.parse(sentAtIso);
  // From the future, for a phone whose clock is behind: there is no telling when it came.
  if (!(at > openedAt) || now - at > ARRIVAL_MS || at - now > 1500) return false;
  spend(id);
  return true;
}

function spend(id: string): void {
  played.add(id);
  // The set only needs the last few.
  if (played.size > 50) played.delete(played.values().next().value as string);
}
