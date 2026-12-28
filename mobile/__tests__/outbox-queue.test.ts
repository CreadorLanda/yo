import { beforeEach, expect, mock, test } from 'bun:test';

/**
 * The queue itself, with the disk and the network replaced: what goes out, in
 * which order, and what happens to the rest when one is refused.
 */
type Row = { id: string; chatId: string; text: string; messageType: string; mediaIds?: string[]; attempts: number; status: string };
type Sent = { chat: string; body: string; type: string; id?: string; mediaIds?: string[] };

let disk: Row[] = [];
let noDisk = false;
let sent: Sent[] = [];
let answer: (id: string) => Promise<void> = async () => {};
let chats: Record<string, unknown> = {};
let onDisk: Record<string, unknown> = {};

class ApiError extends Error {
  constructor(public status: number, public code = '') {
    super(code);
  }
}
const put = <T>(value: T): Promise<T> => (noDisk ? Promise.reject(new Error('no database')) : Promise.resolve(value));

mock.module('react-native', () => ({
  AppState: { addEventListener: () => ({ remove() {} }) },
  Platform: { OS: 'web' },
}));
mock.module('@/data/api/messages', () => ({
  sendMessage: async (chat: string, body: string, type: string, _r: unknown, _v: unknown, o: { clientMsgId: string; mediaIds?: string[] }) => {
    sent.push({ chat, body, type, id: o.clientMsgId, mediaIds: o.mediaIds });
    await answer(o.clientMsgId);
    return { id: sent.length, chat_id: chat };
  },
  deleteMessage: async () => {},
}));
let upload: () => Promise<unknown> = async () => ({ object: { id: 'f', url: '/f', size_bytes: 1 }, key: {} });
mock.module('@/data/api/media', () => ({ encodeMediaContent: () => '', uploadEncryptedMedia: () => upload() }));
let gone = new Set<string>();
mock.module('@/data/api/groups', () => ({ getGroup: async () => ({ members: [] }) }));
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/data/bot-delivery', () => ({ deliverToBots: async () => {} }));
mock.module('@/data/lens/bake', () => ({ exportWear: async () => ({}) }));
mock.module('@/data/link-preview', () => ({ textOfBody: (s: string) => s }));
mock.module('@/data/link-card', () => ({ addLinkCard: async () => {}, withReadyCard: (s: string) => s }));
mock.module('@/data/outbox-files', () => ({ forgetOutboxFile: () => {}, keepForOutbox: (u: string) => u, whereNow: (u: string) => u, isGone: (u: string) => gone.has(u) }));
mock.module('@/i18n', () => ({ t: (k: string) => k }));
mock.module('@/data/guide-store', () => ({ stepTaken: () => {} }));
mock.module('@/data/realtime-keeper', () => ({ onRealtimeOpen: () => {} }));
mock.module('@/data/chat-store', () => ({
  getCachedChat: (id: string) => chats[id],
  hydrateChats: async () => {
    chats = { ...onDisk, ...chats };
  },
}));
mock.module('@/data/crypto', () => ({
  E2EEUnavailable: class extends Error {},
  encryptForPeerOrFail: async (_: string, text: string) => `sealed(${text})`,
  encryptForGroup: async () => '',
  ensureKeysPublished: async () => {},
  groupEpoch: async () => 1,
  invalidateGroupEpoch: () => {},
  forgetIdentityChecks: () => {},
}));
const find = (id: string) => disk.find((r) => r.id === id)!;
mock.module('@/data/db/messages', () => ({
  changeJob: async () => {},
  insertPendingMessage: (r: Row) => put(disk.push({ ...r, messageType: r.messageType ?? 'text', attempts: 0, status: 'sending' })),
  listPendingSends: (chat: string) => put(disk.filter((r) => r.chatId === chat).map((r) => ({ ...r }))),
  listChatsWithPendingSends: () => put([...new Set(disk.map((r) => r.chatId))]),
  markSendSucceeded: async (id: string) => void (disk = disk.filter((r) => r.id !== id)),
  markSendGivenUp: async (id: string) => void (find(id).status = 'failed'),
  resetFailedSend: async (id: string) => void (find(id).status = 'sending'),
  recordSendAttemptFailed: async (id: string) => (find(id).attempts += 1),
  deletePendingSend: async (id: string) => void (disk = disk.filter((r) => r.id !== id)),
  saveUploadedMedia: async () => {},
  senderOfServerMessage: async () => null,
}));

