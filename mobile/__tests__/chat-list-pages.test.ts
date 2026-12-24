import { expect, mock, test } from 'bun:test';

/** The chat list is every chat, and never older than the event that asked for it. */
type Chat = { id: string; unread_count: number };
let server: Chat[] = [];
let asked: { limit?: number; offset?: number; archived?: boolean }[] = [];
let hold: Promise<void> | null = null;

mock.module('react', () => ({ useRef: () => ({}), useSyncExternalStore: () => undefined }));
mock.module('@/data/api/messages', () => ({
  listChats: async (o: { limit: number; offset: number; archived?: boolean }) => {
    asked.push(o);
    const page = o.archived ? [] : server.slice(o.offset, o.offset + o.limit);
    if (hold) await hold;
    return page;
  },
  clearChatHistory: async () => {},
  deleteChat: async () => {},
  updateChatSettings: async () => {},
  updateChatPrivacy: async () => {},
}));
mock.module('@/data/db/chats', () => ({
  loadCachedChats: async () => [],
  saveCachedChats: async () => {},
  saveCachedPreview: async () => {},
}));
mock.module('@/data/db/messages', () => ({ clearCachedChat: async () => {} }));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
mock.module('@/data/crypto/call-key', () => ({ keepCallKeys: async () => {} }));
mock.module('@/data/delivery-ack', () => ({ ackDelivered: () => {} }));
mock.module('@/data/thread-cache', () => ({ forgetThread: () => {} }));

const { applyRealtimeEvent, getCachedChat, refreshChats } = await import('@/data/chat-store');
const many = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, unread_count: 0 }));

test('past the first page, a chat is still known', async () => {
  server = many(450);
  await refreshChats();
  expect(asked.map((a) => a.offset)).toEqual([0, 200, 400]);
  expect(getCachedChat('c449')?.id).toBe('c449');
});

test('an event during a request asks again once it ends', async () => {
  server = many(1);
  asked = [];
  let release = () => {};
  hold = new Promise((done) => (release = done));
  const first = refreshChats();
  await Promise.resolve();
  server = [{ id: 'new', unread_count: 1 }, ...server];
  applyRealtimeEvent('message.new');
  hold = null;
  release();
  await first;
  await new Promise((done) => setTimeout(done, 5));
  expect(asked).toHaveLength(2);
  expect(getCachedChat('new')?.unread_count).toBe(1);
});
