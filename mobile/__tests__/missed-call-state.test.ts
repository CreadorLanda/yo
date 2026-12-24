import { expect, test } from 'bun:test';

import { acknowledge, acknowledgedKey, missedIncomingIds, unreadMissedCallCount } from '@/data/missed-call-state';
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

test('the key is one a phone can store: SecureStore refuses a colon', () => {
  // expo-secure-store's own rule. Refused, the calls already seen were forgotten
  // each time the app closed, and the badge came back.
  expect(acknowledgedKey('3f0c9a52-7a51-4c0e-9a0a-0d3f5a1b2c3d')).toMatch(/^[\w.-]+$/);
});

test('seeing one conversation clears its missed calls and no other', () => {
  const here = row('here', 'missed');
  const there = { ...row('there', 'missed'), chat_id: 'other' };
  const calls = [here, there];
  const seen = acknowledge(calls, new Set(), missedIncomingIds(calls, 'chat'));
  expect([...seen]).toEqual(['here']);
  expect(unreadMissedCallCount(calls, seen)).toBe(1);
  expect(unreadMissedCallCount(calls, seen, 'chat')).toBe(0);
  expect(unreadMissedCallCount(calls, seen, 'other')).toBe(1);
});

test('what was seen stays seen as new calls push old ones out of the history', () => {
  const old = Array.from({ length: 50 }, (_, i) => row(`old${i}`, 'missed'));
  const all = acknowledge(old, new Set(), missedIncomingIds(old));
  expect(all.size).toBe(50);
  // A new call takes the first place and the oldest leaves.
  const next = [{ ...row('new', 'missed'), chat_id: 'other' }, ...old.slice(0, 49)];
  expect(unreadMissedCallCount(next, all)).toBe(1);
  const seen = acknowledge(next, all, missedIncomingIds(next, 'other'));
  expect(unreadMissedCallCount(next, seen)).toBe(0);
  expect(seen.size).toBe(50);
});
