/**
 * Which part of a chat this phone is known to hold without a hole: every message
 * the server has from `from` to `to`, both included. `from: 0` is its beginning.
 *
 * The newest message on disk used to stand for this, and it does not: one's own
 * message lands as soon as there is a network, and one that arrives live does
 * too, while what was missed before them has not been asked for yet. From then
 * on nobody asked, and scrolling back took the next message on disk for the next
 * one there was (#812). Only pages from the server move these two.
 */
export type HeldRange = { from: number; to: number };

/** What a read of the server covers, joined to what was held. Two parts that do not touch are not one: the newer stays. */
export function joinRange(held: HeldRange | null, read: HeldRange): HeldRange {
  if (!held) return read;
  if (read.from <= held.to && held.from <= read.to) return { from: Math.min(held.from, read.from), to: Math.max(held.to, read.to) };
  return read.to > held.to ? read : held;
}

/** What is in the database, or null for anything that is not a range. */
export function readRange(raw: string | null | undefined): HeldRange | null {
  try {
    const { from, to } = JSON.parse(raw ?? '') as HeldRange;
    return Number.isSafeInteger(from) && Number.isSafeInteger(to) && from >= 0 && to >= from && to > 0 ? { from, to } : null;
  } catch {
    return null;
  }
}

type Has = { id: number };
const lowest = (page: Has[]) => Math.min(...page.map((m) => m.id));
const highest = (page: Has[]) => Math.max(...page.map((m) => m.id));

/**
 * The newest page of a chat, joined to what this phone holds of it. When they do
 * not touch it walks forward from what is held, a page at a time.
 *
 * `joined`: there is nothing missing between what was held and what is returned.
 * Otherwise only the newest page is, and what is older on the screen must go
 * until it is reached by scrolling back. Newest first, like a page.
 */
export async function newestJoined<T extends Has>(
  deps: { newest: () => Promise<T[]>; after: (id: number) => Promise<T[]> },
  held: HeldRange | null,
  pageSize: number,
  maxPages = 10,
): Promise<{ messages: T[]; read: HeldRange | null; joined: boolean }> {
  const page = await deps.newest();
  if (page.length === 0) return { messages: page, read: null, joined: true };
  const top = highest(page);
  if (page.length < pageSize) return { messages: page, read: { from: 0, to: top }, joined: true };
  const bottom = lowest(page);
  const only = { messages: page, read: { from: bottom, to: top } };
  if (!held) return { ...only, joined: false };
  if (bottom <= held.to) return { ...only, joined: true };
  const all = new Map(page.map((m) => [m.id, m]));
  let cursor = held.to;
  try {
    for (let i = 0; i < maxPages && cursor < bottom; i++) {
      const next = await deps.after(cursor);
      if (next.length === 0) break;
      for (const m of next) all.set(m.id, m);
      cursor = highest(next);
    }
  } catch {
    return { ...only, joined: false };
  }
  if (cursor < bottom) return { ...only, joined: false };
  const messages = [...all.values()].sort((a, b) => b.id - a.id);
  return { messages, read: { from: held.to, to: highest(messages) }, joined: true };
}

/** What a page before `id` covers. */
export const readBefore = (page: Has[], id: number, pageSize: number): HeldRange => ({
  from: page.length < pageSize ? 0 : lowest(page),
  to: id,
});

/** Whether a page from disk, just older than `before`, is all there is in the server too. */
export const isWhole = (page: Has[], before: number, held: HeldRange | null, pageSize: number): boolean =>
  !!held && page.length >= pageSize && lowest(page) >= held.from && before <= held.to;
