import { expect, test } from 'bun:test';

import { MAX_VIDEO_MB, needsCompression, targetSizeMB } from '@/data/video-compress';

test('o alvo cresce com a duração e nunca passa o teto do servidor', () => {
  expect(targetSizeMB(30_000)).toBe(11);
  expect(targetSizeMB(300_000)).toBe(105);
  expect(targetSizeMB(3_600_000)).toBe(MAX_VIDEO_MB);
  expect(targetSizeMB(0)).toBe(2);
});

test('um vídeo de 5 min do telemóvel precisa de ser comprimido', () => {
  expect(needsCompression(600_000_000, 300_000)).toBe(true);
  expect(needsCompression(null, 300_000)).toBe(true);
});

test('um ficheiro já pequeno ou perto do alvo segue como está', () => {
  expect(needsCompression(3_000_000, 300_000)).toBe(false);
  expect(needsCompression(100_000_000, 300_000)).toBe(false);
  expect(needsCompression(120_000_000, 300_000)).toBe(false);
  expect(needsCompression(130_000_000, 300_000)).toBe(true);
});

test('para uma conversa o alvo fica abaixo do limite dela, e sem duração usa tudo o que pode', () => {
  const limit = 25 * 1024 * 1024;
  expect(targetSizeMB(30_000, limit)).toBe(11);
  expect(targetSizeMB(300_000, limit)).toBe(23);
  expect(targetSizeMB(300_000, limit) * 1_000_000).toBeLessThan(limit);
  expect(targetSizeMB(0, limit)).toBe(23);
});
