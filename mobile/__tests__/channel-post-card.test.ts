import { expect, mock, test } from 'bun:test';

import type { ChannelPostDTO } from '@/data/api/channels';
import type { LinkPreview } from '@/data/link-preview';

/** O cartão de um post no canal que está aberto: o do autor e o de quem segue. */
const CH = '11111111-1111-1111-1111-111111111111';
const A = 'https://example.com/a';
const B = 'https://outro.example/b';
const card = (url: string): LinkPreview => ({ url, title: `Cartão de ${url}`, site: 'Exemplo' });

let page: (LinkPreview | null)[] = [];
const sent: string[] = [];
const post = (over: Partial<ChannelPostDTO>): ChannelPostDTO =>
  ({ id: 'p1', channel_id: CH, author_id: 'eu', text: `veja ${A}`, post_type: 'text', views: 0, created_at: new Date().toISOString(), ...over }) as ChannelPostDTO;

mock.module('@/data/api/client', () => ({
  ApiError: class extends Error {},
  api: {
    get: async () => ({ id: CH, name: 'Kitanda', handle: 'kitanda', role: 'owner', posts: [] }),
    post: async (path: string, body: { card_pending?: boolean; text: string }) => {
      sent.push(`${path.split('/').pop()} ${body.card_pending}`);
      return post({ text: body.text, card_pending: body.card_pending });
    },
    put: async (path: string, body: { url?: string }) => void sent.push(`${path.split('/').pop()} ${body.url}`),
  },
}));
mock.module('@/i18n', () => ({ t: (key: string) => key }));
mock.module('@/data/api/media', () => ({ mediaFileURL: (p: string) => p, uploadMedia: async () => ({ url: '' }) }));
mock.module('@/data/file-bytes', () => ({ writeTempFile: async () => '', deleteTempFile: () => {} }));
mock.module('@/data/link-preview-fetch', () => ({ fetchLinkPreview: async () => (await new Promise((r) => setTimeout(r, 5)), page.shift() ?? null) }));
const store = await import('@/data/channel-store');

const now = () => store.getChannel(CH)!.posts[0];
const settle = () => new Promise((r) => setTimeout(r, 20));

test('o post segue logo, avisa que o cartão vem a caminho, e recebe-o', async () => {
  await store.refreshChannel(CH);
  page = [card(A)];
  await store.publishChannelPost(CH, { text: `veja ${A}` });
  expect(now().linkWait).toBe(true);
  await settle();
  expect(now()).toMatchObject({ linkPreview: card(A) });
  expect(now().linkWait).toBeUndefined();
  expect(sent).toEqual(['posts true', `link-preview ${A}`]);
  // A notícia do meu próprio post pode chegar depois do cartão.
  store.mergeChannelPost(CH, post({ card_pending: true }));
  expect(now().linkPreview).toEqual(card(A));
});

test('editar o link faz outro cartão, e as palavras novas ficam', async () => {
  // Como o ecrã faz: as palavras primeiro, e o cartão quando o servidor as tem.
  const edit = (text: string) => {
    const was = now();
    store.updateStorePost(CH, was.id, (p) => ({ ...p, text }));
    store.postEdited(CH, was, text);
  };
  page = [card(B)];
  edit(`afinal ${B}`);
  await settle();
  expect(now()).toMatchObject({ text: `afinal ${B}`, linkPreview: card(B) });
  // Só mudaram as palavras: o cartão é o mesmo e a página não se lê outra vez.
  edit(`então ${B}`);
  await settle();
  expect([now().text, now().linkPreview]).toEqual([`então ${B}`, card(B)]);
  expect(sent.filter((s) => s.startsWith('link-preview'))).toHaveLength(2);
});

test('quem segue o canal recebe o cartão, ou deixa de esperar', () => {
  store.mergeChannelPost(CH, post({ id: 'p2', author_id: 'ana', card_pending: true, created_at: '2099-01-01T00:00:00Z' }));
  expect(now()).toMatchObject({ id: 'p2', linkWait: true });
  // De uma edição que este telemóvel ainda não viu: não toma o lugar do que é do texto.
  store.applyPostCard(CH, { post_id: 'p2', link_preview: card(B) });
  expect(now().linkPreview).toBeUndefined();
  store.applyPostCard(CH, { post_id: 'p2', link_preview: card(A) });
  expect(now()).toMatchObject({ linkPreview: card(A) });
  store.mergeChannelPost(CH, post({ id: 'p3', author_id: 'ana', card_pending: true, created_at: '2099-01-02T00:00:00Z' }));
  store.applyPostCard(CH, { post_id: 'p3', link_preview: null });
  expect([now().id, now().linkWait, now().linkPreview]).toEqual(['p3', undefined, undefined]);
});
