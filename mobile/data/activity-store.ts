import { useSyncExternalStore } from 'react';

import { foldActivity, fromLocal, fromServer, mergeActivity, type ActivityEntry } from './activity-entries';
import {
  activityUnread,
  listActivity,
  markActivityRead,
  type ActivityItemDTO,
  type ServerActivityKind,
} from './api/activity';
import {
  addMentionActivity,
  listMentionActivity,
  markMentionActivityRead,
  wipeMentionActivity,
  type MentionActivityRow,
} from './db/activity';
import { t } from '@/i18n';

/**
 * The activity tab (#547): everything that is not a message and would buzz the
 * phone, from a mention to a live, a game or a missed call. Two sources, one list: the server's entries, and the
 * group mentions this device found in decrypted text, which never leave it.
 */
type State = {
  entries: ActivityEntry[];
  unread: number;
  loading: boolean;
  /** Older server entries left to page in. */
  more: boolean;
};

let server: ActivityItemDTO[] = [];
let serverUnread = 0;
/** Where the next page starts; undefined on a server that pages by id. */
let next: number | undefined;
let local: ActivityEntry[] = [];
let loading = false;
let more = true;
let state: State = { entries: [], unread: 0, loading: false, more: true };
const listeners = new Set<() => void>();

function rebuild() {
  const anonymous = t('activity.anonymous');
  const entries = foldActivity(mergeActivity(server.map((it) => fromServer(it, anonymous)), local));
  // Counted as it is shown: several entries in one row are one thing to read.
  const folded = entries.reduce((n, e) => n + (e.read ? 0 : (e.parts?.length ?? 1) - 1), 0);
  const unread = serverUnread + local.filter((e) => !e.read).length;
  state = { entries, unread: Math.max(0, unread - folded), loading, more };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useActivity(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

/** First page from the server, plus the device's own entries. */
export async function refreshActivity(): Promise<void> {
  loading = true;
  rebuild();
  try {
    const [page, rows] = await Promise.all([
      listActivity().catch(() => null),
      listMentionActivity().catch(() => null),
    ]);
    if (page) {
      server = page.items;
      serverUnread = page.unread;
      next = page.next;
      more = page.items.length >= 30;
    }
    if (rows) local = rows.map(fromLocal);
  } finally {
    loading = false;
    rebuild();
  }
}

export async function loadMoreActivity(): Promise<void> {
  if (loading || !more || server.length === 0) return;
  loading = true;
  rebuild();
  try {
    const page = await listActivity({ next, lastId: server[server.length - 1].id });
    const known = new Set(server.map((it) => it.id));
    server = [...server, ...page.items.filter((it) => !known.has(it.id))];
    serverUnread = page.unread;
    next = page.next;
    more = page.items.length >= 30;
  } catch {
    // Kept as is; scrolling again retries.
  } finally {
    loading = false;
    rebuild();
  }
}

/**
 * Feed the store from a realtime event. Returns true when it was ours, the
 * same contract as handleLiveEvent.
 */
export function handleActivityEvent(type: string | undefined, payload: unknown): boolean {
  if (type !== 'activity.new' && type !== 'activity.changed') return false;
  const item = (payload as { item?: ActivityItemDTO } | null)?.item;
  if (!item?.id) return true;
  const known = server.find((it) => it.id === item.id);
  const gone = item.people === 0;
  // One entry for many people comes again with each of them: it is still one
  // thing unread. A correction to one that is not loaded has nothing to correct
  // here, but may have been the last person to take a reaction back.
  if (known) serverUnread += Number(!gone && !item.read) - Number(!known.read);
  else if (type === 'activity.new' && !item.read) serverUnread += 1;
  else if (type === 'activity.changed') {
    if (gone) void recountUnread();
    return true;
  }
  if (gone) server = server.filter((it) => it.id !== item.id);
  else if (type === 'activity.new') server = [item, ...server.filter((it) => it.id !== item.id)];
  else server = server.map((it) => (it.id === item.id ? item : it));
  serverUnread = Math.max(0, serverUnread);
  rebuild();
  return true;
}

/** Ask the server how many are unread, after reading some that may not be loaded here. */
async function recountUnread(): Promise<void> {
  try {
    const { unread } = await activityUnread();
    if (serverUnread === unread) return;
    serverUnread = unread;
    rebuild();
  } catch {
    // The next refresh brings it.
  }
}

/**
 * A group mention found on this device, for the tab as well as the @. `read`
 * is for one found with its chat open: it is in the list, and nothing to
 * announce. Found again, it only gains what it was missing.
 */
export function recordMentionActivity(row: Omit<MentionActivityRow, 'read'>, read = false): void {
  const snippet = row.snippet.length > 140 ? `${row.snippet.slice(0, 139)}…` : row.snippet;
  const entry = fromLocal({ ...row, snippet, read });
  const known = local.find((e) => e.key === entry.key);
  if (known) {
    const named = !!row.senderName && known.name !== entry.name;
    if (!named && (known.read || !read)) return;
    local = local.map((e) => (e === known ? { ...(named ? entry : e), read: e.read || read } : e));
  } else {
    local = [entry, ...local];
  }
  rebuild();
  addMentionActivity({ ...row, snippet, read }).catch(() => {});
}

export function markEntryRead(entry: ActivityEntry): void {
  if (entry.read) return;
  if (entry.parts) {
    // Folded: each is read where it is kept, the server's in one request.
    const ids = entry.parts.flatMap((p) => (p.server !== undefined ? [p.server] : []));
    if (ids.length > 0) {
      const read = new Set(ids);
      server = server.map((it) => (read.has(it.id) ? { ...it, read: true } : it));
      serverUnread = Math.max(0, serverUnread - ids.length);
      markActivityRead({ ids }).catch(() => {});
    }
    for (const p of entry.parts) if (p.local) markEntryRead(p);
    rebuild();
    return;
  }
  if (entry.server !== undefined) {
    const id = entry.server;
    server = server.map((it) => (it.id === id ? { ...it, read: true } : it));
    serverUnread = Math.max(0, serverUnread - 1);
    markActivityRead({ ids: [id] }).catch(() => {});
  } else if (entry.local) {
    const { chatId, messageId } = entry.local;
    local = local.map((e) => (e.key === entry.key ? { ...e, read: true } : e));
    markMentionActivityRead(chatId, messageId).catch(() => {});
  }
  rebuild();
}

/** A tapped push opens the entry: it is read, wherever it is in the list. */
export function markServerActivityRead(id: number): void {
  const it = server.find((x) => x.id === id);
  if (it) {
    markEntryRead(fromServer(it, ''));
    return;
  }
  markActivityRead({ ids: [id] }).catch(() => {});
}

/**
 * The missed calls were seen somewhere else, in the call list or in their chat:
 * their entries are read too, the ones not loaded here included.
 */
export function markMissedCallsRead(chatId?: string): void {
  markSeenElsewhere('call_missed', (it) => !chatId || it.chat_id === chatId, { chat_id: chatId });
}

/** I am looking at who reacted to my story, or at its comments: that is no longer news. */
export function markStoryActivityRead(kind: 'story_reaction' | 'story_comment', storyId: string): void {
  markSeenElsewhere(kind, (it) => it.story_id === storyId, { story_id: storyId });
}

function markSeenElsewhere(
  kind: ServerActivityKind,
  about: (it: ActivityItemDTO) => boolean,
  where: { chat_id?: string; story_id?: string },
): void {
  if (serverUnread === 0) return;
  const seen = (it: ActivityItemDTO) => !it.read && it.kind === kind && about(it);
  const hits = server.filter(seen).length;
  if (hits > 0) {
    server = server.map((it) => (seen(it) ? { ...it, read: true } : it));
    serverUnread = Math.max(0, serverUnread - hits);
    rebuild();
  }
  markActivityRead({ kind, ...where })
    .then(recountUnread)
    .catch(() => {});
}

export function markAllActivityRead(): void {
  if (state.unread === 0) return;
  server = server.map((it) => ({ ...it, read: true }));
  serverUnread = 0;
  local = local.map((e) => ({ ...e, read: true }));
  markActivityRead({ all: true }).catch(() => {});
  markMentionActivityRead().catch(() => {});
  rebuild();
}

/** Drop everything on logout. */
export function resetActivity(): void {
  server = [];
  serverUnread = 0;
  local = [];
  next = undefined;
  more = true;
  rebuild();
  wipeMentionActivity().catch(() => {});
}
