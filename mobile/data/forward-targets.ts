/** Conversations one forward can reach at once, as in other messengers (#602). */
export const FORWARD_MAX_TARGETS = 5;

/**
 * Tap a conversation in the forward list: select it, or take it out again.
 * At the limit a new one is refused and `full` says so, so the list can tell
 * the person instead of ignoring the tap.
 */
export function toggleForwardTarget(
  selected: string[],
  id: string,
  max: number = FORWARD_MAX_TARGETS,
): { selected: string[]; full: boolean } {
  if (selected.includes(id)) return { selected: selected.filter((x) => x !== id), full: false };
  if (selected.length >= max) return { selected, full: true };
  return { selected: [...selected, id], full: false };
}
