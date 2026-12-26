import { BufferAttribute, BufferGeometry } from 'three';
import type { Made, Part, Solid, Surface, V3 } from './piece.ts';
import { KIT, lch, mix, screen, tone, type Lab } from './seen/color.ts';
import { luck } from './seen/noise.ts';

/**
 * Shapes out of numbers, all of them round: no edge without a lip, and nothing quite straight.
 * A piece is a heap of them, each with its colour, and what comes out is what the graphics card
 * wants: one shape for each surface, with the light of the sky already worked out at every point.
 */

export { KIT, lch, mix, tone, luck, type Lab };
export const { PI, abs, atan2, cos, floor, hypot, max, min, pow, round, sign, sin, sqrt } = Math;
export const TAU = PI * 2;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rad = (deg: number) => (deg * PI) / 180;

/** Soft noise in space, from -1 to 1. */
export function drift3(x: number, y: number, z: number, seed = 0): number {
  const [i, j, k] = [floor(x), floor(y), floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
    let h = Math.imul(i + a + 311, 668265263) ^ Math.imul(j + b + 577, 374761393) ^ Math.imul(k + d + 911, 1274126177) ^ Math.imul(seed + 5, 2147483647);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = (h ^ (h >>> 16)) >>> 0;
    sum += (h / 2147483648 - 1) * (a ? u : 1 - u) * (b ? v : 1 - v) * (d ? w : 1 - w);
  }
  return sum;
}

/** A shape: points, and the corners of its triangles. */
export class Shape {
  constructor(
    public p: number[],
    public i: number[],
    /** Normals, for the few shapes that do not take them from their faces. */
    public n: number[] | null = null,
    /** Four for each point, for cards that a bunch of leaves is cut out of: where on the card, which bunch, and 1. */
    public cut: number[] | null = null,
  ) {}
  get count() {
    return this.p.length / 3;
  }
  /** Moves every point. */
  each(f: (x: number, y: number, z: number, i: number) => readonly [number, number, number]): this {
    const { p } = this;
    for (let i = 0; i < p.length; i += 3) [p[i], p[i + 1], p[i + 2]] = f(p[i], p[i + 1], p[i + 2], i / 3);
    return this;
  }
  at(x: number, y: number, z: number): this {
    return this.each((a, b, c) => [a + x, b + y, c + z]);
  }
  size(x: number, y = x, z = x): this {
    if (this.n) this.n = this.n.map((v, i) => v / [x, y, z][i % 3]);
    if (x * y * z < 0) this.flip();
    return this.each((a, b, c) => [a * x, b * y, c * z]);
  }
  private spin(a: 0 | 1 | 2, b: 0 | 1 | 2, deg: number): this {
    const [c, s] = [cos(rad(deg)), sin(rad(deg))];
    for (const v of this.n ? [this.p, this.n] : [this.p])
      for (let i = 0; i < v.length; i += 3) {
        const [p, q] = [v[i + a], v[i + b]];
        v[i + a] = p * c - q * s;
        v[i + b] = p * s + q * c;
      }
    return this;
  }
  /** Around `y`, as everywhere: from +z towards +x. */
  turn(deg: number): this {
    return this.spin(2, 0, deg);
  }
  /** Around `x`: what is above goes towards +z. */
  tip(deg: number): this {
    return this.spin(1, 2, deg);
  }
  /** Around `z`: what is above goes towards -x. */
  lean(deg: number): this {
    return this.spin(0, 1, deg);
  }
  /** So that what pointed up points from one place to another, and begins there. */
  from(a: V3, b: V3): this {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = hypot(d[0], d[2]);
    return this.tip((atan2(flat, d[1]) * 180) / PI)
      .turn((atan2(d[0], d[2]) * 180) / PI)
      .at(...a);
  }
  /** Not quite as the machine made it: every point is moved by soft noise. */
  rough(much: number, wide = 1, seed = 1): this {
    return this.each((x, y, z) => [
      x + drift3(x / wide, y / wide, z / wide, seed) * much,
      y + drift3(x / wide, y / wide, z / wide, seed + 31) * much,
      z + drift3(x / wide, y / wide, z / wide, seed + 67) * much,
    ]);
  }
  flip(): this {
    for (let i = 0; i < this.i.length; i += 3) [this.i[i], this.i[i + 1]] = [this.i[i + 1], this.i[i]];
    return this;
  }
  copy(): Shape {
    return new Shape(this.p.slice(), this.i.slice(), this.n?.slice() ?? null, this.cut?.slice() ?? null);
  }
  with(...more: Shape[]): this {
    for (const m of more) {
      const n = this.count;
      this.p = this.p.concat(m.p);
      this.i = this.i.concat(m.i.map((k) => k + n));
    }
    return this;
  }
  /** Which way each point looks: as the faces around it do, the wide ones more, so that the lip of a flat thing is round and its face is flat. */
  normals(): Float32Array {
    if (this.n) {
      const out = new Float32Array(this.n);
      for (let i = 0; i < out.length; i += 3) {
        const l = hypot(out[i], out[i + 1], out[i + 2]) || 1;
        out[i] /= l;
        out[i + 1] /= l;
        out[i + 2] /= l;
      }
      return out;
    }
    const { p, i } = this;
    const n = new Float32Array(p.length);
    for (let k = 0; k < i.length; k += 3) {
      const a = i[k] * 3;
      const b = i[k + 1] * 3;
      const c = i[k + 2] * 3;
      const ux = p[b] - p[a];
      const uy = p[b + 1] - p[a + 1];
      const uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a];
      const vy = p[c + 1] - p[a + 1];
      const vz = p[c + 2] - p[a + 2];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      for (let e = 0; e < 3; e++) {
        const o = i[k + e] * 3;
        n[o] += x;
        n[o + 1] += y;
        n[o + 2] += z;
      }
    }
    for (let k = 0; k < n.length; k += 3) {
      const l = hypot(n[k], n[k + 1], n[k + 2]) || 1;
      n[k] /= l;
      n[k + 1] /= l;
      n[k + 2] /= l;
    }
    return n;
  }
}

