// How much is drawn. A small phone has to run as smoothly as a large one, and a large one has to be given something to do:
// each phone gets the most that it draws without falling behind, found out by looking at how long its pictures take.

import type { Strength } from '../../../sdk/world/src/strength';

export type Grade = {
  /** The most points for each one of the page. */
  points: number;
  /** How many times each edge is looked at. */
  edges: number;
  smear: boolean;
  /** Light that comes in between things. */
  rays: boolean;
  shadow: number;
  /** How far things are drawn, and how much of the straw and the bushes. */
  reach: number;
  many: number;
};
export const GRADES: Grade[] = [
  { points: 0.75, edges: 2, smear: false, rays: false, shadow: 1024, reach: 0.5, many: 0.3 },
  { points: 1, edges: 4, smear: false, rays: false, shadow: 1024, reach: 0.65, many: 0.5 },
  { points: 1.5, edges: 4, smear: false, rays: true, shadow: 2048, reach: 0.85, many: 0.8 },
  { points: 2, edges: 4, smear: true, rays: true, shadow: 2048, reach: 1, many: 1 },
  { points: 2.5, edges: 4, smear: true, rays: true, shadow: 2048, reach: 1.6, many: 1 },
];
export const MOST = GRADES.length - 1;

/**
 * What each kind of phone begins with, and never goes over by itself: at the most that it can draw it gets hot, and slows down
 * with everything else that is on it. Whoever wants more chooses it.
 */
export const OF: Readonly<Record<Strength, number>> = { weak: 0, middle: 1, strong: 2, whole: 3 };

/** So many pictures are looked at together, or fewer where they take long to come. */
const LOOK = 45,
  FEW = 5,
  LONG = 1000;
/** Of 60 a second one takes 16.7 ms. A phone that is hot or saves its battery shows 30, and drawing less does not change that. */
const SLOW = 20.5,
  SAVING = 36,
  CRAWL = 150,
  AWAY = 4000;
/** Less has to be worth this much of the time. */
const WORTH = 0.85;
/** Looks to wait before trying again what did not help. */
const REST = 60;

/** Goes down as soon as the phone falls behind, and up while there is nothing to lose, never twice to where it fell from. */
export class Keeper {
  private times: number[] = [];
  private all = 0;
  private slow = 0;
  private fast = 0;
  private rest = 0;
  private long = 0;
  /** The phone shows 30 a second by itself, and that is as it should be. */
  private even: boolean;
  private down: { at: number; ms: number; tries: number } | null = null;
  private up: { at: number; ms: number } | null = null;

  constructor(
    public at: number,
    /** The highest that this phone is known to bear. */
    public most = MOST,
    /** Thirty pictures a second is what it is asked for. */
    even = false,
  ) {
    this.at = Math.min(at, most);
    this.even = even;
  }

  /** What was timed until now says nothing about what comes: another place, or back from a pause. */
  forget() {
    this.times = [];
    this.all = this.slow = this.fast = 0;
  }

  /** Another picture, and how long after the one before. `calm`: nobody is driving, so that a change is not felt. Says whether `at` changed. */
  frame(ms: number, calm: boolean): boolean {
    // One so long is no picture, but a pause, or another app. One after another are pictures, on a phone that can hardly draw them.
    this.long = ms > AWAY ? this.long + 1 : 0;
    if (this.long === 1) {
      this.forget();
      return false;
    }
    this.times.push(ms);
    this.all += ms;
    const n = this.times.length;
    if (n < LOOK && (n < FEW || this.all < LONG)) return false;
    // The one in the middle: a pause now and then does not move it.
    const middle = this.times.sort((a, b) => a - b)[n >> 1],
      was = this.at;
    this.times = [];
    this.all = 0;
    this.look(middle, calm);
    if (this.at !== was) this.slow = this.fast = 0;
    return this.at !== was;
  }

  private look(ms: number, calm: boolean) {
    if (this.up) {
      // More was tried. A phone of 120 pictures a second must not fall to 60 for it.
      const { at, ms: before } = this.up;
      this.up = null;
      if (ms > before * 1.25) {
        this.at = this.most = at;
        return;
      }
    }
    if (this.rest > 0) {
      this.rest--;
      return;
    }
    if (ms <= (this.even ? SAVING : SLOW)) {
      this.down = null;
      this.slow = 0;
      this.fast++;
      if (calm && this.fast >= 3 && this.at < this.most) {
        this.up = { at: this.at, ms };
        this.at++;
      }
      return;
    }
    this.fast = 0;
    if (this.down) {
      if (ms <= this.down.ms * WORTH) this.down = null;
      else if (ms < SAVING && (this.down.tries > 1 || !this.at)) {
        // Less did not help: it is the phone that wants it so, and it gets back what was taken for nothing.
        // Thirty pictures a second, under the ceiling of its kind, are half of the work already.
        this.at = this.most = this.down.at;
        this.even = true;
        this.down = null;
        this.rest = REST;
        return;
      }
    }
    this.slow++;
    if (!this.at || (this.slow < 2 && !this.down && ms < CRAWL)) return;
    this.down = { at: this.down?.at ?? this.at, ms: this.down?.ms ?? ms, tries: (this.down?.tries ?? 0) + 1 };
    this.at = Math.max(0, this.at - (ms >= CRAWL ? 2 : 1));
    this.most = this.at;
  }
}
