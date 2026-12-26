import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { ActivityItemDTO } from '@/data/api/activity';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

/** "Ana and 30 others reacted to your story", and never thirty-one rows. */
let pages: { items: ActivityItemDTO[]; unread: number; next?: number }[] = [];
let asked: unknown[] = [];
let read: unknown[] = [];
let unreadNow = 0;

mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/api/activity', () => ({
  listActivity: async (after?: unknown) => {
    asked.push(after);
    return pages.shift() ?? { items: [], unread: 0 };
  },
  markActivityRead: async (body: unknown) => void read.push(body),
  activityUnread: async () => ({ unread: unreadNow }),
}));
mock.module('@/data/db/activity', () => ({
  addMentionActivity: async () => {},
  listMentionActivity: async () => [],
  markMentionActivityRead: async () => {},
  wipeMentionActivity: async () => {},
}));
const say = (words: typeof pt) => (key: string, o: Record<string, unknown> = {}) =>
  (words.activity as Record<string, string>)[key.replace('activity.', '')].replace(/{{(\w+)}}/g, (_, k) => String(o[k] ?? ''));
mock.module('@/i18n', () => ({ t: say(pt) }));

const { activityTitle, foldActivity, fromServer } = await import('@/data/activity-entries');
const { activityIcon, activityLabelKey, activityRoute } = await import('@/data/activity-route');
const store = await import('@/data/activity-store');

const who = (id: string) => ({ id, name: id, username: id, avatar_url: '' });
const item = (id: number, over: Partial<ActivityItemDTO>): ActivityItemDTO => ({
  id, kind: 'story_reaction', created_at: new Date(Date.UTC(2026, 11, 24, 10, 0, id)).toISOString(), read: false,
  actor: who('Ana'), story_id: 's1', preview: '', ...over,
});
const reacted = (people: number, over: Partial<ActivityItemDTO> = {}) =>
  item(1, { people, actors: [who('Ana'), who('Bia'), who('Rui')].slice(0, people), emojis: [{ emoji: '🔥', count: people }], ...over });
const now = () => store.useActivity();

beforeEach(() => {
  store.resetActivity();
  pages = [];
  asked = [];
  read = [];
  unreadNow = 0;
});

describe('how a shared entry reads', () => {
  const title = (dto: ActivityItemDTO, words = pt) => activityTitle(fromServer(dto, 'Anónimo'), say(words));
  test('one, two, many', () => {
    expect(title(reacted(1))).toBe('Ana');
    expect(title(reacted(2))).toBe('Ana e Bia');
    expect(title(reacted(31))).toBe('Ana e mais 30 pessoas');
    expect(title(reacted(31), en)).toBe('Ana and 30 others');
  });
  test('someone anonymous is counted and never named', () => {
    expect(title(item(1, { kind: 'story_comment', people: 2, actors: [who('Ana')] }))).toBe('Ana e mais 1 pessoa');
    expect(title(item(1, { kind: 'story_comment', people: 3, actor: null, actors: [who('Ana')] }))).toBe('Anónimo e mais 2 pessoas');
  });
  test('the line has the emoji they used, and both languages have every line', () => {
    expect(say(pt)(activityLabelKey('story_reaction'), { emoji: '🔥' })).toBe('reagiu 🔥 à tua story');
    for (const kind of ['story_reaction', 'story_comment', 'post_reaction', 'post_comment', 'post_comment_reply', 'story_comment_reply', 'channel_comment_mention', 'channel_post', 'call_missed', 'group_mention']) {
      const key = activityLabelKey(kind, { people: 4, times: 4 });
      expect(key).toEndWith('_many');
      for (const words of [pt, en]) expect((words.activity as Record<string, string>)[key.slice(9)]).toBeTruthy();
    }
  });
  test('it opens who reacted, or the comments', () => {
    expect(activityRoute({ kind: 'story_reaction', story_id: 's' })).toBe('/story/s?viewers=1');
    expect(activityRoute({ kind: 'story_comment', story_id: 's' })).toBe('/story/s?comments=1');
    expect(activityRoute({ kind: 'post_reaction', post_id: 'p' })).toBe('/post/p?reactions=1');
    for (const kind of ['post_comment', 'post_comment_reply', 'post_comment_mention']) {
      expect(activityRoute({ kind, post_id: 'p' })).toBe('/post/p?comments=1');
      expect(activityIcon(kind)).toBe('chatbubble');
    }
    expect(activityRoute({ kind: 'post_comment' })).toBeNull();
    expect(activityIcon('story_recap')).toBe('stats-chart');
  });
  test('a summary reads its numbers, and a broken one reads zeros', () => {
    const detail = '{"stories":2,"views":40,"reactions":9,"comments":0,"emojis":["🔥",3]}';
    const e = fromServer(item(1, { kind: 'story_recap', detail }), 'Anónimo');
    expect([e.name, e.recap]).toEqual(['', { stories: 2, views: 40, reactions: 9, comments: 0, emojis: ['🔥'], fan: 'Ana' }]);
    expect(fromServer(item(1, { kind: 'story_recap', detail: 'x', actor: null }), '').recap).toMatchObject({ views: 0, fan: '' });
  });
});

