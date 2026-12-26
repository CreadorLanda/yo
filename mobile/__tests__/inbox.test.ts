import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { InboxDTO, InboxThreadDTO } from '@/data/api/inbox';

/** Messages from Instagram and Facebook (#337), and the 24 hours to answer them. */
let answers: (() => Promise<InboxDTO>)[] = [];
let looked = 0;
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
let kept: [string, object][] = [];
let refuse = false;
const settings: [string, object][] = [];
let keysAsked = 0;
mock.module('@/data/crypto/device-keys', () => ({ ensureKeysPublished: async () => void keysAsked++ }));
mock.module('@/data/inbox-words', () => ({ forgetWords: () => {}, withWords: async ({ sealed, ...x }: { sealed?: string }) => ({ ...x, text: sealed ?? '' }) }));
mock.module('@/data/connections-store', () => ({ putApp: () => {} }));
mock.module('@/data/api/integrations', () => ({
  setSocial: async (app: string, patch: object) => {
    settings.push([app, patch]);
    if (refuse) throw new Error('offline');
    return {};
  },
}));
mock.module('@/data/api/inbox', () => ({
  keepInboxThread: async (id: string, how: { muted?: boolean; pinned?: boolean; archived?: boolean }) => {
    kept.push([id, how]);
    if (refuse) throw new Error('offline');
    const was = inboxThread(id)!;
    return { ...was, ...(how.pinned ? { pinned_at: '2026-12-25T12:00:00Z' } : {}) };
  },
  getInbox: () => answers.shift()!(),
  lookAtInbox: () => {
    looked++;
    return answers.shift()!();
  },
}));
const { byteLength, inboxAppName, replyWindow } = await import('@/data/inbox-window');
const { handleInboxEvent, inboxThread, keepInbox, putInboxThread, quietInboxPush, refreshInbox, resetInbox, setInboxOnScreen, showInChats, tellsOfInbox, useInbox } = await import('@/data/inbox-store');

const NOW = Date.UTC(2026, 11, 25, 12);
const MIN = 60_000;
const until = (ms: number) => ({ reply_until: new Date(NOW + ms).toISOString() });

describe('the window to answer', () => {
  test('says how long is left, in as few words as it takes', () => {
    expect(replyWindow(until(24 * 60 * MIN), NOW)).toEqual({ open: true, left: '24 h', soon: false });
    // Never more than there is: 3 h 59 min are not 4 hours.
    expect(replyWindow(until(239 * MIN), NOW)).toEqual({ open: true, left: '3 h', soon: false });
    expect(replyWindow(until(150 * MIN), NOW)).toMatchObject({ left: '2 h 30 min', soon: false });
    expect(replyWindow(until(119 * MIN), NOW)).toEqual({ open: true, left: '1 h 59 min', soon: true });
    expect(replyWindow(until(60 * MIN), NOW)).toMatchObject({ left: '1 h' });
    expect(replyWindow(until(20_000), NOW)).toMatchObject({ open: true, left: '1 min' });
  });

  test('is shut once it is over, and when nobody wrote', () => {
    for (const thread of [until(0), until(-MIN), {}, { reply_until: '' }, { reply_until: 'soon' }]) {
      expect(replyWindow(thread, NOW)).toEqual({ open: false });
    }
  });

  test('a message is measured as the apps measure it', () => {
    expect(byteLength('olá')).toBe(4);
    expect(byteLength('🙂')).toBe(4);
    expect(inboxAppName('instagram')).toBe('Instagram');
    expect(inboxAppName('whatsapp')).toBe('Whatsapp');
  });
});

