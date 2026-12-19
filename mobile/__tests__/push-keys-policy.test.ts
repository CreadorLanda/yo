import { expect, test } from 'bun:test';

import {
  dmItemKey,
  dmItemValue,
  groupItemKey,
  groupItemValue,
  indexWith,
  lockChanges,
  lockItemKey,
  MAX_ITEMS,
  MAX_ROOTS,
  parseIndex,
} from '@/data/push-keys-policy';

test('names are the contract with the Swift extension', () => {
  expect(dmItemKey('u1')).toBe('pk.dm.u1');
  expect(groupItemKey('c1', 'u2', 3)).toBe('pk.g.c1.u2.3');
  expect(lockItemKey('c1')).toBe('pk.lock.c1');
});

test('a direct chat keeps its roots newest first, without repeats, capped', () => {
  expect(JSON.parse(dmItemValue('a', ['b', 'a', 'c']))).toEqual({ r: ['a', 'b', 'c'] });
  const many = Array.from({ length: 20 }, (_, i) => `r${i}`);
  expect(JSON.parse(dmItemValue('now', many)).r).toHaveLength(MAX_ROOTS);
  expect(JSON.parse(dmItemValue('now', many)).r[0]).toBe('now');
});

test('a group item holds one key', () => {
  expect(JSON.parse(groupItemValue('kk'))).toEqual({ k: 'kk' });
});

test('the index survives bad data and moves a repeated key to the end', () => {
  expect(parseIndex(null)).toEqual([]);
  expect(parseIndex('not json')).toEqual([]);
  expect(parseIndex('{"a":1}')).toEqual([]);
  expect(parseIndex('["a",1,"b"]')).toEqual(['a', 'b']);
  expect(indexWith(['a', 'b'], 'a')).toEqual({ index: ['b', 'a'], dropped: [] });
});

test('past the cap the oldest keys are dropped', () => {
  const full = Array.from({ length: MAX_ITEMS }, (_, i) => `k${i}`);
  const { index, dropped } = indexWith(full, 'new');
  expect(index).toHaveLength(MAX_ITEMS);
  expect(dropped).toEqual(['k0']);
  expect(index[index.length - 1]).toBe('new');
});

test('lock markers follow the chats locked now', () => {
  expect(lockChanges(['a', 'b'], ['b', 'c'])).toEqual({ add: ['c'], remove: ['a'] });
  expect(lockChanges([], [])).toEqual({ add: [], remove: [] });
});