// ---- shapes

/**
 * A box whose edges are round. `cut` is into how many parts each side goes, for what is to be bent or
 * painted along its length.
 */
export function slab(w: number, h: number, d: number, r = 0.03, cut: readonly [number, number, number] = [1, 1, 1], steps = 0): Shape {
  r = min(r, w / 2.02, h / 2.02, d / 2.02);
  if (!steps) return plain(w, h, d, r, cut);
  const half = [w / 2 - r, h / 2 - r, d / 2 - r];
  const p: number[] = [];
  const i: number[] = [];
  const seen = new Map<string, number>();
  const put = (x: number, y: number, z: number) => {
    const k = `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`;
    let at = seen.get(k);
    if (at === undefined) {
      at = p.length / 3;
      p.push(x, y, z);
      seen.set(k, at);
    }
    return at;
  };
  // Where the lines of each side are, over its flat part and round its two lips.
  const lines = half.map((e, a) => {
    const l: [number, number][] = [];
    for (let s = 0; s < steps; s++) l.push([-e, -(1 - s / steps) * (PI / 4)]);
    for (let s = 0; s <= cut[a]; s++) l.push([-e + (2 * e * s) / cut[a], 0]);
    for (let s = 1; s <= steps; s++) l.push([e, (s / steps) * (PI / 4)]);
    return l;
  });
  for (const [a, b, c] of [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
  ])
    for (const side of [-1, 1]) {
      const [la, lb] = [lines[a], lines[b]];
      const at = la.map(([u, ua]) =>
        lb.map(([v, vb]) => {
          // On the lip, the point is on a ball around the corner.
          const [x, y] = [Math.tan(ua), Math.tan(vb)];
          const l = 1 / hypot(x, y, 1);
          const o = [0, 0, 0];
          o[a] = u + x * l * r;
          o[b] = v + y * l * r;
          o[c] = side * (half[c] + l * r);
          return put(o[0], o[1], o[2]);
        }),
      );
      for (let m = 0; m + 1 < la.length; m++)
        for (let k = 0; k + 1 < lb.length; k++) {
          const [q0, q1, q2, q3] = [at[m][k], at[m + 1][k], at[m + 1][k + 1], at[m][k + 1]];
          for (const t of side > 0 ? [q0, q1, q2, q0, q2, q3] : [q0, q2, q1, q0, q3, q2]) i.push(t);
        }
    }
  // Where two lines are the same one there are triangles with no area.
  const kept: number[] = [];
  for (let k = 0; k < i.length; k += 3) if (i[k] !== i[k + 1] && i[k + 1] !== i[k + 2] && i[k] !== i[k + 2]) kept.push(i[k], i[k + 1], i[k + 2]);
  return new Shape(p, kept);
}
/** A box with its edges cut once. The light makes them round, because it falls on the cut as on something between two faces. */
function plain(w: number, h: number, d: number, r: number, cut: readonly [number, number, number]): Shape {
  const p: number[] = [];
  const i: number[] = [];
  const full = [w / 2, h / 2, d / 2];
  const flat = full.map((v) => v - r * 0.62);
  /** The points of a face, `grid[u][v]`, by its axis and its side. */
  const faces: number[][][][] = [];
  for (const [a, b, c] of [
    [1, 2, 0],
    [2, 0, 1],
    [0, 1, 2],
  ]) {
    const two: number[][][] = [];
    for (const side of [-1, 1]) {
      const grid: number[][] = [];
      for (let u = 0; u <= cut[a]; u++) {
        grid.push([]);
        for (let v = 0; v <= cut[b]; v++) {
          const o = [0, 0, 0];
          o[a] = lerp(-flat[a], flat[a], u / cut[a]);
          o[b] = lerp(-flat[b], flat[b], v / cut[b]);
          o[c] = side * full[c];
          grid[u].push(p.length / 3);
          p.push(...o);
        }
      }
      for (let u = 0; u < cut[a]; u++)
        for (let v = 0; v < cut[b]; v++) {
          const [q0, q1, q2, q3] = [grid[u][v], grid[u + 1][v], grid[u + 1][v + 1], grid[u][v + 1]];
          i.push(...(side > 0 ? [q0, q1, q2, q0, q2, q3] : [q0, q2, q1, q0, q3, q2]));
        }
      two.push(grid);
    }
    faces.push(two);
  }
  // Between two faces there is a strip, and between three a corner. Face `c` lies along `c + 1` and `c + 2`.
  for (let c = 0; c < 3; c++) {
    const n = (c + 1) % 3;
    const along = (c + 2) % 3;
    for (const s of [0, 1])
      for (const t of [0, 1])
        for (let k = 0; k < cut[along]; k++) {
          const one = (q: number) => faces[c][s][t ? cut[n] : 0][q];
          const two = (q: number) => faces[n][t][q][s ? cut[c] : 0];
          const q = [one(k), one(k + 1), two(k + 1), two(k)];
          i.push(...(s === t ? [q[0], q[2], q[1], q[0], q[3], q[2]] : [q[0], q[1], q[2], q[0], q[2], q[3]]));
        }
  }
  for (const x of [0, 1])
    for (const y of [0, 1])
      for (const z of [0, 1]) {
        const q = [faces[0][x][y ? cut[1] : 0][z ? cut[2] : 0], faces[1][y][z ? cut[2] : 0][x ? cut[0] : 0], faces[2][z][x ? cut[0] : 0][y ? cut[1] : 0]];
        i.push(...((x + y + z) % 2 ? q : [q[0], q[2], q[1]]));
      }
  return new Shape(p, i);
}
/** The same, standing on the ground. */
export const block = (w: number, h: number, d: number, r = 0.03, cut?: readonly [number, number, number], steps?: number) => slab(w, h, d, r, cut, steps).at(0, h / 2, 0);

