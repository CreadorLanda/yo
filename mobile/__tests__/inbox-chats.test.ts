import { beforeEach, describe, expect, mock, test } from 'bun:test';

import type { InboxDTO, InboxMessageDTO, InboxThreadDTO } from '@/data/api/inbox';

/** Conversations on Instagram and Facebook (#337) in among the chats, and drawn as they are. */
mock.module('@/i18n', () => ({ t: (k: string, v?: object) => (v ? `${k} ${Object.values(v).join(' ')}` : k), getLocale: () => 'pt' }));
mock.module('@/data/time-labels', () => ({ listTime: (at: string) => at.slice(11, 16) }));
mock.module('@/data/message-map', () => ({ formatMsgTime: (at: string) => at.slice(11, 16) }));
let state = 'active';
const told: string[] = [];
mock.module('react-native', () => ({ AppState: { get currentState() { return state; } } }));
mock.module('@/data/inbox-notification', () => ({ notifyOfInbox: async (_: string, __: string, title: string, body: string) => void told.push(`${title}: ${body}`) }));
mock.module('react', () => ({ useSyncExternalStore: (_: unknown, get: () => unknown) => get() }));
let calls: [string, unknown][] = [];
let next: (() => Promise<unknown>)[] = [];
const toasts: string[] = [];
mock.module('@/data/api/inbox', () => ({
  replyInInbox: (id: string, reply: unknown) => {
    calls.push([id, reply]);
    return next.shift()!();
  },
}));
class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/data/api/media', () => ({
  uploadMedia: async (o: { uri: string }) => {
    calls.push(['upload', o.uri]);
    return { id: 'media-1' };
  },
}));
mock.module('@/data/toast-store', () => ({ showToast: (m: string) => toasts.push(m) }));
let row: Partial<InboxThreadDTO> | undefined;
mock.module('@/data/inbox-store', () => ({ inboxThread: () => row, putInboxThread: (x: InboxThreadDTO) => (row = x) }));

const { inboxHasPlace, inboxKindLabel, inboxNotice, inboxRow, mergeRows, threadsInChats, unreadApart } = await import('@/data/inbox-rows');
const { apart, cardOf, inboxBubbles, overlay, reacted, reactionPills, stillWaiting } = await import('@/data/inbox-thread');
const { dropFromInbox, resetInboxOutbox, retryInInbox, sendToInbox, useInboxOutbox } = await import('@/data/inbox-outbox');

const thread = (id: string, over: Partial<InboxThreadDTO> = {}): InboxThreadDTO => ({
  id, app: 'instagram', name: id, last_at: '2026-12-25T10:00:00Z', mine: false, text: 'olá', unread: 0, muted: false, archived: false, ...over,
});
const app = (name: string, over = {}) => ({ app: name, account: '@a', refused: false, in_chats: true, ...over });
const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe('in the chat list', () => {
  const at = (id: string, hour: number, pinned?: number) => ({
    id, at: `2026-12-25T${String(hour).padStart(2, '0')}:00:00Z`, pinnedAt: pinned === undefined ? null : `2026-12-24T${String(pinned).padStart(2, '0')}:00:00Z`,
  });

  test('each has its place: the pinned first, then the last written in', () => {
    const chats = [at('p1', 1, 9), at('a', 12), at('b', 8)];
    const theirs = [at('ig-old', 2), at('ig-new', 13), at('ig-pin', 3, 10), at('ig-mid', 10)];
    expect(ids(mergeRows(chats, theirs))).toEqual(['ig-pin', 'p1', 'ig-new', 'a', 'ig-mid', 'b', 'ig-old']);
    expect(mergeRows(chats, [])).toBe(chats);
    expect(ids(mergeRows([], theirs))).toEqual(['ig-pin', 'ig-new', 'ig-mid', 'ig-old']);
  });

  test('the chats never change order among themselves', () => {
    // As the server sent them, whatever their times say.
    const chats = [at('b', 8), at('a', 12), { id: 'none', at: undefined, pinnedAt: null }];
    expect(ids(mergeRows(chats, [at('x', 10)]))).toEqual(['x', 'b', 'a', 'none']);
  });

  test('a hidden app and what is archived stay out, and are counted where they are', () => {
    const inbox: InboxDTO = {
      apps: [app('instagram'), app('facebook', { in_chats: false })],
      threads: [thread('ig', { unread: 1 }), thread('fb', { app: 'facebook', unread: 2 }), thread('old', { archived: true, unread: 4 }), thread('gone', { app: 'other' })],
      unread: 3,
    };
    expect(ids(threadsInChats(inbox))).toEqual(['ig']);
    expect(unreadApart(inbox)).toBe(2);
    expect(inboxHasPlace(inbox)).toBe(true);
    expect(inboxHasPlace({ ...inbox, apps: [app('instagram')] })).toBe(false);
    expect(inboxHasPlace({ ...inbox, apps: [app('instagram', { refused: true })] })).toBe(true);
    expect([threadsInChats(null), unreadApart(null), inboxHasPlace(null)]).toEqual([[], 0, false]);
  });

  test('the row says who, what and until when', () => {
    expect(inboxRow(thread('ana', { reply_until: '2026-12-26T10:00:00Z', unread: 2, pinned_at: '2026-12-25T09:00:00Z', muted: true }))).toMatchObject({
      name: 'ana', lastMessage: 'olá', timestamp: '10:00', unreadCount: 2, pinned: true, muted: true,
      outside: { app: 'instagram', reply_until: '2026-12-26T10:00:00Z' },
    });
    // The same words and icon a photo has in any chat.
    expect(inboxRow(thread('ana', { text: '', kind: 'photo' }))).toMatchObject({ lastMessage: 'chat.photo', lastMessageIcon: 'camera-outline' });
    // One whose words were never kept says where it is from, rather than nothing.
    expect(inboxRow(thread('ana', { text: '', name: '' }))).toMatchObject({ name: 'inbox.someone', lastMessage: 'inbox.on Instagram' });
    expect(inboxKindLabel('story_mention', false)?.text).toBe('inbox.kind_story_mention');
    expect(inboxKindLabel('story_mention', true)?.text).toBe('inbox.kind_story_mention_mine');
    expect(inboxNotice(thread('ana'))).toMatchObject({ chatId: 'ana', title: 'ana · Instagram', body: 'olá', app: 'instagram' });
  });
});