describe('what this phone folds', () => {
  const fold = (...dtos: ActivityItemDTO[]) => foldActivity(dtos.map((d) => fromServer(d, 'Anónimo')));
  const reply = (id: number, by: string, over: Partial<ActivityItemDTO> = {}) =>
    item(id, { kind: 'story_comment_reply', actor: who(by), preview: `from ${by}`, ...over });

  test('replies on one story are one row, each person once', () => {
    const [row, ...rest] = fold(reply(9, 'Ana'), reply(8, 'Bia'), reply(7, 'Ana'), reply(6, 'Rui'));
    expect(rest).toEqual([]);
    expect([row.people, row.preview, row.parts?.length]).toEqual([3, 'from Ana', 4]);
    expect(activityTitle(row, say(pt))).toBe('Ana e mais 2 pessoas');
  });
  test('replies on one post too, and never with those on another', () => {
    const on = (id: number, by: string, post: string) => reply(id, by, { kind: 'post_comment_reply', story_id: undefined, post_id: post });
    expect(fold(on(9, 'Ana', 'p'), on(8, 'Bia', 'p'), on(7, 'Rui', 'q')).map((e) => e.parts?.length ?? 1)).toEqual([2, 1]);
  });
  test('another story, what was read, and another day stay apart', () => {
    expect(fold(reply(9, 'Ana'), reply(8, 'Bia', { story_id: 's2' }))).toHaveLength(2);
    expect(fold(reply(9, 'Ana'), reply(8, 'Bia', { read: true }))).toHaveLength(2);
    expect(fold(reply(9, 'Ana'), reply(8, 'Bia', { created_at: '2026-12-22T10:00:00Z' }))).toHaveLength(2);
  });
  test("a channel's posts and one person's calls count times, not people", () => {
    const post = (id: number) => item(id, { kind: 'channel_post', actor: null, channel_id: 'c', channel_title: 'News' });
    const [posts] = fold(post(3), post(2), post(1));
    expect([activityTitle(posts, say(pt)), posts.people, posts.parts?.length]).toEqual(['News', 1, 3]);
    const call = (id: number, by: string) => item(id, { kind: 'call_missed', actor: who(by), chat_id: 'g', detail: 'voice' });
    expect(fold(call(3, 'Ana'), call(2, 'Ana'), call(1, 'Bia')).map((e) => [e.name, e.parts?.length ?? 1])).toEqual([['Ana', 2], ['Bia', 1]]);
  });
  test('an invitation is never folded', () => {
    expect(fold(item(2, { kind: 'game_invite' }), item(1, { kind: 'game_invite' }))).toHaveLength(2);
  });
});

describe('live', () => {
  test('thirty people are one entry and one unread', () => {
    for (let n = 1; n <= 30; n++) store.handleActivityEvent('activity.new', { item: reacted(n) });
    expect([now().entries.length, now().unread, now().entries[0].people]).toEqual([1, 1, 30]);
  });
  test('news after it was read is unread again, and comes up', () => {
    store.handleActivityEvent('activity.new', { item: reacted(1) });
    store.markStoryActivityRead('story_reaction', 's1');
    expect(now().unread).toBe(0);
    expect(read).toEqual([{ kind: 'story_reaction', story_id: 's1' }]);
    store.handleActivityEvent('activity.new', { item: reacted(2, { created_at: '2026-12-24T11:00:00Z' }) });
    expect(now().unread).toBe(1);
  });
  test('a changed emoji corrects it in place; the last one taken back removes it', () => {
    store.handleActivityEvent('activity.new', { item: reacted(1) });
    store.handleActivityEvent('activity.changed', { item: reacted(1, { emojis: [{ emoji: '😂', count: 1 }] }) });
    expect([now().unread, now().entries[0].emojis[0].emoji]).toEqual([1, '😂']);
    store.handleActivityEvent('activity.changed', { item: reacted(0, { actor: null }) });
    expect([now().unread, now().entries.length]).toEqual([0, 0]);
  });
  test('a correction to an entry not loaded here adds nothing', () => {
    store.handleActivityEvent('activity.changed', { item: reacted(3) });
    expect(now().entries).toHaveLength(0);
  });
});

test('the next page starts where the server says, or at the last id on an older one', async () => {
  const thirty = Array.from({ length: 30 }, (_, i) => item(100 - i, { kind: 'game_invite' }));
  pages = [{ items: thirty, unread: 0, next: 555 }, { items: [], unread: 0 }];
  await store.refreshActivity();
  await store.loadMoreActivity();
  expect(asked).toEqual([undefined, { next: 555, lastId: 71 }]);
});

test('opening a folded row reads all of it', async () => {
  const reply = (id: number, by: string) => item(id, { kind: 'story_comment_reply', actor: who(by) });
  pages = [{ items: [reply(9, 'Ana'), reply(8, 'Bia')], unread: 2 }];
  await store.refreshActivity();
  expect(now().unread).toBe(1);
  store.markEntryRead(now().entries[0]);
  expect([read, now().unread]).toEqual([[{ ids: [9, 8] }], 0]);
});
