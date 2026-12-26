/** Time, as a page has it. The tests bring one of their own. */
export type Clock = {
  now(): number;
  /** Runs something later. What it answers with takes it back. */
  after(ms: number, run: () => void): () => void;
};
export const realClock: Clock = {
  now: () => performance.now(),
  after(ms, run) {
    const id = setTimeout(run, ms);
    return () => clearTimeout(id);
  },
};

/** How a phone is connected. Times are of the way between it and the server, one way, in ms. */
export type Link = {
  delay: number;
  /** As much as this is added now and then. */
  jitter: number;
  /** Of what may be lost. */
  loss: number;
};
export type NetId = 'good' | 'mobile' | 'bad' | 'none';
export const NETS: Record<NetId, Link | null> = {
  good: { delay: 12, jitter: 6, loss: 0 },
  // A 3G in the middle of a neighbourhood, and the same with everybody at home.
  mobile: { delay: 90, jitter: 60, loss: 0.02 },
  bad: { delay: 220, jitter: 260, loss: 0.1 },
  none: null,
};
export const NET_IDS = Object.keys(NETS) as NetId[];

/** What a lost packet that has to get there costs, for each time it was lost: somebody notices, and sends it again. */
const AGAIN_AFTER = 220;

type Sent = { from: number; to: number; due: number; run: () => void };

/**
 * The way of every packet of a room. What has to arrive arrives, late and in the
 * order it was sent; what is `fast` may be lost, or arrive after what was sent
 * after it, as on a real network.
 */
export class Net {
  private readonly links = new Map<number, Link | null>();
  private readonly last = new Map<string, number>();
  private queue: Sent[] = [];
  private asleep: (() => void) | undefined;
  constructor(
    private readonly clock: Clock = realClock,
    private readonly random: () => number = Math.random,
  ) {}

  put(id: number, link: Link | null): void {
    this.links.set(id, link);
    // What was on its way to a phone with no network does not reach it.
    if (!link) this.queue = this.queue.filter((it) => it.from !== id && it.to !== id);
  }
  drop(id: number): void {
    this.links.delete(id);
    this.queue = this.queue.filter((it) => it.from !== id && it.to !== id);
  }
  reaches(id: number): boolean {
    return !!this.links.get(id);
  }
  /** How long a word takes from one to the other, without what is added now and then. */
  between(a: number, b: number): number {
    const [x, y] = [this.links.get(a), this.links.get(b)];
    return x && y ? x.delay + y.delay : Infinity;
  }

  send(from: number, to: number, fast: boolean, run: () => void): void {
    const [up, down] = [this.links.get(from), this.links.get(to)];
    if (!up || !down) return;
    let takes = 0;
    for (const link of [up, down]) {
      if (fast && this.random() < link.loss) return;
      takes += link.delay + link.jitter * this.random() ** 3;
      while (!fast && this.random() < link.loss) takes += AGAIN_AFTER + link.delay;
    }
    let due = this.clock.now() + takes;
    if (!fast) {
      const way = `${from}>${to}`;
      due = Math.max(due, this.last.get(way) ?? 0);
      this.last.set(way, due);
    }
    // Two that are due together keep the order they were sent in.
    let i = this.queue.length;
    while (i && this.queue[i - 1].due > due) i--;
    this.queue.splice(i, 0, { from, to, due, run });
    if (i === 0) this.wake();
  }

  private wake(): void {
    this.asleep?.();
    if (!this.queue.length) return;
    this.asleep = this.clock.after(Math.max(0, this.queue[0].due - this.clock.now()), () => {
      while (this.queue.length && this.queue[0].due <= this.clock.now()) this.queue.shift()!.run();
      this.wake();
    });
  }
}
