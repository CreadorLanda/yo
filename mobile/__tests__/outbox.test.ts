import { expect, test } from 'bun:test';

import { isDefinitiveFailure, retryDelayMs } from '@/data/outbox-policy';

/**
 * When a queued send stops trying. Kept as pure functions so this is
 * checkable without a database or a network — the retry loop itself
 * (data/outbox.ts) needs both.
 */
const http = (status: number) => ({ status });

test('sem resposta do servidor nunca desiste', () => {
  expect(isDefinitiveFailure(new TypeError('Network request failed'))).toBe(false);
  expect(isDefinitiveFailure(undefined)).toBe(false);
  expect(isDefinitiveFailure(http(500))).toBe(false);
  expect(isDefinitiveFailure(http(503))).toBe(false);
});

test('401, 408 e 429 voltam a tentar', () => {
  for (const s of [401, 408, 429]) expect(isDefinitiveFailure(http(s))).toBe(false);
});

test('outros 4xx são definitivos', () => {
  for (const s of [400, 403, 404, 413]) expect(isDefinitiveFailure(http(s))).toBe(true);
});

test('o intervalo duplica de 2 s até 60 s', () => {
  expect(retryDelayMs(1)).toBe(2_000);
  expect(retryDelayMs(2)).toBe(4_000);
  expect(retryDelayMs(3)).toBe(8_000);
  expect(retryDelayMs(6)).toBe(60_000);
  expect(retryDelayMs(500)).toBe(60_000);
  expect(retryDelayMs(0)).toBe(2_000);
});
