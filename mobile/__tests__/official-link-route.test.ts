import { expect, test } from 'bun:test';

import { officialLinkRoute, routeForUrl } from '@/data/official-link-route';

const hosts = ['zwo.example'];

test('cada tipo de link oficial abre o seu ecrã', () => {
  expect(officialLinkRoute({ type: 'invite', id: 'Ab3_x9' })).toBe('/i/Ab3_x9');
  expect(officialLinkRoute({ type: 'channel', id: 'c0ffee00' })).toBe('/channel-link/c0ffee00');
  expect(officialLinkRoute({ type: 'bot', id: 'b0t12345' })).toBe('/bot-link/b0t12345');
  expect(officialLinkRoute({ type: 'live', id: 'live-1234' })).toBe('/live-link/live-1234');
  expect(officialLinkRoute({ type: 'post', id: 'post-1234' })).toBe('/post/post-1234');
  expect(officialLinkRoute({ type: 'story', id: 'story-1234' })).toBe('/story/story-1234');
});

test('o link de um bot que pede uma conta abre as apps ligadas, e só esse', () => {
  expect(routeForUrl('https://zwo.example/b/github_bot?connect=github', hosts)).toBe('/connections?toolkit=github&bot=github_bot');
  expect(routeForUrl('https://zwo.example/b/github_bot?connect=../x', hosts)).toBe('/bot-link/github_bot');
  expect(routeForUrl('https://zwo.example/i/AbC_dE?connect=github', hosts)).toBe('/i/AbC_dE');
  expect(routeForUrl('https://evil.example/b/github_bot?connect=github', hosts)).toBeNull();
});

test('o código de um convite mantém as maiúsculas, o do perfil não', () => {
  expect(routeForUrl('zwosocial://i/AbC_dE', hosts)).toBe('/i/AbC_dE');
  expect(routeForUrl('https://zwo.example/p/Post_Id', hosts)).toBe('/post/Post_Id');
});

test('o que não é nosso não tem rota', () => {
  expect(routeForUrl('https://evil.example/p/Post_Id', hosts)).toBeNull();
  expect(routeForUrl('https://zwo.example/zz/Post_Id', hosts)).toBeNull();
  expect(routeForUrl(null, hosts)).toBeNull();
});
