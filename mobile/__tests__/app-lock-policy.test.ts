import { expect, test } from 'bun:test';

import {
  canBeOpened,
  canUseDeviceAuthentication,
  deviceLockOf,
  DEFAULT_LOCK_TIMEOUT_MS,
  LOCK_TIMEOUTS_MS,
  sanitizeTimeout,
  shouldDisableDeviceFallback,
  shouldLock,
} from '@/data/app-lock-policy';

/**
 * Quando a app se volta a trancar.
 *
 * É a única decisão do bloqueio que se pode verificar sem um telemóvel na
 * mão: o resto — biometria, `FLAG_SECURE`, o instantâneo do alternador de
 * apps — é o sistema operativo a responder, e não há como o simular aqui.
 */

const MIN = 60_000;

test('a autenticação do sistema depende de pelo menos uma preferência ativa', () => {
  expect(canUseDeviceAuthentication({ biometrics: false, devicePasscode: false })).toBe(false);
  expect(canUseDeviceAuthentication({ biometrics: true, devicePasscode: false })).toBe(true);
  expect(canUseDeviceAuthentication({ biometrics: false, devicePasscode: true })).toBe(true);
  expect(canUseDeviceAuthentication({ biometrics: true, devicePasscode: true })).toBe(true);
});

test('só permite o fallback do sistema quando o código do dispositivo está ativado', () => {
  expect(shouldDisableDeviceFallback({ biometrics: true, devicePasscode: false })).toBe(true);
  expect(shouldDisableDeviceFallback({ biometrics: false, devicePasscode: true })).toBe(false);
});

test('o telemóvel é chamado pelo nome que as pessoas lhe dão', () => {
  const has = { enrolled: true, face: false, finger: false, passcode: true };
  expect(deviceLockOf({ ...has, ios: true, face: true })).toBe('face_id');
  expect(deviceLockOf({ ...has, ios: true, finger: true })).toBe('touch_id');
  expect(deviceLockOf({ ...has, ios: false, finger: true })).toBe('fingerprint');
  // Um Android com os dois: é o dedo que a maioria usa.
  expect(deviceLockOf({ ...has, ios: false, finger: true, face: true })).toBe('fingerprint');
  expect(deviceLockOf({ ...has, ios: false, face: true })).toBe('face');
  // Tem o leitor, mas ninguém pôs lá o dedo.
  expect(deviceLockOf({ ...has, ios: false, enrolled: false, finger: true })).toBe('passcode');
  expect(deviceLockOf({ ios: false, enrolled: false, face: false, finger: true, passcode: false })).toBe('none');
});

test('um bloqueio que nada abre não fica ligado', () => {
  const phone = { biometrics: true, devicePasscode: true };
  expect(canBeOpened(phone, { code: false, phoneLocked: true })).toBe(true);
  expect(canBeOpened(phone, { code: false, phoneLocked: false })).toBe(false);
  expect(canBeOpened(phone, { code: true, phoneLocked: false })).toBe(true);
  expect(canBeOpened({ biometrics: false, devicePasscode: false }, { code: false, phoneLocked: true })).toBe(false);
});

test('em primeiro plano não há nada a decidir', () => {
  expect(shouldLock(null, Date.now(), MIN)).toBe(false);
});

test('dentro do período de tolerância não tranca', () => {
  const t0 = 1_000_000;
  expect(shouldLock(t0, t0 + 59_999, MIN)).toBe(false);
});

test('no limite exacto, tranca', () => {
  const t0 = 1_000_000;
  // >= e não >: escolher "1 minuto" e ser deixado entrar ao minuto certo
  // seria um limite que não é o que diz ser.
  expect(shouldLock(t0, t0 + MIN, MIN)).toBe(true);
  expect(shouldLock(t0, t0 + MIN + 1, MIN)).toBe(true);
});

test('"imediatamente" tranca mesmo sem tempo nenhum decorrido', () => {
  const t0 = 1_000_000;
  // Se isto fosse uma subtracção simples, t0 - t0 = 0 não chegaria a 0 e a
  // troca rápida de app deixava entrar — que é exactamente o contrário do
  // que quem escolhe esta opção está a pedir.
  expect(shouldLock(t0, t0, 0)).toBe(true);
});

test('um relógio que anda para trás tranca, não abre', () => {
  const t0 = 1_000_000;
  // Um bloqueio que se contorna a mexer na hora do aparelho não é um
  // bloqueio. Falha fechado.
  expect(shouldLock(t0, t0 - 10 * MIN, MIN)).toBe(true);
});

test('só os períodos que este build oferece sobrevivem', () => {
  for (const ms of LOCK_TIMEOUTS_MS) {
    expect(sanitizeTimeout(ms)).toBe(ms);
  }
  // Um valor guardado por outra versão, ou à mão, cai no padrão em vez de
  // deixar a app com um período que nenhuma opção do ecrã consegue mostrar.
  expect(sanitizeTimeout(1234)).toBe(DEFAULT_LOCK_TIMEOUT_MS);
  expect(sanitizeTimeout('60000')).toBe(DEFAULT_LOCK_TIMEOUT_MS);
  expect(sanitizeTimeout(null)).toBe(DEFAULT_LOCK_TIMEOUT_MS);
  expect(sanitizeTimeout(undefined)).toBe(DEFAULT_LOCK_TIMEOUT_MS);
  expect(sanitizeTimeout(-1)).toBe(DEFAULT_LOCK_TIMEOUT_MS);
});

test('o padrão é um minuto, e está na lista', () => {
  expect(DEFAULT_LOCK_TIMEOUT_MS).toBe(MIN);
  expect(LOCK_TIMEOUTS_MS).toContain(DEFAULT_LOCK_TIMEOUT_MS);
  expect(LOCK_TIMEOUTS_MS[0]).toBe(0);
});
