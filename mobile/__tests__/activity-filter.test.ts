import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { ActivityItemDTO, ActivityPageDTO, ServerActivityKind } from '@/data/api/activity';
import type { MentionActivityRow } from '@/data/db/activity';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

/** Narrowing the notifications: unread, mentions, stories, connected apps. */
type Only = { kinds?: string[]; unread?: boolean };
let answer: (after: { lastId: number } | undefined, only: Only) => Promise<ActivityPageDTO> | ActivityPageDTO;
let asked: Only[] = [];
let mentions: MentionActivityRow[] = [];

mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/api/activity', () => ({
  listActivity: async (after: { lastId: number } | undefined, only: Only = {}) => {
    asked.push(only);
    return answer(after, only);
  },
  markActivityRead: async () => {},
  activityUnread: async () => ({ unread: 0 }),
}));
mock.module('@/data/db/activity', () => ({
  addMentionActivity: async () => {},
  listMentionActivity: async () => mentions,
  markMentionActivityRead: async () => {},
  wipeMentionActivity: async () => {},
}));
mock.module('@/i18n', () => ({ t: (k: string) => k }));

const { ACTIVITY_FILTERS, filterQuery, inFilter } = await import('@/data/activity-filter');
const store = await import('@/data/activity-store');

const item = (id: number, kind: ServerActivityKind, over: Partial<ActivityItemDTO> = {}): ActivityItemDTO => ({
  id, kind, created_at: new Date(Date.UTC(2026, 11, 25, 10, 0, id)).toISOString(), read: false,
  actor: { id: `u${id}`, name: `P${id}`, username: `p${id}`, avatar_url: '' }, preview: '', ...over,
});
/** A server with these entries, newest first. */
const serve = (all: ActivityItemDTO[], size = 30) => {
  answer = (after, only) => {
    const left = all
      .filter((it) => (!only.kinds || only.kinds.includes(it.kind)) && (!only.unread || !it.read))
      .filter((it) => !after || it.id < after.lastId);
    return { items: left.slice(0, size), unread: all.filter((it) => !it.read).length };
  };
};
const now = () => store.useActivity();
const ids = () => now().entries.map((e) => e.server ?? e.key);

beforeEach(() => {
  store.resetActivity();
  asked = [];
  mentions = [];
});

describe('what goes where', () => {
  test('every filter has words, and all but two know their kinds', () => {
    for (const f of ACTIVITY_FILTERS) {
      for (const words of [pt, en]) expect((words.activity as Record<string, string>)[`filter_${f}`]).toBeTruthy();
      if (f !== 'all' && f !== 'unread') expect(filterQuery(f).kinds?.length).toBeGreaterThan(0);
    }
    expect(filterQuery('all')).toEqual({});
    expect(filterQuery('unread')).toEqual({ unread: true });
  });

  test('a mention in a story is under both, and one in a group is never asked of the server', () => {
    const at = (kind: string) => ACTIVITY_FILTERS.filter((f) => inFilter(f, { kind, read: true }));
    expect(at('story_mention')).toEqual(['all', 'mentions', 'stories']);
    expect(at('group_mention')).toEqual(['all', 'mentions', 'chats']);
    expect(at('app_event')).toEqual(['all', 'apps']);
    // From a newer server: it can still be found.
    expect(at('teleported')).toEqual(['all']);
    expect(filterQuery('mentions').kinds as string[]).not.toContain('group_mention');
  });
});