const { discardSend, drainOutbox, queueAttachment, queueMediaMessage, queueTextMessage, resetOutbox, retrySend, subscribeOutbox } = await import('@/data/outbox');

const settle = () => new Promise((done) => setTimeout(done, 5));
const text = (id: string, chatId = 'c') => queueTextMessage({ id, chatId, senderId: 'me', text: id });
const refuse = (...ids: string[]) => {
  answer = async (id) => {
    if (ids.includes(id)) throw new ApiError(403);
  };
};

beforeEach(() => {
  resetOutbox();
  disk = [];
  noDisk = false;
  sent = [];
  answer = async () => {};
  chats = { c: { type: 'direct', peer_user_id: 'ana' } };
  onDisk = {};
  gone = new Set();
  upload = async () => ({ object: { id: 'f', url: '/f', size_bytes: 1 }, key: {} });
});

test('a refused message does not hold back the ones written after it (#364)', async () => {
  refuse('a');
  await Promise.all([text('a'), text('b'), text('c')]);
  await settle();
  expect(sent.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  expect(disk.map((r) => [r.id, r.status])).toEqual([['a', 'failed']]);
});

test('no answer keeps the order: the next one waits', async () => {
  answer = async () => {
    throw new TypeError('Network request failed');
  };
  await Promise.all([text('a'), text('b')]);
  await settle();
  expect(sent.map((s) => s.id)).toEqual(['a']);
  expect(disk).toHaveLength(2);
});

test('a sticker or a poll goes through the queue as what it is, sealed, with its files', async () => {
  await queueAttachment({ id: 's', chatId: 'c', senderId: 'me', messageType: 'sticker', body: '{"url":"u"}', mediaIds: ['m1'] });
  await settle();
  expect(sent).toEqual([{ chat: 'c', body: 'sealed({"url":"u"})', type: 'sticker', id: 's', mediaIds: ['m1'] }]);
});

test('without a database a message still goes, can be retried and can be dropped', async () => {
  noDisk = true;
  const seen: string[] = [];
  const stop = subscribeOutbox('c', (e) => seen.push(`${e.messageId}:${e.outcome}`));
  refuse('b');
  await text('a');
  await text('b');
  await text('d');
  await settle();
  expect(seen).toEqual(['a:sent', 'b:gave_up', 'd:sent']);

  answer = async () => {};
  retrySend('c', 'b');
  await settle();
  expect(seen.at(-1)).toBe('b:sent');

  refuse('e');
  await text('e');
  await settle();
  await discardSend('c', 'e');
  retrySend('c', 'e');
  await settle();
  expect(sent.filter((s) => s.id === 'e')).toHaveLength(1);
  stop();
});

test('a reply typed in a notification finds its chat on the disk', async () => {
  onDisk = { z: { type: 'direct', peer_user_id: 'rui' } };
  await text('r', 'z');
  await settle();
  expect(sent.map((s) => s.chat)).toEqual(['z']);
});

const photo = (id: string, uri = `file:///outbox/${id}.jpg`) => queueMediaMessage({ id, chatId: 'c', senderId: 'me', job: { kind: 'image', uri, mimeType: 'image/jpeg', caption: '' } });

test('a photo whose file is gone is given up on at once, and what was written after it goes (#814)', async () => {
  gone.add('file:///outbox/p.jpg');
  await Promise.all([photo('p'), text('a'), photo('q')]);
  await settle();
  expect(sent.map((s) => s.id)).toEqual(['a', 'q']);
  expect(disk.map((r) => [r.id, r.status])).toEqual([['p', 'failed']]);
});

test('one that does not open is tried a few times, and then holds nobody back', async () => {
  const { UnreadableFile } = await import('@/data/unreadable-file');
  upload = async () => {
    throw new UnreadableFile();
  };
  const seen: string[] = [];
  const stop = subscribeOutbox('c', (e) => seen.push(`${e.messageId}:${e.outcome}`));
  await Promise.all([photo('p', 'content://somewhere/1'), text('a')]);
  await settle();
  expect(seen).toEqual(['p:retry']);
  await drainOutbox('c');
  await drainOutbox('c');
  await settle();
  expect(seen).toEqual(['p:retry', 'p:retry', 'p:gave_up', 'a:sent']);
  stop();
});

test('without a network a photo waits, however often it is tried', async () => {
  upload = async () => {
    throw new TypeError('Network request failed');
  };
  await photo('p');
  await settle();
  for (let i = 0; i < 5; i++) await drainOutbox('c');
  expect(disk.map((r) => [r.id, r.status])).toEqual([['p', 'sending']]);
});
