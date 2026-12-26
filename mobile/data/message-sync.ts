import type { MessageDTO } from '@/data/api/messages';
import { decodeTextBody, withLateCard } from '@/data/link-preview';

/**
 * How a fetched page of history is reconciled with what is already on disk.
 *
 * Pure on purpose. Everything here decides what opening a chat costs and what
 * it may throw away, so it has to be testable without a database or a screen.
 */

/** What an envelope reads as until it is decrypted. */
export const PENDING_TEXT = '…';

/** What decryptMessageContent returns for a body it could not open. */
const SEALED_BODY = '[encrypted]';

/**
 * What the direct-chat decryptor returns when it has no session or the body
 * does not open ("[encrypted message — missing keys]", "… cannot decrypt").
 * These were cached as if they were the message, so a message that failed
 * once (an app without a newer envelope format, keys that arrived later)
 * stayed broken on that phone for good, even after an update could read it.
 */
const SEALED_PREFIX = '[encrypted message';

/** Whether a body is a placeholder left by a decrypt that failed. */
export function isUnopenedBody(body?: string | null): boolean {
  return !!body && (body === SEALED_BODY || body.startsWith(SEALED_PREFIX));
}

/** Whether a body is still an E2EE envelope rather than readable text. */
export function isSealedBody(body?: string | null): boolean {
  return isUnopenedBody(body) || (!!body && (body.startsWith('soc1.') || body.startsWith('soc1g.')));
}

/**
 * The plaintext already held for a fetched message, or null if it has to be
 * decrypted. An edit changes the body, and a body that failed to open before
 * gets another chance, because the session may exist by now.
 */
export function reusableBody(server: MessageDTO, cached: MessageDTO | undefined): string | null {
  if (!cached?.content || isSealedBody(cached.content)) return null;
  if ((cached.edited_at ?? null) !== (server.edited_at ?? null)) return null;
  // It went without its link card, and the card is there now.
  if (server.card_at && decodeTextBody(cached.content).waits) return null;
  return cached.content;
}

/**
 * What to keep of a body just opened. When only the link card is new, the words
 * read here before stay and the card joins them.
 */
export function openedBody(server: MessageDTO, cached: MessageDTO | undefined, opened: string): string {
  if (!server.card_at || server.edited_at || !cached?.content || isSealedBody(cached.content)) return opened;
  return withLateCard(cached.content, opened);
}

/**
 * Cached messages the server no longer returns: deleted, expired or cleared
 * while this chat was closed. Only the range the page covers can be judged.
 * Anything newer may have arrived after the page was read, and anything older
 * than a full page was simply not asked for.
 */
export function staleCachedIds(
  cached: MessageDTO[],
  server: MessageDTO[],
  pageSize: number,
): number[] {
  const seen = new Set(server.map((m) => m.id));
  const ids = server.map((m) => m.id);
  const newest = ids.length > 0 ? Math.max(...ids) : Infinity;
  const oldest = ids.length >= pageSize ? Math.min(...ids) : 0;
  return cached
    .filter((m) => !seen.has(m.id) && m.id >= oldest && m.id <= newest)
    .map((m) => m.id);
}

const isServerId = (id: string) => /^\d+$/.test(id);

/**
 * Lay a fetched page over what is on screen. Local bubbles the server has not
 * accepted yet stay, and so does anything that arrived live after the page was
 * read. Replacing the list outright lost both.
 *
 * With `pageSize`, a full page says nothing about what is older than it, so
 * those messages stay too. Without that, opening a chat painted the history
 * held on disk and then dropped everything older than the newest page — the
 * messages were there, then gone until you scrolled for them.
 */
export function mergeThread<T extends { id: string }>(
  current: T[],
  fetched: T[],
  stale: number[],
  pageSize = Infinity,
): T[] {
  const seen = new Set(fetched.map((m) => m.id));
  const gone = new Set(stale.map(String));
  const serverIds = fetched.filter((m) => isServerId(m.id)).map((m) => Number(m.id));
  const newest = serverIds.length > 0 ? Math.max(...serverIds) : 0;
  const oldest = fetched.length >= pageSize && serverIds.length > 0 ? Math.min(...serverIds) : 0;
  const older: T[] = [];
  const newer: T[] = [];
  for (const m of current) {
    if (seen.has(m.id) || gone.has(m.id)) continue;
    if (!isServerId(m.id) || Number(m.id) > newest) newer.push(m);
    else if (Number(m.id) < oldest) older.push(m);
  }
  return [...older, ...fetched, ...newer];
}