/** Points between points, on a line that bends softly through all of them. */
export function curve<T extends readonly number[]>(points: readonly T[], many: number): T[] {
  const n = points.length - 1;
  return Array.from({ length: many + 1 }, (_, k) => {
    const t = (k / many) * n;
    const i = min(n - 1, floor(t));
    const u = t - i;
    const [a, b, c, d] = [points[max(0, i - 1)], points[i], points[i + 1], points[min(n, i + 2)]];
    return b.map((_, j) => {
      const [p, q, r, s] = [a[j], b[j], c[j], d[j]];
      return q + 0.5 * u * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p)));
    }) as unknown as T;
  });
}

/** Turned on a wheel: `[how wide, how high]` from the bottom up. A pair that is said twice is a sharp edge. */
export function lathe(line: readonly (readonly [r: number, y: number])[], sides = 12, part: [from: number, to: number] = [0, 360]): Shape {
  const p: number[] = [];
  const i: number[] = [];
  const whole = abs(part[1] - part[0]) >= 360;
  const n = whole ? sides : sides + 1;
  const rows: number[][] = [];
  for (const [r, y] of line) {
    if (r <= 1e-4 && whole) {
      rows.push(Array(n).fill(p.length / 3));
      p.push(0, y, 0);
      continue;
    }
    const row: number[] = [];
    for (let k = 0; k < n; k++) {
      const a = rad(lerp(part[0], part[1], k / sides));
      row.push(p.length / 3);
      p.push(sin(a) * r, y, cos(a) * r);
    }
    rows.push(row);
  }
  for (let j = 0; j + 1 < rows.length; j++) {
    const [a, b] = [rows[j], rows[j + 1]];
    if (line[j][0] === line[j + 1][0] && line[j][1] === line[j + 1][1]) continue;
    for (let k = 0; k < sides; k++) {
      const m = (k + 1) % n;
      if (a[k] !== a[m]) i.push(a[k], a[m], b[k]);
      if (b[k] !== b[m]) i.push(a[m], b[m], b[k]);
    }
  }
  return new Shape(p, i);
}
/** Turned on a wheel, with the line made soft first. */
export const vase = (line: readonly (readonly [number, number])[], sides = 12, many = line.length * 2) => {
  const l = curve(line, many).map(([r, y]) => [max(0, r), y] as const);
  return lathe(l, sides);
};
/** A pole with round ends, standing on the ground: how high, how wide below and above. */
export function pole(h: number, r0: number, r1 = r0, sides = 8, cuts = 1, lip = min(r1, r0) * 0.45): Shape {
  const line: [number, number][] = [[0, 0]];
  line.push([r0 - lip * 0.6, 0], [r0, lip]);
  for (let k = 1; k < cuts; k++) line.push([lerp(r0, r1, k / cuts), lerp(lip, h - lip, k / cuts)]);
  line.push([r1, h - lip], [r1 - lip * 0.6, h - lip * 0.18], [0, h]);
  return lathe(line, sides);
}

type Along = number | ((u: number) => number);
/**
 * Something long that follows a line: a branch, a rope, a rail. `r` is how thick it is along the way, and
 * `flat` how much thinner it is from top to bottom than from side to side.
 */
