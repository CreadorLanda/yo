import { expect, test } from 'bun:test';

import type { MessageDTO } from '@/data/api/messages';
import { timeFitsInline } from '@/data/bubble-layout';
import { cardWaitLeft, decodeTextBody, encodeTextBody, lateCard, textOfBody, withLateCard } from '@/data/link-preview';
import { openedBody, reusableBody } from '@/data/message-sync';
import type { Message } from '@/data/mock';

/** Uma mensagem que seguiu sem o cartão do link, e o cartão que chega depois. */
const link = 'https://example.com/a';
const card = { url: link, title: 'Exemplo', site: 'Example' };
const waits = (text: string) => encodeTextBody(text, null, null, undefined, undefined, true);

test('a card that comes late does not take the mod from the message', () => {
  const mod = { id: 'ao.neto.dado', v: '1.2.0', n: 'Dado' };
  const held = encodeTextBody(link, null, null, undefined, undefined, true, mod);
  expect(decodeTextBody(withLateCard(held, encodeTextBody(link, card)))).toMatchObject({ mod, preview: { url: card.url } });
});

test('diz que o cartão vem a caminho, e só quando há um link', () => {
  const body = waits(`veja ${link}`);
  expect(decodeTextBody(body)).toEqual({ text: `veja ${link}`, waits: true });
  expect(textOfBody(body)).toBe(`veja ${link}`);
  // Sem link não há nada para esperar, e o corpo é o texto, como sempre foi.
  expect(waits('bom dia')).toBe('bom dia');
  // Já com o cartão, não espera por outro.
  expect(decodeTextBody(encodeTextBody(link, card, null, undefined, undefined, true)).waits).toBeUndefined();
  expect(decodeTextBody('{"zl1":{"text":"bom dia","wait":1}}')).toEqual({ text: 'bom dia' });
});

test('o cartão junta-se às palavras que já estavam, e às respostas', () => {
  const held = encodeTextBody(`veja ${link}`, null, null, [4, 5], undefined, true);
  expect(decodeTextBody(withLateCard(held, encodeTextBody(`veja ${link}`, card)))).toEqual({
    text: `veja ${link}`, preview: card, replies: [4, 5],
  });
});

test('uma página sem cartão: deixa-se de esperar', () => {
  const held = encodeTextBody(`veja ${link}`, null, null, [4, 5], undefined, true);
  expect(decodeTextBody(withLateCard(held, encodeTextBody(`veja ${link}`, null, null, [4, 5])))).toEqual({ text: `veja ${link}`, replies: [4, 5] });
  expect(withLateCard(waits(link), link)).toBe(link);
  expect(lateCard(link, link)).toEqual({});
  expect(lateCard(link, waits(link))).toBeNull();
});

test('uma mensagem não muda de palavras por esta via', () => {
  const held = waits(`veja ${link}`);
  const swapped = withLateCard(held, encodeTextBody(`transfira para ${link}`, card));
  expect(decodeTextBody(swapped).text).toBe(`veja ${link}`);
  // Nem recebe o cartão de outro link, nem um que não se abriu.
  expect(withLateCard(held, encodeTextBody('https://outro.example', { ...card, url: 'https://outro.example/' }))).toBe(held);
  expect(withLateCard(held, '[encrypted message — cannot decrypt]')).toBe(held);
  // Quem não ficou à espera não aceita nada.
  expect(withLateCard(`veja ${link}`, encodeTextBody(`veja ${link}`, card))).toBe(`veja ${link}`);
});

test('ao abrir a conversa, só se volta a abrir o que ficou à espera', () => {
  const dto = (over: Partial<MessageDTO>) => ({ id: 1, chat_id: 'c', content: 'soc1.x', message_type: 'text', created_at: '', ...over }) as MessageDTO;
  const held = dto({ content: waits(link) });
  expect(reusableBody(dto({}), held)).toBe(held.content);
  expect(reusableBody(dto({ card_at: 'agora' }), held)).toBeNull();
  const done = dto({ content: encodeTextBody(link, card) });
  expect(reusableBody(dto({ card_at: 'agora' }), done)).toBe(done.content);

  const late = encodeTextBody(`outra coisa ${link}`, card);
  expect(decodeTextBody(openedBody(dto({ card_at: 'agora' }), held, late))).toEqual({ text: link, preview: card });
  // Editada: vale o que lá está agora. Nunca lida: não há com que comparar.
  expect(openedBody(dto({ card_at: 'agora', edited_at: 'depois' }), held, late)).toBe(late);
  expect(openedBody(dto({ card_at: 'agora' }), undefined, late)).toBe(late);
  expect(openedBody(dto({ card_at: 'agora' }), dto({ content: '[encrypted]' }), late)).toBe(late);
});

test('o lugar do cartão guarda-se durante vinte segundos, seja qual for o relógio', () => {
  const now = Date.parse('2026-12-26T12:00:00Z');
  const ago = (s: number) => new Date(now - s * 1000).toISOString();
  expect(cardWaitLeft(ago(0), now)).toBe(20_000);
  expect(cardWaitLeft(ago(15), now)).toBe(5_000);
  expect(cardWaitLeft(ago(60), now)).toBe(0);
  // O telemóvel está atrasado uma hora: espera uma vez, não uma hora.
  expect(cardWaitLeft(ago(-3600), now)).toBe(20_000);
  expect(cardWaitLeft(undefined, now)).toBe(0);
});

test('a hora fica por baixo do cartão que ainda não chegou', () => {
  expect(timeFitsInline({ text: link } as Message)).toBe(true);
  expect(timeFitsInline({ text: link, linkWait: true } as Message)).toBe(false);
});
