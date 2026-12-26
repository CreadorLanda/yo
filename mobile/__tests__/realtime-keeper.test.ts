import { expect, test } from 'bun:test';

import { keepRealtimeWith, retryDelay, type LiveSocket } from '@/data/realtime-keeper';

/**
 * The realtime socket stays up while a screen wants it (#544). A chat whose
 * socket died silently looked live and received nothing until reopened.
 */

type Fake = LiveSocket & { closed: boolean; emit: (ev: string) => void; drop: () => void; open: () => void };

function harness(opts: { noToken?: number } = {}) {
  const sockets: Fake[] = [];
  const timers: { fn: () => void; ms: number }[] = [];
  let listener: ((s: string) => void) | null = null;
  let noToken = opts.noToken ?? 0;
  const deps = {
    open: async (onEvent: (ev: string) => void, onClose: () => void) => {
      if (noToken > 0) {
        noToken -= 1;
        return null;
      }
      const s: Fake = {
        closed: false,
        onopen: null,
        close() {
          if (this.closed) return;
          this.closed = true;
          onClose();
        },
        emit: (ev) => onEvent(ev),
        drop() {
          this.close();
        },
        open() {
          this.onopen?.(undefined);
        },
      };
      sockets.push(s);
      return s;
    },
    appState: {
      currentState: 'active',
      addEventListener: (_: 'change', fn: (s: string) => void) => {
        listener = fn;
        return { remove: () => (listener = null) };
      },
    },
    setTimer: (fn: () => void, ms: number) => {
      timers.push({ fn, ms });
      return timers.length;
    },
    clearTimer: () => {},
  };
  const flush = () => new Promise((r) => setTimeout(r, 0));
  const runTimers = async () => {
    while (timers.length) timers.shift()!.fn();
    await flush();
  };
  return { deps, sockets, timers, flush, runTimers, appState: (s: string) => listener?.(s) };
}

test('a dropped socket comes back and the screen is told to catch up', async () => {
  const h = harness();
  const events: string[] = [];
  let catchUps = 0;
  let firstOpens = 0;
  keepRealtimeWith(h.deps, (e) => events.push(e), () => catchUps++, () => firstOpens++);
  await h.flush();
  h.sockets[0].open();
  expect(catchUps).toBe(0); // the first open is the screen's own load
  expect(firstOpens).toBe(1);

  h.sockets[0].drop();
  expect(h.timers.length).toBe(1);
  await h.runTimers();
  h.sockets[1].open();
  expect(catchUps).toBe(1);
  expect(firstOpens).toBe(1);

  h.sockets[1].emit('message.new');
  expect(events).toEqual(['message.new']);
});

test('coming back from the background starts a fresh socket', async () => {
  const h = harness();
  let catchUps = 0;
  keepRealtimeWith(h.deps, () => {}, () => catchUps++);
  await h.flush();
  h.sockets[0].open();

  h.appState('background');
  h.appState('active');
  await h.flush();
  expect(h.sockets[0].closed).toBe(true);
  expect(h.sockets.length).toBe(2);
  // Closing the old one on purpose does not schedule a second reconnect.
  expect(h.timers.length).toBe(0);
  h.sockets[1].open();
  expect(catchUps).toBe(1);

  // A socket that was superseded delivers nothing.
  const events: string[] = [];
  const h2 = harness();
  keepRealtimeWith(h2.deps, (e) => events.push(e));
  await h2.flush();
  h2.appState('background');
  h2.appState('active');
  await h2.flush();
  h2.sockets[0].emit('stale');
  h2.sockets[1].emit('fresh');
  expect(events).toEqual(['fresh']);
});

test('a brief inactive state (control centre) does not reconnect', async () => {
  const h = harness();
  keepRealtimeWith(h.deps, () => {});
  await h.flush();
  h.appState('inactive');
  h.appState('active');
  await h.flush();
  expect(h.sockets.length).toBe(1);
});

test('no session yet keeps retrying instead of giving up', async () => {
  const h = harness({ noToken: 2 });
  keepRealtimeWith(h.deps, () => {});
  await h.flush();
  expect(h.sockets.length).toBe(0);
  await h.runTimers();
  await h.runTimers();
  expect(h.sockets.length).toBe(1);
});

test('stopping closes the socket and nothing comes back', async () => {
  const h = harness();
  const stop = keepRealtimeWith(h.deps, () => {});
  await h.flush();
  stop();
  expect(h.sockets[0].closed).toBe(true);
  expect(h.timers.length).toBe(0);
  h.appState('background');
  h.appState('active');
  await h.flush();
  expect(h.sockets.length).toBe(1);
});

test('retries back off up to 30 s', () => {
  expect([0, 1, 2, 5, 9].map(retryDelay)).toEqual([1000, 2000, 4000, 30_000, 30_000]);
});
