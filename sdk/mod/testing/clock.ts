import type { HostClock } from '@/data/mods/host';

/**
 * Time that only goes when it is told to. A test that waits twenty seconds takes no
 * time at all, and what falls due on the way is done in its order.
 */
export type TestClock = HostClock & {
  /** Moves it forward. `quiet` waits for what each thing sets going. */
  go: (ms: number, quiet: () => Promise<void>) => Promise<void>;
};

export function testClock(start: number): TestClock {
  let at = start;
  let made = 0;
  let timers: { at: number; n: number; run: () => void }[] = [];
  return {
    now: () => at,
    later(run, ms) {
      const it = { at: at + Math.max(0, ms), n: made++, run };
      timers.push(it);
      return () => {
        timers = timers.filter((x) => x !== it);
      };
    },
    async go(ms, quiet) {
      const until = at + ms;
      for (;;) {
        const next = timers.filter((x) => x.at <= until).sort((a, b) => a.at - b.at || a.n - b.n)[0];
        if (!next) break;
        timers = timers.filter((x) => x !== next);
        at = Math.max(at, next.at);
        next.run();
        await quiet();
      }
      at = until;
    },
  };
}
