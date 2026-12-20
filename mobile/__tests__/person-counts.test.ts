import { expect, test } from 'bun:test';

import type { CallLogEntry } from '@/data/api/calls';
import { countParts, missedCallsByCaller, personCountsByChat, unseenStoriesByAuthor } from '@/data/person-counts';

const call = (id: string, caller: string, outcome: CallLogEntry['outcome'] = 'missed', mine = false) =>
  ({ id, caller_id: caller, outcome, mine }) as CallLogEntry;

test('unseen stories are counted per author, never your own or viewed ones', () => {
  expect(
    unseenStoriesByAuthor([
      { authorId: 'a', isViewed: false },
      { authorId: 'a', isViewed: false },
      { authorId: 'a', isViewed: true },
      { authorId: 'b', isViewed: false, isOwn: true },
      { isViewed: false },
    ]),
  ).toEqual({ a: 2 });
});

test('missed calls are counted per caller until acknowledged', () => {
  const calls = [call('1', 'a'), call('2', 'a'), call('3', 'b'), call('4', 'a', 'answered'), call('5', 'me', 'missed', true)];
  expect(missedCallsByCaller(calls, new Set(['2']))).toEqual({ a: 1, b: 1 });
});

test('a person has one combined count, on their direct chat only', () => {
  const chats = [
    { id: 'dm-a', peerUserId: 'a', unreadCount: 2, isGroup: false, isSelf: false },
    { id: 'grp', unreadCount: 5, isGroup: true, isSelf: false },
    { id: 'self', peerUserId: 'me', unreadCount: 1, isGroup: false, isSelf: true },
    // a second row for the same person must not repeat their stories and calls
    { id: 'dm-a-archived', peerUserId: 'a', unreadCount: 1, isGroup: false, isSelf: false },
  ];
  const got = personCountsByChat(chats, { a: 1, me: 9 }, { a: 3 });
  expect(got['dm-a']).toEqual({ messages: 2, stories: 1, calls: 3, total: 6 });
  expect(got.grp).toEqual({ messages: 5, stories: 0, calls: 0, total: 5 });
  expect(got.self).toEqual({ messages: 1, stories: 0, calls: 0, total: 1 });
  expect(got['dm-a-archived']).toEqual({ messages: 1, stories: 0, calls: 0, total: 1 });
});

test('opening one part clears only that part', () => {
  const before = personCountsByChat([{ id: 'c', peerUserId: 'a', unreadCount: 2, isGroup: false, isSelf: false }], { a: 1 }, { a: 1 });
  const afterOpeningChat = personCountsByChat([{ id: 'c', peerUserId: 'a', unreadCount: 0, isGroup: false, isSelf: false }], { a: 1 }, { a: 1 });
  expect(before.c.total).toBe(4);
  expect(afterOpeningChat.c).toEqual({ messages: 0, stories: 1, calls: 1, total: 2 });
});

test('the breakdown lists only what is waiting, singular and plural', () => {
  expect(countParts({ messages: 1, stories: 0, calls: 2, total: 3 })).toEqual([
    { key: 'chats.count_message_one', n: 1 },
    { key: 'chats.count_call_other', n: 2 },
  ]);
  expect(countParts({ messages: 0, stories: 0, calls: 0, total: 0 })).toEqual([]);
});
