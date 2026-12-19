/**
 * Tells a dead socket from a quiet one.
 *
 * A phone that changes from Wi-Fi to mobile data can keep a socket open on
 * its side for minutes: no close event, nothing arriving. React Native cannot
 * see the protocol-level pings, so the app asks instead: every `everyMs` it
 * sends `{"type":"ping"}`, and if nothing at all arrives within `waitMs` the
 * connection is declared dead. Any frame counts as proof of life, so a busy
 * chat never pings in vain.
 *
 * Pure: timers and the send are passed in, so it runs without a socket.
 */
export function startHeartbeat(opts: {
  send: () => void;
  onDead: () => void;
  everyMs?: number;
  waitMs?: number;
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (h: unknown) => void;
}): { alive: () => void; stop: () => void } {
  const everyMs = opts.everyMs ?? 25_000;
  const waitMs = opts.waitMs ?? 10_000;
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer = opts.clearTimer ?? ((h) => clearTimeout(h as ReturnType<typeof setTimeout>));

  let stopped = false;
  let ping: unknown = null;
  let dead: unknown = null;

  const schedule = () => {
    if (stopped) return;
    ping = setTimer(() => {
      ping = null;
      if (stopped) return;
      try {
        opts.send();
      } catch {
        stopped = true;
        opts.onDead();
        return;
      }
      dead = setTimer(() => {
        dead = null;
        if (stopped) return;
        stopped = true;
        opts.onDead();
      }, waitMs);
    }, everyMs);
  };

  schedule();

  return {
    alive() {
      if (stopped) return;
      if (dead != null) {
        clearTimer(dead);
        dead = null;
      }
      // Proof of life: the next ping is a full interval away again.
      if (ping != null) clearTimer(ping);
      schedule();
    },
    stop() {
      stopped = true;
      if (ping != null) clearTimer(ping);
      if (dead != null) clearTimer(dead);
      ping = dead = null;
    },
  };
}
