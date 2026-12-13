import { expect, test } from 'bun:test';

import { anonInviteLink, anonInviteToken } from '@/data/anon-link';

const TOKEN = 'AbC_123-xyzAbC_123-xyz12';

test('invite links round-trip through the app scheme and our host', () => {
  expect(anonInviteToken(anonInviteLink(TOKEN, ''), [])).toBe(TOKEN);
  expect(anonInviteToken(anonInviteLink(TOKEN, 'zwo.example'), ['zwo.example'])).toBe(TOKEN);
  expect(anonInviteToken(`  ${TOKEN}  `, [])).toBe(TOKEN);
});

test('anything else is refused', () => {
  expect(anonInviteToken(`https://evil.example/a/${TOKEN}`, ['zwo.example'])).toBeNull();
  expect(anonInviteToken(`zwosocial://u/${TOKEN}`, [])).toBeNull();
  expect(anonInviteToken('zwosocial://a/short', [])).toBeNull();
  expect(anonInviteToken('hello there', [])).toBeNull();
});
