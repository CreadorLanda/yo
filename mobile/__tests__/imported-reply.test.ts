import { expect, mock, test } from 'bun:test';

import type { MessageDTO } from '../data/api/messages';
import type { Message } from '../data/mock';

mock.module('@/i18n', () => ({ t: (key: string) => key, getLocale: () => 'pt' }));
mock.module('../data/api/client', () => ({ api: {}, getBaseUrl: () => 'http://server' }));
mock.module('../data/file-bytes', () => ({ deleteTempFile: () => {}, readFileBytes: async () => new Uint8Array(), writeTempFile: async () => '' }));
mock.module('../data/crypto/media-crypto', () => ({ generateMediaKey: () => null, encryptMediaBytes: (b: unknown) => b }));
mock.module('../data/crypto', () => ({
  isEnvelope: () => false, isGroupEnvelope: () => false, decryptFromGroup: async () => null, decryptFromPeer: async () => null,
  requestMissingGroupKey: () => {}, syncGroupKeys: async () => {},
}));

const { quotedOf, readQuoted, sanitizeQuoted, withQuoted } = await import('../data/quoted');
const { nameQuotes, replyOfQuoted } = await import('../data/quoted-reply');
const { decodeTextBody, encodeTextBody, textOfBody, withLateCard } = await import('../data/link-preview');

const ME = '11111111-1111-4111-8111-111111111111';
const PEER = '22222222-2222-4222-8222-222222222222';
const REF = 'wa:33333333-3333-4333-8333-333333333333:7';

const imported = (over: Partial<Message>): Message =>
  ({ id: REF, text: '', fromMe: false, timestamp: '10:00', imported: 'whatsapp', ...over }) as Message;

test('a message of here is answered by its id, and nothing of it is copied', () => {
  expect(quotedOf({ ...imported({ id: '12', text: 'olá' }), imported: undefined }, ME, PEER)).toBeUndefined();
  expect(quotedOf(null, ME, PEER)).toBeUndefined();
});

test('the name the importer gave to someone never goes', () => {
  const q = quotedOf(imported({ text: 'até logo', senderName: 'Tia chata', senderId: 'wa:x:p1' }), ME, null);
  expect(q).toEqual({ text: 'até logo', ref: REF });
  expect(JSON.stringify(q)).not.toContain('Tia');
});

test('both sides read the same quote, each from their own side', () => {
  const body = encodeTextBody('sim', null, null, [], undefined, false, null, quotedOf(imported({ text: 'vens?' }), ME, PEER));
  expect(textOfBody(body)).toBe('sim');
  const q = readQuoted(body)!;
  expect(q).toEqual({ text: 'vens?', by: PEER, ref: REF });
  expect(decodeTextBody(body)).toEqual({ text: 'sim', quoted: q });
  // The importer can go to it; the other person does not have it.
  expect(replyOfQuoted(q, true, ME)).toMatchObject({ id: REF, fromMe: false, senderId: PEER, via: 'whatsapp' });
  expect(replyOfQuoted(q, false, PEER)).toMatchObject({ id: 'quoted', fromMe: true });
});

test('a photo, a voice note or a sticker is named in the language of whoever reads', () => {
  const sticker = quotedOf(imported({ attachment: { kind: 'sticker', uri: 'x' } as Message['attachment'] }), ME, PEER)!;
  expect(sticker).toMatchObject({ text: '', kind: 'sticker' });
  expect(replyOfQuoted(sticker, false, PEER)).toMatchObject({ text: 'chat.sticker', icon: 'happy' });
  const photo = quotedOf(imported({ text: 'a praia', media: { type: 'image', uri: 'x' } }), ME, PEER)!;
  expect(photo).toMatchObject({ text: 'a praia', kind: 'image' });
  // Its address and its key stay here.
  expect(Object.keys(photo).sort()).toEqual(['by', 'kind', 'ref', 'text']);
  expect(quotedOf(imported({ importNote: 'não incluída' }), ME, PEER)).toMatchObject({ text: 'não incluída' });
});

test('what is not words carries it beside the rest', () => {
  const q = { text: 'onde?', by: PEER };
  const body = withQuoted('{"kind":"location","lat":1}', q);
  expect(JSON.parse(body)).toEqual({ kind: 'location', lat: 1, quoted: q });
  expect(readQuoted(body)).toEqual(q);
  expect(withQuoted('{"a":1}', undefined)).toBe('{"a":1}');
});

test('a quote from another phone is checked', () => {
  expect(sanitizeQuoted({ text: '  ' })).toBeNull();
  expect(sanitizeQuoted({ text: 'x', kind: 'toString', by: 'me', ref: '12' })).toEqual({ text: 'x' });
  expect(Array.from(sanitizeQuoted({ text: '😀'.repeat(900) })!.text)).toHaveLength(300);
  expect(readQuoted('{"quoted"')).toBeNull();
  expect(readQuoted('isto é "quoted"')).toBeNull();
});

test('it stays when the card of a link comes after', () => {
  const link = 'https://example.com/a';
  const q = { text: 'qual?', by: PEER };
  const held = encodeTextBody(link, null, null, [], undefined, true, null, q);
  const late = encodeTextBody(link, { url: link, title: 'A', site: 'example.com' });
  expect(decodeTextBody(withLateCard(held, late))).toMatchObject({ quoted: q, preview: { title: 'A' } });
});

test('a quoted person is called as they are here', () => {
  const list = [{ ...imported({ id: '9' }), replyTo: replyOfQuoted({ text: 'x', by: PEER }, true, ME) }];
  expect(nameQuotes(list, () => 'Ana')[0].replyTo!.senderName).toBe('Ana');
  expect(nameQuotes(list, () => undefined)).toBe(list);
});

test('a reply read from the server has its quote, whatever it is', async () => {
  const { mapApiMessage } = await import('../data/message-map');
  const dto = (message_type: string, content: string) =>
    ({ id: 5, chat_id: 'c', sender_id: ME, content, message_type, created_at: '2026-12-27T10:00:00Z' }) as MessageDTO;
  const q = { text: 'vens?', by: PEER, ref: REF };
  const said = mapApiMessage(dto('text', encodeTextBody('sim', null, null, [], undefined, false, null, q)), PEER);
  expect(said).toMatchObject({ text: 'sim', quoted: q, replyTo: { text: 'vens?', fromMe: true } });
  const place = mapApiMessage(dto('location', withQuoted('{"kind":"location","lat":1,"lng":2}', q)), ME);
  expect(place.replyTo).toMatchObject({ id: REF, text: 'vens?', fromMe: false });
  expect(place.attachment).toEqual({ kind: 'location', lat: 1, lng: 2 } as never);
});
