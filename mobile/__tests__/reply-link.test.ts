import { expect, mock, test } from 'bun:test';

import type { Message } from '../data/mock';

mock.module('@/i18n', () => ({ t: (key: string) => key }));

const { appendLinked, linkReplies, quotesOf } = await import('../data/reply-link');

const msg = (over: Partial<Message>): Message =>
  ({ id: 'x', text: '', fromMe: false, timestamp: '10:00', ...over }) as Message;

/**
 * The server returns only `reply_to_id` — it cannot return the quoted text,
 * because the text is encrypted and it never sees it. The quote has to be
 * rebuilt on the device, or a reply loses it the moment the optimistic bubble
 * is replaced by the confirmed one.
 */
test('constroi a citacao a partir do id', () => {
  const out = linkReplies([
    msg({ id: '10', text: 'a que horas?', senderName: 'Ana' }),
    msg({ id: '11', text: 'às oito', replyToId: 10, fromMe: true }),
  ]);
  expect(out[1].replyTo).toBeDefined();
  expect(out[1].replyTo!.text).toBe('a que horas?');
  expect(out[1].replyTo!.senderName).toBe('Ana');
  expect(out[1].replyTo!.fromMe).toBe(false);
});

test('nao toca numa citacao ja construida', () => {
  const existing = { id: '10', text: 'original', fromMe: false };
  const out = linkReplies([
    msg({ id: '10', text: 'mudou entretanto' }),
    msg({ id: '11', replyToId: 10, replyTo: existing }),
  ]);
  // A otimista ja tem a citacao certa; reconstrui-la seria trabalho a mais e
  // uma oportunidade de divergir.
  expect(out[1].replyTo).toBe(existing);
});

test('uma resposta a mensagem fora da pagina fica sem citacao, nao rebenta', () => {
  const out = linkReplies([msg({ id: '11', replyToId: 999 })]);
  expect(out[0].replyTo).toBeUndefined();
  expect(out[0].replyToId).toBe(999);
});

test('mensagens sem resposta passam intactas', () => {
  const input = [msg({ id: '1', text: 'olá' }), msg({ id: '2', text: 'adeus' })];
  const out = linkReplies(input);
  expect(out[0]).toBe(input[0]);
  expect(out[1]).toBe(input[1]);
});

test('uma resposta que chega ao vivo tambem leva a citacao (#367)', () => {
  const list = [msg({ id: '10', text: 'olá bot', fromMe: true })];
  const out = appendLinked(list, msg({ id: '11', text: 'You said: olá bot', replyToId: 10 }));
  expect(out).toHaveLength(2);
  expect(out[1].replyTo!.text).toBe('olá bot');
  expect(out[1].replyTo!.fromMe).toBe(true);
  // As anteriores ficam como estavam.
  expect(out[0]).toBe(list[0]);
});

test('ao vivo, uma resposta a algo fora da pagina fica sem citacao', () => {
  const out = appendLinked([msg({ id: '10' })], msg({ id: '12', replyToId: 3 }));
  expect(out[1].replyTo).toBeUndefined();
});

test('an answer to a photo or a voice note says what it answers', () => {
  const photo = msg({ id: '1', media: { type: 'image', uri: 'https://x/a.jpg', key: { key: 'k', nonce: 'n' }, mime: 'image/jpeg' } });
  const voice = msg({ id: '2', media: { type: 'audio', uri: 'https://x/b.m4a', durationSec: 9 } });
  const out = linkReplies([photo, voice, msg({ id: '3', replyToId: 1 }), msg({ id: '4', replyToId: 2 })]);
  expect(out[2].replyTo).toMatchObject({ text: 'chat.photo', icon: 'image', photo: { uri: 'https://x/a.jpg', key: { key: 'k', nonce: 'n' } } });
  expect(out[3].replyTo).toMatchObject({ text: 'chat.voice_message', icon: 'mic' });
  expect(out[3].replyTo!.photo).toBeUndefined();
});

test('a view-once photo never shows in the quote that answers it', () => {
  const once = msg({ id: '1', viewOnce: true, text: 'legenda', media: { type: 'image', uri: 'https://x/a.jpg' } });
  const [, answer] = linkReplies([once, msg({ id: '2', replyToId: 1 })]);
  expect(answer.replyTo!.photo).toBeUndefined();
  expect(answer.replyTo!.text).toBe('chat.view_once');
});

test('a deleted message is not quoted by what it said', () => {
  const [, answer] = linkReplies([msg({ id: '1', text: 'segredo', deletedAt: '2026-12-01T10:00:00Z' }), msg({ id: '2', replyToId: 1 })]);
  expect(answer.replyTo!.text).toBe('chat.deleted_other');
});

test('resposta a várias mensagens: uma citação por cada uma, pela ordem da conversa (#377)', () => {
  const out = linkReplies([
    msg({ id: '10', text: 'jantar?', senderName: 'Ana' }),
    msg({ id: '11', text: 'a que horas?', senderName: 'Rui' }),
    msg({ id: '12', text: 'onde?', senderName: 'Ana' }),
    msg({ id: '13', text: 'às oito, em casa', replyToId: 10, moreReplyIds: [11, 12] }),
  ]);
  expect(quotesOf(out[3]).map((q) => [q.id, q.text, q.senderName])).toEqual([
    ['10', 'jantar?', 'Ana'], ['11', 'a que horas?', 'Rui'], ['12', 'onde?', 'Ana'],
  ]);
  expect(quotesOf({ ...out[3], moreReplies: [out[3].replyTo!, ...out[3].moreReplies!] })).toHaveLength(3);
  // Ligar outra vez não muda nada, para a lista não voltar a desenhar.
  expect(linkReplies(out)[3]).toBe(out[3]);
});

test('uma citação que falta entra no seu lugar quando a página antiga carrega', () => {
  const reply = msg({ id: '13', replyToId: 10, moreReplyIds: [11, 12] });
  const some = linkReplies([msg({ id: '12', text: 'c' }), reply]);
  expect(quotesOf(some[1]).map((q) => q.id)).toEqual(['12']);
  const all = linkReplies([msg({ id: '10', text: 'a' }), msg({ id: '11', text: 'b' }), ...some]);
  expect(quotesOf(all[3]).map((q) => q.id)).toEqual(['10', '11', '12']);
});
