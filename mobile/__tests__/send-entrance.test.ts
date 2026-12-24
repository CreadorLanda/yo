import { expect, test } from 'bun:test';

import { sentAt, takeArrival, takeEntrance } from '@/data/send-entrance';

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

test('uma mensagem que chega com a conversa aberta entra devagar, uma só vez', () => {
  const opened = 2_000_000_000_000;
  const now = opened + 60_000;
  const at = new Date(now - 700).toISOString();
  expect(takeArrival('501', at, opened, now)).toBe(true);
  expect(takeArrival('501', at, opened, now + 10)).toBe(false);
});

test('o que já lá estava, o que chega atrasado e o que não tem hora aparecem no sítio', () => {
  const opened = 2_100_000_000_000;
  const now = opened + 1_000;
  expect(takeArrival('601', new Date(opened - 200).toISOString(), opened, now)).toBe(false); // antes de abrir
  expect(takeArrival('602', new Date(opened + 100).toISOString(), opened, opened + 60_000)).toBe(false); // rede de volta
  expect(takeArrival('603', undefined, opened, now)).toBe(false);
  expect(takeArrival('tmp_1', new Date(now).toISOString(), opened, now)).toBe(false); // uma minha a caminho
});

test('on a phone whose clock is behind, what was there already does not look as if it had just come', () => {
  const now = Date.UTC(2026, 11, 24, 20, 0, 0);
  const there = new Date(now + 40_000).toISOString(); // twenty seconds old, for a phone a minute behind
  expect(takeArrival('701', there, now - 100, now)).toBe(false);
});
