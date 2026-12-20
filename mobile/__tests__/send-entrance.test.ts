import { expect, test } from 'bun:test';

import { sentAt, takeEntrance } from '@/data/send-entrance';

test('só uma mensagem a caminho tem hora de envio', () => {
  expect(sentAt('tmp_1700000000000')).toBe(1700000000000);
  expect(sentAt('tmp-1700000000000')).toBe(1700000000000); // stickers
  expect(sentAt('1234')).toBeNull();
  expect(sentAt('tmp_abc')).toBeNull();
});

test('uma mensagem acabada de enviar sobe uma só vez', () => {
  const now = 1_800_000_000_000;
  const id = `tmp_${now - 50}`;
  expect(takeEntrance(id, now)).toBe(true);
  // A lista volta a desenhar a linha ao fazer scroll: não sobe outra vez.
  expect(takeEntrance(id, now + 10)).toBe(false);
});

test('mensagens recebidas, antigas ou que falharam há pouco não sobem', () => {
  const now = 1_900_000_000_000;
  expect(takeEntrance('98765', now)).toBe(false);
  expect(takeEntrance(`tmp_${now - 5000}`, now)).toBe(false);
});