export function tube(points: readonly V3[], r: Along, sides = 7, { flat = 1, open = false, twist = 0, round = true }: { flat?: number; open?: boolean; twist?: number; round?: boolean } = {}): Shape {
  const n = points.length - 1;
  const p: number[] = [];
  const i: number[] = [];
  const thick = (u: number) => (typeof r === 'number' ? r : r(u));
  // A frame that goes along the line and turns as little as it can.
  let up: V3 = [0, 1, 0];
  const unit = (v: V3): V3 => {
    const l = hypot(...v) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  };
  const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const way = (k: number) => {
    const [a, b] = [points[max(0, k - 1)], points[min(n, k + 1)]];
    return unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  };
  const first = way(0);
  if (abs(first[1]) > 0.9) up = [0, 0, abs(first[1]) > 0.9 ? 1 : 0];
  const rings: number[] = [];
  const ring = (c: V3, side: V3, over: V3, w: number, h: number, turn: number) => {
    rings.push(p.length / 3);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * TAU + turn;
      const [x, y] = [cos(a) * w, sin(a) * h];
      p.push(c[0] + side[0] * x + over[0] * y, c[1] + side[1] * x + over[1] * y, c[2] + side[2] * x + over[2] * y);
    }
  };
  let tips: [number, number] = [0, 0];
  for (let k = 0; k <= n; k++) {
    const d = way(k);
    const side = unit(cross(up, d));
    const over = unit(cross(d, side));
    up = over;
    const w = max(1e-4, thick(k / n));
    const c = points[k];
    const turn = rad(twist) * (k / n);
    const lip = (s: number) => {
      // Round ends: one ring a little further out and a little smaller, and then the tip.
      const out = w * 0.62 * s;
      ring([c[0] + d[0] * out, c[1] + d[1] * out, c[2] + d[2] * out], side, over, w * 0.72, w * 0.72 * flat, turn);
    };
    const tip = (s: number) => {
      const out = w * (round ? 0.92 : 0) * s;
      tips[s < 0 ? 0 : 1] = p.length / 3;
      p.push(c[0] + d[0] * out, c[1] + d[1] * out, c[2] + d[2] * out);
    };
    if (k === 0 && !open) {
      tip(-1);
      if (round) lip(-1);
    }
    ring(c, side, over, w, w * flat, turn);
    if (k === n && !open) {
      if (round) lip(1);
      tip(1);
    }
  }
  for (let k = 0; k + 1 < rings.length; k++)
    for (let s = 0; s < sides; s++) {
      const [a, b] = [rings[k] + s, rings[k] + ((s + 1) % sides)];
      const [c, d] = [rings[k + 1] + s, rings[k + 1] + ((s + 1) % sides)];
      i.push(a, b, c, b, d, c);
    }
  if (!open) {
    const [a, b] = [rings[0], rings[rings.length - 1]];
    for (let s = 0; s < sides; s++) i.push(tips[0], a + ((s + 1) % sides), a + s, tips[1], b + s, b + ((s + 1) % sides));
  }
  return new Shape(p, i);
}
/** A line that hangs between two places. */
export const hang = (a: V3, b: V3, sag: number, many = 10): V3[] =>
  Array.from({ length: many + 1 }, (_, k) => {
    const u = k / many;
    return [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - sag * 4 * u * (1 - u), lerp(a[2], b[2], u)];
  });
export const line3 = (points: readonly V3[], many: number): V3[] => curve(points, many);

const BALLS = new Map<number, { p: number[]; i: number[] }>();
/** A ball, or an egg. Its triangles are all about the same, so it can be pushed into any shape. */
export function ball(r: number | V3, fine = 3): Shape {
  const one = BALLS.get(fine) ?? round1(fine);
  BALLS.set(fine, one);
  const [rx, ry, rz] = typeof r === 'number' ? [r, r, r] : r;
  return new Shape(one.p.map((v, k) => v * (k % 3 === 0 ? rx : k % 3 === 1 ? ry : rz)), one.i.slice());
}
/** The ball of size 1, of which all the others are made. */
function round1(fine: number): { p: number[]; i: number[] } {
  const t = (1 + sqrt(5)) / 2;
  const v: V3[] = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ];
  const f = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  const p: number[] = [];
  const i: number[] = [];
  const seen = new Map<string, number>();
  const put = (x: number, y: number, z: number) => {
    const l = hypot(x, y, z);
    const k = `${(x / l).toFixed(4)},${(y / l).toFixed(4)},${(z / l).toFixed(4)}`;
    let at = seen.get(k);
    if (at === undefined) {
      at = p.length / 3;
      p.push(x / l, y / l, z / l);
      seen.set(k, at);
    }
    return at;
  };
  for (let k = 0; k < f.length; k += 3) {
    const [a, b, c] = [v[f[k]], v[f[k + 1]], v[f[k + 2]]];
    const at = (m: number, n: number) => {
      const [u, w] = [m / fine, n / fine];
      const o = [0, 1, 2].map((j) => a[j] * (1 - u - w) + b[j] * u + c[j] * w);
      return put(o[0], o[1], o[2]);
    };
    for (let m = 0; m < fine; m++)
      for (let n = 0; n < fine - m; n++) {
        i.push(at(m, n), at(m + 1, n), at(m, n + 1));
        if (n + m + 1 < fine) i.push(at(m + 1, n), at(m + 1, n + 1), at(m, n + 1));
      }
  }
  return { p, i };
}

/** A ring: how wide, how thick. */
export function hoop(R: number, r: number, around = 20, sides = 7, part: [from: number, to: number] = [0, 360]): Shape {
  const whole = part[1] - part[0] >= 360;
  const pts = Array.from({ length: around + 1 }, (_, k): V3 => {
    const a = rad(lerp(part[0], part[1], k / around));
    return [sin(a) * R, 0, cos(a) * R];
  });
  if (!whole) return tube(pts, r, sides);
  const p: number[] = [];
  const i: number[] = [];
  for (let k = 0; k < around; k++) {
    const a = (k / around) * TAU;
    for (let s = 0; s < sides; s++) {
      const b = (s / sides) * TAU;
      const w = R + cos(b) * r;
      p.push(sin(a) * w, sin(b) * r, cos(a) * w);
      const [n, m] = [((k + 1) % around) * sides, (s + 1) % sides];
      i.push(k * sides + s, n + s, k * sides + m, n + s, n + m, k * sides + m);
    }
  }
  return new Shape(p, i);
}

