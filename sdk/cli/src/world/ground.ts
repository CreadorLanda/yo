import { GROUNDS, type Ground, type Land } from '../../../world/src/format.ts';
import { drift } from '../../../world/src/land.ts';
import type { Rect } from './change.ts';

/** The hands on the clay: a round brush that lifts, digs, softens, levels, roughens and paints the ground. */

export const TOOLS = ['up', 'down', 'smooth', 'flat', 'ramp', 'rough'] as const;
export type Tool = (typeof TOOLS)[number];
/** How far a brush goes, in metres, and how high the ground may be. */
export const BRUSH = { least: 1.5, most: 40, usual: 7 };
const HIGHEST = 150;
/** Nobody walks up what is steeper than this. */
export const STEEP = 48;

const { min, max, hypot, floor, ceil, exp } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
const soft = (t: number) => t * t * (3 - 2 * t);

/** The points of the ground within `r` metres of a place. */
export function within(land: Land, [x, z]: readonly [number, number], r: number): Rect | null {
  const cell = land.side / land.cells;
  const at = (v: number) => (v + land.side / 2) / cell;
  const rect: Rect = [max(0, ceil(at(x - r))), max(0, ceil(at(z - r))), min(land.cells, floor(at(x + r))), min(land.cells, floor(at(z + r)))];
  return rect[0] > rect[2] || rect[1] > rect[3] ? null : rect;
}
/** Goes over each point of the brush, with how far it is from the middle: 0 there, and 1 at the edge. */
function each(land: Land, at: readonly [number, number], r: number, does: (k: number, far: number, x: number, z: number) => void): Rect | null {
  const rect = within(land, at, r);
  if (!rect) return null;
  const [n, cell, half] = [land.cells + 1, land.side / land.cells, land.side / 2];
  for (let j = rect[1]; j <= rect[3]; j++)
    for (let i = rect[0]; i <= rect[2]; i++) {
      const [x, z] = [i * cell - half, j * cell - half];
      const far = hypot(x - at[0], z - at[1]) / r;
      if (far < 1) does(j * n + i, far, x, z);
    }
  return rect;
}

export type Dab = {
  tool: Exclude<Tool, 'ramp'>;
  at: readonly [x: number, z: number];
  r: number;
  /** 0 to 1. */
  much: number;
  /** Since the last one, in seconds: the longer it stays, the more it does. */
  dt: number;
  /** `flat`: how high the ground was where the gesture began. */
  to?: number;
  seed?: number;
};
export function dab(land: Land, { tool, at, r, much, dt, to = 0, seed = 0 }: Dab): Rect | null {
  const { heights: h, cells } = land;
  const n = cells + 1;
  if (tool === 'up' || tool === 'down') {
    // A large hand moves more earth, or a mountain would take all day.
    const by = (tool === 'up' ? 1 : -1) * much * (1.2 + r * 0.42) * dt;
    return each(land, at, r, (k, far) => (h[k] = clamp(h[k] + by * (1 - far * far) ** 2, -HIGHEST, HIGHEST)));
  }
  if (tool === 'flat') {
    const part = 1 - exp(-much * 14 * dt);
    return each(land, at, r, (k, far) => (h[k] += (to - h[k]) * part * soft(clamp((1 - far) * 2.4, 0, 1))));
  }
  if (tool === 'rough')
    return each(land, at, r, (k, far, x, z) => (h[k] += (drift(x / 3.1, z / 3.1, seed) * 0.65 + drift(x / 1.3, z / 1.3, seed + 1) * 0.35) * much * 3 * dt * (1 - far * far) ** 2));
  // Each point goes to the middle of what is around it, all from the same moment.
  const rect = within(land, at, r);
  if (!rect) return null;
  const was = h.slice(rect[1] * n, (rect[3] + 1) * n);
  const step = max(1, Math.round((r * 0.16) / (land.side / cells)));
  const old = (i: number, j: number) => {
    const [a, b] = [clamp(i, 0, cells), clamp(j, 0, cells)];
    return b < rect[1] || b > rect[3] ? h[b * n + a] : was[(b - rect[1]) * n + a];
  };
  const part = 1 - exp(-much * 12 * dt);
  return each(land, at, r, (k, far) => {
    const [i, j] = [k % n, floor(k / n)];
    const mean = (old(i - step, j) + old(i + step, j) + old(i, j - step) + old(i, j + step)) / 6 + (old(i - step, j - step) + old(i + step, j - step) + old(i - step, j + step) + old(i + step, j + step)) / 12;
    h[k] += (mean - old(i, j)) * part * (1 - far * far);
  });
}

