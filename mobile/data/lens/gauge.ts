/**
 * Whether the card keeps up. It hears how long each frame took, and gives way by
 * itself: first a smaller picture to work on, then no filter at all. It never
 * comes back up by itself, or a phone at its limit would go up and down for ever.
 * Pure.
 *
 * `modules/zwo-lens/cpp/gauge.hpp` does the same on a phone, and both are held to
 * `modules/zwo-lens/tests/gauge.txt`.
 */

/** For each frame, in milliseconds: what a viewfinder and a video may take of the card, and what a live may, which also has to be sent. */
export const SEEN_MS = 16;
export const SENT_MS = 12;

/** Of the frames that are looked at together: a second and a half of video. */
export const GAUGE_FRAMES = 45;
/** How large the picture it works on is, at each step down. */
export const GAUGE_SCALES = [1, 0.75, 0.5] as const;

export type Turn = 'same' | 'smaller' | 'off';
export type Gauge = {
  scale: () => number;
  off: () => boolean;
  /** `ms`: how long a frame took. */
  took: (ms: number) => Turn;
  /** Another filter: it is given the same chance as any. */
  again: () => void;
};

export function makeGauge(budget: number): Gauge {
  let [step, sum, count, off] = [0, 0, 0, false];
  return {
    scale: () => GAUGE_SCALES[step],
    off: () => off,
    took(ms) {
      if (off || !(ms >= 0)) return 'same';
      // One that took a second was waiting for something else, and must not weigh as thirty.
      sum += Math.min(ms, budget * 6);
      if (++count < GAUGE_FRAMES) return 'same';
      const mean = sum / count;
      [sum, count] = [0, 0];
      if (mean <= budget) return 'same';
      if (step + 1 >= GAUGE_SCALES.length) {
        off = true;
        return 'off';
      }
      // What is twice too slow at this size is still too slow at the next one.
      step = Math.min(step + (mean > budget * 2 ? 2 : 1), GAUGE_SCALES.length - 1);
      return 'smaller';
    },
    again() {
      [step, sum, count, off] = [0, 0, 0, false];
    },
  };
}