/** Something with an outline and a thickness, lying down, with round edges. The outline goes round from above against the clock. */
export function plate(outline: readonly (readonly [x: number, z: number])[], thick: number, lip = thick * 0.4, middle: readonly [number, number] = [0, 0], puff = 0): Shape {
  const n = outline.length;
  const p: number[] = [];
  const i: number[] = [];
  // The outline drawn in a little, for the faces.
  const inner = outline.map(([x, z], k) => {
    const [a, b] = [outline[(k + n - 1) % n], outline[(k + 1) % n]];
    const [tx, tz] = [b[0] - a[0], b[1] - a[1]];
    const l = hypot(tx, tz) || 1;
    return [x + (tz / l) * -lip, z - (tx / l) * -lip] as const;
  });
  const h = thick / 2;
  for (const [o, y] of [
    [inner, -h],
    [outline, -h + lip],
    [outline, h - lip],
    [inner, h],
  ] as const)
    for (const [x, z] of o) p.push(x, y, z);
  for (let r = 0; r < 3; r++)
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n;
      i.push(r * n + k, r * n + m, (r + 1) * n + k, r * n + m, (r + 1) * n + m, (r + 1) * n + k);
    }
  // The faces swell towards the middle, in rings, so that no fold runs from it to the edge.
  const steps = puff ? [0.78, 0.52, 0.26] : [];
  for (const [side, from] of [[-1, 0], [1, 3 * n]] as const) {
    let last = from;
    for (const k of steps) {
      const at = p.length / 3;
      for (const [x, z] of inner) p.push(middle[0] + (x - middle[0]) * k, side * (h + puff * (1 - k * k)), middle[1] + (z - middle[1]) * k);
      for (let q = 0; q < n; q++) {
        const m = (q + 1) % n;
        i.push(...(side > 0 ? [last + q, last + m, at + q, last + m, at + m, at + q] : [last + m, last + q, at + q, last + m, at + q, at + m]));
      }
      last = at;
    }
    const c = p.length / 3;
    p.push(middle[0], side * (h + puff), middle[1]);
    for (let q = 0; q < n; q++) i.push(c, ...(side > 0 ? [last + q, last + ((q + 1) % n)] : [last + ((q + 1) % n), last + q]));
  }
  const s = new Shape(p, i);
  // Whichever way the outline was drawn, the outside is outside.
  let area = 0;
  for (let k = 0; k < n; k++) area += outline[k][0] * outline[(k + 1) % n][1] - outline[(k + 1) % n][0] * outline[k][1];
  return area > 0 ? s.flip() : s;
}
/** Outlines for `plate`. */
export const circle = (r: number, n = 24, rz = r) => Array.from({ length: n }, (_, k) => [sin((k / n) * TAU) * r, cos((k / n) * TAU) * rz] as const);
/** Corners that were cut off, and cut off again. */
export function soften(line: readonly (readonly [number, number])[], times = 2, k = 0.25): [number, number][] {
  let out = line.map(([x, y]): [number, number] => [x, y]);
  for (let t = 0; t < times; t++) out = out.flatMap((a, i) => {
    const b = out[(i + 1) % out.length];
    return [[lerp(a[0], b[0], k), lerp(a[1], b[1], k)], [lerp(a[0], b[0], 1 - k), lerp(a[1], b[1], 1 - k)]] as [number, number][];
  });
  return out;
}
export const star = (R: number, r: number, points = 5, soft = 2) =>
  soften(Array.from({ length: points * 2 }, (_, k) => {
    const a = (k / (points * 2)) * TAU;
    // Drawn out a little, for what the rounding takes away.
    const w = k % 2 ? r * 0.97 : R * 1.12;
    return [sin(a) * w, cos(a) * w] as const;
  }), min(soft, 3), 0.23);
export const heart = (r: number, n = 40) =>
  Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU;
    return [(r * 16 * sin(a) ** 3) / 17, (r * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - 0.6 * cos(4 * a)) + r * 2) / 17] as const;
  });

/** A cloth, a roof, a leaf: a surface that a function lays out, from 0 to 1 both ways. Give it a thickness and it has two sides. */
export function sheet(f: (u: number, v: number) => V3, across: number, along: number, thick = 0): Shape {
  const p: number[] = [];
  const i: number[] = [];
  for (let b = 0; b <= along; b++) for (let a = 0; a <= across; a++) p.push(...f(a / across, b / along));
  const w = across + 1;
  for (let b = 0; b < along; b++)
    for (let a = 0; a < across; a++) {
      const k = b * w + a;
      i.push(k, k + 1, k + w, k + 1, k + w + 1, k + w);
    }
  const top = new Shape(p, i);
  if (!thick) return top;
  const n = top.normals();
  const under = new Shape(
    p.map((v, k) => v - n[k] * thick),
    i.slice(),
  ).flip();
  const m = top.count;
  const all = top.with(under);
  // Its edge, all the way round.
  const edge: number[] = [];
  for (let a = 0; a < across; a++) edge.push(a);
  for (let b = 0; b < along; b++) edge.push(b * w + across);
  for (let a = across; a > 0; a--) edge.push(along * w + a);
  for (let b = along; b > 0; b--) edge.push(b * w);
  for (let k = 0; k < edge.length; k++) {
    const [a, b] = [edge[k], edge[(k + 1) % edge.length]];
    all.i.push(b, a, a + m, b, a + m, b + m);
  }
  return all;
}

/**
 * A leaf or a blade that grows from where it is, up and then over: how long, how wide, how far it bends, and
 * how much it is folded along the middle.
 */