type Spot = readonly [x: number, z: number];
/** How high a point of the file is, near a place. */
export function heightNear(land: Land, heights: Float32Array, [x, z]: Spot): number {
  const at = (v: number) => clamp(Math.round((v / land.side + 0.5) * land.cells), 0, land.cells);
  return heights[at(z) * (land.cells + 1) + at(x)];
}
/** A way up from one place to another, as wide as the brush. It is always made out of how the ground was before the gesture. */
export function ramp(land: Land, before: Float32Array, from: Spot, to: Spot, r: number): Rect | null {
  const { heights: h, side, cells } = land;
  const [n, cell, half] = [cells + 1, side / cells, side / 2];
  h.set(before);
  const [a, b] = [heightNear(land, before, from), heightNear(land, before, to)];
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const long = hypot(dx, dz);
  if (long < cell) return [0, 0, cells, cells];
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [x, z] = [i * cell - half - from[0], j * cell - half - from[1]];
      const t = clamp((x * dx + z * dz) / (long * long), 0, 1);
      const far = hypot(x - dx * t, z - dz * t) / r;
      if (far >= 1) continue;
      const k = j * n + i;
      h[k] = before[k] + (a + (b - a) * t - before[k]) * soft(clamp((1 - far) * 2.2, 0, 1));
    }
  return [0, 0, cells, cells];
}
/** How steep the way between two places is, in degrees. */
export const slopeOf = (land: Land, heights: Float32Array, from: Spot, to: Spot): number =>
  (Math.atan2(Math.abs(heightNear(land, heights, to) - heightNear(land, heights, from)), hypot(to[0] - from[0], to[1] - from[1])) * 180) / Math.PI;

/** Paints a kind of ground, with an edge that nobody drew with a compass. */
export function paint(land: Land, at: Spot, r: number, kind: Ground): Rect | null {
  const it = GROUNDS.indexOf(kind);
  const { paint: p, side, cells } = land;
  // Small brushes are for paths, and a path keeps its width.
  const worn = r > 3 ? 0.16 : 0;
  const got = each(land, at, max(r, (side / cells) * 0.75), (k, far, x, z) => {
    if (far < 1 - worn * (0.5 + 0.5 * drift(x / 2.3, z / 2.3, 21))) p[k] = it;
  });
  return got;
}

/** The same ground on a larger or a smaller square: what is in the middle stays where it is, and past the old edge it goes on. */
export function resized(land: Land, side: number): Land {
  const cell = land.side / land.cells;
  const cells = clamp(Math.round(side / cell), 16, 256);
  const n = cells + 1;
  const [heights, kinds] = [new Float32Array(n * n), new Uint8Array(n * n)];
  const m = land.cells + 1;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const [x, z] = [(i / cells - 0.5) * side, (j / cells - 0.5) * side];
      const [u, v] = [clamp((x / land.side + 0.5) * land.cells, 0, land.cells), clamp((z / land.side + 0.5) * land.cells, 0, land.cells)];
      const [a, b] = [min(land.cells - 1, floor(u)), min(land.cells - 1, floor(v))];
      const [p, q, k] = [u - a, v - b, b * m + a];
      const h = land.heights;
      const edge = (h[k] * (1 - p) + h[k + 1] * p) * (1 - q) + (h[k + m] * (1 - p) + h[k + m + 1] * p) * q;
      const past = hypot(max(0, Math.abs(x) - land.side / 2), max(0, Math.abs(z) - land.side / 2));
      // Past the edge an island goes down into the sea, as it did before.
      const low = land.water !== null && land.beyond === 'sea' ? land.water - 4.5 : edge;
      heights[j * n + i] = Math.round((edge + (low - edge) * soft(clamp(past / 14, 0, 1))) * 100) / 100;
      kinds[j * n + i] = past > 0 && land.beyond === 'sea' ? 2 : land.paint[Math.round(v) * m + Math.round(u)];
    }
  return { ...land, side, cells, heights, paint: kinds };
}
