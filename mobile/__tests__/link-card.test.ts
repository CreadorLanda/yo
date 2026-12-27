import { beforeEach, expect, mock, test } from 'bun:test';

import type { LinkPreview } from '@/data/link-preview';

/** O telemóvel de quem envia junta o cartão a uma mensagem que já seguiu. */
class ApiError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
  }
}
let page: LinkPreview | null;
let ready: LinkPreview | undefined;
let answers: (Error | null)[];
let reads: string[];
let puts: [string, number, string][];
let saved: [number, string][];
let epochs: string[];
mock.module('@/data/api/client', () => ({ ApiError }));
mock.module('@/data/api/messages', () => ({
  putMessageCard: async (...a: [string, number, string]) => {
    puts.push(a);
    const err = answers.shift();
    if (err) throw err;
  },
}));
mock.module('@/data/crypto', () => ({ invalidateGroupEpoch: (id: string) => epochs.push(id) }));
mock.module('@/data/db/messages', () => ({ saveLateCard: async (...a: [number, string]) => void saved.push(a) }));
mock.module('@/data/link-preview-fetch', () => ({
  fetchLinkPreview: async (url: string) => (reads.push(url), page),
  readyPreview: () => ready,
}));
mock.module('@/data/outbox-policy', () => ({
  isDefinitiveFailure: (e: { status?: number }) => !!e.status && e.status < 500,
  retryDelayMs: () => 0,
}));
const { addLinkCard, onLinkCard, resetLinkCards, withReadyCard } = await import('@/data/link-card');
const { decodeTextBody, encodeTextBody } = await import('@/data/link-preview');

const link = 'https://example.com/a';
const card: LinkPreview = { url: link, title: 'Exemplo', site: 'Example' };
const body = encodeTextBody(`veja ${link}`, null, null, [9], undefined, true);
const seal = async (chat: string, text: string) => `${chat}|${text}`;
const down = () => new ApiError(503, 'down');

beforeEach(() => {
  [page, ready, answers, reads, puts, saved, epochs] = [card, undefined, [], [], [], [], []];
  resetLinkCards();
});

test('lê a página, mostra o cartão e envia a mesma mensagem com ele, cifrada', async () => {
  const shown: unknown[] = [];
  const stop = onLinkCard('c1', (id, c) => shown.push([id, c, puts.length]));
  await addLinkCard('c1', 7, body, seal);
  stop();
  // Aparece aqui antes de o servidor o ter.
  expect(shown).toEqual([['7', card, 0]]);
  expect(puts).toHaveLength(1);
  const [chat, id, sealed] = puts[0];
  expect([chat, id]).toEqual(['c1', 7]);
  expect(decodeTextBody(sealed.slice(3))).toEqual({ text: `veja ${link}`, preview: card, replies: [9] });
  expect(saved).toEqual([[7, sealed.slice(3)]]);
});

test('uma mensagem que não espera por cartão não lê página nenhuma', async () => {
  await addLinkCard('c1', 7, `veja ${link}`, seal);
  await addLinkCard('c1', 8, encodeTextBody(link, card), seal);
  expect(reads).toEqual([]);
});

test('pedido duas vezes, faz-se uma', async () => {
  await Promise.all([addLinkCard('c1', 7, body, seal), addLinkCard('c1', 7, body, seal)]);
  await addLinkCard('c1', 7, body, seal);
  expect(puts).toHaveLength(1);
});

test('uma página sem cartão liberta o lugar, aqui e do outro lado, e não se volta a ler a cada visita', async () => {
  page = null;
  const shown: unknown[] = [];
  onLinkCard('c1', (id, c) => shown.push([id, c]));
  await addLinkCard('c1', 7, body, seal);
  await addLinkCard('c1', 7, body, seal);
  expect(shown).toEqual([['7', null]]);
  expect([reads.length, puts.length]).toEqual([1, 1]);
  expect(decodeTextBody(puts[0][2].slice(3))).toEqual({ text: `veja ${link}`, replies: [9] });
});

test('sem rede tenta de novo; se não conseguir, fica para a próxima visita', async () => {
  answers = [down(), new TypeError('Network request failed'), null];
  await addLinkCard('c1', 7, body, seal);
  expect([puts.length, saved.length]).toEqual([3, 1]);

  answers = [down(), down(), down(), down()];
  await addLinkCard('c1', 8, body, seal);
  expect([puts.length, saved.length]).toEqual([7, 1]);
  await addLinkCard('c1', 8, body, seal);
  expect([puts.length, saved.length]).toEqual([8, 2]);
});

test('editada ou apagada entretanto, não insiste', async () => {
  answers = [new ApiError(409, 'card_not_taken')];
  await addLinkCard('c1', 7, body, seal);
  expect(puts).toHaveLength(1);
});

test('o grupo mudou de membros: volta a cifrar para quem lá está', async () => {
  answers = [new ApiError(409, 'stale_group_epoch'), null];
  await addLinkCard('c1', 7, body, seal);
  expect([epochs, puts.length]).toEqual([['c1'], 2]);
});

test('se o cartão ficou pronto antes de a mensagem sair, seguem juntos', () => {
  expect(withReadyCard(body)).toBe(body);
  ready = card;
  expect(decodeTextBody(withReadyCard(body))).toEqual({ text: `veja ${link}`, preview: card, replies: [9] });
  expect(withReadyCard('olá')).toBe('olá');
});
