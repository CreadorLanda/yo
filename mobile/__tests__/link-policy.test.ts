import { expect, test } from 'bun:test';

import { findOfficialLink, normalizeUrl, officialHosts, officialLinkUrl, parseOfficialLink } from '@/data/link-policy';

const hosts = officialHosts({ linkHost: 'zwo.example', apiUrl: 'https://api.zwo.example' });

test('ordinary links are normalised and dangerous schemes refused', () => {
  expect(normalizeUrl('www.example.com/a')).toBe('https://www.example.com/a');
  expect(normalizeUrl('https://example.com')).toBe('https://example.com/');
  expect(normalizeUrl('javascript:alert(1)')).toBeNull();
  expect(normalizeUrl('file:///etc/passwd')).toBeNull();
  expect(normalizeUrl('intent://scan#Intent;end')).toBeNull();
  expect(normalizeUrl('ftp://example.com')).toBeNull();
  expect(normalizeUrl('two words')).toBeNull();
  expect(normalizeUrl('')).toBeNull();
});

test('every official link type is recognised on our hosts and in the app scheme', () => {
  const cases: [string, string, string][] = [
    ['https://zwo.example/i/Ab3_x9', 'invite', 'Ab3_x9'],
    ['https://zwo.example/c/news_ao', 'channel', 'news_ao'],
    ['https://api.zwo.example/u/ana', 'profile', 'ana'],
    ['https://zwo.example/b/dandarabot', 'bot', 'dandarabot'],
    ['https://zwo.example/l/5c1bc3eb-d2a3-47e4-b2ea-5aae1a265fde', 'live', '5c1bc3eb-d2a3-47e4-b2ea-5aae1a265fde'],
    ['zwo.example/p/post_1', 'post', 'post_1'],
    ['zwosocial://s/story_9', 'story', 'story_9'],
  ];
  for (const [url, type, id] of cases) {
    expect(parseOfficialLink(url, hosts)).toEqual({ type: type as never, id });
  }
});

test('lookalikes, other hosts and malformed paths are not official', () => {
  expect(parseOfficialLink('https://zwo.example.evil.com/i/abc', hosts)).toBeNull();
  expect(parseOfficialLink('https://evil.com/i/abc', hosts)).toBeNull();
  expect(parseOfficialLink('https://zwo.example/x/abc', hosts)).toBeNull();
  expect(parseOfficialLink('https://zwo.example/i/abc/extra', hosts)).toBeNull();
  expect(parseOfficialLink('https://zwo.example/i/a', hosts)).toBeNull();
  expect(parseOfficialLink('http://zwo.example/u/<script>', hosts)).toBeNull();
});

test('local development hosts never count as official', () => {
  expect(officialHosts({ apiUrl: 'http://192.168.240.1:8080' })).toEqual([]);
});

test('share URLs round-trip through the parser', () => {
  const url = officialLinkUrl({ type: 'invite', id: 'Ab3_x9' }, 'zwo.example');
  expect(url).toBe('https://zwo.example/i/Ab3_x9');
  expect(parseOfficialLink(url, hosts)).toEqual({ type: 'invite', id: 'Ab3_x9' });
});

test('the first invite link is found in a message, punctuation aside', () => {
  const share = 'Join "T512 tres" on ZwoSocial: zwosocial://i/tfqOx-uJ9a.';
  expect(findOfficialLink(share, 'invite', hosts)).toEqual({ type: 'invite', id: 'tfqOx-uJ9a', url: 'zwosocial://i/tfqOx-uJ9a' });
  expect(findOfficialLink('see https://zwo.example/u/ana then https://zwo.example/i/Ab3_x9!', 'invite', hosts)).toEqual({
    type: 'invite',
    id: 'Ab3_x9',
    url: 'https://zwo.example/i/Ab3_x9',
  });
  expect(findOfficialLink('https://evil.example/i/Ab3_x9', 'invite', hosts)).toBeNull();
  expect(findOfficialLink('no links here', 'invite', hosts)).toBeNull();
});

test('links on zwosocial.com, its www form and the old API host all open, and new ones use zwosocial.com', () => {
  const live = officialHosts({ linkHost: 'zwosocial.com', apiUrl: 'https://77-216-195-14.sslip.io' });
  expect(live[0]).toBe('zwosocial.com');
  expect(parseOfficialLink('https://zwosocial.com/i/Ab3x9K', live)).toEqual({ type: 'invite', id: 'Ab3x9K' });
  expect(parseOfficialLink('https://www.zwosocial.com/u/ana', live)).toEqual({ type: 'profile', id: 'ana' });
  expect(parseOfficialLink('https://77-216-195-14.sslip.io/i/Ab3x9K', live)).toEqual({ type: 'invite', id: 'Ab3x9K' });
  expect(officialLinkUrl({ type: 'invite', id: 'Ab3x9K' }, live[0])).toBe('https://zwosocial.com/i/Ab3x9K');
  expect(parseOfficialLink('https://zwosocial.com.evil.test/i/Ab3x9K', live)).toBeNull();
});

test('o link de uma criação encontra-se no meio das palavras, inteiro e sem o ponto final', () => {
  const hosts = ['zwosocial.com'];
  expect(findOfficialLink('Joga isto: https://zwosocial.com/z/ao.exemplo.corrida.', 'creation', hosts)).toEqual({ type: 'creation', id: 'ao.exemplo.corrida', url: 'https://zwosocial.com/z/ao.exemplo.corrida' });
  expect(findOfficialLink('zwosocial.com/z/ao.exemplo.corrida, anda', 'creation', hosts)?.id).toBe('ao.exemplo.corrida');
  expect(findOfficialLink('vê o https://zwosocial.com/z/@mussulo', 'maker', hosts)?.id).toBe('mussulo');
  expect(findOfficialLink('https://zwosocial.com/u/ana', 'creation', hosts)).toBeNull();
  // The other links are found as they were.
  expect(findOfficialLink('zwosocial.com/i/AbC_dE.', 'invite', hosts)?.id).toBe('AbC_dE');
});

test('o endereço de cada coisa volta a ser ela', () => {
  for (const link of [{ type: 'creation', id: 'ao.exemplo.corrida' }, { type: 'maker', id: 'mussulo' }, { type: 'computer', id: 'K7QD-93FM' }, { type: 'session', id: 'a1b2c3' }, { type: 'trial', id: 'Ab3x9K' }] as const) {
    expect(parseOfficialLink(officialLinkUrl(link, 'zwosocial.com'), ['zwosocial.com'])).toEqual(link);
  }
});
