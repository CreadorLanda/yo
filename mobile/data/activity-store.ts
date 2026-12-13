import { useSyncExternalStore } from 'react';

import { fromLocal, fromServer, mergeActivity, type ActivityEntry } from './activity-entries';
import { listActivity, markActivityRead, type ActivityItemDTO } from './api/activity';
import {
  addMentionActivity,
  listMentionActivity,
  markMentionActivityRead,
  wipeMentionActivity,
} from './db/activity';
import { t } from '@/i18n';

/**
 * The activity tab (#547): replies to your comments, mentions, and the
 * channels you follow. Two sources, one list: the server's entries, and the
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
let local: ActivityEntry[] = [];
let loading = false;
let more = true;
let state: State = { entries: [], unread: 0, loading: false, more: true };
const listeners = new Set<() => void>();

function rebuild() {
  const anonymous = t('activity.anonymous');
  const entries = mergeActivity(server.map((it) => fromServer(it, anonymous)), local);
  state = { entries, unread: serverUnread + local.filter((e) => !e.read).length, loading, more };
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
      listActivity(0).catch(() => null),
      listMentionActivity().catch(() => null),
    ]);
    if (page) {
      server = page.items;
      serverUnread = page.unread;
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
    const page = await listActivity(server[server.length - 1].id);
    const known = new Set(server.map((it) => it.id));
    server = [...server, ...page.items.filter((it) => !known.has(it.id))];
    serverUnread = page.unread;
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
  if (type !== 'activity.new') return false;
  const item = (payload as { item?: ActivityItemDTO } | null)?.item;
  if (!item?.id || server.some((it) => it.id === item.id)) return true;
  server = [item, ...server];
  if (!item.read) serverUnread += 1;
  rebuild();
  return true;
}

/** A group mention found on this device, for the tab as well as the @. */
export function recordMentionActivity(row: {
  chatId: string;
  messageId: number;
  senderName: string;
  chatTitle: string;
  snippet: string;
  createdAt: string;
}): void {
  const snippet = row.snippet.length > 140 ? `${row.snippet.slice(0, 139)}…` : row.snippet;
  const entry = fromLocal({ ...row, snippet, read: false });
  if (!local.some((e) => e.key === entry.key)) {
    local = [entry, ...local];
    rebuild();
  }
  addMentionActivity({ ...row, snippet }).catch(() => {});
}

export function markEntryRead(entry: ActivityEntry): void {
  if (entry.read) return;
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
  more = true;
  rebuild();
  wipeMentionActivity().catch(() => {});
}
