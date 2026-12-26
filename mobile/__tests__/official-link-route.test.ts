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

test('o que as pessoas fazem abre a galeria, quem o fez, e os três códigos', () => {
  expect(routeForUrl('https://zwo.example/z/ao.exemplo.corrida', hosts)).toBe('/gallery/ao.exemplo.corrida');
  expect(routeForUrl('https://zwo.example/z/papagaio', hosts)).toBe('/gallery/papagaio');
  expect(routeForUrl('https://zwo.example/z/@Mussulo', hosts)).toBe('/gallery/by/mussulo');
  expect(routeForUrl('https://zwo.example/z/login/K7QD-93FM', hosts)).toBe('/developer/login/K7QD-93FM');
  expect(routeForUrl('zwosocial://z/dev/7d1e6d1c-6a4a-4a77-9c56-0f1f7a4b1c2d', hosts)).toBe('/developer/preview/7d1e6d1c-6a4a-4a77-9c56-0f1f7a4b1c2d');
  expect(routeForUrl('https://zwo.example/z/test/Ab3x9K_Ab3x9K', hosts)).toBe('/testing/invite/Ab3x9K_Ab3x9K');
});

test('um endereço parecido não abre nada', () => {
  for (const path of ['z/AO..corrida', 'z/index.json', 'z/login', 'z/@', 'z/@a', 'z/@muito%2F..%2Flonge', 'z/login/', 'z/login/a/b', 'z/install/K7QD-93FM', 'z/dev/%2e%2e%2fgallery', 'z/%E0%A4%A']) {
    expect([path, routeForUrl(`https://zwo.example/${path}`, hosts)]).toEqual([path, null]);
  }
  expect(routeForUrl('https://evil.example/z/ao.exemplo.corrida', hosts)).toBeNull();
});

test('the page with everything has a way into the gallery', () => {
  const hosts = ['zwosocial.com'];
  for (const way of ['zwosocial://z/', 'zwosocial://z', 'https://zwosocial.com/z', 'https://zwosocial.com/z/']) expect([way, routeForUrl(way, hosts)]).toEqual([way, '/gallery']);
  for (const other of ['https://zwosocial.com/', 'https://zwosocial.com/z/index.json', 'https://evil.example/z']) expect([other, routeForUrl(other, hosts)]).toEqual([other, null]);
});
