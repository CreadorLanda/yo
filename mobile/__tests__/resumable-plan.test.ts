import { expect, test } from 'bun:test';

import {
  RESUMABLE_FROM_BYTES,
  judgeChunk,
  nextChunkLength,
  retryDelayMs,
  shouldResume,
} from '@/data/resumable-plan';

test('só ficheiros locais e grandes vão aos blocos', () => {
  expect(shouldResume('file:///a/b.mp4', RESUMABLE_FROM_BYTES + 1)).toBe(true);
  expect(shouldResume('file:///a/b.mp4', RESUMABLE_FROM_BYTES)).toBe(false);
  expect(shouldResume('file:///a/b.mp4', null)).toBe(false);
  expect(shouldResume('content://media/1', 99_000_000)).toBe(false);
});

test('o último bloco leva só o que falta', () => {
  expect(nextChunkLength(0, 20, 8)).toBe(8);
  expect(nextChunkLength(16, 20, 8)).toBe(4);
  expect(nextChunkLength(20, 20, 8)).toBe(0);
});

test('uma resposta boa avança; o 409 diz onde continuar', () => {
  expect(judgeChunk(200, { offset: 8 }, 8, 0)).toEqual({ kind: 'ok', offset: 8 });
  expect(judgeChunk(200, null, 8, 16)).toEqual({ kind: 'ok', offset: 24 });
  expect(judgeChunk(409, { offset: 1000 }, 8, 0)).toEqual({ kind: 'resync', offset: 1000 });
  expect(judgeChunk(400, { offset: 3 }, 8, 0)).toEqual({ kind: 'resync', offset: 3 });
});

test('falhas de rede e de servidor repetem; um erro do pedido não', () => {
  for (const s of [0, 408, 429, 500, 502, 503]) expect(judgeChunk(s, null, 8, 0)).toEqual({ kind: 'retry' });
  for (const s of [401, 403, 404, 413]) expect(judgeChunk(s, null, 8, 0)).toEqual({ kind: 'fatal' });
  expect(judgeChunk(409, null, 8, 0)).toEqual({ kind: 'fatal' });
});

test('a espera cresce e para nos 8 s', () => {
  expect([0, 1, 2, 3, 4, 5, 9].map(retryDelayMs)).toEqual([500, 1000, 2000, 4000, 8000, 8000, 8000]);
});
