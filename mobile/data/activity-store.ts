import { useSyncExternalStore } from 'react';

import { foldActivity, fromLocal, fromServer, mergeActivity, type ActivityEntry } from './activity-entries';
import { filterQuery, inFilter, type AnyFilter } from './activity-filter';
import {
  activityUnread,
  listActivity,
  markActivityRead,
  type ActivityItemDTO,
  type ActivityPageDTO,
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
  /** What the filter lets through. */
  entries: ActivityEntry[];
  filter: AnyFilter;
  /** Of everything, whatever the filter. */
  unread: number;
  loading: boolean;
  /** Older server entries left to page in. */
  more: boolean;
};

/** Pages of the server's list. `next` stays undefined on a server that pages by id. */
type Pages = { items: ActivityItemDTO[]; next?: number; more: boolean };
const NONE: Pages = { items: [], more: true };

let server: Pages = NONE;
let serverUnread = 0;
let filter: AnyFilter = 'all';
/** The filter's own pages; null when it lets everything through. */
let narrowed: Pages | null = null;
/** Read from the unread list: they stay in it until it is asked for again, not to jump away under the finger. */
const opened = new Set<string>();
let local: ActivityEntry[] = [];
/** Requests on their way: the filter can change under one. */
let busy = 0;
let state: State = { entries: [], filter, unread: 0, loading: false, more: true };
const listeners = new Set<() => void>();

const shows = (e: ActivityEntry) =>
  inFilter(filter, { kind: e.target.kind, read: e.read }) || (filter === 'unread' && opened.has(e.key));

function rebuild() {
  const anonymous = t('activity.anonymous');
  const list = (pages: Pages) => mergeActivity(pages.items.map((it) => fromServer(it, anonymous)), local);
  const everything = foldActivity(list(server));
  const entries = narrowed ? foldActivity(list(narrowed).filter(shows)) : everything;
  // Counted as it is shown: several entries in one row are one thing to read.
  const folded = everything.reduce((n, e) => n + (e.read ? 0 : (e.parts?.length ?? 1) - 1), 0);
  const unread = serverUnread + local.filter((e) => !e.read).length;
  state = { entries, filter, unread: Math.max(0, unread - folded), loading: busy > 0, more: (narrowed ?? server).more };
  listeners.forEach((l) => l());
}

/** The same change wherever the entries are kept. */
function edit(change: (items: ActivityItemDTO[]) => ActivityItemDTO[]) {
  server = { ...server, items: change(server.items) };
  if (narrowed) narrowed = { ...narrowed, items: change(narrowed.items) };
}

const loaded = (id: number) =>
  server.items.find((it) => it.id === id) ?? narrowed?.items.find((it) => it.id === id);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The one in use now. */
export const activityFilter = (): AnyFilter => filter;