describe('the store', () => {
  const thread = (id: string, over: Partial<InboxThreadDTO> = {}): InboxThreadDTO => ({
    id, app: 'instagram', name: id, last_at: '2026-12-25T10:00:00Z', mine: false, text: 'olá', unread: 0, muted: false, archived: false, ...over,
  });
  const inbox = (...threads: InboxThreadDTO[]): InboxDTO => ({
    threads, unread: threads.reduce((n, x) => n + x.unread, 0), apps: [{ app: 'instagram', account: '@ana', refused: false, in_chats: true }],
  });
  beforeEach(() => {
    resetInbox();
    answers = [];
    looked = 0;
    kept = [];
    refuse = false;
    settings.length = 0;
  });

  test('what was opened loses its badge, and what was answered goes first', async () => {
    answers = [async () => inbox(thread('rui', { unread: 2, last_at: '2026-12-25T11:00:00Z' }), thread('ana', { unread: 1 }))];
    await refreshInbox();
    putInboxThread(thread('ana', { mine: true, last_at: '2026-12-25T11:30:00Z' }));
    expect(useInbox().inbox?.threads.map((x) => x.id)).toEqual(['ana', 'rui']);
    expect(useInbox().inbox?.unread).toBe(2);
  });

  test('an answer asked for before something was read does not bring the badge back', async () => {
    let release = (_: InboxDTO) => {};
    answers = [async () => inbox(thread('ana', { unread: 1 })), () => new Promise((r) => (release = r))];
    await refreshInbox();
    const old = refreshInbox(true);
    expect(looked).toBe(1);
    putInboxThread(thread('ana'));
    release(inbox(thread('ana', { unread: 1 })));
    await old;
    expect(useInbox().inbox?.unread).toBe(0);
  });

  test('keeps the list when a refresh fails', async () => {
    const no = async () => {
      throw new Error('offline');
    };
    answers = [no, async () => inbox(thread('ana')), no];
    await refreshInbox();
    expect(useInbox()).toEqual({ inbox: null, failed: true });
    await refreshInbox();
    await refreshInbox();
    expect(useInbox()).toMatchObject({ failed: false, inbox: { threads: [{ id: 'ana' }] } });
  });

  test('hears only its own news', () => {
    answers = [async () => inbox()];
    expect(handleInboxEvent('message.new')).toBe(false);
    expect(answers).toHaveLength(1);
    expect(handleInboxEvent('inbox.changed')).toBe(true);
    expect(answers).toHaveLength(0);
  });

  test('a message brings its conversation with it, and is only told of when it should be', async () => {
    answers = [async () => inbox(thread('ana'))];
    await refreshInbox();
    const news = thread('ana', { unread: 1, text: 'estás aí?', last_at: '2026-12-25T11:00:00Z' });
    const arrived: InboxThreadDTO[] = [];
    // The words come closed, and are opened on the way in.
    const { text: sealed, ...rest } = news;
    expect(handleInboxEvent('inbox.message', { type: 'inbox.message', thread: { ...rest, sealed } }, (x) => arrived.push(x))).toBe(true);
    expect(arrived).toEqual([]);
    await Bun.sleep(0);
    expect(arrived).toEqual([news]);
    // One that comes late does not cover what is newer.
    handleInboxEvent('inbox.message', { thread: { ...rest, last_at: '2026-12-25T10:30:00Z', sealed: 'antes' } }, (x) => arrived.push(x));
    await Bun.sleep(0);
    expect(arrived).toHaveLength(1);
    expect(keysAsked).toBeGreaterThan(0);
    expect(inboxThread('ana')).toMatchObject({ unread: 1, text: 'estás aí?' });
    expect(tellsOfInbox(news)).toBe(true);
    for (const over of [{ muted: true }, { mine: true }, { unread: 0 }]) expect(tellsOfInbox({ ...news, ...over })).toBe(false);
    setInboxOnScreen('ana');
    expect(tellsOfInbox(news)).toBe(false);
    setInboxOnScreen('rui');
    expect(tellsOfInbox(news)).toBe(true);
    // An event without what it is about is nobody else's either.
    expect(handleInboxEvent('inbox.message', undefined)).toBe(true);
    expect(quietInboxPush({ type: 'inbox.message', app: 'instagram' })).toBe(true);
    expect(quietInboxPush({ type: 'message.new' })).toBe(false);
    expect(quietInboxPush(undefined)).toBe(false);
  });

  test('pinning, muting and archiving show at once, and go back when they fail', async () => {
    answers = [async () => inbox(thread('ana', { unread: 2 }), thread('rui', { unread: 1 }))];
    await refreshInbox();
    const muting = keepInbox('ana', { muted: true });
    expect(inboxThread('ana')?.muted).toBe(true);
    await muting;
    await keepInbox('ana', { pinned: true });
    expect(inboxThread('ana')?.pinned_at).toBe('2026-12-25T12:00:00Z');
    await keepInbox('ana', { archived: true });
    // What is archived is not waiting for anybody.
    expect(useInbox().inbox?.unread).toBe(1);
    expect(kept).toEqual([['ana', { muted: true }], ['ana', { pinned: true }], ['ana', { archived: true }]]);
    refuse = true;
    const failed = keepInbox('rui', { archived: true });
    expect(inboxThread('rui')?.archived).toBe(true);
    await expect(failed).rejects.toThrow('offline');
    expect(inboxThread('rui')?.archived).toBe(false);
  });

  test('an app leaves the chats, and stays when the server says no', async () => {
    answers = [async () => inbox(thread('ana'))];
    await refreshInbox();
    const useShown = () => useInbox().inbox?.apps[0].in_chats;
    await showInChats('instagram', false);
    expect(useShown()).toBe(false);
    expect(settings).toEqual([['instagram', { in_chats: false }]]);
    refuse = true;
    const back = showInChats('instagram', true);
    expect(useShown()).toBe(true);
    await expect(back).rejects.toThrow('offline');
    expect(useShown()).toBe(false);
  });
});
