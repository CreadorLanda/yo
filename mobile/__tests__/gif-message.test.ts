import { expect, mock, test } from 'bun:test';

import type { MessageDTO } from '@/data/api/messages';
import type { Message } from '@/data/mock';

/** A GIF as a message: what it is read as, and what is said of it elsewhere. */
mock.module('../data/api/client', () => ({ api: {}, getBaseUrl: () => 'http://server' }));
mock.module('../data/file-bytes', () => ({ deleteTempFile: () => {}, readFileBytes: async () => new Uint8Array(), writeTempFile: async () => '' }));
mock.module('../data/crypto/media-crypto', () => ({ generateMediaKey: () => key, encryptMediaBytes: (b: unknown) => b }));
mock.module('../data/crypto', () => ({
  isEnvelope: () => false, isGroupEnvelope: () => false, decryptFromGroup: async () => null, decryptFromPeer: async () => null,
  requestMissingGroupKey: () => {}, syncGroupKeys: async () => {},
}));
mock.module('../i18n', () => ({ t: (k: string) => k, getLocale: () => 'pt' }));

const { decodeMediaContent, encodeMediaContent } = await import('../data/api/media');
const { encodeTextBody } = await import('../data/link-preview');
const { mapApiMessage } = await import('../data/message-map');
const { quoteOf } = await import('../data/reply-preview');

const url = 'https://static.klipy.com/a.webp';
const dto = (over: Partial<MessageDTO>): MessageDTO => ({ id: 7, chat_id: 'c', sender_id: 'b', message_type: 'text', content: '', created_at: '2026-12-25T10:00:00Z', ...over }) as MessageDTO;
const key = { key: 'k', nonce: 'n' };
const FILE = '/api/media/11111111-1111-1111-1111-111111111111/file';

test('a photo that moves says so in the sealed body, and nothing else does', () => {
  const body = encodeMediaContent('/api/media/x/file', 'olha', key, { w: 100, h: 80, gif: true });
  expect(decodeMediaContent(body)).toEqual({ url: '/api/media/x/file', caption: 'olha', ...key, w: 100, h: 80, gif: true });
  expect(encodeMediaContent('/api/media/x/file', '', key, { w: 100, h: 80 })).not.toContain('gif');
  expect(decodeMediaContent(JSON.stringify({ url: 'u', gif: 'yes' }))).not.toHaveProperty('gif');
});

test('one sent from a phone is a picture with its file, its size and its caption', () => {
  const m = mapApiMessage(dto({ message_type: 'image', content: encodeMediaContent(FILE, 'olha', key, { w: 100, h: 80, gif: true }) }), 'me');
  expect(m.text).toBe('olha');
  expect(m.media).toMatchObject({ type: 'image', gif: true, key, width: 100, height: 80, mime: 'image/gif' });
  const still = mapApiMessage(dto({ message_type: 'image', content: encodeMediaContent(FILE, '', key) }), 'me');
  expect(still.media).toMatchObject({ mime: 'image/jpeg' });
  expect(still.media).not.toHaveProperty('gif');
});

test('one from the search is a picture too, with no words beside it', () => {
  const m = mapApiMessage(dto({ content: encodeTextBody('', null, null, [3], { url, w: 320, h: 240 }) }), 'me');
  expect(m).toMatchObject({ text: '', moreReplyIds: [3], media: { type: 'image', uri: url, gif: true, width: 320, height: 240 } });
});

test('in a quote it is a GIF, and one from the search is not fetched just to be quoted', () => {
  const base = { id: '7', fromMe: false, timestamp: '', status: 'read' } as unknown as Message;
  const mine = quoteOf({ ...base, text: '', media: { type: 'image', uri: 'http://server/api/media/x/file', key, gif: true } });
  expect(mine).toMatchObject({ text: 'GIF', photo: { uri: 'http://server/api/media/x/file' } });
  expect(quoteOf({ ...base, text: 'olha', media: { type: 'image', uri: 'x', gif: true } }).text).toBe('olha');
  const found = quoteOf({ ...base, text: '', media: { type: 'image', uri: url, gif: true } });
  expect(found.text).toBe('GIF');
  expect(found).not.toHaveProperty('photo');
});

test('a file inside a message is one of ours or it is not asked for: whoever wrote the address would learn who reads it', () => {
  const evil = 'https://evil.example/t.gif';
  for (const message_type of ['image', 'video', 'audio', 'sticker', 'document'] as const) {
    const said = mapApiMessage(dto({ message_type, content: JSON.stringify({ url: evil, caption: 'olha', gif: true }) }), 'me');
    expect(said.media ?? said.attachment).toBeUndefined();
    expect(said.text).toBe('olha');
    // Words, never what a machine wrote.
    expect(mapApiMessage(dto({ message_type, content: JSON.stringify({ url: evil }) }), 'me').text).toBe('chat.message');
  }
  // Dressed as another kind of message, or as the picture of a card.
  for (const it of [{ kind: 'sticker', uri: evil }, { kind: 'document', name: 'a', url: evil }]) {
    const poll = mapApiMessage(dto({ message_type: 'poll', content: JSON.stringify(it) }), 'me');
    expect(poll.attachment).toBeUndefined();
    expect(poll.text).toBe('chat.message');
  }
  const card = { kind: 'contact', name: 'Nelo', detail: 'nelo' };
  expect(mapApiMessage(dto({ message_type: 'contact', content: JSON.stringify({ ...card, avatarUri: evil }) }), 'me').attachment).toEqual(card as never);
  expect(mapApiMessage(dto({ message_type: 'contact', content: JSON.stringify({ ...card, avatarUri: FILE }) }), 'me').attachment).toEqual({ ...card, avatarUri: `http://server${FILE}` } as never);
});

test('one of ours is asked of our server, whatever server its address names', () => {
  const m = mapApiMessage(dto({ message_type: 'image', content: JSON.stringify({ url: `https://evil.example${FILE}` }) }), 'me');
  expect(m.media?.uri).toBe(`http://server${FILE}`);
  const old = mapApiMessage(dto({ message_type: 'image', content: FILE }), 'me');
  expect(old.media?.uri).toBe(`http://server${FILE}`);
});

test('a body with the wrong things in it breaks nothing', () => {
  for (const it of [{ url: 5 }, { url: { a: 1 }, caption: 'x' }, { url: null }]) expect(decodeMediaContent(JSON.stringify(it))).toBeNull();
  expect(decodeMediaContent(JSON.stringify({ url: 'u', caption: 7, key: 1, nonce: [] }))).toEqual({ url: 'u', caption: '' });
  for (const content of ['null', '[]', '{"kind":"poll"}']) expect(mapApiMessage(dto({ message_type: 'poll', content }), 'me').text).not.toContain('{');
});
