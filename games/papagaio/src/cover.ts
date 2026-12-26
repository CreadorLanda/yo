// The picture on the card, and how a flight goes over it: from the hand on the
// roof to the kite. Both ends are always in the same place, so the line that
// comes in a message fits the picture on anybody's phone.
import { WIDE } from './wind';

/** How wide the picture is for its height: a tall phone. */
export const SHAPE = 9 / 19.5;
/** Across and down, from 0 to 1. */
export const HAND_AT = [0.504, 0.716] as const;
export const KITE_AT = [0.665, 0.425] as const;
/** Where the line is tied: the lowest corner of the kite. */
const KNOT = [0.694, 0.503] as const;

export type Way = { x: number; m: number }[];

/** A flight with its shaking taken out: about seven turns, however long it was. */
export function calmed(path: Way, full: number): Way {
  if (path.length < 3) return path;
  const wide = Math.max(1, Math.round(full / 22 / Math.max(0.5, path[path.length - 1].m / path.length)));
  let v = path.map((p) => p.x);
  for (let pass = 0; pass < 2; pass++) {
    const sum = [0];
    for (const q of v) sum.push(sum[sum.length - 1] + q);
    v = v.map((_, i) => {
      const l = Math.max(0, i - wide),
        h = Math.min(v.length - 1, i + wide);
      return (sum[h + 1] - sum[l]) / (h - l + 1);
    });
  }
  return path.map((p, i) => ({ x: v[i], m: p.m }));
}

/** Where it is looked at on the way up, from 0 to 1, and how far to a side it may go there. */
const LOOKS = [0.2, 0.4, 0.6, 0.8] as const;
const SWAY = [0.4, 0.56, 0.42, 0.18] as const;
/** It leans away from the tail, which flies to the other side. */
const LEAN = [0, 0.03, 0.055, 0.045] as const;

/**
 * The flight over the picture, in thousandths, across and down: a line of a few
 * long bends that goes through where the kite really was at four heights.
 * `path` has a point for every EVERY metres.
 */
export function thread(path: readonly number[], n = 44): [number, number][] {
  const rise = (u: number) => (u * 1.7) / (1 + 0.7 * u);
  const knots = [
    HAND_AT,
    ...LOOKS.map((u, i) => {
      const x = path[Math.round(u * (path.length - 1))] ?? WIDE / 2;
      return [HAND_AT[0] + (KNOT[0] - HAND_AT[0]) * u + (x / WIDE - 0.5) * SWAY[i] - LEAN[i], HAND_AT[1] + (KNOT[1] - HAND_AT[1]) * rise(u)] as const;
    }),
    KNOT,
  ];
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = (i / n) * (knots.length - 1),
      j = Math.min(knots.length - 2, Math.floor(k)),
      t = k - j;
    const p = [-1, 0, 1, 2].map((o) => knots[Math.min(knots.length - 1, Math.max(0, j + o))]);
    return [0, 1].map((c) => {
      const [a, b, d, e] = p.map((v) => v[c]);
      return Math.round(500 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t));
    }) as [number, number];
  });
}
