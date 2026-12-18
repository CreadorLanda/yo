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

/**
 * The caption a story starts with when something is forwarded to it: the
 * forwarded sign first, then what was there. It is ordinary caption text, so
 * the person can edit or delete it before publishing, and whoever watches sees
 * that the story was passed along.
 */
export function forwardedStoryCaption(label: string, text?: string): string {
  const body = (text ?? '').trim();
  return body ? `↪ ${label}\n${body}` : `↪ ${label}`;
}
