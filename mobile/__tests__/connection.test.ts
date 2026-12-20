import { expect, test } from 'bun:test';

import { connection, createConnection, isDeviceOffline, isNetworkError, isOfflineError } from '@/data/connection';

function fake() {
  let fn: (() => void) | null = null;
  return {
    clock: {
      setTimer: (f: () => void) => {
        fn = f;
        return 1;
      },
      clearTimer: () => {
        fn = null;
      },
    },
    fire: () => fn?.(),
    armed: () => fn != null,
  };
}

test('começa ligado e só fica sem ligação depois da tolerância', () => {
  const f = fake();
  const c = createConnection(f.clock);
  expect(c.online).toBe(true);
  c.unreachable();
  expect(c.online).toBe(true); // um soluço não conta
  f.fire();
  expect(c.online).toBe(false);
});

test('um pedido que passa antes do fim da tolerância cancela o aviso', () => {
  const f = fake();
  const c = createConnection(f.clock);
  c.unreachable();
  c.reachable();
  expect(f.armed()).toBe(false);
  expect(c.online).toBe(true);
});

test('voltar a ligar avisa logo, uma só vez', () => {
  const f = fake();
  const c = createConnection(f.clock);
  let n = 0;
  c.subscribe(() => n++);
  c.unreachable();
  f.fire();
  expect(n).toBe(1);
  c.reachable();
  c.reachable();
  expect(c.online).toBe(true);
  expect(n).toBe(2);
});

test('falhas repetidas não armam vários temporizadores', () => {
  const f = fake();
  const c = createConnection(f.clock);
  c.unreachable();
  c.unreachable();
  f.fire();
  expect(c.online).toBe(false);
});

test('erro de rede é diferente de erro do servidor', () => {
  expect(isNetworkError(new TypeError('Network request failed'))).toBe(true);
  expect(isNetworkError({ status: 500, message: 'x' })).toBe(false);
  expect(isNetworkError({ status: 404 })).toBe(false);
  expect(isNetworkError(null)).toBe(false);
  expect(isNetworkError(new Error('boom'))).toBe(false);
});

test('só o aparelho diz que está sem internet; não saber não é estar offline', () => {
  expect(isDeviceOffline({ isConnected: false })).toBe(true);
  expect(isDeviceOffline({ isConnected: true, isInternetReachable: false })).toBe(true);
  expect(isDeviceOffline({ isConnected: true, isInternetReachable: true })).toBe(false);
  expect(isDeviceOffline({})).toBe(false);
  expect(isDeviceOffline({ isConnected: true })).toBe(false);
});

test('um erro de rede só conta como "sem internet" se o aparelho está offline', () => {
  const err = new TypeError('Network request failed');
  // Online: o servidor é que não respondeu, não é falta de internet.
  expect(isOfflineError(err)).toBe(false);
  expect(isOfflineError({ status: 500 })).toBe(false);
  void connection;
});
