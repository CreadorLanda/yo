import type { V3 } from '@zwosocial/world';

/**
 * Where the way up goes: seven ledges around the river, and between each two of them a stretch of 22 m that climbs 8. It
 * begins on one side of the falls and ends on the other, at their top. The gorge is made around these numbers.
 */
export const LONG = 22;
export const RISE = 8;
export const STRETCHES = 6;
/** How far a ledge goes from its middle, and how high the first one is. */
export const LEDGE = 2.4;
export const FIRST = 1.4;
export const TOP = FIRST + RISE * STRETCHES;
const STEP = (40 * Math.PI) / 180;
/** From the middle of the gorge to a ledge. */
export const AROUND = (LONG / 2 + LEDGE) / Math.sin(STEP / 2);

/** The middle of a ledge. The falls are in the north, and the first ledge is 60 degrees to the west of them. */
export function ledge(k: number): V3 {
  const a = -STEP * (1.5 + k);
  return [Math.sin(a) * AROUND, FIRST + RISE * k, -Math.cos(a) * AROUND];
}

/** Seconds that the river takes to get to the top. Whoever plays for the first time takes about 90, with the falls. */
export const LASTS = 100;
/** And before it sets off. */
const WAITS = 7;
/**
 * Seconds that a stretch costs whoever is thrown over it by the river, on top of the clock. The river itself takes so long to
 * climb one, and so does whoever plays for the first time: to fall is never the quick way up.
 */
export const COSTS = 15;
/** The lowest torch that the river leaves alight, with a little time to get going from there. */
export const lowest = (water: number) => Math.min(STRETCHES, Math.max(0, Math.ceil((water + 1.2 - FIRST) / RISE)));
/** How high the river is so many seconds after the start: it waits a little, and then it comes at one pace. */
export function river(t: number): number {
  if (t < WAITS) return -1 + (Math.max(0, t) / WAITS) * 1.4;
  return 0.4 + ((Math.min(t, LASTS) - WAITS) / (LASTS - WAITS)) * (TOP + 0.4);
}