describe('the conversation', () => {
  const who = { id: 'ana', name: 'Ana' };
  const said = (id: string, minute: number, over: Partial<InboxMessageDTO> = {}): InboxMessageDTO => ({
    id, mine: false, text: id, at: `2026-12-25T10:${String(minute).padStart(2, '0')}:00Z`, ...over,
  });

  test('is made of the same messages as any other', () => {
    const [a, b, c] = inboxBubbles([said('oi', 1), said('foto', 2, { text: '', attachment: 'photo', url: 'https://x.fbcdn.net/a', width: 4, height: 3 }), said('boa', 3, { mine: true, reply_to: 'foto' })], [], who);
    expect(a).toMatchObject({ text: 'oi', fromMe: false, senderName: 'Ana', sentAt: '2026-12-25T10:01:00Z' });
    expect(b.media).toEqual({ type: 'image', uri: 'https://x.fbcdn.net/a', width: 4, height: 3 });
    expect(c).toMatchObject({ status: 'sent', replyTo: { id: 'foto', text: 'chat.photo', fromMe: false, photo: { uri: 'https://x.fbcdn.net/a' } } });
    // One it answers that is not here any more is not made up.
    expect(inboxBubbles([said('x', 1, { reply_to: 'gone' })], [], who)[0].replyTo).toBeUndefined();
  });

  test('what cannot be shown says what it is', () => {
    expect(cardOf(said('a', 1))).toBeNull();
    expect(cardOf(said('a', 1, { attachment: 'photo', url: 'https://x' }))).toBeNull();
    expect(cardOf(said('a', 1, { attachment: 'photo' }))).toBe('photo');
    expect(cardOf(said('a', 1, { attachment: 'share', url: 'https://x' }))).toBe('share');
    expect(cardOf(said('a', 1, { text: '' }))).toBe('other');
  });

  test('a new page keeps the older ones, and drops what was deleted there', () => {
    const old = [said('a', 1), said('b', 2), said('c', 3), said('mine', 4, { mine: true })];
    const fresh = [said('b', 2, { reactions: [{ emoji: '❤️', mine: false }] }), said('d', 5)];
    expect(ids(overlay(old, fresh))).toEqual(['a', 'b', 'd']);
    // Just sent: the app itself can take a while to have it.
    expect(ids(overlay(old, fresh, new Set(['mine'])))).toEqual(['a', 'b', 'mine', 'd']);
    expect(overlay(old, fresh)[1].reactions).toHaveLength(1);
    expect(ids(overlay(old, []))).toEqual(ids(old));
  });

  test('a picture keeps its address, or it would be fetched again every time', () => {
    const photo = (url: string) => said('p', 1, { attachment: 'photo', url });
    expect(overlay([photo('https://one')], [photo('https://two')])[0].url).toBe('https://one');
  });

  test('knows when so much was said that the two no longer touch', () => {
    expect(apart([said('a', 1)], [said('b', 9)], 'more')).toBe(true);
    expect(apart([said('a', 1)], [said('a', 1), said('b', 9)], 'more')).toBe(false);
    expect(apart([said('a', 1)], [said('b', 9)])).toBe(false);
    expect(apart([], [said('b', 9)], 'more')).toBe(false);
  });

  test('one reaction each: another replaces it, the same takes it back', () => {
    const m = said('a', 1, { reactions: [{ emoji: '❤️', mine: false }, { emoji: '😂', mine: true }] });
    expect(reacted(m, '❤️')).toMatchObject({ send: '❤️', message: { reactions: [{ emoji: '❤️', mine: false }, { emoji: '❤️', mine: true }] } });
    expect(reacted(m, '😂')).toMatchObject({ send: '', message: { reactions: [{ emoji: '❤️', mine: false }] } });
    expect(reactionPills(reacted(m, '❤️').message)).toEqual([{ emoji: '❤️', count: 2, mine: true }]);
    expect(reactionPills(said('a', 1))).toEqual([]);
  });

  test('one that seemed lost and is there is not sent again', () => {
    const w = { id: 'tmp_1', at: '2026-12-25T10:05:00Z', text: 'boa', failed: true };
    expect(stillWaiting([w], [said('x', 5, { mine: true, text: 'boa' })])).toEqual([]);
    expect(stillWaiting([w], [said('x', 1, { mine: true, text: 'boa' })])).toEqual([w]);
    expect(stillWaiting([w], [said('x', 5, { text: 'boa' })])).toEqual([w]);
    expect(stillWaiting([{ ...w, failed: false }], [said('x', 5, { mine: true, text: 'boa' })])).toHaveLength(1);
  });
});