export function blade(long: number, wide: number, bend: number, { steps = 4, fold = 0.25, point = 0.5, rise = 70 }: { steps?: number; fold?: number; point?: number; rise?: number } = {}): Shape {
  const p: number[] = [];
  const i: number[] = [];
  let [y, z] = [0, 0];
  for (let k = 0; k <= steps; k++) {
    const u = k / steps;
    const a = rad(rise - bend * u);
    // Widest where `point` says, and thin at both ends.
    const w = wide * (u < point ? pow(sin((u / point) * PI * 0.5), 0.7) * 0.85 + 0.15 : pow(max(0, cos(((u - point) / (1 - point)) * PI * 0.5)), 0.8));
    if (k === steps) p.push(0, y, z);
    else p.push(-w / 2, y + w * fold * sin(a + PI / 2), z - w * fold * cos(a + PI / 2) * -1, 0, y, z, w / 2, y + w * fold * sin(a + PI / 2), z - w * fold * cos(a + PI / 2) * -1);
    y += (sin(a) * long) / steps;
    z += (cos(a) * long) / steps;
  }
  for (let k = 0; k < steps; k++) {
    const a = k * 3;
    if (k + 1 < steps) i.push(a, a + 1, a + 3, a + 1, a + 4, a + 3, a + 1, a + 2, a + 4, a + 2, a + 5, a + 4);
    else i.push(a, a + 1, a + 3, a + 1, a + 2, a + 3);
  }
  return new Shape(p, i);
}

/** A stone that water and years have made round. `flat` is how much of a face it has where it was cut. */
export function rock(r: V3, seed: number, fine = 4, { cuts = 12, rough = 0.1 }: { cuts?: number; rough?: number } = {}): Shape {
  const next = luck(seed * 977 + 13);
  const planes = Array.from({ length: cuts }, () => {
    const [a, y] = [next() * TAU, next() * 1.7 - 0.75];
    const l = sqrt(max(0, 1 - y * y));
    return [cos(a) * l, clamp(y, -1, 1), sin(a) * l, 0.6 + next() * 0.22] as const;
  });
  const off = next() * 50;
  return ball(1, fine).each((x, y, z) => {
    let k = 1 + drift3(x * 1.3 + off, y * 1.3, z * 1.3, 3) * rough * 1.4 + drift3(x * 3.1, y * 3.1 + off, z * 3.1, 4) * rough * 0.5;
    for (const [a, b, c, d] of planes) {
      const far = (x * a + y * b + z * c) * k;
      // Down to the face softly, so that its edge is round.
      if (far > d - 0.05) k *= lerp(1, d / far, smooth(d - 0.05, d + 0.07, far) * 0.96);
    }
    return [x * k * r[0], y * k * r[1], z * k * r[2]];
  });
}

// ---- a heap of shapes

export type Paint = {
  color: Lab | ((p: V3, n: V3) => Lab);
  /** Lighter or darker, by where it is: 1 is as it is. */
  shade?: (p: V3, n: V3) => number;
  /** How much of the colour of the thing goes over it. */
  tint?: number | ((p: V3) => number);
  sway?: number | ((p: V3) => number);
  shine?: number;
  /** Light of its own, 0 to 1, or only when it is dark. */
  glow?: number;
  dusk?: number;
  /** How much of the sky it sees, when that is known already; and then it hides nothing from the others. */
  open?: number | ((p: V3, n: V3) => number);
};
type Turns = NonNullable<Part['turns']>;
type Heaped = { shape: Shape; paint: Paint; on: Surface; turns: Turns | null };

const DIRECTIONS: V3[] = (() => {
  const n = 22;
  return Array.from({ length: n }, (_, k) => {
    const y = 1 - (2 * (k + 0.5)) / n;
    const l = sqrt(1 - y * y);
    const a = k * 2.399963;
    return [cos(a) * l, y, sin(a) * l];
  });
})();

/**
 * How much of the sky is seen from each point: a coarse picture of the shapes in little boxes, `N` along the longest
 * side, and looks in all directions through it.
 */
