import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';

/** What each person gets in the activity tab: filters of their own, and what is stopped (#547). */
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
let me: { id: string } | null = { id: 'ana' };
const kept = new Map<string, string>();
let filter: unknown = 'all';
let answers: (() => Promise<{ rules: Record<string, string> }>)[] = [];
let sent: [string[], string][] = [];
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => me }));
mock.module('@/data/db/secrets', () => ({
  getSecret: async (k: string) => kept.get(k) ?? null,
  setSecret: async (k: string, v: string) => void kept.set(k, v),
  deleteSecret: async (k: string) => void kept.delete(k),
}));
mock.module('@/data/activity-store', () => ({ activityFilter: () => filter, setActivityFilter: async (f: unknown) => void (filter = f) }));
mock.module('@/data/api/activity', () => ({
  getActivityRules: () => answers.shift()!(),
  putActivityRules: (kinds: string[], level: string) => {
    sent.push([kinds, level]);
    return answers.shift()!();
  },
}));

const { filterId, filterQuery, inFilter } = await import('@/data/activity-filter');
const { kindsOfTopics, NOTIF_SECTIONS, NOTIF_TOPICS, topicOf } = await import('@/data/notif-topics');
const { levelOf, refreshActivityRules, resetActivityRules, setTopicLevel, useActivityRules } = await import('@/data/activity-rules');
const { loadOwnFilters, OWN_FILTERS_MAX, removeOwnFilter, resetActivityFilters, saveOwnFilter, useOwnFilters } = await import('@/data/activity-filters');

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const topic = (key: string) => NOTIF_TOPICS.find((x) => x.key === key)!;
const useRules = () => useActivityRules().rules;

