import { expect, test } from 'bun:test';

import { REQUEST_EVERY_MS, takeRequestSlot } from '@/data/crypto/key-request-policy';

test('só se pede a chave uma vez por intervalo, por grupo e remetente', () => {
  const last = new Map<string, number>();
  expect(takeRequestSlot(last, 'g1.alice', 1_000)).toBe(true);
  expect(takeRequestSlot(last, 'g1.alice', 1_000 + REQUEST_EVERY_MS - 1)).toBe(false);
  expect(takeRequestSlot(last, 'g1.alice', 1_000 + REQUEST_EVERY_MS)).toBe(true);
});

test('outro remetente ou outro grupo tem o seu próprio intervalo', () => {
  const last = new Map<string, number>();
  expect(takeRequestSlot(last, 'g1.alice', 0)).toBe(true);
  expect(takeRequestSlot(last, 'g1.bob', 0)).toBe(true);
  expect(takeRequestSlot(last, 'g2.alice', 0)).toBe(true);
});