export function openness(shapes: readonly Shape[], N: number, stands: boolean): (p: V3, n: V3) => number {
  const lo = [1e9, 1e9, 1e9];
  const hi = [-1e9, -1e9, -1e9];
  for (const { p } of shapes)
    for (let k = 0; k < p.length; k++) {
      lo[k % 3] = min(lo[k % 3], p[k]);
      hi[k % 3] = max(hi[k % 3], p[k]);
    }
  const cell = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2], 0.01) / N;
  const M = N + 3;
  const full = new Uint8Array(M * M * M);
  const index = (x: number, y: number, z: number) => {
    const i = floor((x - lo[0]) / cell) + 1;
    const j = floor((y - lo[1]) / cell) + 1;
    const k = floor((z - lo[2]) / cell) + 1;
    return i < 0 || j < 0 || k < 0 || i >= M || j >= M || k >= M ? -1 : (k * M + j) * M + i;
  };
  for (const { p, i } of shapes)
    for (let t = 0; t < i.length; t += 3) {
      const a = i[t] * 3;
      const b = i[t + 1] * 3;
      const c = i[t + 2] * 3;
      const [ax, ay, az] = [p[a], p[a + 1], p[a + 2]];
      const [bx, by, bz] = [p[b] - ax, p[b + 1] - ay, p[b + 2] - az];
      const [cx, cy, cz] = [p[c] - ax, p[c + 1] - ay, p[c + 2] - az];
      const longest = max(hypot(ax - p[b], ay - p[b + 1], az - p[b + 2]), hypot(p[b] - p[c], p[b + 1] - p[c + 1], p[b + 2] - p[c + 2]), hypot(p[c] - ax, p[c + 1] - ay, p[c + 2] - az));
      const n = min(24, max(1, Math.ceil((longest / cell) * 1.3)));
      for (let u = 0; u <= n; u++)
        for (let v = 0; v <= n - u; v++) {
          const f = u / n;
          const g = v / n;
          const q = index(ax + bx * f + cx * g, ay + by * f + cy * g, az + bz * f + cz * g);
          if (q >= 0) full[q] = 1;
        }
    }
  const steps = [1.5, 2.6, 4, 6, 9].map((s) => s * cell);
  return (p, n) => {
    let seen = 0;
    let all = 0;
    const [nx, ny, nz] = n;
    const x = p[0] + nx * cell * 1.05;
    const y = p[1] + ny * cell * 1.05;
    const z = p[2] + nz * cell * 1.05;
    for (const d of DIRECTIONS) {
      const w = d[0] * nx + d[1] * ny + d[2] * nz;
      if (w < 0.1) continue;
      all += w;
      let k = 1;
      for (let s = 0; s < steps.length; s++) {
        const v = y + d[1] * steps[s];
        // The ground gives some of its light back, so it does not hide as much as a wall.
        if (stands && v < 0) {
          k = min(k, 0.45 + 0.13 * s);
          break;
        }
        const q = index(x + d[0] * steps[s], v, z + d[2] * steps[s]);
        if (q >= 0 && full[q]) {
          k = 0.1 + 0.15 * s;
          break;
        }
      }
      seen += w * k;
    }
    return all ? seen / all : 1;
  };
}

/** `openness` at every point of a shape. The boxes are coarse, so each point takes a little of its neighbours. */
export function skies(shape: Shape, n: ArrayLike<number>, open: (p: V3, n: V3) => number): Float32Array {
  const { p, i, count } = shape;
  const each = new Float32Array(count);
  for (let k = 0; k < count; k++) each[k] = open([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]], [n[k * 3], n[k * 3 + 1], n[k * 3 + 2]]);
  const [sum, many] = [Float32Array.from(each, (x) => x * 2), new Float32Array(count).fill(2)];
  for (let k = 0; k < i.length; k += 3)
    for (let e = 0; e < 3; e++) {
      const a = i[k + e];
      const b = i[k + ((e + 1) % 3)];
      sum[a] += each[b];
      sum[b] += each[a];
      many[a]++;
      many[b]++;
    }
  return sum.map((x, k) => x / many[k]);
}

/**
 * A cloth of water that comes over an edge and falls: `f` says where it is, across and down. It is drawn on `falls`, and has to
 * know how wide it is in metres for its strands to be as wide as water is. How high it falls goes in `open`, over 255.
 */
export function falling(f: (u: number, v: number) => V3, across: number, along: number, wide: number): Shape {
  const s = sheet(f, across, along);
  const row = across + 1;
  s.cut = Array.from({ length: s.count }, (_, k) => [(k % row) / across, floor(k / row) / along, min(255, round(wide)), 0]).flat();
  return s;
}
/** A soft piece of mist that always looks at whoever looks at it. `size` in metres, up to 60. */
export function mist(at: V3, size: number): Shape {
  const s = new Shape([...at, ...at, ...at, ...at], [0, 1, 2, 0, 2, 3]);
  s.n = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const z = min(255, round(size * 4));
  s.cut = [0, 0, z, 1, 1, 0, z, 1, 1, 1, z, 1, 0, 1, z, 1];
  return s;
}
/** The seven colours in the air, as half a ring of so many metres. */
export function bow(r: number, thick: number, around = 40): Shape {
  const s = sheet((u, v) => [cos((1 - u) * PI) * (r + (v - 0.5) * thick), sin((1 - u) * PI) * (r + (v - 0.5) * thick), 0], around, 1);
  s.cut = Array.from({ length: s.count }, (_, k) => [(k % (around + 1)) / around, floor(k / (around + 1)), 0, 0.5]).flat();
  return s;
}

export class Clay {
  private readonly heap: Heaped[] = [];
  readonly solid: Solid[] = [];
  readonly lamps: NonNullable<Made['lamps']> = [];
  readonly spots: NonNullable<Made['spots']> = {};
  private turns: Turns | null = null;
  /** Luck of its own, the same each time that it is made. */
  readonly luck: () => number;
  constructor(
    /** 1 for near, 0 for far away. */
    readonly detail: 0 | 1,
    seed = 1,
    /** Whether it stands on something that keeps the light away from below. */
    private readonly stands = true,
  ) {
    this.luck = luck(seed);
  }
  /**
   * As many as this when it is near, and fewer when it is far. What goes round keeps two thirds of its sides at least: with half
   * of them a coin is seen to have corners where the one shape takes the place of the other.
   */
  n(near: number, far = max(3, round(near * 0.5))): number {
    return this.detail ? near : near > 8 ? max(far, round(near * 0.68)) : far;
  }
  /** A number between two, by luck. */
  between(a: number, b: number) {
    return a + (b - a) * this.luck();
  }
  add(shape: Shape, paint: Paint | Lab, on: Surface = 'body'): this {
    this.heap.push({ shape, paint: Array.isArray(paint) ? { color: paint as Lab } : (paint as Paint), on, turns: this.turns });
    return this;
  }
  /** What is heaped in `make` turns by itself around a place. */
  turning(turns: Turns, make: () => void): this {
    this.turns = turns;
    make();
    this.turns = null;
    return this;
  }

