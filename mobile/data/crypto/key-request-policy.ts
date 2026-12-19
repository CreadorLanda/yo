/**
 * How often a group key may be asked for (#584).
 *
 * A message that stays unreadable after syncing is rendered again on every
 * list refresh; asking the sender each time would be a flood. One ask per
 * group and sender is enough to get their app to answer, and the next one is
 * allowed after the interval in case the answer was lost.
 */
export const REQUEST_EVERY_MS = 60_000;

/** True, and remembered, when `key` may be asked for at `now`. */
export function takeRequestSlot(
  last: Map<string, number>,
  key: string,
  now: number,
  every = REQUEST_EVERY_MS,
): boolean {
  const before = last.get(key);
  if (before != null && now - before < every) return false;
  last.set(key, now);
  return true;
}
