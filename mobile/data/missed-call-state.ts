import type { CallLogEntry } from './api/calls';

/** Unanswered incoming calls stay unread until they are seen: in the call list, or in their chat. */
export function missedIncomingIds(calls: CallLogEntry[], chatId?: string): string[] {
  return calls
    .filter((call) => !call.mine && call.outcome === 'missed' && (!chatId || call.chat_id === chatId))
    .map((call) => call.id);
}

export function unreadMissedCallCount(calls: CallLogEntry[], acknowledged: Set<string>, chatId?: string): number {
  return missedIncomingIds(calls, chatId).filter((id) => !acknowledged.has(id)).length;
}

/**
 * What stays acknowledged after `seen`. Only calls still in the history are
 * kept: one that left it can no longer be counted, and it keeps the stored list
 * no longer than the history itself.
 */
export function acknowledge(calls: CallLogEntry[], acknowledged: Set<string>, seen: string[]): Set<string> {
  const now = new Set([...acknowledged, ...seen]);
  return new Set(missedIncomingIds(calls).filter((id) => now.has(id)));
}

/**
 * Where a person's acknowledged calls are kept. SecureStore refuses a key with
 * anything but letters, digits, ".", "-" and "_": with a ":" in it every write
 * failed on phones, and the badge came back each time the app opened.
 */
export function acknowledgedKey(userId: string): string {
  return `calls.acknowledged-missed.v1.${userId}`;
}
