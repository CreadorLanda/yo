/** At most `max` hits per key in any window. Kept in memory: a restart only forgives. */
export class Limiter {
  private hits = new Map<string, number[]>();

  constructor(
    private readonly max: number,
    private readonly windowMs = 60_000,
  ) {}

  /** 0 when it may go ahead (and counts it), or the seconds to wait. */
  take(key: string, now: number): number {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.max) return Math.max(1, Math.ceil((recent[0] + this.windowMs - now) / 1000));
    recent.push(now);
    this.hits.set(key, recent);
    if (this.hits.size > 10_000) for (const [k, v] of this.hits) if (now - v[v.length - 1] >= this.windowMs) this.hits.delete(k);
    return 0;
  }
}
