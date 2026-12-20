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
  played.add(id);
  // The set only needs the last few sends.
  if (played.size > 50) played.delete(played.values().next().value as string);
  return true;
}
