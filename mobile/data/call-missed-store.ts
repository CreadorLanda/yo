import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { callHistory, type CallLogEntry } from './api/calls';
import { acknowledge, acknowledgedKey, missedIncomingIds, unreadMissedCallCount } from './missed-call-state';
import { missedCallsByCaller } from './person-counts';

let userId: string | null = null;
let acknowledged = new Set<string>();
/** The history as last fetched: at most 50 calls, which bounds what is stored. */
let history: CallLogEntry[] = [];
let unread = 0;
// Missed calls not yet seen, by who called (#503).
let unreadByCaller: Record<string, number> = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Read what was acknowledged, once per account. From then on memory is ahead of
 * the disk: reading it again during a write brought the old badge back.
 */
function loadAcknowledged(nextUserId: string): Promise<void> {
  if (userId !== nextUserId) {
    userId = nextUserId;
    acknowledged = new Set();
    history = [];
    unread = 0;
    unreadByCaller = {};
    loading = null;
    emit();
  }
  loading ??= (async () => {
    try {
      const raw = await SecureStore.getItemAsync(acknowledgedKey(nextUserId));
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (userId === nextUserId && Array.isArray(parsed)) {
        acknowledged = new Set([...parsed.filter((id): id is string => typeof id === 'string'), ...acknowledged]);
      }
    } catch (err) {
      // A broken local marker should not prevent the server's missed calls
      // from appearing in the list or its unread indicator. Tried again later.
      console.warn('[calls] seen missed calls not read', err);
      if (userId === nextUserId) loading = null;
    }
  })();
  return loading;
}

function applyHistory(nextUserId: string, calls: CallLogEntry[]) {
  if (userId !== nextUserId) return;
  history = calls;
  unread = unreadMissedCallCount(calls, acknowledged);
  unreadByCaller = missedCallsByCaller(calls, acknowledged);
  emit();
}

/** Refresh the indicator from the server's call outcomes. */
export async function refreshMissedCalls(nextUserId: string): Promise<void> {
  await loadAcknowledged(nextUserId);
  try {
    const calls = await callHistory();
    applyHistory(nextUserId, calls ?? []);
  } catch {
    // Retain the last known indicator while offline.
  }
}

async function markSeen(nextUserId: string, calls: CallLogEntry[], seen: string[]): Promise<void> {
  await loadAcknowledged(nextUserId);
  if (userId !== nextUserId) return;
  acknowledged = acknowledge(calls, acknowledged, seen);
  // The badge goes at once; the disk can take its time.
  applyHistory(nextUserId, calls);
  try {
    await SecureStore.setItemAsync(acknowledgedKey(nextUserId), JSON.stringify([...acknowledged]));
  } catch (err) {
    // The row remains marked missed in history; only the local badge may return.
    console.warn('[calls] seen missed calls not kept', err);
  }
}

/** Opening the call log acknowledges the missed calls it actually fetched. */
export function acknowledgeMissedCalls(nextUserId: string, calls: CallLogEntry[]): Promise<void> {
  return markSeen(nextUserId, calls, missedIncomingIds(calls));
}

/** The missed calls already counted: all of them, or those of one conversation. */
export function acknowledgeKnownMissedCalls(nextUserId: string, chatId?: string): Promise<void> {
  if (userId !== nextUserId || unreadMissedCallCount(history, acknowledged, chatId) === 0) return Promise.resolve();
  return markSeen(nextUserId, history, missedIncomingIds(history, chatId));
}

export function useUnreadMissedCalls(): number {
  return useSyncExternalStore(subscribe, () => unread, () => unread);
}

/** Missed calls of one conversation not yet seen. */
export function useUnreadMissedInChat(chatId: string | undefined): number {
  const count = () => (chatId ? unreadMissedCallCount(history, acknowledged, chatId) : 0);
  return useSyncExternalStore(subscribe, count, count);
}

/** Missed calls not yet seen, by who called: the calls part of a person's count (#503). */
export function useUnreadMissedByCaller(): Record<string, number> {
  return useSyncExternalStore(subscribe, () => unreadByCaller, () => unreadByCaller);
}