describe('the list', () => {
  test('shows what is here at once, and then what the server has further back', async () => {
    serve([item(9, 'call_missed'), item(8, 'app_event'), item(2, 'app_event', { read: true })]);
    await store.refreshActivity();
    let release = () => {};
    const answered = answer;
    answer = (after, only) => new Promise((r) => (release = () => r(answered(after, only))));
    const wait = store.setActivityFilter('apps');
    expect(now()).toMatchObject({ filter: 'apps', loading: true, unread: 2 });
    expect(ids()).toEqual([8, 2]);
    release();
    await wait;
    expect(now().loading).toBe(false);
    expect(asked.at(-1)?.kinds).toEqual(expect.arrayContaining(['app_event', 'app_expired', 'creation_approved', 'creation_test_invite']));
    await store.setActivityFilter('all');
    expect(ids()).toEqual([9, 8, 2]);
  });

  test('pages on by itself, narrowed, without touching the whole list', async () => {
    const calls = Array.from({ length: 40 }, (_, i) => item(80 - i * 2, 'call_missed', { chat_id: `c${i}` }));
    const others = Array.from({ length: 40 }, (_, i) => item(79 - i * 2, 'new_login'));
    serve([...calls, ...others].sort((a, b) => b.id - a.id));
    await store.refreshActivity();
    expect(ids()).toHaveLength(30);
    await store.setActivityFilter('calls');
    expect(ids()).toHaveLength(30);
    await store.loadMoreActivity();
    expect(ids()).toEqual(calls.map((c) => c.id));
    expect(now().more).toBe(false);
    await store.setActivityFilter('all');
    expect(ids()).toHaveLength(30);
  });

  test('what is opened stays in the unread list until it is asked for again', async () => {
    const list = [item(3, 'new_login'), item(2, 'story_mention', { story_id: 's' }), item(1, 'new_login', { read: true })];
    serve(list);
    await store.refreshActivity();
    await store.setActivityFilter('unread');
    expect(ids()).toEqual([3, 2]);
    store.markEntryRead(now().entries[0]);
    expect(ids()).toEqual([3, 2]);
    expect(now().unread).toBe(1);
    expect(now().entries[0].read).toBe(true);
    list[0] = { ...list[0], read: true };
    await store.refreshActivity();
    expect(ids()).toEqual([2]);
    store.markAllActivityRead();
    expect(ids()).toEqual([]);
    expect(now().unread).toBe(0);
  });

  test('news that does not belong stays out, and is still counted', async () => {
    serve([item(1, 'story_reaction', { story_id: 's' })]);
    await store.refreshActivity();
    await store.setActivityFilter('stories');
    store.handleActivityEvent('activity.new', { item: item(5, 'call_missed') });
    expect(ids()).toEqual([1]);
    expect(now().unread).toBe(2);
    store.handleActivityEvent('activity.new', { item: item(6, 'story_comment', { story_id: 's' }) });
    expect(ids()).toEqual([6, 1]);
    await store.setActivityFilter('all');
    expect(ids()).toEqual([6, 5, 1]);
  });

  test('posts and reels have a filter, and a comment seen on the post is read', async () => {
    serve([item(3, 'post_comment', { post_id: 'p' }), item(2, 'post_comment', { post_id: 'q' }), item(1, 'story_comment', { story_id: 's' })]);
    await store.refreshActivity();
    await store.setActivityFilter('posts');
    expect(ids()).toEqual([3, 2]);
    store.markPostActivityRead('post_comment', 'p');
    expect(now().entries.map((e) => e.read)).toEqual([true, false]);
    expect(now().unread).toBe(2);
  });

  test('mentions in groups, which only this device knows, are found too', async () => {
    mentions = [{ chatId: 'g', messageId: 7, senderName: 'Rui', chatTitle: 'Praia', snippet: '@eu', createdAt: '2026-12-25T11:00:00Z', read: false }];
    serve([item(2, 'call_missed'), item(1, 'story_mention', { story_id: 's' })]);
    await store.refreshActivity();
    await store.setActivityFilter('mentions');
    expect(ids()).toEqual(['lg:7', 1]);
    await store.setActivityFilter('calls');
    expect(ids()).toEqual([2]);
  });

  test('a slow answer to an earlier filter is not shown under another', async () => {
    serve([item(3, 'call_missed'), item(2, 'app_event')]);
    await store.refreshActivity();
    const real = answer;
    let late = () => {};
    answer = (after, only) =>
      only.kinds?.includes('call_missed') ? new Promise((r) => (late = () => r(real(after, only)))) : real(after, only);
    const slow = store.setActivityFilter('calls');
    await store.setActivityFilter('apps');
    late();
    await slow;
    expect(ids()).toEqual([2]);
    expect(now()).toMatchObject({ filter: 'apps', loading: false });
  });
});