/**
 * Add what reached the disk after the screen was painted: a push or the chat
 * list stored it while this chat was in the background. Only what is newer
 * than the thread on screen; the rest is the network's to reconcile. Bubbles
 * still being sent stay last.
 */
export function withNewerFromDisk<T extends { id: string }>(current: T[], disk: T[]): T[] {
  const newest = current.reduce((max, m) => (isServerId(m.id) ? Math.max(max, Number(m.id)) : max), 0);
  const newer = disk.filter((m) => isServerId(m.id) && Number(m.id) > newest);
  if (newer.length === 0) return current;
  const end = current.findIndex((m) => /^tmp[-_]/.test(m.id));
  return end < 0 ? [...current, ...newer] : [...current.slice(0, end), ...newer, ...current.slice(end)];
}

/** Same content, so the screen can keep the list it has and not repaint. */
export function sameThread(a: unknown[], b: unknown[]): boolean {
  return a.length === b.length && JSON.stringify(a) === JSON.stringify(b);
}

/**
 * When the next of these messages is due to disappear, or null if none is.
 * The chat sleeps until then rather than checking on a fixed tick.
 */
export function nextExpiryAt(list: { expiresAt?: string }[], now = Date.now()): number | null {
  let next: number | null = null;
  for (const m of list) {
    if (!m.expiresAt) continue;
    const at = new Date(m.expiresAt).getTime();
    if (Number.isNaN(at)) continue;
    const due = Math.max(at, now);
    if (next === null || due < next) next = due;
  }
  return next;
}

/** Ids whose deadline has passed. */
export function expiredIds(list: { id: string; expiresAt?: string }[], now = Date.now()): string[] {
  return list
    .filter((m) => !!m.expiresAt && new Date(m.expiresAt).getTime() <= now)
    .map((m) => m.id);
}

/** Drop what has passed its deadline, so an offline read cannot show it. */
export function withoutExpired<T extends { expires_at?: string }>(list: T[], now = Date.now()): T[] {
  return list.filter((m) => !m.expires_at || new Date(m.expires_at).getTime() > now);
}

/**
 * The newest page, plus whatever lies between it and what the device already
 * holds.
 *
 * A reconnect used to ask for the newest page only. If more than a page was
 * missed while the socket was down, the page and the cache did not touch and
 * the messages between them were never fetched. When they do not touch, walk
 * forward from the newest id held, a page at a time, until the page is
 * reached. Newest first, like a page. A failure while walking leaves the
 * page alone: a gap is better than an empty chat.
 */
export async function fetchWithGapFill(
  deps: {
    newest: () => Promise<MessageDTO[]>;
    after: (id: number) => Promise<MessageDTO[]>;
  },
  knownNewest: number,
  pageSize: number,
  maxPages = 10,
): Promise<MessageDTO[]> {
  const page = await deps.newest();
  if (!knownNewest || page.length < pageSize) return page;
  const pageOldest = Math.min(...page.map((m) => m.id));
  if (pageOldest <= knownNewest) return page;

  const all = new Map<number, MessageDTO>(page.map((m) => [m.id, m]));
  try {
    let cursor = knownNewest;
    for (let i = 0; i < maxPages; i++) {
      const next = await deps.after(cursor);
      if (next.length === 0) break;
      for (const m of next) all.set(m.id, m);
      cursor = Math.max(...next.map((m) => m.id));
      if (cursor >= pageOldest) break;
    }
  } catch {
    /* keep what was gathered */
  }
  return [...all.values()].sort((a, b) => b.id - a.id);
}

/**
 * Everything after the newest message held, oldest first; the newest page when
 * nothing is held. It walks forward, so what is stored never leaves a hole
 * behind it, even if there are more than `maxPages` and the rest waits.
 */
export async function fetchMissed(
  list: (after?: number) => Promise<MessageDTO[]>,
  knownNewest: number,
  pageSize: number,
  maxPages = 10,
): Promise<MessageDTO[]> {
  if (!knownNewest) return (await list()).sort((a, b) => a.id - b.id);
  const all: MessageDTO[] = [];
  let cursor = knownNewest;
  for (let i = 0; i < maxPages; i++) {
    const page = await list(cursor);
    all.push(...page);
    if (page.length < pageSize) break;
    cursor = Math.max(...page.map((m) => m.id));
  }
  return all.sort((a, b) => a.id - b.id);
}
