import type { Detail } from './seen.ts';

/**
 * How much is drawn, by how it goes. A phone that cannot keep up gets fewer points of the screen first, and then less of
 * everything else, one thing at a time, and each one stays only if it was worth it. One that is slow for another reason, as when
 * it saves its battery, keeps its picture whole: a blurred one would buy nothing.
 */
const LOOK = 40;
const LONG = 1700;
/** Of 60 a second a picture takes 16.7 ms, and of 30, 33. */
const SLOW = 20.5;
/** So many good looks in a row, and it tries for more again. Each time that it was too much, it waits longer. */
const GOOD = 14;
/** In the first looks, a picture that takes this long says it all: a great deal is given up at once, and not one thing after another. */
const HEAVY = 38;
const YOUNG = 3;

/**
 * With how much detail it begins. Only what has little memory begins with less. How many cores there are says nothing: many good
 * computers have four, and phones that are slow have eight. How it goes is measured.
 */
export const beginsAt = ({ deviceMemory = 8 }: { deviceMemory?: number }): Detail => (deviceMemory <= 3 ? 1 : 3);

export class Quality {
  /** Points of the picture for each one of the screen. */
  sharp: number;
  detail: Detail;
  private times: number[] = [];
  private sum = 0;
  private slow = 0;
  private good = 0;
  private wait = GOOD;
  private from: { sharp: number; detail: Detail; ms: number } | null = null;
  private rest = 0;
  private looks = 0;
  private away = 0;
  readonly least: number;

  constructor(
    readonly most: number,
    detail: Detail = 3,
  ) {
    this.sharp = most;
    this.detail = detail;
    this.least = Math.max(0.6, most * 0.42);
  }

  /** Another picture came so many ms after the last one. Says whether anything changed. */
  frame(ms: number): boolean {
    // A page that was put aside is not a slow one. That is one long picture, and one after another is a phone that cannot.
    this.away = ms > 400 ? this.away + 1 : 0;
    if (ms > 4500 || (ms > 2500 && this.away < 3) || this.away === 1 || this.away === 2) return false;
    this.times.push(ms);
    this.sum += ms;
    if (this.times.length < LOOK && (this.times.length < 9 || this.sum < LONG) && this.sum < LONG * 3) return false;
    // The one in the middle: a pause now and then does not move it.
    const middle = this.times.sort((a, b) => a - b)[this.times.length >> 1];
    this.times = [];
    this.sum = 0;
    const [was, had] = [this.sharp, this.detail];
    this.look(middle);
    return this.sharp !== was || this.detail !== had;
  }

  private look(ms: number) {
    if (this.looks++ < YOUNG && ms > HEAVY && this.detail > 0) {
      this.detail = Math.max(0, this.detail - 2) as Detail;
      this.sharp = Math.max(this.least, this.sharp * 0.72);
      this.slow = 0;
      return;
    }
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    const { from } = this;
    if (from) {
      this.from = null;
      if (ms > from.ms * 0.93 && ms > SLOW) {
        // It bought nothing. Back to how it was, and the next thing is tried instead.
        if (from.detail === this.detail) {
          this.sharp = from.sharp;
          if (this.detail > 0) return this.less(ms, true);
          this.rest = 30;
          return;
        }
      }
    }
    if (ms > SLOW) {
      this.good = 0;
      if (++this.slow >= 2) this.less(ms);
      return;
    }
    this.slow = 0;
    if (++this.good < this.wait || (this.sharp >= this.most && this.detail === 3)) return;
    this.good = 0;
    this.wait = Math.min(200, this.wait * 2);
    if (this.detail < 3 && this.sharp >= this.most * 0.8) this.detail = (this.detail + 1) as Detail;
    else this.sharp = Math.min(this.most, this.sharp * 1.18);
  }
  private less(ms: number, notPoints = false) {
    this.slow = 0;
    this.from = { sharp: this.sharp, detail: this.detail, ms };
    if (!notPoints && this.sharp > this.most * 0.72 + 0.01) this.sharp = Math.max(this.least, this.sharp * 0.85);
    else if (this.detail > 0) this.detail = (this.detail - 1) as Detail;
    else if (this.sharp > this.least) this.sharp = Math.max(this.least, this.sharp * 0.85);
    else this.from = null;
  }
}
