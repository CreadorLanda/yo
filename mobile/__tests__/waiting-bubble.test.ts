import { expect, mock, test } from 'bun:test';

import type { PendingSend } from '@/data/db/messages';
import type { Message } from '@/data/mock';

/** A message on its way: what its bubble shows when the chat is opened again, and when the server answers. */
mock.module('../data/api/client', () => ({ api: {}, getBaseUrl: () => 'http://server' }));
mock.module('../data/file-bytes', () => ({ deleteTempFile: () => {}, readFileBytes: async () => new Uint8Array(), writeTempFile: async () => '' }));
mock.module('../data/crypto/media-crypto', () => ({ generateMediaKey: () => key, encryptMediaBytes: (b: unknown) => b }));
mock.module('../i18n', () => ({ t: (k: string) => k }));
const { waitingBubble, landed } = await import('../data/waiting-bubble');
const { encodeTextBody } = await import('../data/link-preview');

const key = { key: 'k', nonce: 'n' };
const FILE = '/api/media/11111111-1111-1111-1111-111111111111/file';
const url = 'https://static.klipy.com/a.webp';
const send = (over: Partial<PendingSend>) => ({ messageType: 'text', job: null, text: '', ...over }) as PendingSend;
const msg = (over: Partial<Message>) => ({ id: '7', text: '', fromMe: true, timestamp: '', ...over }) as Message;
const job = { kind: 'image' as const, uri: 'file:///a.gif', mimeType: 'image/gif', caption: 'olha', width: 320, height: 240, gif: true };

test('a GIF from the search that did not go yet is still a GIF', () => {
  expect(waitingBubble(send({ text: encodeTextBody('', null, null, [3], { url, w: 320, h: 240 }) }))).toEqual({
    text: '', moreReplyIds: [3], media: { type: 'image', uri: url, gif: true, width: 320, height: 240 },
  });
  expect(waitingBubble(send({ text: 'olá' }))).toEqual({ text: 'olá' });
});

test('a file that waits keeps its shape, and that it moves', () => {
  expect(waitingBubble(send({ text: 'olha', job })).media).toMatchObject({ type: 'image', uri: job.uri, gif: true, width: 320, height: 240 });
  const uploaded = { id: 'x', url: FILE, sizeBytes: 9, key };
  expect(waitingBubble(send({ job: { ...job, uploaded } })).media).toMatchObject({ uri: `http://server${FILE}`, key, sizeBytes: 9, mime: 'image/gif' });
  expect(waitingBubble(send({ job: { ...job, kind: 'document', name: 'a.pdf', doc: { ext: 'PDF', sizeLabel: '1 KB' } } })).attachment).toEqual({ kind: 'document', name: 'a.pdf', ext: 'PDF', sizeLabel: '1 KB' });
});

test('when it lands, what the bubble says stays, even if it says nothing', () => {
  const sealed = msg({ id: '9', text: '…' });
  const gif = { type: 'image' as const, uri: url, gif: true };
  expect(landed(sealed, msg({ media: gif }))).toMatchObject({ id: '9', text: '', media: gif });
  expect(landed(sealed, msg({ text: 'olá' })).text).toBe('olá');
  // Nobody was waiting for it here: it is what the server said.
  expect(landed(sealed, undefined)).toEqual(sealed);
});

test('a link card does not go from the screen as the message lands', () => {
  const linkPreview = { url: 'https://example.com/a', title: 'Exemplo', site: 'Example' };
  const sealed = msg({ id: '9', text: '…' });
  expect(landed(sealed, msg({ text: linkPreview.url, linkPreview }))).toMatchObject({ id: '9', text: linkPreview.url, linkPreview });
  // One still being made keeps its place, on the way and once it is there.
  const waits = waitingBubble(send({ text: encodeTextBody(linkPreview.url, null, null, undefined, undefined, true) }));
  expect(waits).toEqual({ text: linkPreview.url, linkWait: true });
  expect(landed(sealed, msg(waits)).linkWait).toBe(true);
});

test('and a file is from then on the one on the server', () => {
  const it = landed(msg({ id: '9', text: '…' }), msg({ media: { type: 'image', uri: job.uri, gif: true, width: 320 } }), { url: FILE, key, sizeBytes: 9 });
  expect(it.media).toEqual({ type: 'image', uri: `http://server${FILE}`, gif: true, width: 320, key, sizeBytes: 9 });
});

test('a reply to an imported message waits with its quote, and keeps it once it lands', () => {
  const quoted = { text: 'vens?', ref: 'wa:abc:7' };
  const words = waitingBubble(send({ text: encodeTextBody('sim', null, null, [], undefined, false, null, quoted) }));
  expect(words).toMatchObject({ text: 'sim', quoted, replyTo: { id: 'wa:abc:7', text: 'vens?' } });
  const job = { kind: 'image' as const, uri: 'file:///a.jpg', mimeType: 'image/jpeg', caption: '', quoted };
  expect(waitingBubble(send({ text: '', job }))).toMatchObject({ quoted, replyTo: { text: 'vens?' } });
  const sent = landed({ id: '9', text: '', fromMe: true, timestamp: '' }, { id: 't', fromMe: true, timestamp: '', ...words });
  expect(sent).toMatchObject({ id: '9', quoted, replyTo: { text: 'vens?' } });
});
