import { expect, test } from 'bun:test';

import { lastSeenWhen } from '@/data/last-seen';

const now = new Date(2026, 11, 19, 15, 0, 0); // 19 Dec 2026, 15:00 local

test('hoje, ontem e uma data', () => {
  expect(lastSeenWhen(new Date(2026, 11, 19, 9, 30).toISOString(), now)?.kind).toBe('today');
  expect(lastSeenWhen(new Date(2026, 11, 18, 23, 59).toISOString(), now)?.kind).toBe('yesterday');
  expect(lastSeenWhen(new Date(2026, 11, 10, 12, 0).toISOString(), now)?.kind).toBe('date');
});

test('uma data inválida não mostra nada', () => {
  expect(lastSeenWhen('nope', now)).toBeNull();
});
