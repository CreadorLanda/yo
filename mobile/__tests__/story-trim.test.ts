import { expect, test } from 'bun:test';

import {
  MAX_TRIM_MS,
  MIN_TRIM_MS,
  clockLabel,
  initialRange,
  isWholeClip,
  moveEnd,
  moveStart,
  needsTrim,
} from '@/data/story-trim';

test('começa pelo início e nunca passa os 30 s da story', () => {
  expect(initialRange(12_000)).toEqual({ startMs: 0, endMs: 12_000 });
  expect(initialRange(95_000)).toEqual({ startMs: 0, endMs: MAX_TRIM_MS });
  expect(initialRange(0)).toEqual({ startMs: 0, endMs: 0 });
});

test('a pega da esquerda fica pelo menos um segundo antes da da direita', () => {
  const r = { startMs: 0, endMs: 10_000 };
  expect(moveStart(r, 9_900, 60_000)).toEqual({ startMs: 9_900, endMs: 10_900 });
  expect(moveStart(r, -500, 60_000).startMs).toBe(0);
  // No fim do vídeo não há mais do que o último segundo.
  expect(moveStart(r, 70_000, 60_000)).toEqual({ startMs: 59_000, endMs: 60_000 });
});

test('a pega da direita nunca fica a menos de um segundo da esquerda nem fora do vídeo', () => {
  const r = { startMs: 20_000, endMs: 30_000 };
  expect(moveEnd(r, 20_200, 60_000)).toEqual({ startMs: 19_200, endMs: 20_200 });
  expect(moveEnd(r, 99_000, 60_000).endMs).toBe(60_000);
});

test('esticar além de 30 s arrasta a outra pega', () => {
  expect(moveEnd({ startMs: 0, endMs: 10_000 }, 50_000, 60_000)).toEqual({ startMs: 20_000, endMs: 50_000 });
  expect(moveStart({ startMs: 30_000, endMs: 60_000 }, 10_000, 60_000)).toEqual({ startMs: 10_000, endMs: 40_000 });
});

test('o intervalo respeita sempre o mínimo e o máximo', () => {
  let r = initialRange(120_000);
  for (const x of [5_000, 118_500, 40_000, 0, 119_999, 61_000]) {
    r = moveStart(r, x, 120_000);
    expect(r.endMs - r.startMs).toBeGreaterThanOrEqual(MIN_TRIM_MS);
    expect(r.endMs - r.startMs).toBeLessThanOrEqual(MAX_TRIM_MS);
    r = moveEnd(r, x + 7_000, 120_000);
    expect(r.endMs - r.startMs).toBeGreaterThanOrEqual(MIN_TRIM_MS);
    expect(r.endMs - r.startMs).toBeLessThanOrEqual(MAX_TRIM_MS);
    expect(r.startMs).toBeGreaterThanOrEqual(0);
    expect(r.endMs).toBeLessThanOrEqual(120_000);
  }
});

test('um clipe curto inteiro não precisa de corte; um longo precisa', () => {
  expect(isWholeClip({ startMs: 0, endMs: 12_000 }, 12_000)).toBe(true);
  expect(isWholeClip({ startMs: 2_000, endMs: 12_000 }, 12_000)).toBe(false);
  expect(needsTrim(12_000)).toBe(false);
  expect(needsTrim(31_000)).toBe(true);
  expect(isWholeClip({ startMs: 0, endMs: 30_000 }, 90_000)).toBe(false);
});

test('o relógio mostra décimas', () => {
  expect(clockLabel(7_500)).toBe('0:07.5');
  expect(clockLabel(65_250)).toBe('1:05.3');
  expect(clockLabel(-5)).toBe('0:00.0');
});
