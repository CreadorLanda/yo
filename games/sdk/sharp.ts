/**
 * How many points a game draws for each one of the screen. A phone that cannot
 * keep up gets fewer. One that is slow for another reason, as when it saves its
 * battery, gets them all back: a blurred picture would buy nothing.
 */
/** A look at how it goes: so many frames, or fewer where they take long to come. */
const FRAMES = 45;
const FEW = 9;
const LONG = 2000;
/** Of 60 a second, a frame takes 16.7 ms. */
const SLOW = 20.5;
/** Fewer points have to be worth this much of the time, or they are not worth it. */
const WORTH = 0.85;
/** Windows to wait before it is tried again. */
const REST = 60;

export class Sharp {
  private times: number[] = [];
  private all = 0;
  /** Slow windows in a row, and windows still to rest. */
  private slow = 0;
  private rest = 0;
  /** What was drawn, and how fast, before it began to try. */
  private from: { now: number; ms: number; tries: number } | null = null;

  constructor(
    public now: number,
    private least: number,
  ) {}

  /** Another frame, and how long after the one before. Says whether `now` has changed. */
  frame(ms: number): boolean {
    this.times.push(ms);
    this.all += ms;
    const n = this.times.length;
    if (n < FRAMES && (n < FEW || this.all < LONG)) return false;
    // The one in the middle: a pause now and then does not move it.
    const middle = this.times.sort((a, b) => a - b)[n >> 1];
    this.times = [];
    this.all = 0;
    const was = this.now;
    this.look(middle);
    return this.now !== was;
  }

  private look(ms: number) {
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    if (this.from) {
      if (ms <= this.from.ms * WORTH) this.from = null;
      else if (this.from.tries > 1 || this.now <= this.least) {
        // Not even twice as few helped.
        this.now = this.from.now;
        this.from = null;
        this.rest = REST;
        return;
      }
    }
    this.slow = ms > SLOW ? this.slow + 1 : 0;
    if (ms <= SLOW) this.from = null;
    if (this.now <= this.least || (!this.from && this.slow < 2) || !this.slow) return;
    this.from = { now: this.from?.now ?? this.now, ms: this.from?.ms ?? ms, tries: (this.from?.tries ?? 0) + 1 };
    this.now = Math.max(this.least, this.now * 0.8);
  }
}
