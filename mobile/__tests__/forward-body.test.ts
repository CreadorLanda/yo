import { expect, mock, test } from 'bun:test';

import type { Message } from '@/data/mock';

/** What leaves the phone when a message is forwarded: the file goes with it, or there is nothing at the other end. */
const key = { key: 'k', nonce: 'n' };
mock.module('../data/api/client', () => ({ api: {}, getBaseUrl: () => 'http://server' }));
mock.module('../data/file-bytes', () => ({ deleteTempFile: () => {}, readFileBytes: async () => new Uint8Array(), writeTempFile: async () => '' }));
mock.module('../data/crypto/media-crypto', () => ({ generateMediaKey: () => key, encryptMediaBytes: (b: unknown) => b }));
const { copyText, forwardBody } = await import('../data/forward-body');
const { decodeMediaContent } = await import('../data/api/media');
const { decodeTextBody } = await import('../data/link-preview');
const { stickerAudioOf } = await import('../data/sticker-audio');

const [A, B] = ['11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222'];
const at = (id: string) => `http://server/api/media/${id}/file`;
const msg = (over: Partial<Message>): Message => ({ id: '7', text: '', fromMe: false, timestamp: '', ...over }) as Message;

test('words go as they were', () => {
  expect(forwardBody(msg({ text: 'olá' }))).toEqual({ type: 'text', body: 'olá', mediaIds: [] });
});

test('a link goes with the card it has', () => {
  const linkPreview = { url: 'https://example.com/a', title: 'Exemplo', site: 'Example' };
  expect(decodeTextBody(forwardBody(msg({ text: linkPreview.url, linkPreview }))!.body)).toEqual({ text: linkPreview.url, preview: linkPreview });
});

test('a photo, a video, a voice note and a GIF go with their file, its key, its size and its caption', () => {
  for (const type of ['image', 'video', 'audio'] as const) {
    const it = forwardBody(msg({ text: 'olha', media: { type, uri: at(A), key, width: 100, height: 80, durationSec: 3, gif: type === 'image' || undefined } }))!;
    expect(it).toMatchObject({ type, mediaIds: [A] });
    // By its path: the address of the server is not the same for everyone.
    expect(decodeMediaContent(it.body)).toEqual({ url: `/api/media/${A}/file`, caption: 'olha', ...key, w: 100, h: 80, ms: 3000, ...(type === 'image' ? { gif: true } : {}) });
  }
});

test('a GIF from the search goes as its link', () => {
  const url = 'https://static.klipy.com/a.webp';
  const it = forwardBody(msg({ media: { type: 'image', uri: url, gif: true, width: 320, height: 240 } }))!;
  expect(it).toMatchObject({ type: 'text', mediaIds: [] });
  expect(decodeTextBody(it.body)).toEqual({ text: '', gif: { url, w: 320, h: 240 } });
});

test('a sticker goes with its sound, and a document with its name', () => {
  const sticker = forwardBody(msg({ attachment: { kind: 'sticker', uri: at(A), audioUri: at(B), width: 1, height: 1 } }))!;
  expect(sticker).toMatchObject({ type: 'sticker', mediaIds: [A, B] });
  expect(decodeMediaContent(sticker.body)?.url).toBe(`/api/media/${A}/file`);
  expect(stickerAudioOf(sticker.body)).toBe(`/api/media/${B}/file`);
  const doc = forwardBody(msg({ attachment: { kind: 'document', name: 'notas.pdf', ext: 'PDF', sizeLabel: '', url: at(A), key } }))!;
  expect(doc).toMatchObject({ type: 'document', mediaIds: [A] });
  expect(decodeMediaContent(doc.body)).toEqual({ url: `/api/media/${A}/file`, caption: 'notas.pdf', ...key });
});

test('what is seen only once does not leave, not even its words, nor does what would arrive empty', () => {
  const photo = { type: 'image' as const, uri: at(A), key };
  const kept: Partial<Message>[] = [
    { text: 'x', viewOnce: true, media: photo },
    { text: 'x', viewOnce: true },
    { text: 'x', media: { type: 'image', uri: 'file:///a.jpg' } },
    { text: '' },
    { text: 'x', deletedAt: '2026-12-25T10:00:00Z' },
    { text: 'não deu para abrir', sealed: true },
    { text: '…' },
    { text: 'x', system: true },
    { attachment: { kind: 'location', place: 'Luanda', address: '' } },
    { attachment: { kind: 'poll', question: 'x', multi: false, options: [] } },
    { attachment: { kind: 'nudge' } },
    { attachment: { kind: 'document', name: 'a.pdf', ext: 'PDF', sizeLabel: '' } },
  ];
  for (const it of kept) expect([it, forwardBody(msg(it))]).toEqual([it, null]);
});

test('nor are the words of what is seen only once copied', () => {
  expect(copyText(msg({ text: 'olá' }))).toBe('olá');
  expect(copyText(msg({ text: 'segredo', viewOnce: true }))).toBe('');
});