describe('the things there are', () => {
  test('every kind the server records is in exactly one', () => {
    const go = read('../../server/internal/platform/activityfeed/activityfeed.go');
    const kinds = [...go.matchAll(/^\t\w+\s+(?:Kind\s+)?= (?:Kind\()?"([a-z_]+)"/gm)].map((m) => m[1]);
    expect(kinds.length).toBeGreaterThan(25);
    for (const k of [...kinds, 'group_mention']) expect(NOTIF_TOPICS.filter((x) => (x.kinds as readonly string[]).includes(k)).map((x) => x.key)).toHaveLength(1);
    expect(NOTIF_TOPICS.flatMap((x) => x.kinds)).toHaveLength(new Set([...kinds, 'group_mention']).size);
  });

  test('what the server never lets go of is not offered', () => {
    const go = read('../../server/internal/modules/activity/rules.go');
    const always = go.slice(go.indexOf('var always'), go.indexOf('// choices'));
    expect([...always.matchAll(/activityfeed\.(\w+): true/g)].map((m) => m[1]).sort()).toEqual(['AppExpired', 'ChatNoContact', 'CreatorClosed', 'CreatorOpened', 'CreatorStrike', 'CredentialChanged', 'NewLogin']);
    expect([...topic('security').kinds].sort()).toEqual(['app_expired', 'chat_no_contact', 'creator_closed', 'creator_opened', 'creator_strike', 'credential_changed', 'new_login']);
    expect(topicOf('new_login')?.fixed).toBe('always');
    expect(topicOf('story_reaction')?.fixed).toBeUndefined();
    expect(topicOf('something_new')).toBeUndefined();
  });

  test('all of them have a name, in both languages', () => {
    for (const lang of ['pt', 'en']) {
      const words = read(`../i18n/locales/${lang}.ts`);
      const section = words.slice(words.indexOf('  notif_topics: {'), words.indexOf('\n  },', words.indexOf('  notif_topics: {')));
      for (const k of [...NOTIF_TOPICS.map((x) => x.key), ...NOTIF_SECTIONS.map((s) => `section_${s.key}`)]) expect(section).toContain(`\n    ${k}: '`);
    }
  });
});

describe('a filter of my own', () => {
  beforeEach(() => {
    resetActivityFilters();
    kept.clear();
    filter = 'all';
    me = { id: 'ana' };
  });

  test('lets through what is in it, and asks the server for that', () => {
    const f = { id: 'own-1', name: 'Loja', topics: ['story_reactions', 'channel_mentions', 'gone_one'] };
    expect(filterId(f)).toBe('own-1');
    expect(filterQuery(f)).toEqual({ kinds: ['story_reaction', 'channel_comment_mention'] });
    expect(inFilter(f, { kind: 'story_reaction', read: true })).toBe(true);
    expect(inFilter(f, { kind: 'story_comment', read: false })).toBe(false);
    // Mentions in a group are only on the phone: there is nothing to ask for.
    expect(filterQuery({ ...f, topics: ['group_mentions'] })).toEqual({ kinds: [] });
    expect(kindsOfTopics([])).toEqual([]);
  });

  test('is in use once made, changes, and is there after a restart', async () => {
    await saveOwnFilter({ name: ' Loja ', topics: ['story_reactions'] });
    const [made] = useOwnFilters();
    expect(made.name).toBe('Loja');
    expect(filter).toBe(made);
    await saveOwnFilter({ ...made, topics: ['channel_posts'] });
    expect(useOwnFilters()).toEqual([{ ...made, topics: ['channel_posts'] }]);
    expect(filter).toEqual({ ...made, topics: ['channel_posts'] });
    resetActivityFilters();
    expect(useOwnFilters()).toEqual([]);
    // Another one, before the first are read: they are all there.
    await saveOwnFilter({ id: 'b', name: 'B', topics: ['apps'] });
    expect(useOwnFilters().map((f) => f.name)).toEqual(['Loja', 'B']);
  });

  test('erased while in use, everything shows; another one in use stays', async () => {
    await saveOwnFilter({ id: 'a', name: 'A', topics: ['apps'] });
    await saveOwnFilter({ id: 'b', name: 'B', topics: ['apps'] });
    await removeOwnFilter('a');
    expect(filter).toMatchObject({ id: 'b' });
    await removeOwnFilter('b');
    expect(filter).toBe('all');
    expect(useOwnFilters()).toEqual([]);
  });

  test('is of whoever made it, and there is a limit', async () => {
    await saveOwnFilter({ id: 'a', name: 'A', topics: ['apps'] });
    resetActivityFilters();
    me = { id: 'rui' };
    await loadOwnFilters();
    expect(useOwnFilters()).toEqual([]);
    for (let i = 0; i < OWN_FILTERS_MAX + 5; i++) await saveOwnFilter({ id: `f${i}`, name: 'x', topics: ['apps'] });
    expect(useOwnFilters()).toHaveLength(OWN_FILTERS_MAX);
  });
});

describe('what I choose to get', () => {
  beforeEach(() => {
    resetActivityRules();
    answers = [];
    sent = [];
  });

  test('changes at once, for every kind of it, and as the server keeps it', async () => {
    answers = [async () => ({ rules: { call_missed: 'quiet' } }), async () => ({ rules: { call_missed: 'quiet', live_invite: 'off', live_cohost_invite: 'off' } })];
    await refreshActivityRules();
    expect(levelOf(topic('missed_calls'), useRules())).toBe('quiet');
    expect(levelOf(topic('live_invites'), useRules())).toBe('all');
    const done = setTopicLevel([topic('live_invites')], 'off');
    expect(levelOf(topic('live_invites'), useRules())).toBe('off');
    await done;
    expect(sent).toEqual([[['live_invite', 'live_cohost_invite'], 'off']]);
    expect(useRules()).toEqual({ call_missed: 'quiet', live_invite: 'off', live_cohost_invite: 'off' });
  });

  test('goes back when the server says no, and only that', async () => {
    let refuse = (_: Error) => {};
    answers = [
      async () => ({ rules: { call_missed: 'quiet' } }),
      () => new Promise((_, no) => (refuse = no)),
      async () => ({ rules: { call_missed: 'off', channel_post: 'off' } }),
    ];
    await refreshActivityRules();
    const failed = setTopicLevel([topic('missed_calls')], 'all');
    expect(useRules()).toEqual({});
    await setTopicLevel([topic('channel_posts')], 'off');
    refuse(new Error('offline'));
    await expect(failed).rejects.toThrow('offline');
    expect(useRules()).toEqual({ call_missed: 'quiet', channel_post: 'off' });
  });

  test('an answer asked for before a change does not undo it', async () => {
    let late = (_: { rules: Record<string, string> }) => {};
    answers = [() => new Promise((ok) => (late = ok)), async () => ({ rules: { story_recap: 'off' } })];
    const asked = refreshActivityRules();
    await setTopicLevel([topic('story_recap')], 'off');
    late({ rules: {} });
    await asked;
    expect(useRules()).toEqual({ story_recap: 'off' });
  });

  test('what always tells is never sent', async () => {
    await setTopicLevel([topic('security'), topic('group_mentions')], 'off');
    expect(sent).toEqual([]);
    answers = [async () => ({ rules: {} })];
    await setTopicLevel(NOTIF_SECTIONS.find((s) => s.key === 'apps')!.topics, 'quiet');
    expect(sent).toHaveLength(1);
    expect(sent[0][0]).toContain('app_event');
    expect(sent[0][0].filter((k) => (topic('security').kinds as readonly string[]).includes(k))).toEqual([]);
  });
});