  // What of it can be touched.
  box(size: V3, at: V3, more: { turn?: number; tilt?: [x: number, z: number]; round?: number } = {}): this {
    this.solid.push({ kind: 'box', half: [size[0] / 2, size[1] / 2, size[2] / 2], at, ...more });
    return this;
  }
  post(r: number, high: number, at: V3 = [0, 0, 0], tilt?: [x: number, z: number]): this {
    this.solid.push({ kind: 'post', r, high, at, ...(tilt ? { tilt } : {}) });
    return this;
  }
  ball(r: number, at: V3): this {
    this.solid.push({ kind: 'ball', r, at });
    return this;
  }
  /** A shape with no hollows. */
  hull(shape: Shape): this {
    this.solid.push({ kind: 'hull', points: new Float32Array(shape.p) });
    return this;
  }
  /** Any shape. Only for what never moves. */
  mesh(shape: Shape): this {
    this.solid.push({ kind: 'mesh', points: new Float32Array(shape.p), corners: new Uint32Array(shape.i) });
    return this;
  }

  /** What the graphics card wants. */
  done(): Made {
    const parts: Part[] = [];
    const open = openness(
      this.heap.filter((h) => h.paint.open === undefined && h.on !== 'glass' && h.on !== 'falls').map((h) => h.shape),
      this.detail ? 30 : 18,
      this.stands,
    );
    const wheels = [null, ...new Set(this.heap.map((h) => h.turns).filter((t) => t !== null))];
    for (const turns of wheels) for (const on of ['body', 'leaf', 'glass', 'metal', 'glow', 'falls'] as const) {
      const all = this.heap.filter((h) => h.on === on && h.turns === turns);
      if (!all.length) continue;
      const count = all.reduce((n, h) => n + h.shape.count, 0);
      const corners = all.reduce((n, h) => n + h.shape.i.length, 0);
      const [P, N] = [new Float32Array(count * 3), new Int8Array(count * 4)];
      const [C, M] = [new Uint8Array(count * 4), new Uint8Array(count * 4)];
      const X = on === 'leaf' || on === 'falls' ? new Uint8Array(count * 4) : null;
      const I = count > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
      let [v, c] = [0, 0];
      for (const { shape, paint } of all) {
        const n = shape.normals();
        const { p, i } = shape;
        P.set(p, v * 3);
        if (X && shape.cut) for (let k = 0; k < shape.cut.length; k++) X[v * 4 + k] = k % 4 === 2 ? shape.cut[k] : round(shape.cut[k] * 255);
        for (let k = 0; k < i.length; k++) I[c + k] = i[k] + v;
        const value = (f: number | ((p: V3) => number) | undefined, q: V3) => clamp(typeof f === 'function' ? f(q) : (f ?? 0));
        const byte = (x: number) => round(clamp(x) * 255);
        let sky: Float32Array | null = null;
        if (paint.open === undefined) {
          sky = skies(shape, n, open);
        }
        for (let k = 0; k < shape.count; k++) {
          const q: V3 = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]];
          const m: V3 = [n[k * 3], n[k * 3 + 1], n[k * 3 + 2]];
          const at = v + k;
          for (let a = 0; a < 3; a++) N[at * 4 + a] = round(m[a] * 127);
          let lab = typeof paint.color === 'function' ? paint.color(q, m) : paint.color;
          if (paint.shade) {
            const s = paint.shade(q, m);
            lab = [clamp(lab[0] * s), lab[1] * min(1.1, 0.4 + 0.6 * s), lab[2] * min(1.1, 0.4 + 0.6 * s)];
          }
          const rgb = screen(lab);
          for (let a = 0; a < 3; a++) C[at * 4 + a] = byte(rgb[a]);
          const o = sky ? 0.16 + 0.98 * pow(sky[k], 1.15) : typeof paint.open === 'function' ? paint.open(q, m) : (paint.open ?? 1);
          C[at * 4 + 3] = byte(o);
          M[at * 4] = byte(value(paint.tint, q));
          M[at * 4 + 1] = byte(value(paint.sway, q));
          M[at * 4 + 2] = byte(on === 'metal' ? max(0.86, paint.shine ?? 0) : (paint.shine ?? 0));
          M[at * 4 + 3] = paint.dusk ? 128 + round(clamp(paint.dusk) * 127) : round(clamp(paint.glow ?? (on === 'glow' ? 1 : 0)) * 127);
        }
        v += shape.count;
        c += i.length;
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(P, 3));
      g.setAttribute('normal', new BufferAttribute(N, 4, true));
      g.setAttribute('color', new BufferAttribute(C, 4, true));
      g.setAttribute('more', new BufferAttribute(M, 4, true));
      if (X) g.setAttribute('cut', new BufferAttribute(X, 4, true));
      g.setIndex(new BufferAttribute(I, 1));
      parts.push({ shape: g, surface: on, ...(turns ? { turns } : {}) });
    }
    return {
      parts,
      solid: this.solid,
      ...(this.lamps.length ? { lamps: this.lamps } : {}),
      ...(Object.keys(this.spots).length ? { spots: this.spots } : {}),
    };
  }
}