describe('on its way', () => {
  const ok = (id: string) => async () => ({ message: { id, mine: true, text: id, at: '2026-12-25T10:00:00Z' }, thread: thread('ana', { mine: true }) });
  const no = (code: string) => async () => {
    throw new ApiError(400, code);
  };
  const settle = () => new Promise((r) => setTimeout(r, 5));
  beforeEach(() => {
    resetInboxOutbox();
    calls = [];
    next = [];
    toasts.length = 0;
    row = thread('ana', { reply_until: '2026-12-26T10:00:00Z' });
  });

  test('is on the screen at once, and lands on the same row', async () => {
    next = [ok('m1')];
    sendToInbox('ana', { text: ' boa ', reply_to: 'q' });
    const [w] = useInboxOutbox('ana').waiting;
    expect(w).toMatchObject({ text: 'boa', failed: false });
    expect(w.id).toMatch(/^tmp_\d+$/);
    await settle();
    const box = useInboxOutbox('ana');
    expect(box.waiting).toEqual([]);
    expect(ids(box.sent)).toEqual(['m1']);
    expect(box.rows.get('m1')).toBe(w.id);
    expect(calls).toEqual([['ana', { text: 'boa', reply_to: 'q' }]]);
  });

  test('a photo goes first and its words after it, one at a time', async () => {
    let release = (_: unknown) => {};
    next = [() => new Promise((r) => (release = r)), ok('m2')];
    sendToInbox('ana', { text: 'vê', photo: { uri: 'file:///a.jpg' }, reply_to: 'q' });
    await settle();
    expect(calls).toEqual([['upload', 'file:///a.jpg'], ['ana', { media_id: 'media-1', reply_to: 'q' }]]);
    release(await ok('m1')());
    await settle();
    expect(calls[2]).toEqual(['ana', { text: 'vê' }]);
    // The one on the phone stays up: the app's own copy would blink in its place.
    expect(useInboxOutbox('ana').sent[0]).toMatchObject({ id: 'm1', attachment: 'photo', url: 'file:///a.jpg' });
  });

  test('one that fails stays, and the photo is not uploaded twice', async () => {
    next = [no('integration_unavailable'), ok('m1')];
    sendToInbox('ana', { photo: { uri: 'file:///a.jpg' } });
    await settle();
    const [w] = useInboxOutbox('ana').waiting;
    expect(w.failed).toBe(true);
    expect(toasts).toEqual(['inbox.reply_failed Instagram']);
    retryInInbox('ana', w.id);
    // Tapped twice, it still goes once.
    retryInInbox('ana', w.id);
    await settle();
    expect(calls.filter(([to]) => to === 'upload')).toHaveLength(1);
    expect(calls.filter(([to]) => to === 'ana')).toHaveLength(2);
    expect(useInboxOutbox('ana').waiting).toEqual([]);
  });

  test('says when the 24 hours are over, and when nobody knows if it went', async () => {
    next = [no('window_closed'), no('reply_unknown')];
    sendToInbox('ana', { text: 'a' });
    await settle();
    expect(row?.reply_until).toBeUndefined();
    sendToInbox('ana', { text: 'b' });
    await settle();
    expect(toasts).toEqual(['inbox.closed_title', 'inbox.reply_unknown Instagram']);
    dropFromInbox('ana', useInboxOutbox('ana').waiting.map((w) => w.id));
    expect(useInboxOutbox('ana').waiting).toEqual([]);
  });

  test('one written in a notification says there that it did not go', async () => {
    state = 'background';
    next = [no('integration_unavailable')];
    sendToInbox('ana', { text: 'a' });
    await settle();
    state = 'active';
    expect(toasts).toEqual([]);
    expect(told).toEqual([`${row?.name}: inbox.reply_failed Instagram`]);
    expect(useInboxOutbox('ana').waiting[0].failed).toBe(true);
  });

  test('nothing is left for whoever signs in next', async () => {
    let release = (_: unknown) => {};
    next = [() => new Promise((r) => (release = r))];
    sendToInbox('ana', { text: 'a' });
    await settle();
    resetInboxOutbox();
    release(await ok('m1')());
    await settle();
    expect(useInboxOutbox('ana')).toMatchObject({ waiting: [], sent: [] });
  });
});
