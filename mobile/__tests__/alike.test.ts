import { expect, test } from 'bun:test';
import { alike } from '@/data/alike';

test('two rows that say the same are alike, and the smallest difference counts', () => {
  const row = () => ({ id: 'a', name: 'Ana', unreadCount: 0, avatarUri: undefined, counts: { messages: 1, stories: 0 }, outside: { app: 'instagram', at: ['x'] } });
  expect(alike(row(), row())).toBe(true);
  expect(alike(row(), { ...row(), unreadCount: 1 })).toBe(false);
  expect(alike(row(), { ...row(), counts: { messages: 2, stories: 0 } })).toBe(false);
  expect(alike(row(), { ...row(), counts: undefined })).toBe(false);
  expect(alike(row(), { ...row(), outside: { app: 'instagram', at: ['y'] } })).toBe(false);
  expect(alike({ a: undefined }, { b: undefined })).toBe(false);
  expect(alike(null, {})).toBe(false);
});
