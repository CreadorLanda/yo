import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { callHistory, type CallLogEntry } from './api/calls';
import { missedIncomingIds, unreadMissedCallCount } from './missed-call-state';
import { missedCallsByCaller } from './person-counts';

const KEY = 'calls.acknowledged-missed.v1';
// The history endpoint returns 50 rows; keeping its complete visible window
// fits under SecureStore's per-value size limit for UUID call IDs.
const MAX_ACKNOWLEDGED = 50;

let userId: string | null = null;
let acknowledged = new Set<string>();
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

async function loadAcknowledged(nextUserId: string): Promise<void> {
  if (userId === nextUserId && loading) return loading;
  if (userId !== nextUserId) {
    userId = nextUserId;
    acknowledged = new Set();
    unread = 0;
    unreadByCaller = {};
    emit();
  }
  if (loading) await loading;
  loading = (async () => {
    try {
      const raw = await SecureStore.getItemAsync(`${KEY}:${nextUserId}`);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (userId === nextUserId && Array.isArray(parsed)) {
        acknowledged = new Set(parsed.filter((id): id is string => typeof id === 'string'));
      }
    } catch {
      // A broken local marker should not prevent the server's missed calls
      // from appearing in the list or its unread indicator.
    }
  })().finally(() => {
    loading = null;
  });
  await loading;
}

function applyHistory(nextUserId: string, calls: CallLogEntry[]) {
  if (userId !== nextUserId) return;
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

/** Opening the call log acknowledges the missed calls it actually fetched. */
export async function acknowledgeMissedCalls(
  nextUserId: string,
  calls: CallLogEntry[],
): Promise<void> {
  await loadAcknowledged(nextUserId);
  if (userId !== nextUserId) return;
  const ids = missedIncomingIds(calls);
  acknowledged = new Set([...acknowledged, ...ids].slice(-MAX_ACKNOWLEDGED));
  try {
    await SecureStore.setItemAsync(`${KEY}:${nextUserId}`, JSON.stringify([...acknowledged]));
  } catch {
    // The row remains marked missed in history; only the local badge may return.
  }
  applyHistory(nextUserId, calls);
}

export function useUnreadMissedCalls(): number {
  return useSyncExternalStore(subscribe, () => unread, () => unread);
}

/** Missed calls not yet seen, by who called: the calls part of a person's count (#503). */
export function useUnreadMissedByCaller(): Record<string, number> {
  return useSyncExternalStore(subscribe, () => unreadByCaller, () => unreadByCaller);
}