export function useActivity(): State {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

const PAGE = 30;
const pagesOf = (page: ActivityPageDTO): Pages => ({
  items: page.items, next: page.next, more: page.items.length >= PAGE,
});

/** A page of what a filter lets through, when any of it is on the server. */
async function ask(of: AnyFilter, after?: { next?: number; lastId: number }): Promise<ActivityPageDTO> {
  const only = filterQuery(of);
  if (only.kinds?.length === 0) return { items: [], unread: serverUnread };
  return listActivity(after, only);
}

/** First page from the server, plus the device's own entries. */
export async function refreshActivity(): Promise<void> {
  busy++;
  rebuild();
  const asked = filter;
  try {
    const [page, some, rows] = await Promise.all([
      listActivity().catch(() => null),
      asked === 'all' ? null : ask(asked).catch(() => null),
      listMentionActivity().catch(() => null),
    ]);
    if (page) {
      server = pagesOf(page);
      serverUnread = page.unread;
    }
    if (some && filter === asked) {
      narrowed = pagesOf(some);
      opened.clear();
    }
    if (rows) local = rows.map(fromLocal);
  } finally {
    busy--;
    rebuild();
  }
}

/** Narrow the list. What is here already shows at once, and the server's own list follows. */
export async function setActivityFilter(to: AnyFilter): Promise<void> {
  if (to === filter) return;
  filter = to;
  opened.clear();
  narrowed = to === 'all' ? null : { items: server.items.filter((it) => inFilter(to, it)), more: true };
  if (to === 'all') {
    rebuild();
    return;
  }
  busy++;
  rebuild();
  try {
    const page = await ask(to);
    if (filter === to) {
      narrowed = pagesOf(page);
      serverUnread = page.unread;
    }
  } catch {
    // What was here stays; pulling down asks again.
  } finally {
    busy--;
    rebuild();
  }
}

export async function loadMoreActivity(): Promise<void> {
  const from = narrowed ?? server;
  if (busy > 0 || !from.more || from.items.length === 0) return;
  busy++;
  rebuild();
  const asked = filter;
  try {
    const last = { next: from.next, lastId: from.items[from.items.length - 1].id };
    const page = await ask(asked, last);
    if (filter !== asked) return;
    const now = narrowed ?? server;
    const known = new Set(now.items.map((it) => it.id));
    const longer = { ...pagesOf(page), items: [...now.items, ...page.items.filter((it) => !known.has(it.id))] };
    if (narrowed) narrowed = longer;
    else server = longer;
    serverUnread = page.unread;
  } catch {
    // Kept as is; scrolling again retries.
  } finally {
    busy--;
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
  const known = loaded(item.id);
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
  if (gone) edit((items) => items.filter((it) => it.id !== item.id));
  else if (type === 'activity.new') edit((items) => [item, ...items.filter((it) => it.id !== item.id)]);
  else edit((items) => items.map((it) => (it.id === item.id ? item : it)));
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
  if (filter === 'unread') for (const e of entry.parts ?? [entry]) opened.add(e.key);
  if (entry.parts) {
    // Folded: each is read where it is kept, the server's in one request.
    const ids = entry.parts.flatMap((p) => (p.server !== undefined ? [p.server] : []));
    if (ids.length > 0) {
      const read = new Set(ids);
      edit((items) => items.map((it) => (read.has(it.id) ? { ...it, read: true } : it)));
      serverUnread = Math.max(0, serverUnread - ids.length);
      markActivityRead({ ids }).catch(() => {});
    }
    for (const p of entry.parts) if (p.local) markEntryRead(p);
    rebuild();
    return;
  }
  if (entry.server !== undefined) {
    const id = entry.server;
    edit((items) => items.map((it) => (it.id === id ? { ...it, read: true } : it)));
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
  const it = loaded(id);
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

/** The same on my post or reel. */
export function markPostActivityRead(kind: 'post_reaction' | 'post_comment', postId: string): void {
  markSeenElsewhere(kind, (it) => it.post_id === postId, { post_id: postId });
}

function markSeenElsewhere(
  kind: ServerActivityKind,
  about: (it: ActivityItemDTO) => boolean,
  where: { chat_id?: string; story_id?: string; post_id?: string },
): void {
  if (serverUnread === 0) return;
  const seen = (it: ActivityItemDTO) => !it.read && it.kind === kind && about(it);
  const hits = new Set([...server.items, ...(narrowed?.items ?? [])].filter(seen).map((it) => it.id));
  if (hits.size > 0) {
    edit((items) => items.map((it) => (seen(it) ? { ...it, read: true } : it)));
    serverUnread = Math.max(0, serverUnread - hits.size);
    rebuild();
  }
  markActivityRead({ kind, ...where })
    .then(recountUnread)
    .catch(() => {});
}

export function markAllActivityRead(): void {
  if (state.unread === 0) return;
  edit((items) => items.map((it) => ({ ...it, read: true })));
  opened.clear();
  serverUnread = 0;
  local = local.map((e) => ({ ...e, read: true }));
  markActivityRead({ all: true }).catch(() => {});
  markMentionActivityRead().catch(() => {});
  rebuild();
}

/** Drop everything on logout. */
export function resetActivity(): void {
  server = NONE;
  serverUnread = 0;
  filter = 'all';
  narrowed = null;
  opened.clear();
  local = [];
  rebuild();
  wipeMentionActivity().catch(() => {});
}
