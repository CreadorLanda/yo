import type { CallLogEntry } from './api/calls';

/** Unanswered incoming calls stay unread until the call list is opened. */
export function missedIncomingIds(calls: CallLogEntry[]): string[] {
  return calls.filter((call) => !call.mine && call.outcome === 'missed').map((call) => call.id);
}

export function unreadMissedCallCount(calls: CallLogEntry[], acknowledged: Set<string>): number {
  return missedIncomingIds(calls).filter((id) => !acknowledged.has(id)).length;
}
