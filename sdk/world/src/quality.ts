import type { Detail } from './seen.ts';

/**
 * How much is drawn, by how it goes. It begins at what this kind of phone is asked for (strength.ts), which is never all that
 * it can do. One that cannot keep up gets fewer points of the screen first, and then less of everything else, one thing at a
 * time. One that is made slower by itself, because it is hot or saves its battery, is asked for thirty, and gets back what was
 * taken for nothing.
 */
const LOOK = 40;
const LONG = 1700;
/** A picture may be late by this much of its time. */
const LATE = 1.23;
/** So many good looks in a row, and it tries for more again. Each time that it was too much, it waits longer. */
const GOOD = 30;
/** In the first looks, a picture that takes this long says it all: a great deal is given up at once, and not one thing after another. */
const HEAVY = 38;
/** So many good looks, some three minutes, before one that slowed itself down is asked for sixty again. */
const COOL = 130;
const YOUNG = 3;

export class Quality {
  /** Points of the picture for each one of the screen. */
  sharp: number;
  detail: Detail;
  /** Pictures a second. */
  fps: number;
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
    readonly top: Detail = 3,
    readonly mostFps = 60,
  ) {
    this.sharp = most;
    this.detail = top;
    this.fps = mostFps;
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
    const [was, had, beat] = [this.sharp, this.detail, this.fps];
    this.look(middle);
    return this.sharp !== was || this.detail !== had || this.fps !== beat;
  }

  private look(ms: number) {
    const slow = (1000 / this.fps) * LATE;
    if (this.looks++ < YOUNG && ms > Math.max(HEAVY, slow) && this.detail > 0) {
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
      if (ms > from.ms * 0.93 && ms > slow) {
        // Half as many whatever is drawn: the phone wants it so. It goes on evenly, with what it had before that was tried.
        if (this.fps > 30 && ms > 28 && ms < 40) {
          this.sharp = from.sharp;
          this.detail = from.detail;
          return this.halve();
        }
        // It bought nothing. Back to how it was, and the next thing is tried instead.
        if (from.detail === this.detail) {
          this.sharp = from.sharp;
          if (this.detail > 0) return this.less(ms, true);
          this.rest = 30;
          return;
        }
      }
    }
    if (ms > slow) {
      this.good = 0;
      if (++this.slow >= 2) this.less(ms);
      return;
    }
    this.slow = 0;
    if (++this.good < this.wait || (this.sharp >= this.most && this.detail === this.top && this.fps === this.mostFps)) return;
    this.good = 0;
    this.wait = Math.min(400, this.wait * 2);
    if (this.fps < this.mostFps) this.fps = this.mostFps;
    else if (this.detail < this.top && this.sharp >= this.most * 0.8) this.detail = (this.detail + 1) as Detail;
    else this.sharp = Math.min(this.most, this.sharp * 1.18);
  }
  private halve() {
    this.fps = 30;
    // A hot phone needs minutes, and not seconds.
    this.wait = Math.max(this.wait, COOL);
    this.slow = this.good = 0;
  }
  private less(ms: number, notPoints = false) {
    this.slow = 0;
    this.from = { sharp: this.sharp, detail: this.detail, ms };
    if (!notPoints && this.sharp > this.most * 0.72 + 0.01) this.sharp = Math.max(this.least, this.sharp * 0.85);
    else if (this.detail > 0) this.detail = (this.detail - 1) as Detail;
    else if (this.sharp > this.least) this.sharp = Math.max(this.least, this.sharp * 0.85);
    else {
      this.from = null;
      // There is nothing left to give up but every second picture.
      if (this.fps > 30) this.halve();
    }
  }
}
