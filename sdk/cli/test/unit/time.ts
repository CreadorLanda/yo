import type { Clock } from '../../studio/phones/net.ts';

/** A clock that only goes on when it is told to: a minute of play takes no time. */
export class FakeClock implements Clock {
  private t = 0;
  private n = 0;
  private jobs: { at: number; n: number; run: () => void }[] = [];
  now = () => this.t;
  after = (ms: number, run: () => void) => {
    const job = { at: this.t + ms, n: this.n++, run };
    this.jobs.push(job);
    return () => void (this.jobs = this.jobs.filter((j) => j !== job));
  };
  go(ms: number): void {
    const end = this.t + ms;
    for (;;) {
      const next = this.jobs.filter((j) => j.at <= end).sort((a, b) => a.at - b.at || a.n - b.n)[0];
      if (!next) break;
      this.jobs = this.jobs.filter((j) => j !== next);
      this.t = Math.max(this.t, next.at);
      next.run();
    }
    this.t = end;
  }
}

/** The same luck each time. */
export function luckOf(seed: number): () => number {
  let a = seed;
  return () => (a = (a * 48271) % 2147483647) / 2147483647;
}
