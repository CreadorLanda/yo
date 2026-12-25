import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { InboxDTO, InboxThreadDTO } from '@/data/api/inbox';

/** Messages from Instagram and Facebook (#337), and the 24 hours to answer them. */
let answers: (() => Promise<InboxDTO>)[] = [];
let looked = 0;
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
mock.module('@/data/api/inbox', () => ({
  getInbox: () => answers.shift()!(),
  lookAtInbox: () => {
    looked++;
    return answers.shift()!();
  },
}));
const { byteLength, inboxAppName, replyWindow } = await import('@/data/inbox-window');
const { handleInboxEvent, putInboxThread, quietInboxPush, refreshInbox, resetInbox, setInboxOnScreen, useInbox } = await import('@/data/inbox-store');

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
    id, app: 'instagram', name: id, last_at: '2026-12-25T10:00:00Z', mine: false, unread: 0, ...over,
  });
  const inbox = (...threads: InboxThreadDTO[]): InboxDTO => ({
    threads, unread: threads.reduce((n, x) => n + x.unread, 0), apps: [{ app: 'instagram', account: '@ana', refused: false }],
  });
  beforeEach(() => {
    resetInbox();
    answers = [];
    looked = 0;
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

  test('what is being read makes no noise', () => {
    const push = { type: 'inbox.message', app: 'instagram', thread_id: 'ana' };
    expect(quietInboxPush(push)).toBe(false);
    setInboxOnScreen('ana');
    expect(quietInboxPush(push)).toBe(true);
    expect(quietInboxPush({ ...push, thread_id: 'rui' })).toBe(false);
    expect(quietInboxPush({ type: 'inbox.message', app: 'instagram' })).toBe(false);
    expect(quietInboxPush(undefined)).toBe(false);
    setInboxOnScreen(null);
    expect(quietInboxPush(push)).toBe(false);
  });
});
