import { beforeEach, describe, expect, mock, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import type { ActivityItemDTO } from '@/data/api/activity';
import type { ToolkitDTO } from '@/data/api/integrations';
import en from '@/i18n/locales/en';
import pt from '@/i18n/locales/pt';

/** Connected apps (#337): what the screens list, and how what they tell reads. */
let answers: (() => Promise<{ toolkits: ToolkitDTO[] }>)[] = [];
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/api/integrations', () => ({ listConnections: () => answers.shift()!() }));

const { APP_LOGOS } = await import('@/components/connections/app-logos');
const { activityTitle, foldActivity, fromServer } = await import('@/data/activity-entries');
const { activityIcon, activityLabelKey, activityLink, activityRoute } = await import('@/data/activity-route');
const { appEvents, appSections, isAppEvent, parseAppDetail } = await import('@/data/connected-apps');
const { putApp, refreshConnections, resetConnections, useConnections } = await import('@/data/connections-store');

const app = (slug: string, over: Partial<ToolkitDTO> = {}): ToolkitDTO => ({ slug, name: slug, available: true, events: [], ...over });
const say = (words: typeof pt, key: string, o: Record<string, unknown> = {}) => {
  const text = (words.activity as Record<string, string>)[key.replace('activity.', '')];
  if (!text) throw new Error(`no words for ${key}`);
  return text.replace(/{{(\w+)}}/g, (_, k) => String(o[k] ?? '?'));
};

test('every app has its mark and says what it is for', () => {
  // The catalog of the server, in its order.
  const slugs = readFileSync('../server/internal/modules/integrations/toolkits.go', 'utf8').match(/var order = \[\]string{([^}]*)}/)![1].match(/\w+/g)!;
  expect(slugs.length).toBeGreaterThan(9);
  expect(Object.keys(APP_LOGOS)).toEqual(slugs);
  for (const words of [pt, en]) for (const slug of slugs) expect((words.connections as Record<string, string>)[`about_${slug}`]).toBeTruthy();
});

test('connected first, then by what they are for, and what cannot be connected last', () => {
  const list = [
    app('gmail', { group: 'mail' }),
    app('jira', { group: 'tasks', available: false }),
    app('trello', { group: 'tasks' }),
    app('github', { group: 'code', connection: { status: 'expired', account: 'me', bots: [] } }),
    app('newer', { group: 'music' }),
    app('googlecalendar', { group: 'calendar' }),
    app('instagram', { group: 'social' }),
  ];
  expect(appSections(list).map((s) => [s.group, ...s.apps.map((a) => a.slug)])).toEqual([
    ['connected', 'github'],
    ['social', 'instagram'],
    ['calendar', 'googlecalendar'],
    ['mail', 'gmail'],
    ['tasks', 'trello', 'jira'],
    ['other', 'newer'],
  ]);
});

test('an event this version has no words for is not shown', () => {
  const events = [{ key: 'new_message', on: true }, { key: 'teleported', on: false }, { key: 'toString', on: false }];
  expect(appEvents(app('gmail', { events })).map((e) => e.key)).toEqual(['new_message']);
  // An older server sends none at all.
  expect(appEvents({ slug: 'github', name: 'GitHub', available: true })).toEqual([]);
});

test('an entry opens only what is on the web, safely', () => {
  const detail = (url: string) => JSON.stringify({ app: 'gmail', name: 'Gmail', event: 'new_message', url });
  expect(parseAppDetail(detail('https://mail.google.com/x'))?.url).toBe('https://mail.google.com/x');
  for (const url of ['http://mail.google.com', 'javascript:alert(1)', 'zwosocial://story/1', '']) {
    expect(parseAppDetail(detail(url))?.url).toBe('');
    expect(activityLink({ kind: 'app_event', detail: detail(url) })).toBeNull();
    expect(activityRoute({ kind: 'app_event', detail: detail(url) })).toBe('/connections/gmail');
  }
  expect(activityLink({ kind: 'story_mention', detail: detail('https://x.example') })).toBeNull();
  for (const bad of [undefined, '', 'voice', '[]', 'null', '{"app":1}']) {
    expect(parseAppDetail(bad)).toBeNull();
    expect(activityRoute({ kind: 'app_expired', detail: bad })).toBe('/connections');
  }
});

