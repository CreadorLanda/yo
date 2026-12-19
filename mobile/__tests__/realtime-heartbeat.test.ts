import { expect, test } from 'bun:test';

import { startHeartbeat } from '@/data/realtime-heartbeat';

/** A clock the test moves by hand. */
function clock() {
  let now = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  let next = 1;
  return {
    setTimer: (fn: () => void, ms: number) => {
      const id = next++;
      timers.set(id, { at: now + ms, fn });
      return id;
    },
    clearTimer: (h: unknown) => void timers.delete(h as number),
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = due[1].at;
        due[1].fn();
      }
      now = end;
    },
  };
}

test('pergunta a cada intervalo e dá o socket por morto se ninguém responde', () => {
  const c = clock();
  let pings = 0;
  let dead = 0;
  startHeartbeat({ send: () => pings++, onDead: () => dead++, setTimer: c.setTimer, clearTimer: c.clearTimer });
  c.advance(24_999);
  expect(pings).toBe(0);
  c.advance(1);
  expect(pings).toBe(1);
  c.advance(9_999);
  expect(dead).toBe(0);
  c.advance(1);
  expect(dead).toBe(1);
});

test('uma resposta dentro do prazo mantém o socket vivo', () => {
  const c = clock();
  let dead = 0;
  const hb = startHeartbeat({ send: () => {}, onDead: () => dead++, setTimer: c.setTimer, clearTimer: c.clearTimer });
  for (let i = 0; i < 4; i++) {
    c.advance(25_000); // the ping goes out
    c.advance(2_000); // the server answers
    hb.alive();
  }
  expect(dead).toBe(0);
});

test('qualquer mensagem adia o próximo ping', () => {
  const c = clock();
  let pings = 0;
  const hb = startHeartbeat({ send: () => pings++, onDead: () => {}, setTimer: c.setTimer, clearTimer: c.clearTimer });
  c.advance(20_000);
  hb.alive();
  c.advance(20_000);
  expect(pings).toBe(0);
  c.advance(5_000);
  expect(pings).toBe(1);
});

test('parado não faz mais nada', () => {
  const c = clock();
  let pings = 0;
  let dead = 0;
  const hb = startHeartbeat({ send: () => pings++, onDead: () => dead++, setTimer: c.setTimer, clearTimer: c.clearTimer });
  hb.stop();
  c.advance(120_000);
  expect(pings + dead).toBe(0);
});

test('um envio que rebenta conta como morto', () => {
  const c = clock();
  let dead = 0;
  startHeartbeat({
    send: () => {
      throw new Error('closed');
    },
    onDead: () => dead++,
    setTimer: c.setTimer,
    clearTimer: c.clearTimer,
  });
  c.advance(25_000);
  expect(dead).toBe(1);
});
