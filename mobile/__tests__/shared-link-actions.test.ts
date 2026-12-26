import { expect, test } from 'bun:test';

import { botLinkAction, liveElapsed, liveLinkAction } from '@/data/shared-link-actions';

test('o dono abre a gestão; os outros conversam, salvo bot suspenso', () => {
  expect(botLinkAction({ owner_id: 'u1' }, 'u1')).toBe('manage');
  expect(botLinkAction({ owner_id: 'u1' }, 'u2')).toBe('chat');
  expect(botLinkAction({ owner_id: 'u1', suspended: true }, 'u2')).toBe('unavailable');
  expect(botLinkAction({ owner_id: 'u1' }, null)).toBe('chat');
  // Whose it is is told to its owner alone.
  expect(botLinkAction({}, 'u1')).toBe('chat');
});

test('um live que terminou não se pode ver', () => {
  expect(liveLinkAction({})).toBe('watch');
  expect(liveLinkAction({ ended_at: '2026-12-19T10:00:00Z' })).toBe('ended');
});

test('o tempo de um live', () => {
  const t0 = Date.parse('2026-12-19T10:00:00Z');
  expect(liveElapsed('2026-12-19T09:54:51Z', t0)).toBe('5:09');
  expect(liveElapsed('2026-12-19T08:54:51Z', t0)).toBe('1:05:09');
  expect(liveElapsed('2026-12-19T10:00:05Z', t0)).toBe('0:00');
});
