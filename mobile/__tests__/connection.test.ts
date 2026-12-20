import { expect, test } from 'bun:test';

import {
  connection,
  createConnection,
  createInternetCheck,
  isDeviceOffline,
  isNetworkError,
  isOfflineError,
} from '@/data/connection';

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
    fire: () => {
      // A timer that went off is no longer armed, like a real one.
      const g = fn;
      fn = null;
      g?.();
    },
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

/** A check whose probe answers as told, with a clock the test moves by hand. */
function checker(retryMs = [3000, 5000]) {
  const f = fake();
  let now = 0;
  let answers = true;
  let probes = 0;
  const changes: boolean[] = [];
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const c = createInternetCheck({
    probe: async () => {
      probes++;
      return answers;
    },
    clock: f.clock,
    now: () => now,
    onChange: (offline) => changes.push(offline),
    retryMs,
    quietMs: 10_000,
  });
  return {
    c,
    f,
    changes,
    settle,
    probes: () => probes,
    answer: (v: boolean) => {
      answers = v;
    },
    advance: (ms: number) => {
      now += ms;
    },
  };
}

test('dados ligados mas a internet não responde: fica sem internet (#349)', async () => {
  const k = checker();
  k.answer(false);
  k.c.failed();
  await k.settle();
  expect(k.c.offline).toBe(true);
  expect(k.changes).toEqual([true]);
  // E continua a verificar até a internet responder.
  expect(k.f.armed()).toBe(true);
  k.answer(true);
  k.f.fire();
  await k.settle();
  expect(k.c.offline).toBe(false);
  expect(k.changes).toEqual([true, false]);
  expect(k.f.armed()).toBe(false);
});

test('o servidor em baixo não é falta de internet', async () => {
  const k = checker();
  k.c.failed();
  await k.settle();
  expect(k.c.offline).toBe(false);
  expect(k.changes).toEqual([]);
  // Mais pedidos falhados logo a seguir não voltam a verificar.
  k.advance(2000);
  k.c.failed();
  k.c.failed();
  await k.settle();
  expect(k.probes()).toBe(1);
  // Passado o intervalo, verifica outra vez.
  k.advance(10_000);
  k.c.failed();
  await k.settle();
  expect(k.probes()).toBe(2);
});

test('enquanto está sem internet, falhas não lançam verificações a mais', async () => {
  const k = checker();
  k.answer(false);
  k.c.failed();
  await k.settle();
  k.c.failed();
  k.c.failed();
  await k.settle();
  expect(k.probes()).toBe(1);
});

test('uma resposta do servidor tira logo o aviso', async () => {
  const k = checker();
  k.answer(false);
  k.c.failed();
  await k.settle();
  k.c.answered();
  expect(k.c.offline).toBe(false);
  expect(k.f.armed()).toBe(false);
  expect(k.changes).toEqual([true, false]);
});
