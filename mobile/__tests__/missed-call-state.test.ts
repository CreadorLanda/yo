import { expect, test } from 'bun:test';

import { missedIncomingIds, unreadMissedCallCount } from '@/data/missed-call-state';
import type { CallLogEntry } from '@/data/api/calls';

const row = (id: string, outcome: CallLogEntry['outcome'], mine = false): CallLogEntry => ({
  id,
  chat_id: 'chat',
  caller_id: 'caller',
  caller_name: 'Caller',
  mode: 'voice',
  started_at: '2026-12-01T10:00:00Z',
  running: outcome === 'ringing',
  outcome,
  mine,
  duration_sec: 0,
  participants: 2,
});

test('only unanswered incoming calls create a missed-call indicator', () => {
  const calls = [
    row('missed', 'missed'),
    row('answered', 'answered'),
    row('declined', 'declined'),
    row('ringing', 'ringing'),
    row('outgoing', 'missed', true),
  ];
  expect(missedIncomingIds(calls)).toEqual(['missed']);
  expect(unreadMissedCallCount(calls, new Set())).toBe(1);
  expect(unreadMissedCallCount(calls, new Set(['missed']))).toBe(0);
});
