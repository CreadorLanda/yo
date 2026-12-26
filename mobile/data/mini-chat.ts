/**
 * The mini chat's list (#656): pure, so the paging and read rules are tested
 * without a screen.
 */

/** Messages fetched at a time: the newest first, then older on scroll. */
export const MINI_PAGE = 20;

export type MiniLine = {
  id: number;
  mine: boolean;
  createdAt: string;
};

/** Two pages as one list, oldest first, each message once. */
export function mergeLines<T extends MiniLine>(a: T[], b: T[]): T[] {
  const byId = new Map<number, T>();
  for (const l of a) byId.set(l.id, l);
  for (const l of b) byId.set(l.id, l);
  return [...byId.values()].sort((x, y) => x.id - y.id);
}

/**
 * The message to mark read: the newest from someone else. Reading in the
 * mini chat counts as reading the conversation, as if it were open.
 *
 * By id and not by place: a page comes newest first, and taking its last line
 * read the oldest message on it and left the others unread.
 */
export function newestIncoming(lines: MiniLine[]): number | null {
  const newest = lines.reduce((max, l) => (l.mine ? max : Math.max(max, l.id)), 0);
  return newest > 0 ? newest : null;
}

/**
 * Replies typed here that the server has not returned yet: still shown, at
 * the end, until a message of mine with the same words arrives after them.
 */
export function stillPending<P extends { text: string; at: number }>(
  pending: P[],
  lines: (MiniLine & { text?: string })[],
): P[] {
  return pending.filter(
    (p) => !lines.some((l) => l.mine && l.text === p.text && Date.parse(l.createdAt) >= p.at - 60_000),
  );
}
