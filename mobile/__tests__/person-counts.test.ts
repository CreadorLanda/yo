import { describe, expect, test } from 'bun:test';

import type { CallLogEntry } from '@/data/api/calls';
import { missedCallsByCaller, personCounts, unseenStoriesByAuthor } from '@/data/person-counts';

const call = (id: string, caller: string, over: Partial<CallLogEntry> = {}): CallLogEntry => ({
  id,
  chat_id: `chat-${caller}`,
  caller_id: caller,
  caller_name: caller,
  mode: 'voice',
  started_at: '2026-12-19T10:00:00Z',
  running: false,
  outcome: 'missed',
  mine: false,
  duration_sec: 0,
  participants: 2,
  ...over,
});

describe('counts per person (#503)', () => {
  test('stories: only unwatched ones from somebody else', () => {
    const m = unseenStoriesByAuthor([
      { authorId: 'ana', isViewed: false },
      { authorId: 'ana', isViewed: false },
      { authorId: 'ana', isViewed: true },
      { authorId: 'me', isViewed: false, isOwn: true },
      { isViewed: false },
    ]);
    expect(m.get('ana')).toBe(2);
    expect(m.has('me')).toBe(false);
  });

  test('missed calls: by caller, minus the acknowledged and group ones', () => {
    const calls = [
      call('1', 'ana'),
      call('2', 'ana'),
      call('3', 'ana', { outcome: 'answered' }),
      call('4', 'ana', { mine: true }),
      call('5', 'bo'),
      call('6', 'bo', { chat_id: 'group-1' }),
    ];
    const m = missedCallsByCaller(calls, new Set(['2']), new Set(['group-1']));
    expect(m.get('ana')).toBe(1);
    expect(m.get('bo')).toBe(1);
  });

  test('one total per person, each part counted once', () => {
    const stories = new Map([['ana', 2]]);
    const calls = new Map([['ana', 1]]);
    expect(personCounts({ messages: 3, peerUserId: 'ana', stories, calls })).toEqual({
      messages: 3,
      stories: 2,
      calls: 1,
      total: 6,
    });
  });

  test('clearing one part leaves the others', () => {
    const calls = new Map([['ana', 1]]);
    const before = personCounts({ messages: 3, peerUserId: 'ana', stories: new Map([['ana', 2]]), calls });
    const afterStories = personCounts({ messages: 3, peerUserId: 'ana', stories: new Map(), calls });
    expect(before.total - afterStories.total).toBe(2);
    expect(afterStories.messages).toBe(3);
    expect(afterStories.calls).toBe(1);
  });

  test('groups, saved messages and chats with no peer only count messages', () => {
    const stories = new Map([['ana', 2]]);
    const calls = new Map([['ana', 1]]);
    for (const extra of [{ isGroup: true }, { isSelf: true }, {}]) {
      const n = personCounts({ messages: 4, peerUserId: extra === undefined ? 'ana' : undefined, stories, calls, ...extra });
      expect(n.total).toBe(4);
    }
    expect(personCounts({ messages: 4, peerUserId: 'ana', isGroup: true, stories, calls }).total).toBe(4);
  });
});
