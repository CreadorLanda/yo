import { beforeEach, expect, mock, test } from 'bun:test';

/** The list does no more work than there is news (#846). */
type Chat = { id: string; unread_count: number; peer_user_id?: string; peer_online?: boolean; archived_at?: string; last_message?: { id: number } };
let server: Chat[] = [];
let shelf: Chat[] = [];
let disk: { active: Chat[]; archived: Chat[] } = { active: [], archived: [] };
let asked = 0;
let written: { ids: string[]; archived: boolean; was: Chat[] | null }[] = [];
let told: (() => void)[] = [];

const list = { snap: undefined as unknown };
mock.module('react', () => ({
  useRef: (v: unknown) => ({ current: v }),
  useSyncExternalStore: (sub: (l: () => void) => void, read: () => unknown) => {
    sub(() => told.forEach((t) => t()));
    return (list.snap = read());
  },
}));
const copy = <T>(v: T): T => JSON.parse(JSON.stringify(v));
mock.module('@/data/api/messages', () => ({
  listChats: async (o: { archived?: boolean }) => (o.archived || asked++, copy(o.archived ? shelf : server)),
  clearChatHistory: async () => {},
  deleteChat: async () => {},
  updateChatSettings: async () => {},
  updateChatPrivacy: async () => {},
}));
mock.module('@/data/db/chats', () => ({
  loadCachedChats: async () => ({ ...copy(disk), previews: new Map() }),
  saveCachedChats: async (l: Chat[], archived: boolean, was: Chat[] | null) => void written.push({ ids: l.map((c) => c.id), archived, was }),
  saveCachedPreview: async () => {},
}));
mock.module('@/data/db/messages', () => ({ clearCachedChat: async () => {} }));
mock.module('@/data/auth-store', () => ({ getCurrentUser: () => ({ id: 'me' }) }));
mock.module('@/data/crypto/call-key', () => ({ keepCallKeys: async () => {} }));
mock.module('@/data/delivery-ack', () => ({ ackDelivered: () => {} }));
mock.module('@/data/thread-cache', () => ({ forgetThread: () => {} }));

const { applyPresence, applyRealtimeEvent, getCachedChat, hydrateChats, markChatRead, refreshChats, resetChatStore, useChats, useLiveChats } = await import('@/data/chat-store');
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const chat = (id: string, more: Partial<Chat> = {}): Chat => ({ id, unread_count: 0, peer_user_id: `u-${id}`, ...more });

beforeEach(() => {
  resetChatStore();
  [server, shelf, disk, asked, written, told] = [[chat('a'), chat('b'), chat('c')], [], { active: [], archived: [] }, 0, [], []];
});

test('the same list again is no news: nothing is drawn and nothing is written', async () => {
  await refreshChats();
  const before = useChats().chats;
  expect(written).toHaveLength(1);
  let drawn = 0;
  told.push(() => drawn++);
  await refreshChats();
  expect(useChats().chats).toBe(before);
  expect([drawn, written.length]).toEqual([0, 1]);
});

test('a new message gives a new row to its chat, and the others keep theirs', async () => {
  await refreshChats();
  const [a, b, c] = useChats().chats;
  server = [chat('c', { unread_count: 1 }), chat('a'), chat('b')];
  await refreshChats();
  const now = useChats().chats;
  expect(now.map((x) => x.id)).toEqual(['c', 'a', 'b']);
  expect(now[0]).not.toBe(c);
  expect(now[1]).toBe(a);
  expect(now[2]).toBe(b);
  // What was there before goes along, so that only the difference is written.
  expect(written[1].was).toEqual([a, b, c]);
});

test('a burst of events asks for the list at once, and once more at the end', async () => {
  await refreshChats();
  asked = 0;
  for (let i = 0; i < 20; i++) {
    applyRealtimeEvent('message.new');
    await wait(5);
  }
  await wait(500);
  expect(asked).toBe(2);
});

test('who comes and goes is seen in their chat, and does not draw the list again', async () => {
  await refreshChats();
  const before = useChats().chats;
  const alive = useLiveChats();
  applyPresence('u-b', true);
  expect(getCachedChat('b')?.peer_online).toBe(true);
  expect(useChats().chats).toBe(before);
  expect(useLiveChats()).not.toBe(alive);
  const now = useLiveChats();
  applyPresence('somebody-else', true);
  expect(useLiveChats()).toBe(now);
});

test('what was read here, and never written, is not taken for what is on the disk', async () => {
  disk = { active: [chat('a', { unread_count: 2, last_message: { id: 5 } })], archived: [] };
  await hydrateChats();
  markChatRead('a', 5);
  server = [chat('a', { unread_count: 0, last_message: { id: 5 } })];
  await refreshChats();
  expect(written).toHaveLength(1);
  expect(written[0].was?.[0].unread_count).toBe(2);
});

test('a chat that went to the archive and back is written each time', async () => {
  await refreshChats();
  await refreshChats({ archived: true });
  server = [chat('a'), chat('b')];
  shelf = [chat('c', { archived_at: 'now' })];
  await refreshChats();
  await refreshChats({ archived: true });
  server = [chat('a'), chat('b'), chat('c')];
  await refreshChats();
  expect(written.at(-1)).toMatchObject({ ids: ['a', 'b', 'c'], archived: false });
  written = [];
  // Its request about the archive was lost. The row is in the other list now, and nobody trusts what was known.
  server = [chat('a'), chat('b')];
  await refreshChats();
  await refreshChats({ archived: true });
  expect(written.find((w) => w.archived)?.was).toBeNull();
});
