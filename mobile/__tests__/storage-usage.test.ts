import { expect, test } from 'bun:test';

import { storageByChat } from '@/data/storage-usage';

const a = '11111111-1111-1111-1111-111111111111';
const b = '22222222-2222-2222-2222-222222222222';
const c = '33333333-3333-3333-3333-333333333333';
const now = Date.parse('2027-03-01T00:00:00Z');
const body = (id: string) => JSON.stringify({ url: `/api/media/${id}/file` });
const files = new Map([[a, 100], [b, 20], [c, 3]]);

test('cada conversa conta os seus ficheiros e separa os recentes', () => {
  const { chats, other, total } = storageByChat(
    files,
    [
      { chatId: 'x', body: body(a), createdAt: '2027-02-28T00:00:00Z' },
      { chatId: 'x', body: body(b), createdAt: '2027-01-01T00:00:00Z' },
    ],
    now,
  );
  expect(chats.get('x')).toEqual({ bytes: 120, ids: [a, b], recentBytes: 100, recentIds: [a] });
  expect(other).toEqual({ bytes: 3, ids: [c], recentBytes: 0, recentIds: [] });
  expect(total).toBe(123);
});

test('um ficheiro em duas conversas não é de nenhuma', () => {
  const { chats, other } = storageByChat(
    files,
    [
      { chatId: 'x', body: body(a), createdAt: '2027-02-28T00:00:00Z' },
      { chatId: 'y', body: body(a), createdAt: '2027-02-28T00:00:00Z' },
    ],
    now,
  );
  expect(chats.size).toBe(0);
  expect(other.ids).toEqual([a, b, c]);
});

test('o mesmo ficheiro reenviado há pouco volta a poder ser transferido', () => {
  const { chats } = storageByChat(
    files,
    [
      { chatId: 'x', body: body(a), createdAt: '2026-01-01T00:00:00Z' },
      { chatId: 'x', body: body(a), createdAt: '2027-02-28T00:00:00Z' },
    ],
    now,
  );
  expect(chats.get('x')?.recentIds).toEqual([a]);
});