describe('in the activity tab', () => {
  const HOUR = 60 * 60 * 1000;
  const item = (id: number, hoursAgo: number, detail: object, over: Partial<ActivityItemDTO> = {}): ActivityItemDTO => ({
    id, kind: 'app_event', created_at: new Date(Date.UTC(2026, 11, 24, 12) - hoursAgo * HOUR).toISOString(), read: false,
    actor: null, preview: 'Ana: Reunião', detail: JSON.stringify(detail), ...over,
  });
  const mail = { app: 'gmail', name: 'Gmail', event: 'new_message' };
  const line = (dto: ActivityItemDTO, words = pt) => {
    const e = fromServer(dto, 'Anónimo');
    const key = activityLabelKey(e.target.kind, { detail: e.target.detail, where: e.where, people: e.people, times: e.times });
    return `${activityTitle(e, (k, o) => say(words, k, o))} ${say(words, key, { count: e.times, where: e.where })}`;
  };

  test('reads as the app telling it, counted in things and not in people', () => {
    expect(line(item(1, 0, mail))).toBe('Gmail trouxe um e-mail novo');
    expect(line(item(1, 0, mail, { people: 5 }))).toBe('Gmail trouxe 5 e-mails novos');
    expect(line(item(1, 0, mail, { people: 5 }), en)).toBe('Gmail brought 5 new e-mails');
    const pr = { app: 'github', name: 'GitHub', event: 'pull_request', where: 'acme/site' };
    expect(line(item(1, 0, pr, { people: 2 }))).toBe('GitHub tem 2 pull requests novos em acme/site');
    expect(line(item(1, 0, { ...pr, where: '' }))).toBe('GitHub tem novidades');
    expect(line(item(1, 0, { ...mail, event: 'teleported' }, { people: 3 }))).toBe('Gmail tem novidades para ti (3)');
    expect(line(item(1, 0, { app: 'gmail', name: 'Gmail' }, { kind: 'app_expired', people: 2 }))).toStartWith('Gmail deixou de estar ligado');
    expect(line(item(1, 0, mail, { kind: 'app_expired' }))).toStartWith('Gmail parou um dos avisos');
    expect(fromServer(item(1, 0, mail), 'Anónimo')).toMatchObject({ people: 1, faces: [], app: { app: 'gmail' } });
  });

  test('what went to another app says what it was, and why not', () => {
    const out = (event: string, what: string, reason = '') => ({ app: 'instagram', name: 'Instagram', event, what, reason });
    expect(line(item(1, 0, out('shared', 'story')))).toBe('Instagram publicou a tua story');
    expect(line(item(1, 0, out('shared', 'reel'), { people: 3 }))).toBe('Instagram publicou 3 reels teus');
    expect(line(item(1, 0, out('share_failed', 'post', 'mixed')))).toBe('Instagram não publicou o teu post');
    expect(line(item(1, 0, out('share_failed', 'teleport')), en)).toBe('Instagram did not post your post');
    const e = fromServer(item(1, 0, out('share_failed', 'story', 'video_story')), 'Anónimo');
    expect(e.app?.reason).toBe('video_story');
    expect(activityRoute(e.target)).toBe('/connections/instagram');
    for (const words of [pt, en]) {
      for (const event of ['shared', 'share_failed']) {
        for (const what of ['story', 'post', 'reel']) {
          const detail = JSON.stringify(out(event, what));
          expect(say(words, activityLabelKey('app_event', { detail }))).toBeTruthy();
          expect(say(words, activityLabelKey('app_event', { detail, times: 2 }))).toContain('?');
        }
      }
    }
    // One story that went and two that did not are not one thing, nor are two that did not for different reasons.
    const read = { read: true };
    const rows = foldActivity(
      [
        item(5, 0, out('shared', 'story'), read),
        item(4, 1, out('share_failed', 'story', 'gone'), read),
        item(3, 2, out('share_failed', 'story', 'refused'), read),
        item(2, 3, out('shared', 'post'), read),
        item(1, 4, out('shared', 'story'), read),
      ].map((it) => fromServer(it, 'Anónimo')),
    );
    expect(rows.map((r) => [r.server, r.times])).toEqual([[5, 2], [4, 1], [3, 1], [2, 1]]);
  });

  test('every event has words, alone and with others, in both languages', () => {
    for (const words of [pt, en]) {
      const keys = Object.keys(words.connections).filter((k) => k.startsWith('event_') && isAppEvent(k.slice(6)));
      expect(keys.length).toBeGreaterThan(9);
      for (const k of keys) {
        const detail = JSON.stringify({ app: 'x', name: 'X', event: k.slice(6) });
        expect(say(words, activityLabelKey('app_event', { detail, where: 'a' }))).toBeTruthy();
        // Two things about to start are never one entry.
        if (k !== 'event_starting_soon') expect(say(words, activityLabelKey('app_event', { detail, where: 'a', times: 2 }))).toContain('?');
      }
    }
  });

  test('what was read adds up to one row a day; meetings and other places stay apart', () => {
    const read = { read: true };
    const site = { app: 'github', name: 'GitHub', event: 'commit', where: 'acme/site' };
    const soon = { app: 'googlecalendar', name: 'Google Calendar', event: 'starting_soon' };
    const rows = foldActivity(
      [
        item(9, 0, mail, { people: 2 }),
        item(8, 1, mail, { ...read, people: 3 }),
        item(7, 2, soon, read),
        item(6, 3, soon, read),
        item(5, 4, mail, { ...read, people: 4 }),
        item(4, 5, site, read),
        item(3, 6, { ...site, where: 'acme/api' }, read),
        item(2, 30, mail, read),
      ].map((it) => fromServer(it, 'Anónimo')),
    );
    expect(rows.map((r) => [r.server, r.times])).toEqual([[9, 2], [8, 7], [7, 1], [6, 1], [4, 1], [3, 1], [2, 1]]);
    expect(rows[1].people).toBe(1);
  });

  test('a sign of its own', () => {
    expect(activityIcon('app_event')).toBe('link');
    expect(activityIcon('app_expired')).toBe('unlink');
  });
});

