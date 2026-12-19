import { expect, test } from 'bun:test';

import { dropNetworkFailures } from '@/data/media-cache-policy';

test('só as falhas de rede voltam a ser tentadas', () => {
  const states = new Map<string, { status: string; reason?: string }>([
    ['a', { status: 'failed', reason: 'network' }],
    ['b', { status: 'failed', reason: 'expired' }],
    ['c', { status: 'failed', reason: 'decrypt' }],
    ['d', { status: 'ready' }],
    ['e', { status: 'downloading' }],
  ]);
  const next = dropNetworkFailures(states);
  expect(next && [...next.keys()]).toEqual(['b', 'c', 'd', 'e']);
});

test('sem falhas de rede não muda nada', () => {
  expect(dropNetworkFailures(new Map([['d', { status: 'ready' }]]))).toBeNull();
});
