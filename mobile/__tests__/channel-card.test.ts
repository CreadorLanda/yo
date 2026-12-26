import { beforeEach, expect, mock, test } from 'bun:test';

import type { LinkPreview } from '@/data/link-preview';
import type { ChannelPost } from '@/data/mock';

/** O cartão do link de um post de canal. */
let page: LinkPreview | null;
let answers: (Error | null)[];
let reads: string[];
let puts: [string, Record<string, unknown>][];
let uploads: string[];
let temp: string[];
let noUpload: boolean;
const status = (code: number) => Object.assign(new Error(String(code)), { status: code });
mock.module('@/data/api/media', () => ({
  mediaFileURL: (p: string) => `http://server${p}`,
  uploadMedia: async ({ uri }: { uri: string }) => {
    uploads.push(uri);
    if (noUpload) throw new Error('disk full');
    return { url: PICTURE };
  },
}));
mock.module('@/data/api/channels', () => ({
  setPostCard: async (id: string, body: Record<string, unknown>) => {
    puts.push([id, { ...body }]);
    const err = answers.shift();
    if (err) throw err;
  },
}));
mock.module('@/data/file-bytes', () => ({
  writeTempFile: async (_: string, bytes: Uint8Array) => (temp.push(`+${bytes.length}`), 'file:///t.jpg'),
  deleteTempFile: (uri: string) => temp.push(`-${uri}`),
}));
mock.module('@/data/link-preview-fetch', () => ({ fetchLinkPreview: async (url: string) => (reads.push(url), page) }));
mock.module('@/data/outbox-policy', () => ({
  isDefinitiveFailure: (e: { status?: number }) => !!e.status && e.status < 500,
  retryDelayMs: () => 0,
}));
const { cardOf, lacksCard, postCard } = await import('@/data/channel-card');
const { addMissingCards, addPostCard, resetPostCards } = await import('@/data/channel-card-send');

const PICTURE = '/api/media/11111111-1111-1111-1111-111111111111/file';
const link = 'https://example.com/a';
const card: LinkPreview = { url: link, title: 'Exemplo', site: 'Example', image: 'data:image/jpeg;base64,AAAA' };
const post = (over: Partial<ChannelPost>) =>
  ({ id: 'p1', text: link, timestamp: '', views: 0, authorId: 'eu', createdAt: new Date().toISOString(), ...over }) as ChannelPost;

beforeEach(() => {
  [page, answers, reads, puts, uploads, temp] = [card, [], [], [], [], []];
  noUpload = false;
  resetPostCards();
});

test('só mostra imagens do nosso servidor', () => {
  expect(postCard({ url: link, title: 'T', image: PICTURE })?.image).toBe(`http://server${PICTURE}`);
  for (const image of ['https://example.com/pixel.png', `https://example.com${PICTURE}`, `${PICTURE}/../x`, 'data:image/jpeg;base64,AAAA', 7]) {
    expect(postCard({ url: link, title: 'T', image })?.image).toBeUndefined();
  }
  expect(postCard({ url: 'javascript:alert(1)', title: 'T' })).toBeUndefined();
  expect(postCard(null)).toBeUndefined();
});

test('o cartão só vale enquanto o link for o do texto', () => {
  expect(cardOf({ text: `veja ${link}`, linkPreview: card })).toBe(card);
  expect(cardOf({ text: 'veja https://outro.example', linkPreview: card })).toBeUndefined();
  expect(cardOf({ text: 'sem link', linkPreview: card })).toBeUndefined();
});

test('o post recebe o cartão, com a imagem guardada no nosso servidor', async () => {
  const shown: unknown[] = [];
  await addPostCard('p1', link, (c) => shown.push(c, puts.length));
  expect(shown).toEqual([card, 0]);
  expect(puts).toEqual([['p1', { url: link, title: 'Exemplo', site: 'Example', image: PICTURE }]]);
  expect(temp).toEqual(['+3', '-file:///t.jpg']);
  // Editado para outro link, e de volta ao primeiro: um cartão de cada vez.
  await addPostCard('p1', 'https://outro.example/b', () => {});
  await addPostCard('p1', link, () => {});
  expect(reads).toEqual([link, 'https://outro.example/b', link]);
});

test('pedido duas vezes ao mesmo tempo, faz-se um', async () => {
  await Promise.all([addPostCard('p1', link, () => {}), addPostCard('p1', link, () => {})]);
  expect([reads.length, puts.length]).toEqual([1, 1]);
});

test('sem rede tenta de novo, sem voltar a enviar a imagem', async () => {
  answers = [new TypeError('Network request failed'), status(503), null];
  await addPostCard('p1', link, () => {});
  expect([puts.length, uploads.length]).toEqual([3, 1]);
});

test('se o servidor recusar a imagem, ficam as palavras do cartão', async () => {
  answers = [status(400), null];
  await addPostCard('p1', link, () => {});
  expect(puts.map(([, b]) => 'image' in b && b.image)).toEqual([PICTURE, false]);
});

test('se a imagem não seguir, o cartão segue sem ela', async () => {
  noUpload = true;
  await addPostCard('p1', link, () => {});
  expect(puts).toEqual([['p1', { url: link, title: 'Exemplo', site: 'Example' }]]);
});

test('uma página sem cartão liberta o lugar', async () => {
  page = null;
  const shown: unknown[] = [];
  await addPostCard('p1', link, (c) => shown.push(c));
  // Quem segue o canal deixa de esperar.
  expect([shown, puts]).toEqual([[null], [['p1', {}]]]);
});

test('completa os meus posts do último dia que ficaram sem cartão, e só esses', async () => {
  expect(lacksCard(post({}), 'eu')).toBe(true);
  const others = [
    post({ id: 'a', authorId: 'ana' }),
    post({ id: 'b', text: 'sem link' }),
    post({ id: 'c', linkPreview: card }),
    post({ id: 'd', type: 'game' }),
    post({ id: 'e', createdAt: new Date(Date.now() - 25 * 3_600_000).toISOString() }),
  ];
  for (const p of others) expect([p.id, lacksCard(p, 'eu')]).toEqual([p.id, false]);
  const shown: string[] = [];
  addMissingCards([post({}), ...others], 'eu', (id) => shown.push(id));
  await new Promise((r) => setTimeout(r, 20));
  expect([shown, puts.map(([id]) => id)]).toEqual([['p1'], ['p1']]);
  // Ninguém está à espera de um cartão para um post antigo: sem cartão, nada se envia.
  [page, puts] = [null, []];
  addMissingCards([post({ id: 'p2' })], 'eu', () => {});
  await new Promise((r) => setTimeout(r, 20));
  expect(puts).toEqual([]);
});
