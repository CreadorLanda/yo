import { expect, test } from 'bun:test';

import { chooseVideoMode, posterPath, streamHeaders } from '@/data/video-stream-policy';

test('o que já está na cache toca da cache', () => {
  expect(chooseVideoMode({ cacheReady: true, hasToken: true, streamFailed: false })).toBe('local');
  expect(chooseVideoMode({ cacheReady: true, hasToken: false, streamFailed: true })).toBe('local');
});

test('sem cache toca do servidor, com o login', () => {
  expect(chooseVideoMode({ cacheReady: false, hasToken: true, streamFailed: false })).toBe('stream');
  expect(chooseVideoMode({ cacheReady: false, hasToken: false, streamFailed: false })).toBe('wait');
});

test('um vídeo que já está a tocar do servidor não troca de ficheiro a meio', () => {
  expect(chooseVideoMode({ cacheReady: true, hasToken: true, streamFailed: false, streaming: true })).toBe('stream');
  // Se o streaming falhou, o ficheiro guardado é a saída.
  expect(chooseVideoMode({ cacheReady: true, hasToken: true, streamFailed: true, streaming: true })).toBe('local');
});

test('se o streaming falha, descarrega como antes', () => {
  expect(chooseVideoMode({ cacheReady: false, hasToken: true, streamFailed: true })).toBe('cache');
});

test('o login vai no cabeçalho', () => {
  expect(streamHeaders('abc')).toEqual({ Authorization: 'Bearer abc' });
});

test('a capa deriva do próprio URL do vídeo', () => {
  const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
  expect(posterPath(`/api/media/${id}/file`)).toBe(`/api/media/${id}/poster`);
  expect(posterPath(`https://x.test/api/media/${id}/file`)).toBe(`/api/media/${id}/poster`);
  expect(posterPath('file:///a/b.mp4')).toBeNull();
});
