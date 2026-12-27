import { expect, test } from 'bun:test';

import { tokenExpired } from '@/data/token-expiry';

const jwt = (payload: object) => `h.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.s`;

test('a token past its time is renewed before the socket uses it', () => {
  const now = 1_000_000_000;
  expect(tokenExpired(jwt({ exp: now / 1000 - 1 }), now)).toBe(true);
  expect(tokenExpired(jwt({ exp: now / 1000 + 5 }), now)).toBe(true);
  expect(tokenExpired(jwt({ exp: now / 1000 + 600 }), now)).toBe(false);
});

test('one that cannot be read is left to the server', () => {
  expect(tokenExpired('rubbish')).toBe(false);
  expect(tokenExpired(jwt({}))).toBe(false);
});
