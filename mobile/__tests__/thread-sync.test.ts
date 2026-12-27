import { beforeEach, expect, mock, test } from 'bun:test';

import type { ChatDTO, MessageDTO } from '@/data/api/messages';

/**
 * A message someone was notified of is on the phone before the chat is opened.
 */
const dto = (id: number, over: Partial<MessageDTO> = {}): MessageDTO =>
  ({ id, chat_id: 'c', sender_id: 'ana', content: `soc1.${id}`, message_type: 'text', created_at: '2026-12-24T10:00:00Z', ...over }) as MessageDTO;

let server: MessageDTO[] = [];
let disk: MessageDTO[] = [];
let calls: (number | undefined)[] = [];
let delivered: number[] = [];
let inMemory: string[] = [];
let openChat: string | null = null;
let locked = false;
let offline = false;
let user: { id: string } | null = { id: 'me' };
let onList: (() => void) | null = null;
let notified = new Set<number>();

mock.module('@/data/api/messages', () => ({
  listMessages: async (_: string, limit: number, _before?: number, after?: number) => {
    calls.push(after);
    if (offline) throw new TypeError('Network request failed');
    const page = after ? server.filter((m) => m.id > after).slice(0, limit) : server.slice(-limit);
    onList?.();
    return [...page].reverse();
  },
  postReceipts: async (_: string, ids: number[], status: string) => {
    expect(status).toBe('delivered');
    delivered.push(...ids);
  },
}));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => user }));
mock.module('@/data/chat-lock', () => ({ isRevealed: () => false }));
mock.module('@/data/chat-prefs', () => ({ bootstrapChatPrefs: async () => true, getChatPrefs: () => ({ locked }) }));
mock.module('@/data/chat-store', () => ({ getCachedChat: () => ({ peer_user_id: 'ana' }), hydrateChats: async () => {} }));
mock.module('@/data/db/messages', () => ({
  loadCachedMessages: async (_: string, n: number) => disk.slice(-n),
  saveCachedMessages: async (_: string, rows: { dto: MessageDTO; body: string }[]) => {
    disk.push(...rows.map((r) => ({ ...r.dto, content: r.body })));
  },
  trimCachedChat: async () => {},
}));
mock.module('@/data/delivery-ack', () => ({ noteDelivered: () => {} }));
mock.module('@/data/message-map', () => ({
  // As the real one: an envelope the notification has opened opens again only as history.
  decryptMessageContent: async (m: MessageDTO, _me: string, _peer: string, opts?: { history?: boolean }) => {
    if (m.sender_id === 'me') return '[encrypted]';
    if (notified.has(m.id) && !opts?.history) return '[encrypted message — replay rejected]';
    return `plain ${m.id}`;
  },
}));
mock.module('@/data/notification-builder', () => ({ getOpenChat: () => openChat }));
mock.module('@/data/thread-prefetch', () => ({ loadThreadFromDisk: async (id: string) => void inMemory.push(id) }));

const { onThreadSynced, resetThreadSync, syncThread, syncUnreadThreads } = await import('@/data/thread-sync');

beforeEach(() => {
  server = [dto(1), dto(2), dto(3)];
  disk = [dto(1, { content: 'plain 1' })];
  calls = [];
  delivered = [];
  inMemory = [];
  openChat = null;
  locked = false;
  offline = false;
  user = { id: 'me' };
  onList = null;
  notified = new Set();
  resetThreadSync();
});

test('what is missing is stored opened, acknowledged and put in memory', async () => {
  const told: string[] = [];
  const stop = onThreadSynced((id) => told.push(id));
  await syncThread('c');
  stop();
  expect(calls).toEqual([1]);
  expect(disk.map((m) => m.content)).toEqual(['plain 1', 'plain 2', 'plain 3']);
  expect(delivered).toEqual([2, 3]);
  expect(inMemory).toEqual(['c']);
  expect(told).toEqual(['c']);
});

test('a message its notification opened first is stored readable too', async () => {
  notified = new Set([2]);
  await syncThread('c');
  expect(disk.map((m) => m.content)).toEqual(['plain 1', 'plain 2', 'plain 3']);
});

test('the kind of message is kept, so a photo or view-once is not stored as text', async () => {
  server = [dto(1), dto(2, { message_type: 'image', view_limit: 1 })];
  await syncThread('c');
  expect(disk[1]).toMatchObject({ message_type: 'image', view_limit: 1 });
});

test('the open chat, a locked one and a signed-out phone are left alone', async () => {
  openChat = 'c';
  await syncThread('c');
  openChat = null;
  locked = true;
  await syncThread('c');
  locked = false;
  user = null;
  await syncThread('c');
  expect(calls).toEqual([]);
});

test('signing out during the request stores nothing', async () => {
  onList = () => (user = null);
  await syncThread('c');
  expect(disk).toHaveLength(1);
});

test('an own message that cannot be opened is not written over', async () => {
  server = [dto(1), dto(2, { sender_id: 'me' }), dto(3)];
  await syncThread('c');
  expect(disk.map((m) => m.id)).toEqual([1, 3]);
  expect(delivered).toEqual([3]);
});

test('a second push during a run is not lost', async () => {
  let again: Promise<void> | null = null;
  onList = () => {
    onList = null;
    server.push(dto(4));
    again = syncThread('c');
  };
  await syncThread('c');
  await again;
  expect(disk.map((m) => m.id)).toEqual([1, 2, 3, 4]);
});

test('the list syncs an unread chat once per new message, and again after a failure', async () => {
  const chat = (last: number, unread = 1) =>
    ({ id: 'c', unread_count: unread, last_message: { id: last } }) as unknown as ChatDTO;
  await syncUnreadThreads([chat(3, 0)]);
  expect(calls).toEqual([]);
  offline = true;
  await syncUnreadThreads([chat(3)]);
  offline = false;
  await syncUnreadThreads([chat(3)]);
  await syncUnreadThreads([chat(3)]);
  expect(calls).toEqual([1, 1]);
  server.push(dto(4));
  await syncUnreadThreads([chat(4)]);
  expect(calls).toEqual([1, 1, 3]);
});
