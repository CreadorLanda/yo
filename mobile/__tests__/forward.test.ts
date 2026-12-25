import { beforeEach, expect, mock, test } from 'bun:test';

import type { Message } from '@/data/mock';

/** Several messages to several chats: one that cannot go does not hold back the others. */
class ApiError extends Error { constructor(public status: number, public code: string) { super(code); } }
class E2EEUnavailable extends Error {}
mock.module('../data/api/client', () => ({ api: {}, ApiError, getBaseUrl: () => 'http://server' }));
mock.module('../data/file-bytes', () => ({ deleteTempFile: () => {}, readFileBytes: async () => new Uint8Array(), writeTempFile: async () => '' }));
mock.module('../data/crypto/media-crypto', () => ({ generateMediaKey: () => key, encryptMediaBytes: (b: unknown) => b }));
mock.module('../data/crypto', () => ({ E2EEUnavailable }));
let phone: Record<string, string> = {};
mock.module('../data/media-cache', () => ({ mediaIdFromURL: (u: string) => u.match(/media\/([^/]+)/)?.[1] ?? null, ensureLocal: async (id: string) => phone[id] ?? null }));
const media = await import('../data/api/media');
let uploads: Record<string, unknown>[] = [];
mock.module('../data/api/media', () => ({ ...media, uploadEncryptedMedia: async (o: Record<string, unknown>) => { uploads.push(o); return { object: { id: NEW, url: `/api/media/${NEW}/file` }, key: { key: 'new', nonce: 'new' } }; } }));
const { forwardAll } = await import('../data/forward');

const key = { key: 'k', nonce: 'n' };
const [OLD, NEW] = ['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'];
const msg = (id: string, over: Partial<Message> = {}) => ({ id, text: id, fromMe: false, timestamp: '', ...over }) as Message;
const photo = msg('photo', { text: 'olha', media: { type: 'image', uri: `http://server/api/media/${OLD}/file`, key, mime: 'image/jpeg', width: 4, height: 3 } });

let sent: string[] = [];
let refuse: (chat: string, id: string, ids: string[]) => Error | null = () => null;
const send = async (chat: string, m: Message, out: { body: string; mediaIds: string[] }) => {
  const no = refuse(chat, m.id, out.mediaIds);
  if (no) throw no;
  sent.push(`${chat}:${m.id}${out.mediaIds.map((i) => `:${i}`).join('')}`);
};
beforeEach(() => { sent = []; uploads = []; phone = {}; refuse = () => null; });

test('everything goes to every chat, in its order', async () => {
  expect(await forwardAll([msg('a'), msg('b')], ['x', 'y'], send)).toEqual({ failed: 0, blocked: null });
  expect(sent).toEqual(['x:a', 'x:b', 'y:a', 'y:b']);
});

test('one that the server refuses is counted and the rest still go', async () => {
  refuse = (_, id) => (id === 'b' ? new ApiError(500, 'internal') : null);
  expect(await forwardAll([msg('a'), msg('b'), msg('c')], ['x'], send)).toEqual({ failed: 1, blocked: null });
  expect(sent).toEqual(['x:a', 'x:c']);
});

test('a file the server let go of is sent again from this phone, once for all the chats', async () => {
  refuse = (_, __, ids) => (ids.includes(OLD) ? new ApiError(400, 'invalid_media_reference') : null);
  phone[OLD] = 'file:///kept.jpg';
  expect(await forwardAll([photo, msg('b')], ['x', 'y'], send)).toEqual({ failed: 0, blocked: null });
  expect(sent).toEqual([`x:photo:${NEW}`, 'x:b', `y:photo:${NEW}`, 'y:b']);
  expect(uploads).toEqual([expect.objectContaining({ uri: 'file:///kept.jpg', mimeType: 'image/jpeg', width: 4, height: 3 })]);
});

test('and when this phone has not got it either, only that one stays', async () => {
  refuse = (_, __, ids) => (ids.includes(OLD) ? new ApiError(400, 'invalid_media_reference') : null);
  expect(await forwardAll([photo, msg('b')], ['x'], send)).toEqual({ failed: 1, blocked: null });
  expect(sent).toEqual(['x:b']);
  expect(uploads).toEqual([]);
});

test('a chat that cannot be sealed gets nothing, and the next one does', async () => {
  const no = new E2EEUnavailable('peer_unknown');
  refuse = (chat) => (chat === 'x' ? no : null);
  expect(await forwardAll([msg('a'), msg('b')], ['x', 'y'], send)).toEqual({ failed: 0, blocked: no });
  expect(sent).toEqual(['y:a', 'y:b']);
});

test('what does not leave its chat does not, even if asked to', async () => {
  expect(await forwardAll([msg('a', { viewOnce: true })], ['x'], send)).toEqual({ failed: 1, blocked: null });
  expect(sent).toEqual([]);
});