describe('the store the screens share', () => {
  beforeEach(() => {
    resetConnections();
    answers = [];
  });
  const yes = (...apps: ToolkitDTO[]) => async () => ({ toolkits: apps });
  const no = async () => {
    throw new Error('offline');
  };

  test('keeps what it had when a refresh fails', async () => {
    answers = [no, yes(app('gmail')), no];
    await refreshConnections();
    expect(useConnections()).toEqual({ apps: null, failed: true });
    await refreshConnections();
    await refreshConnections();
    expect(useConnections()).toMatchObject({ failed: false, apps: [{ slug: 'gmail' }] });
  });

  test('an answer asked for before a change does not undo it', async () => {
    let release = (_: { toolkits: ToolkitDTO[] }) => {};
    answers = [yes(app('gmail'), app('github')), () => new Promise((r) => (release = r))];
    await refreshConnections();
    const old = refreshConnections();
    putApp(app('gmail', { connection: { status: 'active', account: 'me', bots: [] } }));
    release({ toolkits: [app('gmail'), app('github')] });
    await old;
    expect(useConnections().apps?.[0].connection?.account).toBe('me');
    // Nor does one that comes after signing out.
    answers = [() => new Promise((r) => (release = r))];
    const late = refreshConnections();
    resetConnections();
    release({ toolkits: [app('gmail')] });
    await late;
    expect(useConnections().apps).toBeNull();
  });
});
