import type { StoryViewer } from '@/data/api/stories';

type Left = Pick<StoryViewer, 'emoji' | 'emojis'>;

/** What someone left. `emojis` is absent on a server that predates several. */
const leftBy = (v: Left): string[] => v.emojis ?? (v.emoji ? [v.emoji] : []);

/** The emoji on a story and how many people left each, busiest first. */
export function emojisLeft(viewers: Left[]): { emoji: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const v of viewers) for (const e of leftBy(v)) counts.set(e, (counts.get(e) ?? 0) + 1);
  return [...counts].map(([emoji, count]) => ({ emoji, count })).sort((a, b) => b.count - a.count);
}

/**
 * The list in the order it is read: whoever reacted, then the rest, each part
 * as the server sent it (newest first). `only` leaves the people who used one
 * emoji.
 */
export function viewersToShow<T extends Left>(viewers: T[], only: string | null): T[] {
  if (only) return viewers.filter((v) => leftBy(v).includes(only));
  const reacted = viewers.filter((v) => leftBy(v).length > 0);
  return reacted.length > 0 ? [...reacted, ...viewers.filter((v) => leftBy(v).length === 0)] : viewers;
}
