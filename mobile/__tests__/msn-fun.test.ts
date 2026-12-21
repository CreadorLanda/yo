import { expect, test } from 'bun:test';

import {
  EFFECT_FRESH_MS,
  NUDGE_COOLDOWN_MS,
  SHAKE_STEPS,
  WINKS,
  WINK_IDS,
  funNoticeKey,
  isFreshEffect,
  nudgeCooldownLeft,
  parseFunPayload,
} from '@/data/msn-fun';

test('lê um nudge e uma piscadela, e mais nada', () => {
  expect(parseFunPayload('{"kind":"nudge"}')).toEqual({ kind: 'nudge' });
  expect(parseFunPayload('{"kind":"wink","wink":"kiss"}')).toEqual({ kind: 'wink', wink: 'kiss' });
  // Uma piscadela que esta versão não conhece não se toca.
  expect(parseFunPayload('{"kind":"wink","wink":"explode"}')).toBeNull();
  expect(parseFunPayload('{"kind":"poll"}')).toBeNull();
  expect(parseFunPayload('olá')).toBeNull();
  expect(parseFunPayload('{partido')).toBeNull();
  expect(parseFunPayload(undefined)).toBeNull();
});

test('só toca o que acabou de chegar', () => {
  const now = Date.parse('2026-12-21T12:00:00Z');
  expect(isFreshEffect('2026-12-21T11:59:30Z', now)).toBe(true);
  expect(isFreshEffect(new Date(now - EFFECT_FRESH_MS - 1).toISOString(), now)).toBe(false);
  // Um telemóvel adiantado não transforma o passado em presente, nem o contrário.
  expect(isFreshEffect('2026-12-21T12:00:20Z', now)).toBe(true);
  expect(isFreshEffect('2026-12-21T13:00:00Z', now)).toBe(false);
  expect(isFreshEffect('não é data', now)).toBe(false);
  expect(isFreshEffect(undefined, now)).toBe(false);
});

test('o botão descansa o mesmo tempo que o servidor', () => {
  expect(NUDGE_COOLDOWN_MS).toBe(15_000);
  expect(nudgeCooldownLeft(undefined, 1000)).toBe(0);
  expect(nudgeCooldownLeft(1000, 6000)).toBe(10_000);
  expect(nudgeCooldownLeft(1000, 1000 + NUDGE_COOLDOWN_MS + 1)).toBe(0);
});

test('a notificação diz o que é, não "enviou um anexo"', () => {
  expect(funNoticeKey('{"kind":"nudge"}')).toBe('push.nudge');
  expect(funNoticeKey('{"kind":"wink","wink":"party"}')).toBe('push.wink');
  expect(funNoticeKey('{"kind":"poll"}')).toBeNull();
});

test('cada piscadela tem desenho próprio e o abanão acaba parado', () => {
  expect(WINKS.map((w) => w.id)).toEqual([...WINK_IDS]);
  expect(new Set(WINKS.map((w) => w.emoji)).size).toBe(WINKS.length);
  expect(SHAKE_STEPS[SHAKE_STEPS.length - 1]).toBe(0);
});
