import type { Ground, Land } from './format.ts';
import { GROUNDS } from './format.ts';

/**
 * The surface of the land: smooth between the points of the file, and carried on a little past
 * its edge so that a square of ground ends in a beach or in hills and not in a cut. What is
 * drawn and what is walked on come from here, so that nobody floats and nobody sinks.
 */
export type Surface3 = {
  /** Metres on each side, with what was added around the land. */
  side: number;
  cells: number;
  /** (cells + 1)² heights, row by row from north to south, as in the file. */
  heights: Float32Array;
  /** How many metres were added on each side. */
  past: number;
};

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const soft = (t: number) => t * t * (3 - 2 * t);

/** Smooth noise of two numbers, from -1 to 1. */
export function drift(x: number, z: number, seed = 0): number {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const [u, v] = [soft(x - i), soft(z - j)];
  const at = (a: number, b: number) => {
    let h = Math.imul(a + 374761, 668265263) ^ Math.imul(b + 1274126, 2147483647) ^ Math.imul(seed + 97, 374761393);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  };
  const top = at(i, j) * (1 - u) + at(i + 1, j) * u;
  const low = at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u;
  return top * (1 - v) + low * v;
}

/**
 * Numbers along a line, with `times` steps between each two. It goes through every one of them and
 * never past them, so a terrace stays flat up to its edge and a cliff has no lip.
 */
function along(from: Float32Array, at: number, step: number, n: number, times: number, to: Float32Array, out: number, jump: number) {
  let last = 0;
  const slope = (i: number) => {
    if (i <= 0 || i >= n) return 0;
    const [a, b] = [from[at + i * step] - from[at + (i - 1) * step], from[at + (i + 1) * step] - from[at + i * step]];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  last = slope(0) || (n > 0 ? from[at + step] - from[at] : 0);
  for (let i = 0; i < n; i++) {
    const [p, q] = [from[at + i * step], from[at + (i + 1) * step]];
    const next = i + 1 === n ? q - p : slope(i + 1);
    for (let k = 0; k < times; k++) {
      const t = k / times;
      const [t2, t3] = [t * t, t * t * t];
      to[out + (i * times + k) * jump] = (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * last + (3 * t2 - 2 * t3) * q + (t3 - t2) * next;
    }
    last = next;
  }
  to[out + n * times * jump] = from[at + n * step];
}

/** How many steps go between two points of the file, for cells of about half a metre. */
const steps = (land: Land) => {
  const cell = land.side / land.cells;
  return Math.max(1, Math.min(4, Math.ceil(cell / 0.7), Math.floor(512 / land.cells)));
};

const made = new WeakMap<Land, Surface3>();

/** The surface of a land. Worked out once for each, and the same for whoever asks. */
export function surface(land: Land): Surface3 {
  const known = made.get(land);
  if (known) return known;
  const n = land.cells;
  const times = steps(land);
  const m = n * times;
  const wide = new Float32Array((n + 1) * (m + 1));
  for (let row = 0; row <= n; row++) along(land.heights, row * (n + 1), 1, n, times, wide, row * (m + 1), 1);
  const inner = new Float32Array((m + 1) * (m + 1));
  for (let col = 0; col <= m; col++) along(wide, col, m + 1, n, times, inner, col, m + 1);

  const cell = land.side / m;
  // A world that floats ends where it ends. The others go on for a while.
  const more = land.beyond === 'nothing' ? 0 : Math.ceil(Math.max(20, land.side * 0.16) / cell / 16) * 16;
  const all = m + more * 2;
  const heights = new Float32Array((all + 1) * (all + 1));
  const sea = land.water ?? 0;
  for (let j = 0; j <= all; j++)
    for (let i = 0; i <= all; i++) {
      const [x, z] = [clamp(i - more, 0, m), clamp(j - more, 0, m)];
      const edge = inner[z * (m + 1) + x];
      const out = Math.hypot(i - more - x, j - more - z) * cell;
      let h = edge;
      if (out > 0) {
        const [wx, wz] = [(i - more) * cell, (j - more) * cell];
        const rough = drift(wx / 9, wz / 9, 5) * 0.7 + drift(wx / 3.7, wz / 3.7, 9) * 0.3;
        if (land.beyond === 'sea') {
          const floor = sea - 4.5 + rough;
          const reach = Math.max(9, (edge - floor) * 1.9) * (1 + 0.35 * rough);
          h = edge + (floor - edge) * soft(clamp(out / reach));
        } else {
          const roll = land.beyond === 'hills' ? 1 : 0.35;
          const far = soft(clamp(out / (more * cell)));
          const low = Math.max(edge, sea + 0.4);
          h = edge + (low - edge) * far + far * roll * (2.2 + 2.6 * rough + 1.6 * drift(wx / 26, wz / 26, 3));
        }
      }
      heights[j * (all + 1) + i] = h;
    }
  const it: Surface3 = { side: land.side + more * 2 * cell, cells: all, heights, past: more * cell };
  made.set(land, it);
  return it;
}

/**
 * How high the ground is at a place, on the same two triangles of each cell that are drawn and
 * walked on: the line between them goes from the south-west corner to the north-east one.
 */
export function heightOf(s: Surface3, x: number, z: number): number {
  const n = s.cells;
  const [fx, fz] = [clamp((x / s.side + 0.5) * n, 0, n), clamp((z / s.side + 0.5) * n, 0, n)];
  const [i, j] = [Math.min(n - 1, Math.floor(fx)), Math.min(n - 1, Math.floor(fz))];
  const [u, v] = [fx - i, fz - j];
  const at = j * (n + 1) + i;
  const [nw, ne, sw, se] = [s.heights[at], s.heights[at + 1], s.heights[at + n + 1], s.heights[at + n + 2]];
  return u + v <= 1 ? nw + (ne - nw) * u + (sw - nw) * v : se + (sw - se) * (1 - u) + (ne - se) * (1 - v);
}

/** The kind of ground at a place: for the sound of a step, and what grows there. */
export function groundOf(land: Land, x: number, z: number): Ground {
  const n = land.cells;
  const [i, j] = [Math.round(clamp(x / land.side + 0.5) * n), Math.round(clamp(z / land.side + 0.5) * n)];
  return GROUNDS[land.paint[j * (n + 1) + i]] ?? 'grass';
}
