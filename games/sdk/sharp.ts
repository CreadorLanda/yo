/**
 * How many points a game draws for each one of the screen, and how many pictures a second. It begins at what this kind of phone
 * is asked for, and a phone that cannot keep up gets fewer. One that is made slower by itself, because it is hot or saves its
 * battery, goes on evenly with thirty, and gets back the points that were taken for nothing.
 */
/** A look at how it goes: so many frames, or fewer where they take long to come. */
const FRAMES = 45;
const FEW = 9;
const LONG = 2000;
/** A frame may be late by this much of its time. */
const LATE = 1.23;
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
    public fps = 60,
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
    const late = (1000 / this.fps) * LATE;
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    if (this.from) {
      if (ms <= this.from.ms * WORTH) this.from = null;
      else if (this.from.tries > 1 || this.now <= this.least) {
        // Fewer points did not help, so that is not what it lacks.
        this.now = this.from.now;
        this.from = null;
        if (this.fps > 30) this.fps = 30;
        else this.rest = REST;
        return;
      }
    }
    this.slow = ms > late ? this.slow + 1 : 0;
    if (ms <= late) this.from = null;
    if (!this.slow || (!this.from && this.slow < 2)) return;
    if (this.now <= this.least) {
      // There is nothing left to give up but every second picture.
      this.fps = 30;
      return;
    }
    this.from = { now: this.from?.now ?? this.now, ms: this.from?.ms ?? ms, tries: (this.from?.tries ?? 0) + 1 };
    this.now = Math.max(this.least, this.now * 0.8);
  }
}
