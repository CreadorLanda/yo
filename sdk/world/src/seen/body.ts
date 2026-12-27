import { BufferAttribute, BufferGeometry } from 'three';
import { abs, atan2, ball, clamp, cos, curve, floor, hoop, hypot, KIT, lch, lerp, luck, max, min, mix, openness, plate, pow, round, Shape, sheet, sin, skies, smooth, sqrt, star, tone, tube, type Lab } from '../clay.ts';
import { HAIR_COLORS, MOVED, SKINS, type PersonLook } from '../look.ts';
import type { V3 } from '../piece.ts';
import type { Bones as Measure } from '../seen.ts';
import { hexToLab, screen } from './color.ts';

/**
 * A person made of one shape: a large head, soft hands, clothes that are really over the body. Every
 * point knows which bones it goes with, so whatever somebody wears bends and swings with them.
 */

export const PI = Math.PI;
/** The bones, by name. */
export const BONE = {
  root: 0,
  spine: 1,
  chest: 2,
  head: 3,
  upper: 4,
  fore: 5,
  hand: 6,
  fingers: 7,
  tips: 8,
  index: 9,
  indexTip: 10,
  thumb: 11,
  /** The right arm is the left one and 8 more. */
  thigh: 20,
  shin: 21,
  foot: 22,
  toe: 23,
  /** The right leg is the left one and 4 more. */
  hairBack: 28,
  hairLeft: 29,
  hairRight: 30,
  hairTop: 31,
  skirtFront: 32,
  skirtBack: 33,
  skirtLeft: 34,
  skirtRight: 35,
} as const;
export const BONES = 36;
export const RIGHT_ARM = 8;
export const RIGHT_LEG = 4;

/** Measures of the body, in metres, standing with the arms down. */
export const SIZE = {
  root: 0.6,
  spine: 0.69,
  chest: 0.81,
  neck: 1.055,
  head: 1.308,
  shoulderX: 0.146,
  shoulderY: 0.962,
  upper: 0.205,
  fore: 0.19,
  hipX: 0.074,
  hipY: 0.565,
  thigh: 0.25,
  shin: 0.232,
  ankle: 0.083,
  toeZ: 0.078,
} as const;
const S = SIZE;

/** Where each bone turns, in the body that stands with its arms down. */
export const jointsOf = (S: Measure): Float32Array => {
  const j = new Float32Array(BONES * 3);
  const put = (b: number, x: number, y: number, z = 0) => j.set([x, y, z], b * 3);
  put(BONE.root, 0, S.root);
  put(BONE.spine, 0, S.spine);
  put(BONE.chest, 0, S.chest);
  put(BONE.head, 0, S.neck);
  for (const s of [0, 1]) {
    const [x, a, l] = [s ? -1 : 1, s * RIGHT_ARM, s * RIGHT_LEG];
    const wrist = S.shoulderY - S.upper - S.fore;
    put(BONE.upper + a, x * S.shoulderX, S.shoulderY);
    put(BONE.fore + a, x * S.shoulderX, S.shoulderY - S.upper);
    put(BONE.hand + a, x * S.shoulderX, wrist);
    put(BONE.fingers + a, x * (S.shoulderX - 0.002), wrist - 0.068);
    put(BONE.tips + a, x * (S.shoulderX - 0.002), wrist - 0.097);
    put(BONE.index + a, x * (S.shoulderX - 0.002), wrist - 0.068, 0.027);
    put(BONE.indexTip + a, x * (S.shoulderX - 0.002), wrist - 0.097, 0.027);
    put(BONE.thumb + a, x * (S.shoulderX - 0.008), wrist - 0.022, 0.026);
    put(BONE.thigh + l, x * S.hipX, S.hipY);
    put(BONE.shin + l, x * S.hipX, S.hipY - S.thigh);
    put(BONE.foot + l, x * S.hipX, S.ankle);
    put(BONE.toe + l, x * S.hipX, 0.02, S.toeZ);
  }
  put(BONE.hairBack, 0, S.head - 0.02, -0.17);
  put(BONE.hairLeft, 0.19, S.head + 0.02, -0.03);
  put(BONE.hairRight, -0.19, S.head + 0.02, -0.03);
  put(BONE.hairTop, 0, S.head + 0.17, -0.03);
  put(BONE.skirtFront, 0, 0.66, 0.1);
  put(BONE.skirtBack, 0, 0.66, -0.1);
  put(BONE.skirtLeft, 0.13, 0.66, 0);
  put(BONE.skirtRight, -0.13, 0.66, 0);
  return j;
};
export const JOINTS: Float32Array = jointsOf(SIZE);

/** What a point is, for the light: skin, cloth, cloth with a pattern, hair, the head with the face painted on it, something hard. */
export const IS = { skin: 0, cloth: 1, print: 2, hair: 3, face: 4, hard: 5 } as const;
/** The patterns, in the order that they are painted in (`cloth.ts`). */
export const PRINT = { samakaka: 0, rounds: 1, waves: 2, stripes: 3, dots: 4, zigzag: 5, knit: 6, denim: 7, number: 8 } as const;
/** How hair looks from near: straight, curled, or in a braid. */
export const HAIR = { sleek: 0, curl: 1, braid: 2 } as const;

type Weights = readonly (readonly [bone: number, much: number])[];
type With = number | ((p: V3) => Weights);
type Wear = {
  color: Lab | ((p: V3, n: V3) => Lab);
  is?: number;
  /** The pattern of a print, the kind of a hair, or how much something hard shines (0 to 255). */
  of?: number;
  uv?: (p: V3) => readonly [number, number];
  /** How far `uv` goes in one turn, when it goes round: where the end meets the beginning there are two points and not one. */
  turn?: number;
  bones: With;
  /** Arms hang beside the body only now and then, so they do not make it dark. */
  free?: boolean;
  /** Hair that no hat reaches: it stays as it is. */
  below?: boolean;
  /** Known already: nobody has to look at the sky from there. */
  open?: number;
};

// ---- which bones a point goes with

const blend = (a: number, b: number, t: number): Weights => (t <= 0 ? [[a, 1]] : t >= 1 ? [[b, 1]] : [[a, 1 - t], [b, t]]);
export const trunkBones = ([, y]: V3): Weights => {
  const B = BONE;
  if (y < 0.755) return blend(B.root, B.spine, smooth(0.6, 0.745, y));
  if (y < 1.0) return blend(B.spine, B.chest, smooth(0.77, 0.9, y));
  return blend(B.chest, B.head, smooth(1.03, 1.12, y));
};
const armBones =
  (side: 0 | 1) =>
  ([, y]: V3): Weights => {
    const a = side * RIGHT_ARM;
    const t = S.shoulderY - y;
    if (t < S.upper + 0.06) return blend(BONE.upper + a, BONE.fore + a, smooth(S.upper - 0.05, S.upper + 0.05, t));
    return blend(BONE.fore + a, BONE.hand + a, smooth(S.upper + S.fore - 0.02, S.upper + S.fore + 0.018, t));
  };
/** What goes with the legs, for whoever makes them wider. */
const LEGS = new Set<With>();
const LEG_BONES = ([0, 1] as const).map((side) => {
  const bones = ([, y]: V3): Weights => {
      const l = side * RIGHT_LEG;
      if (y > S.hipY - 0.12) return blend(BONE.thigh + l, BONE.root, smooth(S.hipY - 0.01, S.hipY + 0.06, y));
      const t = S.hipY - y;
      if (t < S.thigh + 0.07) return blend(BONE.thigh + l, BONE.shin + l, smooth(S.thigh - 0.055, S.thigh + 0.055, t));
      return blend(BONE.shin + l, BONE.foot + l, smooth(S.hipY - S.ankle - 0.03, S.hipY - S.ankle + 0.02, t));
  };
  LEGS.add(bones);
  return bones;
});
const legBones = (side: 0 | 1): With => LEG_BONES[side];
const footBones =
  (side: 0 | 1) =>
  ([, y, z]: V3): Weights => {
    const l = side * RIGHT_LEG;
    if (y > S.ankle + 0.02) return blend(BONE.foot + l, BONE.shin + l, smooth(S.ankle + 0.01, S.ankle + 0.07, y));
    return blend(BONE.foot + l, BONE.toe + l, smooth(S.toeZ - 0.025, S.toeZ + 0.03, z));
  };
/** A skirt hangs from the waist: at its hem it goes with what swings, and with the leg that pushes it. */
const skirtBones =
  (top: number, hem: number) =>
  ([x, y, z]: V3): Weights => {
    const down = smooth(top, hem, y);
    const l = hypot(x, z) || 1;
    const [fx, fz] = [x / l, z / l];
    const all: [number, number][] = [[BONE.root, 1 - down]];
    const side = fx * fx;
    all.push([fz > 0 ? BONE.skirtFront : BONE.skirtBack, down * (1 - side)], [fx > 0 ? BONE.skirtLeft : BONE.skirtRight, down * side]);
    return all;
  };

// ---- the measures of the trunk

const GIRTH: [y: number, w: number, d: number, f: number][] = [
  [0.48, 0.1, 0.09, -0.004],
  [0.53, 0.134, 0.114, -0.008],
  [0.59, 0.147, 0.124, -0.009],
  [0.65, 0.143, 0.119, 0.0],
  [0.72, 0.135, 0.113, 0.008],
  [0.79, 0.136, 0.11, 0.007],
  [0.86, 0.143, 0.109, 0.002],
  [0.92, 0.144, 0.104, -0.003],
  [0.97, 0.13, 0.093, -0.008],
  [1.003, 0.1, 0.078, -0.01],
  [1.026, 0.072, 0.066, -0.009],
  [1.045, 0.061, 0.06, -0.006],
  [1.12, 0.058, 0.058, 0.0],
];
export function girth(y: number): readonly [w: number, d: number, f: number] {
  let i = 0;
  while (i < GIRTH.length - 2 && y > GIRTH[i + 1][0]) i++;
  const [a, b] = [GIRTH[i], GIRTH[i + 1]];
  const t = smooth(a[0], b[0], y) * 0.5 + clamp((y - a[0]) / (b[0] - a[0])) * 0.5;
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t)];
}
type Ring = [y: number, w: number, d: number, f?: number, x?: number];
/** Rings over each other, a little square as a body is. */
function rings(rows: readonly Ring[], sides: number, square = 0.88, caps = [false, false]): Shape {
  const p: number[] = [];
  const i: number[] = [];
  const pw = (v: number) => Math.sign(v) * abs(v) ** square;
  for (const [y, w, d, f = 0, x = 0] of rows)
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * PI * 2;
      p.push(pw(sin(a)) * w + x, y, pw(cos(a)) * d + f);
    }
  for (let j = 0; j + 1 < rows.length; j++)
    for (let k = 0; k < sides; k++) {
      const [a, b] = [j * sides + k, j * sides + ((k + 1) % sides)];
      const [c, d] = [a + sides, b + sides];
      if (rows[j + 1][0] >= rows[j][0] || rows[j + 1][1] !== rows[j][1]) i.push(a, b, c, b, d, c);
    }
  caps.forEach((yes, top) => {
    if (!yes) return;
    const j = top ? rows.length - 1 : 0;
    const c = p.length / 3;
    p.push(rows[j][4] ?? 0, rows[j][0], rows[j][3] ?? 0);
    for (let k = 0; k < sides; k++) {
      const [a, b] = [j * sides + k, j * sides + ((k + 1) % sides)];
      i.push(c, ...(top ? [a, b] : [b, a]));
    }
  });
  return new Shape(p, i);
}
/** Where one colour ends and another begins there are two rows, or the one would run into the other. */
const sharp = (ys: number[], lines: number[]) => [...ys, ...lines.flatMap((y) => [y - 0.0006, y + 0.0006])].sort((a, b) => a - b);
/** Cloth around the trunk, `off` further out than the skin, with a hem that is folded in. */
function shell(from: number, to: number, off: (y: number, u: number) => number, sides: number, steps: number, lines: number[] = []): Shape {
  const rows: Ring[] = [];
  const at = (y: number, o: number): Ring => {
    const [w, d, f] = girth(y);
    return [y, w + o, d + o, f];
  };
  rows.push(at(from + 0.012, off(from, 0) - 0.016), at(from, off(from, 0) - 0.004));
  for (const y of sharp(Array.from({ length: steps + 1 }, (_, k) => lerp(from + 0.008, to, k / steps)), lines.filter((y) => y > from + 0.01))) rows.push(at(y, off(y, (y - from) / (to - from))));
  rows.push(at(to + 0.004, off(to, 1) - 0.006), at(to - 0.012, off(to, 1) - 0.012));
  return rings(rows, sides);
}
/** Cloth around an arm: how far down it goes, how wide it is there, and its cuff. */
function sleeve(side: 0 | 1, long: number, wide: number, end: number, sides: number, steps: number, cuff = 0, lines: number[] = []): Shape {
  const x = (side ? -1 : 1) * S.shoulderX;
  const rows: Ring[] = [];
  const ring = (t: number, r: number, square = 1): Ring => [S.shoulderY - t, r * square, r, -0.002, x];
  rows.push(ring(long - 0.012, end - 0.012), ring(long, end - 0.004));
  for (const t of sharp(Array.from({ length: steps + 1 }, (_, k) => lerp(0.02, long - 0.006, k / steps)), lines).reverse()) {
    const u = t / long;
    const r = lerp(wide, end, smooth(0, 1, u)) + (cuff && u > 0.9 ? cuff : 0);
    rows.push(ring(t, r));
  }
  // Over the shoulder it goes in to the neck, and does not stand up.
  const m = side ? -1 : 1;
  for (const [t, r, i] of [[-0.006, 0.93, 0.004], [-0.024, 0.74, 0.017], [-0.036, 0.42, 0.034]]) rows.push([S.shoulderY - t, wide * r, wide * r * 1.02, -0.002, x - m * i]);
  return rings(rows, sides, 1, [false, true]);
}
/** Cloth around a leg, from the hip down to `to`. */
function legging(side: 0 | 1, to: number, off: (y: number) => number, sides: number, steps: number): Shape {
  const x = (side ? -1 : 1) * S.hipX;
  const rows: Ring[] = [];
  const at = (y: number, o: number): Ring => {
    const [r, f] = leg(y);
    // Further up it is as deep as the hips are, or the hips would stand out of it like a nappy.
    const k = smooth(0.38, 0.53, y);
    return [y, r + o, lerp(r, 0.112, k) + o, lerp(f, -0.006, k), x];
  };
  rows.push(at(to + 0.014, off(to) - 0.014), at(to, off(to) - 0.004));
  for (let k = 0; k <= steps; k++) {
    const y = lerp(to + 0.008, 0.6, k / steps);
    rows.push(at(y, off(y)));
  }
  return rings(rows, sides, 1, [false, true]);
}
const LEG: [y: number, r: number, f: number][] = [
  [0.05, 0.036, -0.006],
  [0.1, 0.037, -0.006],
  [0.16, 0.044, -0.01],
  [0.23, 0.05, -0.008],
  [0.29, 0.047, 0.002],
  [0.33, 0.051, 0.004],
  [0.42, 0.061, 0],
  [0.52, 0.071, -0.004],
  [0.6, 0.066, -0.006],
];
function leg(y: number): readonly [number, number] {
  let i = 0;
  while (i < LEG.length - 2 && y > LEG[i + 1][0]) i++;
  const [a, b] = [LEG[i], LEG[i + 1]];
  const t = clamp((y - a[0]) / (b[0] - a[0]));
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// ---- the head

const C = S.head;
/** Where the skin of the head is, in a direction from its middle: round, with cheeks, and narrower at the chin. */
export function skull(x: number, y: number, z: number, out = 0): V3 {
  const low = smooth(0.05, -1, y);
  const cheek = pow(max(0, 1 - abs(y + 0.34) / 0.6), 2) * (z > -0.2 ? 1 : 0.4);
  // Rounder below than an egg: the jaw of a child is as wide as its cheeks are.
  const full = 1 + 0.13 * smooth(-0.15, -0.72, y) * (1 - smooth(-0.8, -1, y));
  const rx = 0.216 * (1 - 0.1 * low * low) * full + 0.009 * cheek + out;
  const rz = (z > 0 ? 0.206 * (1 - 0.04 * low) * (1 + (full - 1) * 0.7) + 0.004 * cheek : 0.212) + out;
  const ry = (y > 0 ? 0.24 : 0.232) + out;
  return [x * rx, C + y * ry, z * rz];
}
/** The same, by how far round it is (0 is the face, a quarter is the left ear) and how high, in degrees. */
const around = (az: number, el: number, out = 0): V3 => {
  const [a, e] = [(az * PI) / 180, (el * PI) / 180];
  return skull(sin(a) * cos(e), sin(e), cos(a) * cos(e), out);
};
/** Where hair begins: over the forehead, in front of the ears, behind them and at the neck. */
const LINE: [number, number][] = [
  [0, 35],
  [28, 34],
  [50, 27],
  [66, 13],
  [78, 2],
  [92, 0],
  [106, -10],
  [126, -26],
  [152, -35],
  [180, -36],
];
export function hairline(az: number): number {
  const a = abs((((az + 180) % 360) + 360) % 360 - 180);
  let i = 0;
  while (i < LINE.length - 2 && a > LINE[i + 1][0]) i++;
  const t = clamp((a - LINE[i][0]) / (LINE[i + 1][0] - LINE[i][0]));
  return lerp(LINE[i][1], LINE[i + 1][1], t * t * (3 - 2 * t));
}
const turned = (az: number) => abs((((az + 180) % 360) + 360) % 360 - 180);
/** Where each hair begins, for those that do not begin at that line. */
const BEGINS: { readonly [hair: number]: (az: number) => number } = {
  3: (az) => (turned(az) < 60 ? hairline(az) + 2 : lerp(hairline(60), -24, smooth(60, 104, turned(az)))),
  13: (az) => max(hairline(az), -8 - 10 * smooth(110, 180, turned(az))) - 1,
  16: (az) => hairline(az) - 6 * smooth(60, 100, turned(az)),
};
const beginsAt = (hair: number) => BEGINS[hair === 4 ? 3 : hair] ?? hairline;
/**
 * The skin of the head is further in where hair is over it. Both are made of flat pieces, fewer of them the further away
 * somebody is, and otherwise the one would come out through the other: from a few metres short hair was full of holes.
 */
function under(hair: number): (p: V3) => V3 {
  if (!hair) return (p) => p;
  const line = beginsAt(hair);
  return ([x, y, z]) => {
    const el = (atan2(y - C, hypot(x, z)) * 180) / PI;
    const over = el - line((atan2(x, z) * 180) / PI);
    const k = 1 - (0.018 * smooth(-4, 5, over) + 0.038 * smooth(5, 32, over)) / 0.21;
    return [x * k, C + (y - C) * k, z * k];
  };
}
/** Something that covers the head: from a line up to the crown, as thick as it is said to be, with a round edge. */
function cap(thick: (az: number, v: number) => number, sides: number, steps: number, line: (az: number) => number = hairline): Shape {
  const v = [0, 0.035, ...Array.from({ length: steps }, (_, k) => 0.035 + 0.965 * ((k + 1) / steps) ** 0.9)];
  const p: number[] = [];
  const i: number[] = [];
  v.forEach((u, j) => {
    if (j === v.length - 1) {
      p.push(...around(0, 90, thick(0, 1)));
      return;
    }
    for (let k = 0; k < sides; k++) {
      const az = (k / sides) * 360;
      const t = thick(az, u);
      p.push(...around(az, lerp(line(az), 90, u), j === 0 ? -0.006 : j === 1 ? t * 0.72 : t));
    }
  });
  for (let j = 0; j + 1 < v.length; j++)
    for (let k = 0; k < sides; k++) {
      const [a, b] = [j * sides + k, j * sides + ((k + 1) % sides)];
      if (j + 2 === v.length) i.push(a, b, (j + 1) * sides);
      else i.push(a, b, a + sides, b, b + sides, a + sides);
    }
  return new Shape(p, i);
}

/** Where the end of a round meets its beginning, the points are there twice: once with each number. */
function seam(shape: Shape, uv: (p: V3) => readonly [number, number], turn: number): (readonly [number, number])[] {
  const { p, i } = shape;
  const at = Array.from({ length: shape.count }, (_, k) => uv([p[k * 3], p[k * 3 + 1], p[k * 3 + 2]]));
  const twin = new Map<number, number>();
  if (shape.n) return at;
  for (let k = 0; k < i.length; k += 3) {
    const u = [0, 1, 2].map((e) => at[i[k + e]][0]);
    const most = max(...u);
    if (most - min(...u) < turn / 2) continue;
    for (let e = 0; e < 3; e++) {
      if (most - u[e] < turn / 2) continue;
      const from = i[k + e];
      let to = twin.get(from);
      if (to === undefined) {
        to = at.length;
        twin.set(from, to);
        p.push(p[from * 3], p[from * 3 + 1], p[from * 3 + 2]);
        at.push([at[from][0] + turn, at[from][1]]);
      }
      i[k + e] = to;
    }
  }
  if (twin.size) {
    // Both look the same way, as the one that they were.
    const n = shape.normals();
    for (const [a, b] of twin)
      for (let k = 0; k < 3; k++) {
        const both = n[a * 3 + k] + n[b * 3 + k];
        n[a * 3 + k] = n[b * 3 + k] = both;
      }
    shape.n = Array.from(n);
  }
  return at;
}

/** Puts clothes on, and hair, and gives out one shape. */
class Tailor {
  private readonly all: { shape: Shape; wear: Wear }[] = [];
  /** `fine`: how much of the difference between far and near this one gets, 0 to 1. */
  constructor(
    readonly near: boolean,
    private readonly fine = 1,
  ) {}
  n(near: number, far = max(3, round(near * 0.5))) {
    return this.near ? round(lerp(far, near, this.fine)) : far;
  }
  add(shape: Shape, wear: Wear) {
    this.all.push({ shape, wear });
    return this;
  }
  /** Hair gives way to a hat: `k` is 1 where the hat is, and goes down to -1 where it has nothing to do with the hair. */
  press(from: number, k: (p: V3) => number, out: number) {
    for (const { shape, wear } of this.all.slice(from)) {
      if (wear.below) continue;
      shape.each((x, y, z) => {
        const m = k([x, y, z]);
        if (m <= -1) return [x, y, z];
        const [dx, dy, dz] = [x / 0.216, (y - C) / 0.24, z / 0.21];
        const l = hypot(dx, dy, dz) || 1;
        // Right under a hat it cannot stand off as it does further down.
        const most = m >= 1 ? out : lerp(out, 0.16, pow((1 - m) / 2, 1.6));
        const now = (l - 1) * 0.215;
        if (now <= most) return [x, y, z];
        return skull(dx / l, dy / l, dz / l, most);
      });
    }
  }
  get size() {
    return this.all.length;
  }
  /** Slender, round or broad: clothes and body together, so that nothing that fitted stops fitting. The bones stay where they are. */
  shape({ chest, waist, hips, limbs }: Build) {
    for (const { shape, wear } of this.all) {
      if (wear.bones === BONE.head) continue;
      const leg = LEGS.has(wear.bones);
      shape.each((x, y, z) => {
        // Around the middle, up to the neck, which is everybody's own.
        const k = lerp(y < 0.72 ? lerp(hips, waist, smooth(0.58, 0.72, y)) : lerp(waist, chest, smooth(0.72, 0.92, y)), 1, smooth(0.985, 1.045, y));
        if (wear.free) {
          // An arm is as much further out as the chest is wider, and its hand is a hand.
          const at = Math.sign(x) * S.shoulderX;
          const m = lerp(1, limbs, smooth(S.shoulderY - S.upper - S.fore, S.shoulderY - S.upper - S.fore + 0.08, y));
          return [at * (1 + (chest - 1) * 0.55) + (x - at) * m, y, z * m];
        }
        if (!leg) return [x * k, y, z * k];
        // A leg is wider around itself, and where it comes into the hips it goes with them.
        const at = Math.sign(x) * S.hipX;
        const m = lerp(1, limbs, smooth(0.09, 0.2, y));
        const up = smooth(0.42, 0.56, y);
        return [lerp(at + (x - at) * m, x * k, up), y, z * lerp(m, k, up)];
      });
    }
  }
  done(): BufferGeometry {
    const uvs = this.all.map(({ shape, wear }) => (wear.uv && wear.turn ? seam(shape, wear.uv, wear.turn) : null));
    const count = this.all.reduce((n, a) => n + a.shape.count, 0);
    const corners = this.all.reduce((n, a) => n + a.shape.i.length, 0);
    const open = openness(
      this.all.filter((a) => !a.wear.free).map((a) => a.shape),
      this.near ? 34 : 18,
      false,
    );
    const [P, N, K, M, J, W, U] = [
      new Float32Array(count * 3),
      new Int8Array(count * 4),
      new Uint8Array(count * 4),
      new Uint8Array(count * 4),
      new Uint8Array(count * 4),
      new Uint8Array(count * 4),
      new Float32Array(count * 2),
    ];
    const I = new Uint16Array(corners);
    let [v, c] = [0, 0];
    for (const [one, { shape, wear }] of this.all.entries()) {
      const { p, i } = shape;
      const n = shape.normals();
      P.set(p, v * 3);
      for (let k = 0; k < i.length; k++) I[c + k] = i[k] + v;
      const sky = wear.open === undefined ? skies(shape, n, open) : null;
      for (let k = 0; k < shape.count; k++) {
        const q: V3 = [p[k * 3], p[k * 3 + 1], p[k * 3 + 2]];
        const m: V3 = [n[k * 3], n[k * 3 + 1], n[k * 3 + 2]];
        const o = (v + k) * 4;
        N[o] = round(m[0] * 127);
        N[o + 1] = round(m[1] * 127);
        N[o + 2] = round(m[2] * 127);
        const rgb = screen(typeof wear.color === 'function' ? wear.color(q, m) : wear.color);
        for (let a = 0; a < 3; a++) K[o + a] = round(rgb[a] * 255);
        K[o + 3] = round(clamp(sky ? 0.3 + 0.8 * pow(sky[k], 1.1) : (wear.open ?? 1)) * 255);
        M[o] = wear.is ?? IS.skin;
        M[o + 1] = wear.of ?? 0;
        const uv = uvs[one]?.[k] ?? wear.uv?.(q);
        if (uv) U.set(uv, (v + k) * 2);
        const w: Weights = typeof wear.bones === 'number' ? [[wear.bones, 1]] : wear.bones(q);
        let left = 255;
        w.slice(0, 4).forEach(([b, much], a) => {
          const g = a === min(3, w.length - 1) ? left : round(clamp(much) * 255);
          J[o + a] = b;
          W[o + a] = g;
          left -= g;
        });
      }
      v += shape.count;
      c += i.length;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(P, 3));
    g.setAttribute('normal', new BufferAttribute(N, 4, true));
    g.setAttribute('color', new BufferAttribute(K, 4, true));
    g.setAttribute('more', new BufferAttribute(M, 4, false));
    g.setAttribute('bone', new BufferAttribute(J, 4, false));
    g.setAttribute('weigh', new BufferAttribute(W, 4, true));
    g.setAttribute('uv', new BufferAttribute(U, 2));
    g.setIndex(new BufferAttribute(I, 1));
    return g;
  }
}

/** A stretch of cloth around the trunk is measured in metres from the middle of the back. */
const roundTrunk = ([x, y, z]: V3): readonly [number, number] => [atan2(x, -z) * 0.13, y];
const TURN = PI * 2;
const roundLeg =
  (side: 0 | 1) =>
  ([x, y, z]: V3): readonly [number, number] => [atan2(x - (side ? -1 : 1) * S.hipX, z) * 0.06, y];
const roundArm =
  (side: 0 | 1) =>
  ([x, y, z]: V3): readonly [number, number] => [atan2(x - (side ? -1 : 1) * S.shoulderX, z) * 0.05, y];

export type Colors = { skin: Lab; hair: Lab; main: Lab; other: Lab };
export function colorsOf(look: PersonLook): Colors {
  const own = (hex: string): Lab => {
    const [L, a, b] = hexToLab(hex);
    const k = min(1, 0.185 / (hypot(a, b) || 1));
    return [clamp(L, 0.26, 0.95), a * k, b * k];
  };
  return { skin: hexToLab(SKINS[look.skin] ?? SKINS[2]), hair: hexToLab(HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0]), main: own(look.main), other: own(look.other) };
}
const BONE_WHITE = lch(0.945, 0.018, 88);
const DARK = lch(0.29, 0.02, 280);

/** How much wider a body is than the one that all are made from: its shoulders, its waist, its hips, and its arms and legs. */
type Build = { chest: number; waist: number; hips: number; limbs: number };
const BUILD: readonly (Build | undefined)[] = [undefined, { chest: 0.93, waist: 0.88, hips: 0.91, limbs: 0.87 }, { chest: 1.08, waist: 1.2, hips: 1.13, limbs: 1.13 }, { chest: 1.14, waist: 1.06, hips: 1.04, limbs: 1.12 }];
/** Everybody is made here: what they are, what they have on, and how much of it is seen from where we are. `only`: the head on its shoulders. */
export function makeBody(look: PersonLook, detail: 0 | 1, fine = 1, only?: 'head'): BufferGeometry {
  const t = new Tailor(detail === 1, fine);
  const c = colorsOf(look);
  head(t, look, c);
  if (!only) shoes(t, look, c, bottom(t, look, c));
  top(t, look, c);
  const build = BUILD[look.build ?? 0];
  if (build) t.shape(build);
  return t.done();
}

function head(t: Tailor, look: PersonLook, c: Colors) {
  const H = BONE.head;
  const skin = c.skin;
  const sink = under(look.wear === 17 ? 0 : look.hair);
  const warm = (k: number) => tone(skin, -0.05 * k, 1 + 0.35 * k, -8 * k);
  t.add(
    ball(1, t.n(6, 4)).each((x, y, z) => sink(skull(x, y, z))),
    { color: skin, is: IS.face, bones: H, uv: ([x, y]) => [x, y - C] },
  );
  // The nose: the light falls on it nearly as on the face that it is in the middle of.
  const nose = ball([0.036, 0.021, 0.027], t.n(3, 1)).at(0, C - 0.056, 0.191);
  const own = nose.normals();
  nose.n = Array.from(own, (v, k) => v * 0.5 + (k % 3 === 2 ? 0.55 : 0));
  t.add(nose, { color: ([, y, z]) => mix(skin, warm(0.9), 0.75 * smooth(C - 0.05, C - 0.072, y) + 0.2 * smooth(0.2, 0.216, z)), bones: H, open: 0.97 });
  for (const s of [-1, 1]) {
    const ear = ball([0.021, 0.041, 0.03], t.n(2, 1)).each((x, y, z) => [x + (hypot(y, z) < 0.022 ? -0.012 * Math.sign(x || 1) * (x > 0 ? 1 : 0) : 0), y, z]);
    t.add(ear.turn(20).size(s, 1, 1).at(s * 0.216, C - 0.018, -0.006), { color: ([x, y, z]) => (hypot(y - C + 0.018, z) < 0.02 && abs(x) > 0.215 ? warm(1.3) : warm(0.25)), bones: H });
  }
  // The neck.
  t.add(
    rings(
      [1.0, 1.03, 1.06, 1.1, 1.14].map((y): Ring => [y, girth(y)[0] * 0.96, girth(y)[1] * 0.96, -0.006]),
      t.n(12, 7),
      1,
    ),
    { color: skin, bones: trunkBones },
  );
  const from = t.size;
  // A hijab covers the hair, the ears and the neck.
  const veiled = look.wear === 17;
  if (veiled) hijab(t, c);
  else wear(t, look, c, hair(t, look, c), from);
  beard(t, look, c);
  glasses(t, look, c);
  if (!veiled && look.wear !== 14) earrings(t, look, c);
}

/** On the skin of the face, so far to the side and so far under the middle of the head. */
const onFace = (x: number, y: number, out: number): V3 => {
  const el = Math.asin(clamp(y / 0.232, -1, 1));
  return around((Math.asin(clamp(x / (0.216 * cos(el)), -1, 1)) * 180) / PI, (el * 180) / PI, out);
};

function glasses(t: Tailor, look: PersonLook, c: Colors) {
  const kind = look.glasses || MOVED[look.wear];
  if (!kind) return;
  const sun = kind === 2;
  const frame = sun ? DARK : c.main;
  const hard = (color: Lab, shine: number): Wear => ({ color, is: IS.hard, of: shine, bones: BONE.head });
  const [ex, ey] = [0.086, C - 0.012];
  for (const s of [-1, 1]) {
    // Square ones are as round ones, pushed out into their corners.
    const square = (x: number, y: number) => 1 + 0.17 * pow(abs(sin(2 * atan2(y, x))), 2);
    const g = sun
      ? ball([0.068, 0.05, 0.014], t.n(4, 2)).each((x, y, q) => [x, y * (y > 0 ? 0.86 : 1), q - x * x * 1.6])
      : hoop(0.06, 0.0085, t.n(20, 12), t.n(6, 4)).tip(90).each((x, y, q) => (kind === 3 ? [x * square(x, y), y * square(x, y) * 0.8, q - x * x * 1.2] : [x, y, q - x * x * 1.2]));
    t.add(g.turn(s * 15).at(s * ex, ey, 0.217), hard(frame, sun ? 170 : 120));
    // The arms go over the ears and down behind them.
    t.add(tube(curve<V3>([[s * 0.142, ey + 0.012, 0.188], [s * 0.212, ey + 0.016, 0.1], [s * 0.23, ey + 0.013, 0.0], [s * 0.214, ey - 0.012, -0.045], [s * 0.19, ey - 0.04, -0.07]], t.n(6, 3)), 0.0075, t.n(5, 4)), hard(frame, 120));
  }
  t.add(tube([[-0.03, ey + 0.006, 0.226], [0, ey + 0.014, 0.23], [0.03, ey + 0.006, 0.226]], 0.0075, t.n(5, 4)), hard(frame, 120));
}

function beard(t: Tailor, look: PersonLook, c: Colors) {
  const kind = look.beard ?? 0;
  if (!kind) return;
  const own: Omit<Wear, 'color'> = { is: IS.hair, of: HAIR.curl, bones: BONE.head, uv: ([x, y]) => [x, y] };
  const stubble = kind === 3;
  const color = stubble ? mix(c.skin, c.hair, 0.5) : c.hair;
  // Under the nose, over the mouth, and down a little at its corners.
  if (kind !== 2)
    for (const s of [-1, 1])
      t.add(
        tube(curve<V3>([onFace(s * 0.002, -0.09, 0.004), onFace(s * 0.024, -0.09, 0.006), onFace(s * 0.044, -0.1, 0.004), onFace(s * 0.056, -0.116, 0)], t.n(6, 4)), (u) => (stubble ? 0.006 : 0.0105) * sin(PI * (0.3 + 0.62 * u)), t.n(7, 5), { flat: stubble ? 0.5 : 0.8 }),
        { ...own, color },
      );
  if (kind === 1) return;
  // From one ear to the other along the jaw, or only on the chin. The mouth stays free.
  const chin = kind === 2;
  const wide = chin ? 24 : 97;
  const upper: [number, number][] = chin ? [[0, -47], [14, -47], [24, -60]] : [[0, -45], [15, -44], [27, -31], [48, -22], [72, -9], [97, 4]];
  const lower: [number, number][] = chin ? [[0, -84], [14, -80], [24, -66]] : [[0, -86], [40, -74], [70, -52], [97, -26]];
  const line = (l: [number, number][], az: number) => {
    let i = 0;
    while (i < l.length - 2 && az > l[i + 1][0]) i++;
    return lerp(l[i][1], l[i + 1][1], clamp((az - l[i][0]) / (l[i + 1][0] - l[i][0])));
  };
  const thick = [0, 0, 0.03, 0.005, 0.017, 0.034][kind];
  const [a, b] = [t.n(chin ? 10 : 30, chin ? 6 : 16), t.n(7, 4)];
  t.add(
    sheet(
      (u, v) => {
        const az = lerp(wide, -wide, u);
        const el = lerp(line(upper, abs(az)), line(lower, abs(az)), v);
        // Thin where it begins, and longest under the chin.
        const edge = min(smooth(0, 0.22, v), smooth(0, 0.22, 1 - v), smooth(0, 0.1, u), smooth(0, 0.1, 1 - u));
        const long = stubble ? 1 : lerp(0.55, 1, smooth(75, 15, abs(az))) * (kind === 5 ? 1 + 0.9 * smooth(0.35, 0.8, v) * smooth(50, 10, abs(az)) : 1);
        return around(az, el, lerp(-0.006, thick * long, edge));
      },
      a,
      b,
    ),
    { ...own, color },
  );
}

function earrings(t: Tailor, look: PersonLook, c: Colors) {
  const gold: Wear = { color: lch(0.84, 0.14, 86), is: IS.hard, of: 225, bones: BONE.head };
  for (const s of [-1, 1]) {
    const lobe: V3 = [s * 0.219, C - 0.056, 0.004];
    if (look.earrings === 1) t.add(hoop(0.026, 0.0055, t.n(16, 9), t.n(5, 4)).tip(90).turn(90 - s * 14).at(lobe[0] + s * 0.006, lobe[1] - 0.022, lobe[2]), gold);
    else if (look.earrings === 2) t.add(ball(0.0115, t.n(3, 1)).at(lobe[0] + s * 0.004, lobe[1] + 0.004, lobe[2]), gold);
    else if (look.earrings === 3)
      for (const [k, color] of [c.main, c.other, c.main].entries()) t.add(ball([0.011 + k * 0.002, 0.0095 + k * 0.002, 0.011 + k * 0.002], t.n(2, 1)).at(lobe[0] + s * (0.006 + k * 0.002), lobe[1] - 0.006 - k * 0.022, lobe[2]), { color, is: IS.hard, of: 120, bones: BONE.head });
  }
}

/** One cloth around the head and under the chin, that falls on the shoulders, and a band of the other colour at the forehead. */
function hijab(t: Tailor, c: Colors) {
  const cloth = (color: Lab, bones: With = BONE.head): Wear => ({ color, is: IS.cloth, bones, uv: ([x, y, z]) => [atan2(x, z) * 0.2, y], turn: TURN * 0.2 });
  // Around the face: over the forehead, beside the eyes, and in under the chin.
  const open: [number, number][] = [[0, 34], [20, 33], [36, 26], [48, 12], [56, -8], [63, -34], [70, -66]];
  const line = (az: number) => {
    const q = turned(az);
    let i = 0;
    while (i < open.length - 2 && q > open[i + 1][0]) i++;
    return lerp(open[i][1], open[i + 1][1], clamp((q - open[i][0]) / (open[i + 1][0] - open[i][0])));
  };
  t.add(cap((az) => (turned(az) < 44 ? 0.013 : 0.001), t.n(44, 22), t.n(8, 4), (az) => line(az) + lerp(-5, 7, smooth(36, 48, turned(az)))), cloth(c.other));
  t.add(cap((az, v) => 0.021 + 0.012 * smooth(0.5, 1, v) * smooth(90, 180, turned(az)), t.n(44, 22), t.n(10, 5), line), cloth(c.main));
  // Under the chin, around the neck, and out over the shoulders and the chest.
  const rows: Ring[] = [
    [0.93, 0.176, 0.142, 0.008],
    [0.925, 0.185, 0.15, 0.008],
    [0.95, 0.184, 0.149, 0.006],
    [0.985, 0.168, 0.138, 0.004],
    [1.02, 0.138, 0.126, 0.006],
    [1.048, 0.126, 0.114, 0.004],
    [1.075, 0.133, 0.11, 0],
    [1.1, 0.134, 0.104, -0.01],
    // From here on it is inside the head, so that nothing opens when somebody looks up.
    [1.14, 0.124, 0.088, -0.022],
  ];
  const drape = rings(rows, t.n(30, 16), 1).each((x, y, z) => {
    const k = 1 + 0.02 * smooth(1.05, 0.95, y) * sin(atan2(x, z) * 7 + y * 40);
    return [x * k, y - 0.05 * smooth(1.0, 0.92, y) * smooth(-0.05, 0.12, z), z * k];
  });
  t.add(drape, cloth(tone(c.main, -0.015), (p) => blend(BONE.chest, BONE.head, smooth(1.0, 1.1, p[1]))));
}

const HATS = new Set([1, 2, 3, 4, 14]);
/** How far the hair stands off the head: over it, and at its sides. For what is put on it. */
type High = { top: number; side: number };

function hair(t: Tailor, look: PersonLook, c: Colors): High {
  const H = BONE.head;
  const h = c.hair;
  const next = luck(look.hair * 77 + 5);
  const lit = (k = 0) => tone(h, k);
  const kind = (of: number) => ({ is: IS.hair, of });
  const sheen = ([x, y, z]: V3): readonly [number, number] => [atan2(x, z) * 0.2, y];
  const sides = t.n(26, 14);
  /** With a hat on, what stands up is tied lower, where the hat does not reach. */
  const covered = HATS.has(look.wear);
  const plain = (thick: number, of: number = HAIR.curl) => t.add(cap(() => thick, sides, t.n(7, 4)), { color: lit(), ...kind(of), bones: H, uv: sheen, turn: TURN * 0.2 });
  const soft =
    (bone: number, from: V3, reach: number): With =>
    (p) =>
      blend(H, bone, 0.85 * smooth(0, reach, hypot(p[0] - from[0], p[1] - from[1], p[2] - from[2])));
  /** Hair that hangs from the head: it goes with the head where it grows, and swings at its end. */
  const hangs =
    (root: number): With =>
    ([x, y, z]) => {
      const down = smooth(root + 0.02, root - 0.3, y);
      const l = hypot(x, z) || 1;
      const side = clamp((x / l) * (x / l) * (z > -0.03 ? 1.2 : 0.7));
      return [
        [H, 1 - down],
        [x > 0 ? BONE.hairLeft : BONE.hairRight, down * side],
        [BONE.hairBack, down * (1 - side)],
      ];
    };
  const strand = (points: V3[], r: number, of: number, bones: With, color: Lab, end = 0.75) =>
    t.add(
      tube(curve(points, t.n(6, 3)), (u) => r * lerp(1, end, u), t.n(6, 4)),
      { color, ...kind(of), bones, uv: ([x, y, z]) => [atan2(x - points[0][0], z - points[0][2]) * r, y] },
    );
  const curls = (n: number, r: number, where: (k: number) => V3, bones: With) => {
    for (let k = 0; k < n; k++) t.add(ball(r * (0.85 + next() * 0.3), t.n(2, 1)).at(...where(k)), { color: lit((next() - 0.5) * 0.05), ...kind(HAIR.curl), bones, uv: sheen, turn: TURN * 0.2, open: 0.72 + next() * 0.28 });
  };

  switch (look.hair) {
    case 0:
      return { top: 0, side: 0 };
    case 1:
      plain(0.011);
      return { top: 0.011, side: 0.011 };
    case 2: {
      // High and flat above, and shaved closer the lower it is.
      t.add(
        cap(
          (az, v) => {
            const e = lerp(hairline(az), 90, v);
            const up = smooth(22, 52, e);
            const flat = 0.36 / max(0.35, sin((e * PI) / 180)) - 0.24;
            return 0.005 + up * clamp(flat, 0, 0.115);
          },
          sides,
          t.n(10, 5),
        ),
        { color: ([, y]) => mix(mix(c.skin, h, 0.55), h, smooth(C - 0.02, C + 0.1, y)), ...kind(HAIR.curl), bones: H, uv: sheen, turn: TURN * 0.2 },
      );
      return { top: 0.11, side: 0.01 };
    }
    case 3:
    case 4: {
      const big = look.hair === 3 ? 0.283 : 0.345;
      const middle: V3 = [0, C + (look.hair === 3 ? 0.045 : 0.075), -0.045];
      const g = cap(() => 0, t.n(30, 16), t.n(11, 6), beginsAt(3));
      const n = t.n(30, 16);
      g.each((x, y, z, k) => {
        // Out of the skin quickly, and then as round as a ball.
        const v = floor(k / n);
        const o: V3 = [x - middle[0], y - middle[1], z - middle[2]];
        const l = hypot(...o) || 1;
        const d: V3 = [o[0] / l, o[1] / l, o[2] / l];
        const r = big * (1 + 0.035 * sin(d[0] * 11 + 1) * sin(d[1] * 12 + 2) * sin(d[2] * 11));
        const to = v === 0 ? 0 : v === 1 ? 0.3 : v === 2 ? 0.82 : 1;
        return [lerp(x, middle[0] + d[0] * r, to), lerp(y, middle[1] + d[1] * r * 0.97, to), lerp(z, middle[2] + d[2] * r, to)];
      });
      t.add(g, { color: ([, y]) => tone(h, lerp(-0.025, 0.04, smooth(C - 0.05, C + 0.32, y))), ...kind(HAIR.curl), bones: soft(BONE.hairTop, [0, C, 0], 0.62), uv: sheen, turn: TURN * 0.2 });
      return { top: big - 0.195, side: big - 0.24 };
    }
    case 5: {
      plain(0.012);
      for (const s of [-1, 1]) {
        const [az, el] = covered ? [122, -14] : [112, 47];
        const at = around(s * az, el, 0.075);
        const root = around(s * az, el, 0.012);
        t.add(hoop(0.042, 0.013, t.n(12, 7), t.n(5, 4)).from(root, at), { color: c.main, is: IS.cloth, bones: H, below: covered });
        t.add(
          ball(0.098, t.n(5, 2)).rough(0.016, 0.05, 3).at(...at),
          { color: ([, y]) => tone(h, lerp(-0.02, 0.03, smooth(at[1] - 0.08, at[1] + 0.09, y))), ...kind(HAIR.curl), bones: soft(s > 0 ? BONE.hairLeft : BONE.hairRight, root, 0.2), uv: sheen, turn: TURN * 0.2, below: covered },
        );
      }
      return { top: 0.014, side: 0.014 };
    }
    case 6: {
      plain(0.011, HAIR.sleek);
      const [root, at] = covered ? [around(180, -18, 0.01), around(180, -22, 0.075)] : [around(180, 74, 0.01), around(180, 80, 0.085)];
      t.add(hoop(0.055, 0.015, t.n(14, 8), t.n(6, 4)).from(root, at), { color: c.other, is: IS.cloth, bones: H, below: covered });
      t.add(ball([0.128, 0.112, 0.124], t.n(6, 3)).rough(0.02, 0.06, 8).at(at[0], at[1] + 0.03, at[2]), {
        color: ([, y]) => tone(h, lerp(-0.02, 0.035, smooth(at[1] - 0.06, at[1] + 0.14, y))),
        ...kind(HAIR.curl),
        bones: soft(covered ? BONE.hairBack : BONE.hairTop, root, 0.24),
        uv: sheen,
        turn: TURN * 0.2,
        below: covered,
      });
      return { top: 0.02, side: 0.012 };
    }
    case 7: {
      plain(0.013, HAIR.braid);
      const n = t.n(23, 11);
      for (let k = 0; k < n; k++) {
        const az = lerp(-116, 116, k / (n - 1)) + 180;
        const e = hairline(az) + 14;
        const [a, b] = [around(az, e, 0.012), around(az, e - 26, 0.028)];
        const long = 0.33 + 0.05 * sin(k * 2.4);
        const out: V3 = [b[0] * 1.02, a[1] - long * 0.55, b[2] * 1.02 - 0.01];
        const end: V3 = [b[0] * 0.98, a[1] - long, b[2] * 0.95 - 0.012];
        strand([a, b, out, end], t.near ? 0.0165 : 0.03, HAIR.braid, hangs(a[1]), lit((next() - 0.5) * 0.03));
        if (t.near && k % 3 === 1) t.add(ball([0.017, 0.013, 0.017], 2).at(end[0], end[1] - 0.004, end[2]), { color: k % 2 ? c.main : c.other, is: IS.hard, of: 90, bones: hangs(a[1]) });
      }
      return { top: 0.015, side: 0.03 };
    }
    case 8: {
      // Rows from the forehead to the neck, with the skin between them.
      const rows = 11;
      t.add(
        cap(
          (az, v) => {
            const [x] = around(az, lerp(hairline(az), 90, v));
            const w = abs(sin((x / 0.44) * PI * rows));
            return 0.001 + 0.0135 * pow(w, 0.7);
          },
          t.n(56, 26),
          t.n(9, 4),
        ),
        { color: ([x]) => mix(mix(c.skin, h, 0.45), h, smooth(0.25, 0.6, abs(sin((x / 0.44) * PI * rows)))), ...kind(HAIR.braid), bones: H, uv: ([x, y, z]) => [x, atan2(y - C, z) * 0.22] },
      );
      for (let k = 0; k < t.n(7, 4); k++) {
        const az = 180 + (k - (t.n(7, 4) - 1) / 2) * t.n(15, 26);
        const a = around(az, -30, 0.008);
        strand([a, [a[0] * 1.02, a[1] - 0.07, a[2] - 0.022], [a[0] * 1.0, a[1] - 0.14, a[2] - 0.012]], 0.014, HAIR.braid, hangs(a[1]), h);
        t.add(ball([0.016, 0.014, 0.016], t.n(2, 1)).at(a[0], a[1] - 0.146, a[2] - 0.012), { color: k % 2 ? c.main : c.other, is: IS.hard, of: 90, bones: hangs(a[1]) });
      }
      return { top: 0.014, side: 0.014 };
    }
    case 9: {
      plain(0.013, HAIR.braid);
      const n = t.n(24, 12);
      for (let k = 0; k < n; k++) {
        const az = (k / n) * 360 + 7;
        const front = abs(((az + 180) % 360) - 180) < 38;
        const e = front ? 62 : hairline(az) + 16;
        const [a, b] = [around(az, e, 0.012), around(az, front ? 44 : e - 24, 0.026)];
        const end: V3 = front ? around(az, 24, 0.022) : [b[0] * 1.03, C - 0.17 + 0.012 * sin(k * 3), b[2] * 1.03];
        strand([a, b, end], t.near ? 0.017 : 0.03, HAIR.braid, front ? H : hangs(a[1]), lit((next() - 0.5) * 0.03));
        if (t.near) t.add(ball([0.018, 0.014, 0.018], 2).at(...end), { color: [c.main, c.other, BONE_WHITE][k % 3], is: IS.hard, of: 90, bones: front ? H : hangs(a[1]) });
      }
      return { top: 0.015, side: 0.03 };
    }
    case 10: {
      plain(0.008);
      const spots: [number, number][] = [[0, 80], [0, 50], [62, 48], [-62, 48], [118, 50], [-118, 50], [180, 48], [90, 16], [-90, 16], [146, 12], [-146, 12]];
      if (covered) spots.push([112, -12], [-112, -12], [142, -22], [-142, -22], [180, -22]);
      for (const [az, e] of spots) {
        const [a, b] = [around(az, e, 0.0), around(az, e, 0.058)];
        const knot = tube(
          Array.from({ length: t.n(18, 8) }, (_, k): V3 => {
            const u = k / (t.n(18, 8) - 1);
            const r = 0.029 * (1 - u * 0.75);
            return [cos(u * 15) * r, u * 0.052, sin(u * 15) * r];
          }),
          (u) => 0.0155 * (1 - 0.3 * u),
          t.n(6, 4),
        ).from(a, b);
        t.add(knot, { color: h, ...kind(HAIR.braid), bones: H, uv: sheen, turn: TURN * 0.2, below: covered && e < 0 });
      }
      return { top: 0.05, side: 0.03 };
    }
    case 11: {
      plain(0.02);
      const n = t.n(40, 20);
      for (let k = 0; k < n; k++) {
        const y = 1 - (k + 0.5) / n;
        const az = (k * 137.5) % 360;
        const e = lerp(hairline(az) + 12, 88, y);
        const a = around(az, e, 0.008);
        const b = around(az + 8 * sin(k), e - 2, 0.05);
        const d = around(az + 12 * sin(k * 2), e - 17, 0.05);
        strand([a, b, d], t.near ? 0.0175 : 0.03, HAIR.braid, soft(BONE.hairTop, [0, C, 0], 0.6), lit((next() - 0.5) * 0.05), 0.85);
      }
      return { top: 0.055, side: 0.05 };
    }
    case 12: {
      plain(0.02, HAIR.braid);
      const n = t.n(17, 9);
      for (let k = 0; k < n; k++) {
        const az = lerp(-120, 120, k / (n - 1)) + 180;
        const e = hairline(az) + 22;
        const [a, b] = [around(az, e, 0.012), around(az, e - 28, 0.044)];
        const long = 0.36 + 0.07 * sin(k * 1.9);
        strand([a, b, [b[0] * 1.06, a[1] - long * 0.6, b[2] * 1.06 - 0.012], [b[0] * 1.0, a[1] - long, b[2] * 0.98 - 0.016]], t.near ? 0.0235 : 0.04, HAIR.curl, hangs(a[1]), lit((next() - 0.5) * 0.06), 0.72);
      }
      // Some of them are tied up at the back.
      const at = around(180, 48, 0.055);
      t.add(ball([0.075, 0.06, 0.06], t.n(4, 2)).rough(0.02, 0.03, 4).at(...at), { color: h, ...kind(HAIR.curl), bones: H, uv: sheen, turn: TURN * 0.2 });
      return { top: 0.025, side: 0.045 };
    }
    case 13: {
      t.add(
        cap((az, v) => 0.026 + 0.05 * smooth(0.2, 0.8, v) + 0.007 * sin(v * 26 + az * 0.035), t.n(34, 16), t.n(13, 6), beginsAt(13)),
        { color: c.main, is: IS.print, of: PRINT.samakaka, bones: H, uv: ([x, y, z]) => [atan2(x, z) * 0.23 + y * 0.5, y], turn: TURN * 0.23 },
      );
      // Its knot is on the forehead, where a hat or a crown would be.
      if (covered || look.wear === 8 || look.wear === 16) return { top: 0.07, side: 0.03 };
      const at = around(12, 66, 0.095);
      t.add(ball([0.082, 0.06, 0.066], t.n(5, 2)).rough(0.03, 0.045, 6).at(...at), { color: c.main, is: IS.print, of: PRINT.samakaka, bones: H, uv: ([x, y, z]) => [x + z, y] });
      for (const s of [-1, 1]) {
        const w = tube(curve<V3>([[at[0], at[1], at[2]], [at[0] + s * 0.09, at[1] + 0.055, at[2] - 0.01], [at[0] + s * 0.155, at[1] + 0.035, at[2] - 0.02]], t.n(6, 3)), (u) => 0.048 * sin(PI * (0.18 + 0.72 * u)), t.n(7, 5), { flat: 0.42 });
        t.add(w, { color: c.main, is: IS.print, of: PRINT.samakaka, bones: soft(s > 0 ? BONE.hairLeft : BONE.hairRight, at, 0.3), uv: ([x, y, z]) => [x + z, y] });
      }
      return { top: 0.08, side: 0.03 };
    }
    case 14:
    case 15: {
      const long = look.hair === 14;
      plain(0.021, HAIR.sleek);
      const [w, d] = [t.n(24, 12), t.n(8, 4)];
      const reach = long ? 0.36 : 0.2;
      // A curtain from one temple to the other, all the way round behind.
      const p: number[] = [];
      const i: number[] = [];
      for (let b = 0; b <= d; b++)
        for (let a = 0; a <= w; a++) {
          const az = lerp(76, 284, a / w);
          const u = b / d;
          const e = hairline(az) + 18;
          const q = around(az, e, 0.022);
          const y = q[1] - (reach + (long ? 0.03 * cos(((az - 180) * PI) / 180) : 0)) * u;
          const o = around(az, min(e, max(-12, e - 60 * u)), 0.026 + 0.018 * sin(PI * u) + 0.004 * sin(az * 0.5));
          const tuck = long ? 1 - 0.1 * u : 1 + 0.05 * sin(PI * u) - 0.05 * u;
          p.push(o[0] * tuck, y, o[2] * tuck);
        }
      for (let b = 0; b < d; b++)
        for (let a = 0; a < w; a++) {
          const k = b * (w + 1) + a;
          i.push(k, k + w + 1, k + 1, k + 1, k + w + 1, k + w + 2);
        }
      const one = new Shape(p, i);
      const n = one.normals();
      const inside = new Shape(p.map((v, k) => v - n[k] * 0.016), i.slice()).flip();
      const m = one.count;
      const both = one.with(inside);
      for (let a = 0; a < w; a++) {
        const k = d * (w + 1) + a;
        both.i.push(k, k + m, k + 1, k + 1, k + m, k + m + 1);
      }
      for (let b = 0; b < d; b++)
        for (const [a, f] of [[0, 1], [w, 0]] as const) {
          const [k, l] = [b * (w + 1) + a, (b + 1) * (w + 1) + a];
          both.i.push(...(f ? [k, k + m, l, l, k + m, l + m] : [k, l, k + m, l, l + m, k + m]));
        }
      t.add(both, { color: lit(), ...kind(HAIR.sleek), bones: hangs(C + 0.02), uv: sheen, turn: TURN * 0.2 });
      if (!long)
        for (let k = 0; k < t.n(9, 5); k++) {
          const az = lerp(-46, 46, k / (t.n(9, 5) - 1));
          t.add(tube(curve([around(az * 0.7, 66, 0.012), around(az, 42, 0.024), around(az * 1.08, 21, 0.014)], t.n(5, 3)), (u) => 0.04 * (1 - 0.3 * u), t.n(6, 4), { flat: 0.34 }), { color: lit(), ...kind(HAIR.sleek), bones: H, uv: sheen, turn: TURN * 0.2 });
        }
      else
        for (const s of [-1, 1])
          t.add(tube(curve([around(s * 3, 74, 0.012), around(s * 40, 50, 0.022), around(s * 70, 22, 0.026), around(s * 82, -14, 0.03), around(s * 88, -44, 0.036)], t.n(9, 5)), (u) => 0.046 * sin(PI * (0.22 + 0.6 * u)), t.n(7, 4), { flat: 0.36 }), { color: lit(0.01), ...kind(HAIR.sleek), bones: H, uv: sheen, turn: TURN * 0.2 });
      return { top: 0.024, side: 0.035 };
    }
    case 16: {
      const spots = Array.from({ length: 60 }, (_, k): V3 => {
        const y = 1 - (2 * (k + 0.5)) / 60;
        const r = sqrt(1 - y * y);
        return [cos(k * 2.399963) * r, y, sin(k * 2.399963) * r];
      });
      const knob = (az: number, e: number) => {
        const [a, q] = [(az * PI) / 180, (e * PI) / 180];
        const d: V3 = [sin(a) * cos(q), sin(q), cos(a) * cos(q)];
        let near = 9;
        for (const o of spots) near = min(near, hypot(d[0] - o[0], d[1] - o[1], d[2] - o[2]));
        return sqrt(max(0, 1 - pow(near / 0.29, 2)));
      };
      const low = beginsAt(16);
      t.add(cap((az, v) => 0.024 + (0.03 + 0.052 * knob(az, lerp(low(az), 90, v))) * smooth(0, 0.12, v), t.n(54, 24), t.n(17, 8), low), {
        color: ([, y]) => tone(h, lerp(-0.02, 0.03, smooth(C, C + 0.28, y))),
        ...kind(HAIR.curl),
        bones: soft(BONE.hairTop, [0, C, 0], 0.6),
        uv: sheen,
        turn: TURN * 0.2,
      });
      return { top: 0.085, side: 0.075 };
    }
    case 17: {
      t.add(
        cap(
          (az, v) => {
            const e = lerp(hairline(az), 90, v);
            const [x] = around(az, e);
            // Combed over from a line on one side.
            const over = smooth(0.1, -0.12, x);
            return 0.012 + smooth(20, 60, e) * (0.02 + 0.045 * over) * (x > 0.1 ? 0.35 : 1);
          },
          t.n(34, 16),
          t.n(10, 5),
        ),
        { color: lit(), ...kind(HAIR.sleek), bones: H, uv: ([x, , z]) => [z, x] },
      );
      for (let k = 0; k < t.n(5, 3); k++) {
        const u = k / (t.n(5, 3) - 1);
        t.add(tube(curve([around(32 - 6 * u, 60 - 14 * u, 0.018), around(-4 - 14 * u, 62 - 16 * u, 0.05), around(-42 - 12 * u, 46 - 14 * u, 0.034)], t.n(6, 3)), (v) => 0.036 * sin(PI * (0.2 + 0.68 * v)), t.n(6, 4), { flat: 0.55 }), { color: lit(0.012), ...kind(HAIR.sleek), bones: H, uv: sheen, turn: TURN * 0.2 });
      }
      return { top: 0.05, side: 0.02 };
    }
    case 18: {
      plain(0.016, HAIR.sleek);
      const a = around(180, 44, 0.012);
      const b = around(180, 46, 0.06);
      t.add(hoop(0.034, 0.013, t.n(12, 7), t.n(6, 4)).from(a, b), { color: c.main, is: IS.cloth, bones: H });
      t.add(
        tube(curve<V3>([b, [0, b[1] + 0.012, b[2] - 0.07], [0, b[1] - 0.09, b[2] - 0.12], [0, b[1] - 0.24, b[2] - 0.085], [0, b[1] - 0.34, b[2] - 0.05]], t.n(12, 6)), (u) => 0.012 + 0.052 * pow(sin(PI * min(1, 0.12 + u * 0.88)), 0.8), t.n(9, 5)),
        { color: ([, y]) => tone(h, lerp(0.02, -0.02, smooth(b[1] - 0.3, b[1], y))), ...kind(HAIR.sleek), bones: ([, y, z]) => blend(H, BONE.hairBack, smooth(b[2] - 0.0, b[2] - 0.05, z) * (0.55 + 0.45 * smooth(b[1], b[1] - 0.2, y))), uv: ([x, y]) => [x, y] },
      );
      return { top: 0.018, side: 0.018 };
    }
    default: {
      t.add(cap(() => 0.005, sides, t.n(7, 4)), { color: mix(c.skin, h, 0.5), ...kind(HAIR.curl), bones: H, uv: sheen, turn: TURN * 0.2 });
      const n = t.n(30, 14);
      curls(n, t.near ? 0.05 : 0.07, (k) => {
        const u = floor(k / 3) / floor((n - 1) / 3);
        const e = lerp(44, 168, u);
        const s = ((k % 3) - 1) * 0.05;
        const q = around(0, e, 0.052 - abs(s) * 0.35 + 0.02 * sin(PI * u));
        return [q[0] + s, q[1], q[2]];
      }, soft(BONE.hairTop, [0, C + 0.1, 0], 0.45));
      return { top: 0.1, side: 0.008 };
    }
  }
}

function wear(t: Tailor, look: PersonLook, c: Colors, high: High, from: number) {
  const H = BONE.head;
  const hard = (color: Wear['color'], shine = 70): Wear => ({ color, is: IS.hard, of: shine, bones: H });
  const cloth = (color: Wear['color']): Wear => ({ color, is: IS.cloth, bones: H, uv: ([x, y, z]) => [atan2(x, z) * 0.2, y], turn: TURN * 0.2 });
  /** A hat goes over the head from a line that is higher in front, and the hair is under it. */
  const covers = (front: number, back: number) => {
    const line = (az: number) => lerp(back, front, 0.5 + 0.5 * cos((az * PI) / 180));
    t.press(from, ([x, y, z]) => {
      const az = (atan2(x, z) * 180) / PI;
      const e = (atan2(y - C, hypot(x, z)) * 180) / PI;
      // Big hair is soon as big as it is again.
      return clamp((e - line(az)) / (high.side > 0.04 ? 17 : 34) + 1, -1, 1);
    }, 0.012);
    return line;
  };
  /** A band around the head, that draws the hair in where it is: above and below it the hair stands out again. */
  const band = (line: (az: number) => number, half: number, out: number, wide: Wear, clear = 11) => {
    t.press(from, ([x, y, z]) => 1 - abs((atan2(y - C, hypot(x, z)) * 180) / PI - line((atan2(x, z) * 180) / PI)) / (half + clear * (z > 0.05 ? 1 : 0.5)), out - 0.002);
    const n = t.n(30, 16);
    const p: number[] = [];
    const i: number[] = [];
    for (let k = 0; k < n; k++) {
      const az = (k / n) * 360;
      const [a, b] = [around(az, line(az) - half, out), around(az, line(az) + half, out)];
      const l = hypot(a[0], a[2]) || 1;
      const w = [a[0] / l, a[2] / l];
      for (const [q, d] of [[a, -0.012], [a, 0.006], [b, 0.006], [b, -0.012]] as const) p.push(q[0] + w[0] * d, q[1], q[2] + w[1] * d);
    }
    for (let k = 0; k < n; k++) for (let s = 0; s < 3; s++) {
      const [a, b] = [k * 4 + s, ((k + 1) % n) * 4 + s];
      i.push(a, b, a + 1, b, b + 1, a + 1);
    }
    t.add(new Shape(p, i), wide);
  };
  switch (look.wear) {
    case 1:
    case 2: {
      const back = look.wear === 2;
      const line = covers(back ? 22 : 30, back ? 14 : 6);
      t.add(cap((_, v) => 0.024 + 0.022 * smooth(0, 0.5, v), t.n(26, 14), t.n(7, 4), line), cloth(c.main));
      // The peak, which bends down at its sides.
      const peak = plate(
        Array.from({ length: t.n(18, 9) }, (_, k) => {
          const a = (k / (t.n(18, 9) - 1)) * PI - PI / 2;
          return [sin(a) * 0.172, cos(a) * 0.17] as const;
        }),
        0.014,
        0.005,
        [0, 0.03],
      ).each((x, y, z) => [x, y - x * x * 1.5 - z * z * 0.6, z]);
      const at = around(0, back ? 24 : 30, 0.0);
      peak.tip(back ? 14 : 9).at(0, at[1] + 0.012, at[2] - 0.035);
      if (back) peak.turn(180).at(0, -0.055, 0);
      t.add(peak, cloth(tone(c.main, -0.05)));
      t.add(ball([0.018, 0.012, 0.018], 2).at(0, C + 0.285, 0), cloth(tone(c.main, -0.05)));
      const mark = around(0, 50, 0.05);
      if (!back) t.add(ball([0.036, 0.034, 0.012], t.n(3, 1)).tip(-38).at(mark[0], mark[1], mark[2]), cloth(c.other));
      return;
    }
    case 3: {
      const line = covers(34, 26);
      const straw = lch(0.85, 0.085, 86);
      const weave = ([x, , z]: V3) => tone(straw, 0.03 * sin(hypot(x, z) * 260) + 0.02 * sin(atan2(x, z) * 60) - 0.02);
      t.add(cap((_, v) => 0.02 + 0.05 * smooth(0.1, 0.9, v) * (1 - 0.35 * v), t.n(28, 14), t.n(8, 4), line), { ...cloth(weave) });
      const y = around(0, 30, 0)[1] + 0.004;
      const p: Ring[] = [];
      for (const [r, dy] of [[0.19, 0.012], [0.25, 0.008], [0.31, 0.002], [0.355, 0.012], [0.362, 0.017], [0.355, 0.004], [0.31, -0.009], [0.25, -0.004], [0.18, -0.002]] as const) p.push([y + dy, r, r]);
      const brim = rings(p.reverse(), t.n(34, 16), 1).each((x, yy, z) => [x, yy + 0.02 * sin(atan2(x, z) * 2 + 1) * smooth(0.2, 0.36, hypot(x, z)) - x * x * 0.1, z]);
      t.add(brim, cloth(weave));
      t.add(hoop(0.2, 0.015, t.n(28, 14), t.n(5, 4)).size(1, 1.6, 0.96).at(0, y + 0.03, 0), cloth(c.main));
      return;
    }
    case 4: {
      const line = covers(24, 2);
      t.add(cap((az, v) => 0.024 + 0.05 * smooth(0.3, 1, v) + 0.0025 * sin(az * 0.7), t.n(40, 18), t.n(8, 4), line), { ...cloth(c.main), is: IS.print, of: PRINT.knit });
      t.add(cap((az, v) => 0.036 * (1 - smooth(0.16, 0.24, v)) + 0.003 * sin(az * 0.7), t.n(40, 18), t.n(9, 5), line), { ...cloth(c.other), is: IS.print, of: PRINT.knit });
      t.add(ball(0.052, t.n(4, 2)).rough(0.014, 0.02, 5).at(0, C + 0.33, -0.01), { color: c.other, is: IS.hair, of: HAIR.curl, bones: (p) => blend(H, BONE.hairTop, 0.7 * smooth(C + 0.28, C + 0.36, p[1])) });
      return;
    }
    case 7: {
      // Big hair gives way under the band and around the ears.
      const big = [3, 4, 11, 16, 19].includes(look.hair);
      const o = big ? min(0.075, high.top * 0.55) : max(0.02, high.top * 0.8);
      if (big) {
        t.press(from, ([, y, z]) => (y > C + 0.06 ? 1.5 - abs(z + 0.012) / 0.035 : -1), 0.022 + o);
        t.press(from, ([, y, z]) => 1.6 - max(0, hypot(y - C + 0.015, z + 0.008) - 0.05) / 0.03, 0.016);
      }
      const band = Array.from({ length: t.n(17, 9) }, (_, k): V3 => {
        const e = lerp(6, 174, k / (t.n(17, 9) - 1));
        const q = around(90, e, (big ? 0.032 : 0.022) + o * sin((e * PI) / 180));
        return [q[0], q[1], -0.012];
      });
      t.add(tube(band, 0.015, t.n(6, 4), { flat: 1.5 }), hard(c.other, 110));
      for (const s of [-1, 1]) {
        t.add(ball([0.03, 0.062, 0.056], t.n(4, 2)).at(s * 0.236, C - 0.015, -0.008), hard(tone(c.main, -0.12), 40));
        t.add(ball([0.024, 0.048, 0.044], t.n(4, 2)).at(s * 0.262, C - 0.015, -0.008), hard(c.main, 120));
      }
      return;
    }
    case 8: {
      const gold = lch(0.84, 0.14, 86);
      const r = high.top > 0.05 ? 0.125 : 0.15;
      const y = C + 0.24 + high.top - (high.top > 0.05 ? 0.03 : 0.055);
      const n = t.n(40, 20);
      const p: number[] = [];
      const i: number[] = [];
      for (let k = 0; k < n; k++) {
        const a = (k / n) * PI * 2;
        const up = 0.052 + 0.056 * pow(abs(cos((a * 6) / 2)), 1.5);
        for (const [q, yy] of [[r, 0], [r * 1.02, 0.012], [r * 1.0, 0.03], [r * 1.09, up], [r * 1.05, up + 0.004], [r * 0.95, 0.03], [r * 0.95, 0]] as const) p.push(sin(a) * q, y + yy, cos(a) * q);
      }
      for (let k = 0; k < n; k++)
        for (let s = 0; s < 6; s++) {
          const [a, b] = [k * 7 + s, ((k + 1) % n) * 7 + s];
          i.push(a, b, a + 1, b, b + 1, a + 1);
        }
      t.add(new Shape(p, i), hard(gold, 225));
      for (let k = 0; k < 6; k++) {
        const a = ((k + 0) / 6) * PI * 2;
        t.add(ball(0.0145, t.n(2, 1)).at(sin(a) * r * 1.1, y + 0.114, cos(a) * r * 1.1), hard(k % 2 ? c.main : c.other, 200));
      }
      return;
    }
    case 9: {
      const at = around(68, 24, high.side + 0.02);
      const petals = 6;
      for (let k = 0; k < petals; k++) {
        const a = (k / petals) * PI * 2;
        t.add(ball([0.032, 0.046, 0.011], t.n(3, 1)).each((x, y, z) => [x, y + 0.042, z + y * y * 5]).lean((a * 180) / PI).turn(58).tip(0).at(...at), { color: ([x, y, z]) => mix(tone(c.main, -0.04), tone(c.main, 0.1), smooth(0.01, 0.07, hypot(x - at[0], y - at[1], z - at[2]))), is: IS.cloth, bones: H, open: 0.9 });
      }
      t.add(ball(0.024, t.n(3, 1)).at(at[0] + 0.012, at[1], at[2] + 0.008), { color: lch(0.84, 0.15, 84), is: IS.cloth, bones: H });
      return;
    }
    case 10: {
      // Carved in wood, and worn on the side of the head, as one does after the dance.
      const wood = lch(0.44, 0.075, 50);
      const m = new Tailor(t.near);
      const face = ball([0.105, 0.14, 0.05], t.n(5, 3)).each((x, y, z) => [x * (1 - 0.25 * smooth(0, -0.14, y)), y, max(z, -0.012)]);
      m.add(face, hard(([x, y]) => (abs(abs(x) - 0.062) < 0.012 && y < 0.0 && y > -0.06 ? BONE_WHITE : tone(wood, y * 0.35)), 50));
      m.add(tube(curve<V3>([[0, 0.055, 0.052], [0, 0, 0.07], [0, -0.03, 0.062]], 4), (u) => 0.012 + 0.008 * u, t.n(6, 4)), hard(wood, 60));
      for (const s of [-1, 1]) {
        m.add(ball([0.03, 0.014, 0.012], t.n(3, 1)).at(s * 0.045, 0.022, 0.043), hard(DARK, 30));
        m.add(tube(curve<V3>([[s * 0.016, 0.062, 0.048], [s * 0.05, 0.07, 0.044], [s * 0.084, 0.05, 0.026]], 4), 0.009, t.n(5, 4)), hard(tone(wood, -0.06), 60));
      }
      m.add(ball([0.028, 0.016, 0.014], t.n(3, 1)).at(0, -0.075, 0.04), hard(c.main, 50));
      for (const { shape, wear: w } of m['all']) {
        // Its colours go by where they are on the mask, so they are chosen before it is turned.
        const f = w.color;
        if (typeof f === 'function') {
          const all = Array.from({ length: shape.count }, (_, k) => f([shape.p[k * 3], shape.p[k * 3 + 1], shape.p[k * 3 + 2]], [0, 0, 1]));
          let k = 0;
          w.color = () => all[k++];
        }
        t.add(shape.lean(-14).tip(-52).turn(38).at(...around(36, 58, high.top * 0.8 + 0.022)), w);
      }
      return;
    }
    case 11:
      band((az) => lerp(13, 32, 0.5 + 0.5 * cos((az * PI) / 180)), 6, 0.014, { ...cloth(c.main), is: IS.print, of: PRINT.zigzag }, 14);
      return;
    case 12: {
      const [y, z] = [C + 0.15, 0.208];
      for (const s of [-1, 1]) {
        t.add(hoop(0.056, 0.015, t.n(18, 10), t.n(6, 4)).tip(66).turn(s * 18).at(s * 0.068, y, z), hard(c.main, 80));
        t.add(ball([0.054, 0.054, 0.014], t.n(4, 2)).tip(-24).turn(s * 18).at(s * 0.068, y, z), hard(lch(0.62, 0.09, 215), 200));
      }
      band((az) => lerp(16, 30, 0.5 + 0.5 * cos((az * PI) / 180)), 4, 0.013, hard(DARK, 30), 24);
      return;
    }
    case 13: {
      const o = high.top * 0.75;
      const band = Array.from({ length: t.n(13, 7) }, (_, k): V3 => {
        // Over the top it is as high as the hair is, and at its ends it lies on the head.
        const e = lerp(6, 174, k / (t.n(13, 7) - 1));
        const q = around(90, e, 0.012 + o * sin((e * PI) / 180));
        return [q[0], q[1], 0.03];
      });
      t.add(tube(band, 0.009, t.n(5, 4)), cloth(c.main));
      for (const s of [-1, 1]) {
        const at = around(s * 74, 50, o + 0.005);
        const ear = (k: number, d: number) => ball([0.056 * k, 0.082 * k, 0.026], t.n(4, 2)).each((x, y, z) => [x * (1 - smooth(-0.02, 0.085, y) * 0.8), y + 0.05, z + d]);
        t.add(ear(1, 0).lean(s * -22).at(at[0], at[1], 0.03), { ...cloth(c.main), is: IS.hair, of: HAIR.curl });
        t.add(ear(0.68, 0.016).lean(s * -22).at(at[0], at[1] + 0.004, 0.03), cloth(lch(0.8, 0.08, 10)));
      }
      return;
    }
    case 14: {
      const line = covers(28, -14);
      t.add(cap((_, v) => 0.05 + 0.012 * smooth(0, 0.6, v), t.n(30, 16), t.n(9, 5), line), hard(([x]) => (abs(x) < 0.035 ? c.other : c.main), 190));
      const visor = cap(() => 0.076, t.n(30, 16), 4, (az) => (abs(((az + 180) % 360) - 180) < 70 ? 27 : 60));
      // Only its front, pushed up.
      visor.i = visor.i.filter((_, k, all) => {
        const q = floor(k / 3) * 3;
        return [0, 1, 2].every((o) => visor.p[all[q + o] * 3 + 2] > 0.06 && visor.p[all[q + o] * 3 + 1] < C + 0.245);
      });
      t.add(visor, hard(lch(0.32, 0.04, 250), 215));
      return;
    }
    case 15: {
      const at = around(38, 60, high.top * 0.9 + 0.022);
      for (const s of [-1, 1]) {
        t.add(ball([0.056, 0.04, 0.024], t.n(4, 2)).each((x, y, z) => [x + s * 0.052, y * (0.55 + 0.75 * smooth(0, 0.09, abs(x + s * 0.052))), z]).lean(-12).turn(26).at(...at), { ...cloth(c.main), is: IS.print, of: PRINT.dots });
        t.add(tube(curve<V3>([at, [at[0] + s * 0.03, at[1] - 0.05, at[2] + 0.035], [at[0] + s * 0.045, at[1] - 0.1, at[2] + 0.03]], 4), 0.014, t.n(5, 4), { flat: 0.4 }), cloth(c.main));
      }
      t.add(ball([0.022, 0.026, 0.024], t.n(3, 1)).at(at[0], at[1], at[2] + 0.01), cloth(tone(c.main, -0.07)));
      return;
    }
    case 16: {
      const y = C + 0.225 + high.top * 0.92;
      const cone = rings([[y - 0.004, 0.09, 0.09], [y, 0.098, 0.098], [y + 0.02, 0.092, 0.092], [y + 0.13, 0.046, 0.046], [y + 0.225, 0.008, 0.008]], t.n(18, 10), 1);
      t.add(cone.at(0, -y, 0).lean(-9).at(0.02, y, 0.01), { color: c.main, is: IS.print, of: PRINT.stripes, bones: H, uv: ([x, yy]) => [x, yy * 1.7] });
      for (let k = 0; k < t.n(9, 5); k++) {
        const a = (k / t.n(9, 5)) * PI * 2;
        t.add(ball(0.023, t.n(2, 1)).at(sin(a) * 0.096 + 0.02, y + 0.004 + sin(a) * -0.014, cos(a) * 0.096 + 0.01), cloth(c.other));
      }
      t.add(ball(0.036, t.n(3, 1)).rough(0.012, 0.014, 3).at(0.055, y + 0.23, 0.01), { color: c.other, is: IS.hair, of: HAIR.curl, bones: H });
    }
  }
}

/** How far down the long coats go, which are worn over a skirt. */
const COATS: { readonly [top: number]: number } = { 11: 0.4, 12: 0.5, 13: 0.46 };
const flared = (look: PersonLook) => (look.bottom === 3 || look.bottom === 8 ? 0.012 : 0);
/** What the legs have on. Answers with where they are bare from, and the colour of the cloth. */
function bottom(t: Tailor, look: PersonLook, c: Colors): { to: number } {
  const dressed = look.top === 7 || look.top === 8;
  const overalls = look.top === 6;
  const own = overalls ? tone(hexToDenim(c.main), 0) : c.other;
  const kind = look.bottom;
  const [sides, trunk] = [t.n(12, 7), t.n(20, 11)];
  /** The hips, and a leg on each side down to `to`. */
  const trousers = (down: number, wide: (y: number) => number, wear: Omit<Wear, 'bones' | 'uv'>, waist = 0.668) => {
    // Long ones go into a boot, and into a shoe that covers the ankle.
    const shaft = look.shoes === 3 ? 0.166 : look.shoes === 2 ? 0.13 : 0;
    const to = down < 0.2 ? max(down, shaft) : down;
    const off = to === down ? wide : (y: number) => min(wide(y), lerp(0.001, 0.05, smooth(shaft + 0.012, shaft + 0.11, y)));
    t.add(
      rings(
        [
          [0.47, 0.03, 0.05, -0.006],
          [0.478, 0.08, 0.075, -0.006],
          [0.5, 0.118 + off(0.5) * 0.7, 0.096 + off(0.5) * 0.6, -0.006],
          ...[0.54, 0.58, 0.62, waist - 0.012, waist].map((y): Ring => {
            const [w, d, f] = girth(y);
            const o = off(0.56) * 0.75;
            return [y, w + o, d + o, f];
          }),
          [waist + 0.006, girth(waist)[0] - 0.004, girth(waist)[1] - 0.004, girth(waist)[2]],
        ],
        trunk,
        0.9,
        [true, false],
      ),
      { ...wear, bones: trunkBones, uv: roundTrunk, turn: TURN * 0.13 },
    );
    for (const s of [0, 1] as const) t.add(legging(s, to, off, sides, t.n(9, 5)), { ...wear, bones: legBones(s), uv: roundLeg(s), turn: TURN * 0.06 });
  };
  const skirt = (hem: number, flare: number, wear: Omit<Wear, 'bones' | 'uv'>, folds = 0, deep = 0.012) => {
    const [n, k] = [t.n(folds ? 44 : 28, folds ? 22 : 14), t.n(7, 4)];
    const rows: Ring[] = [];
    const [w0, d0, f0] = girth(0.67);
    // A coat goes over it, and what is under the coat stays close to the body.
    const coat = COATS[look.top];
    const free = (y: number) => (coat === undefined ? 1 : smooth(coat + 0.012, coat - 0.075, y));
    const row = (y: number, o: number): Ring => {
      const u = (0.67 - y) / (0.67 - hem);
      if (free(y) < 1) {
        const [w, d] = girth(max(0.6, y));
        const k = free(y);
        return [y, lerp(w + 0.005, w0 + 0.018 + flare * pow(max(0, u), 0.8), k) + o, lerp(d + 0.005, d0 + 0.018 + flare * 1.05 * pow(max(0, u), 0.8), k) + o, f0 * (1 - u)];
      }
      return [y, w0 + 0.018 + flare * pow(u, 0.8) + o, d0 + 0.018 + flare * 1.05 * pow(u, 0.8) + o, f0 * (1 - u)];
    };
    rows.push(row(hem + 0.02, -0.014), row(hem, -0.004));
    for (let j = 0; j <= k; j++) rows.push(row(lerp(hem + 0.007, 0.67, j / k), 0));
    if (coat === undefined) rows.push([0.682, w0 + 0.021, d0 + 0.021, f0], [0.69, w0 + 0.017, d0 + 0.017, f0], [0.688, w0 + 0.002, d0 + 0.002, f0]);
    const s = rings(rows, n, 0.96).each((x, y, z) => {
      const u = smooth(0.66, hem, y) * free(y);
      const a = atan2(x, z);
      const m = 1 + (folds ? deep * 6 * u * sin(a * folds) : 0.045 * u * sin(a * 5 + 1));
      return [x * m, y + (folds ? 0 : 0.012 * u * sin(a * 3)), z * m];
    });
    t.add(s, { ...wear, bones: skirtBones(0.66, hem), uv: ([x, y, z]) => [atan2(x, z) * 0.17, y], turn: TURN * 0.17 });
    // What is under it, for when they jump.
    trousers(0.44, () => 0.004, { color: tone(own, -0.2), is: IS.cloth });
  };
  const bare = (to: number) => {
    for (const s of [0, 1] as const)
      t.add(
        rings(
          [0.06, 0.1, 0.16, 0.23, 0.275, 0.315, 0.355, 0.42, 0.5].filter((y) => y <= to + 0.03).map((y): Ring => [y, leg(y)[0], leg(y)[0], leg(y)[1], (s ? -1 : 1) * S.hipX]),
          sides,
          1,
        ),
        { color: ([, y]) => tone(c.skin, 0.02 * smooth(0.36, 0.31, y) * smooth(0.27, 0.31, y)), bones: legBones(s) },
      );
  };
  if (dressed && [0, 1, 3, 4, 8].includes(kind)) {
    trousers(0.44, () => 0.004, { color: tone(c.other, -0.12), is: IS.cloth });
    bare(0.45);
    return { to: 0 };
  }
  const cloth = { color: own, is: IS.cloth };
  switch (kind) {
    case 0:
      trousers(0.335, (y) => 0.012 + 0.016 * smooth(0.5, 0.34, y), cloth);
      bare(0.36);
      return { to: 0 };
    case 1:
      trousers(0.372, (y) => 0.012 + 0.028 * smooth(0.52, 0.37, y), { color: ([x, , z]) => (abs(z) < 0.03 && abs(x) > 0.12 && !overalls ? c.main : own), is: IS.cloth });
      bare(0.4);
      return { to: 0 };
    case 2:
      trousers(0.088, (y) => 0.008 + 0.006 * smooth(0.3, 0.1, y), { color: overalls ? own : hexToDenim(c.other), is: IS.print, of: PRINT.denim });
      if (t.near && look.shoes !== 2 && look.shoes !== 3) for (const s of [0, 1] as const) t.add(hoop(0.05, 0.009, 14, 5).size(1, 1.7, 1).at((s ? -1 : 1) * S.hipX, 0.097, -0.006), { color: tone(hexToDenim(c.other), 0.12), is: IS.cloth, bones: legBones(s) });
      return { to: 0.1 };
    case 3:
      skirt(0.355, 0.072, cloth);
      bare(0.45);
      return { to: 0 };
    case 4:
      skirt(0.17, 0.03, { color: c.other, is: IS.print, of: PRINT.rounds });
      bare(0.3);
      return { to: 0 };
    case 5:
      trousers(0.105, () => 0.0035, { color: tone(own, -0.03), is: IS.cloth });
      return { to: 0.1 };
    case 6:
      trousers(0.092, (y) => 0.016 + 0.022 * smooth(0.5, 0.25, y) - 0.02 * smooth(0.14, 0.09, y), cloth);
      if (t.near) for (const s of [-1, 1]) t.add(ball([0.018, 0.045, 0.04], 3).at(s * 0.146, 0.375, 0), { color: tone(own, -0.04), is: IS.cloth, bones: legBones(s > 0 ? 0 : 1) });
      return { to: 0.1 };
    case 7:
      trousers(0.094, (y) => 0.012 + 0.01 * smooth(0.5, 0.25, y) - 0.012 * smooth(0.15, 0.1, y), { color: ([x, y, z]) => (y < 0.52 && abs(z + 0.004) < 0.018 && abs(x) > 0.1 ? c.main : own), is: IS.cloth });
      return { to: 0.1 };
    case 8:
      skirt(0.375, 0.07, cloth, 11, 0.014);
      bare(0.45);
      return { to: 0 };
    default:
      trousers(0.098, (y) => 0.012 + 0.014 * smooth(0.5, 0.25, y) - 0.01 * smooth(0.14, 0.09, y), { color: c.other, is: IS.print, of: PRINT.waves });
      return { to: 0.1 };
  }
}
/** Denim is blue, whatever else somebody has on; a little of their colour is in it. */
const hexToDenim = (c: Lab): Lab => mix(lch(clamp(c[0] * 0.45 + 0.22, 0.36, 0.56), 0.07, 255), c, 0.18);

function shoes(t: Tailor, look: PersonLook, c: Colors, legs: { to: number }) {
  const sides = t.n(14, 8);
  for (const s of [0, 1] as const) {
    const x = (s ? -1 : 1) * S.hipX;
    const m = s ? -1 : 1;
    const bones = footBones(s);
    /** A foot from above: rings that lie, a little turned out. */
    const last = (rows: [y: number, w: number, d: number, f: number][], square = 0.8, caps = [true, true]) =>
      rings(rows, sides, square, caps).each((a, y, z) => [a + m * (z > 0.03 ? (z - 0.03) * 0.1 : 0) + x, y, z]);
    const foot = () => {
      t.add(last([[0.0, 0.03, 0.075, 0.03], [0.006, 0.042, 0.098, 0.036], [0.026, 0.045, 0.098, 0.034], [0.045, 0.041, 0.075, 0.018], [0.066, 0.037, 0.05, 0.002], [0.092, 0.036, 0.04, -0.006]], 0.96, [true, false]), { color: ([, y]) => tone(c.skin, y < 0.008 ? 0.05 : 0), bones });
      if (t.near)
        for (let k = 0; k < 5; k++) {
          const r = k ? 0.0125 - k * 0.0008 : 0.0185;
          const w = m * (0.028 - (k ? 0.012 + k * 0.0158 : 0)) * -1;
          t.add(ball([r, r * 0.86, r * 1.25], 2).at(x + w, r * 0.86, 0.138 - k * k * 0.0021 - k * 0.002), { color: tone(c.skin, 0.015), bones });
        }
    };
    const sock = (to: number, color: Lab) => t.add(rings([0.05, 0.09, 0.14, 0.2, 0.26, 0.3].filter((y) => y < to).concat(to).map((y): Ring => [y, leg(y)[0] + 0.005, leg(y)[0] + 0.005, leg(y)[1], x]).concat([[to + 0.004, leg(to)[0] - 0.002, leg(to)[0] - 0.002, leg(to)[1], x]]), t.n(12, 7), 1), { color: ([, y]) => (y > to - 0.03 && t.near ? tone(color, -0.05) : color), is: IS.cloth, bones: legBones(s) });
    const laces = (y0: number, color: Lab) => {
      if (t.near) for (let k = 0; k < 3; k++) t.add(tube([[x - 0.024, y0 + k * 0.012 - 0.002, 0.088 - k * 0.02], [x, y0 + 0.007 + k * 0.012, 0.092 - k * 0.02], [x + 0.024, y0 + k * 0.012 - 0.002, 0.088 - k * 0.02]], 0.0055, 5), { color, is: IS.cloth, bones });
    };
    const trainer = (top: number, upper: Lab, sole: Lab, tip: Lab) =>
      t.add(
        last([
          [0.0, 0.044, 0.102, 0.034],
          [0.004, 0.053, 0.114, 0.036],
          [0.0236, 0.055, 0.117, 0.036],
          [0.0248, 0.052, 0.113, 0.036],
          [0.046, 0.052, 0.107, 0.031],
          [0.065, 0.048, 0.086, 0.014],
          [0.082, 0.045, 0.061, -0.004],
          [max(0.096, top - 0.012), 0.045, 0.052, -0.007],
          [max(0.102, top), 0.043, 0.05, -0.007],
          [max(0.1, top - 0.004), 0.034, 0.038, -0.007],
        ]),
        { color: ([, y, z]) => (y < 0.0242 ? sole : z > 0.112 && y < 0.05 ? tip : upper), is: IS.cloth, bones },
      );
    switch (look.shoes) {
      case 0:
        foot();
        break;
      case 1:
        if (!legs.to) sock(0.128, BONE_WHITE);
        trainer(0.1, c.main, BONE_WHITE, tone(c.main, -0.08));
        laces(0.055, BONE_WHITE);
        break;
      case 2:
        trainer(0.138, c.other, BONE_WHITE, BONE_WHITE);
        laces(0.058, BONE_WHITE);
        break;
      case 3:
        t.add(last([[0, 0.046, 0.104, 0.034], [0.006, 0.055, 0.12, 0.036], [0.026, 0.056, 0.121, 0.036], [0.03, 0.052, 0.115, 0.036], [0.055, 0.052, 0.103, 0.026], [0.08, 0.05, 0.072, 0.004], [0.11, 0.051, 0.058, -0.004], [0.16, 0.054, 0.058, -0.006], [0.178, 0.056, 0.06, -0.006], [0.184, 0.052, 0.056, -0.006], [0.178, 0.042, 0.045, -0.006]]), { color: ([, y]) => (y < 0.028 ? DARK : y > 0.166 ? tone(lch(0.5, 0.08, 55), 0.1) : lch(0.5, 0.08, 55)), is: IS.hard, of: 36, bones });
        break;
      case 4:
        foot();
        t.add(last([[-0.014, 0.04, 0.106, 0.034], [-0.011, 0.05, 0.12, 0.038], [0.002, 0.05, 0.12, 0.038], [0.005, 0.045, 0.114, 0.038]]), { color: ([, y]) => (y < -0.004 ? c.other : c.main), is: IS.cloth, bones });
        for (const k of [-1, 1]) t.add(tube(curve<V3>([[x + 0.006 * m, 0.022, 0.108], [x + k * 0.026, 0.05, 0.07], [x + k * 0.044, 0.03, 0.014]], t.n(6, 3)), 0.0085, t.n(5, 4), { flat: 0.8 }), { color: c.other, is: IS.cloth, bones });
        break;
      case 5:
        sock(0.17, BONE_WHITE);
        t.add(last([[0, 0.042, 0.1, 0.034], [0.005, 0.049, 0.112, 0.036], [0.018, 0.05, 0.114, 0.036], [0.022, 0.047, 0.11, 0.036], [0.044, 0.046, 0.1, 0.03], [0.056, 0.04, 0.09, 0.022], [0.054, 0.03, 0.07, 0.01]]), { color: lch(0.33, 0.045, 35), is: IS.hard, of: 120, bones });
        t.add(tube(curve<V3>([[x - 0.046, 0.05, 0.03], [x, 0.082, 0.042], [x + 0.046, 0.05, 0.03]], t.n(6, 3)), 0.0095, t.n(5, 4), { flat: 0.6 }), { color: lch(0.33, 0.045, 35), is: IS.hard, of: 120, bones });
        break;
      case 6:
        foot();
        t.add(last([[-0.012, 0.04, 0.1, 0.034], [-0.009, 0.048, 0.114, 0.036], [0.003, 0.048, 0.114, 0.036], [0.006, 0.043, 0.108, 0.036]]), { color: lch(0.52, 0.08, 58), is: IS.cloth, bones });
        for (const [z, h, r] of [[0.085, 0.043, 0.014], [0.03, 0.062, 0.012]] as const) t.add(tube(curve<V3>([[x - 0.047, 0.012, z], [x, h, z + 0.004], [x + 0.047, 0.012, z]], t.n(6, 3)), r, t.n(5, 4), { flat: 0.5 }), { color: lch(0.46, 0.08, 52), is: IS.cloth, bones });
        break;
      default:
        sock(legs.to ? 0.13 : 0.285, c.main);
        trainer(0.092, tone(c.other, 0.0), DARK, c.other);
        laces(0.052, c.main);
        if (t.near) for (const [a, z] of [[-0.03, 0.11], [0.03, 0.11], [-0.03, 0.06], [0.03, 0.06], [-0.028, -0.05], [0.028, -0.05]]) t.add(ball([0.009, 0.01, 0.009], 1).at(x + a, -0.003, z), { color: DARK, is: IS.hard, of: 40, bones });
    }
  }
}

/** The arms and the hands, from where the sleeve ends. */
function arms(t: Tailor, c: Colors, from: number) {
  const wrist = S.upper + S.fore;
  const skin = c.skin;
  // The palm of a hand is lighter than its back, on everybody who has dark skin.
  const palm = tone(mix(skin, lch(0.8, 0.07, 45), clamp(0.75 - skin[0]) * 1.2 + 0.08), 0.01);
  for (const s of [0, 1] as const) {
    const m = s ? -1 : 1;
    const x = m * S.shoulderX;
    const rows: Ring[] = (
      [
        [wrist + 0.004, 0.0275, 0.0285],
        [wrist - 0.03, 0.0275, 0.0295],
        [wrist - 0.08, 0.0325, 0.034],
        [wrist - 0.13, 0.037, 0.038],
        [S.upper + 0.02, 0.0365, 0.037],
        [S.upper - 0.02, 0.037, 0.0375],
        [S.upper - 0.07, 0.041, 0.042],
        [0.06, 0.0445, 0.046],
        [0.0, 0.047, 0.048],
        [-0.034, 0.034, 0.036],
        [-0.046, 0.014, 0.015],
      ] as [number, number, number][]
    )
      .filter(([q]) => q >= from - 0.05)
      .map(([q, w, d]) => [S.shoulderY - q, w, d, 0, x]);
    t.add(rings(rows, t.n(10, 6), 1, [false, true]), { color: skin, bones: armBones(s), free: true });
    // The hand hangs with its palm to the thigh and its thumb in front.
    const top = S.shoulderY - wrist;
    const h = BONE.hand + s * RIGHT_ARM;
    const inner = ([a, , z]: V3) => {
      const k = smooth(0.004, -0.014, (a - x) * m);
      return mix(skin, palm, k * (abs(z) < 0.05 ? 1 : 0.4));
    };
    t.add(
      rings(
        [
          [top - 0.082, 0.009, 0.03, 0, x],
          [top - 0.076, 0.0155, 0.0385, 0, x],
          [top - 0.055, 0.02, 0.041, 0, x],
          [top - 0.03, 0.0215, 0.037, 0.001, x],
          [top - 0.008, 0.023, 0.03, 0, x],
          [top + 0.012, 0.025, 0.0285, 0, x],
        ],
        t.n(12, 6),
        0.92,
        [true, false],
      ),
      { color: inner, bones: (p) => blend(h, BONE.fore + s * RIGHT_ARM, smooth(top - 0.004, top + 0.016, p[1])), free: true },
    );
    const f = (z: number, long: number, r: number, bone: number, tip: number) => {
      const y0 = top - 0.068;
      const line: V3[] = [[x, y0 + 0.012, z], [x, y0 - long * 0.34, z * 1.06], [x - m * 0.002, y0 - long * 0.7, z * 1.09], [x - m * 0.004, y0 - long, z * 1.08]];
      t.add(tube(t.near ? curve(line, 4) : line, (u) => r * lerp(1.02, 0.86, u), t.n(6, 4)), {
        color: inner,
        bones: ([, y]) => (y > y0 - 0.014 ? blend(h, bone, smooth(y0 + 0.012, y0 - 0.008, y)) : blend(bone, tip, smooth(y0 - long * 0.34, y0 - long * 0.62, y))),
        free: true,
        open: 0.93,
      });
    };
    const a = s * RIGHT_ARM;
    if (t.near) {
      f(0.0285, 0.056, 0.0117, BONE.index + a, BONE.indexTip + a);
      f(0.0098, 0.061, 0.012, BONE.fingers + a, BONE.tips + a);
      f(-0.0092, 0.057, 0.0116, BONE.fingers + a, BONE.tips + a);
      f(-0.027, 0.045, 0.0106, BONE.fingers + a, BONE.tips + a);
    } else {
      f(0.024, 0.056, 0.0155, BONE.index + a, BONE.indexTip + a);
      f(-0.013, 0.056, 0.0225, BONE.fingers + a, BONE.tips + a);
    }
    t.add(tube([[x - m * 0.004, top - 0.022, 0.024], [x - m * 0.01, top - 0.042, 0.045], [x - m * 0.012, top - 0.066, 0.052]], (u) => lerp(0.0155, 0.0122, u), t.n(7, 4)), { color: inner, bones: (p) => blend(h, BONE.thumb + a, smooth(0.024, 0.036, p[2])), free: true, open: 0.93 });
  }
}

/** How far in front the chest is, so far to the side, for what is sewn on it. */
function front(y: number, x: number, off: number): number {
  const [w, d, f] = girth(y);
  const s = min(0.98, pow(abs(x) / (w + off), 1 / 0.88));
  return pow(1 - s * s, 0.44) * (d + off) + f;
}

function top(t: Tailor, look: PersonLook, c: Colors) {
  const [n, k] = [t.n(22, 12), t.n(10, 6)];
  const both = [0, 1] as const;
  const trunk = { bones: trunkBones, uv: roundTrunk, turn: TURN * 0.13 };
  const plain = (color: Wear['color']) => ({ color, is: IS.cloth });
  const print = (color: Wear['color'], of: number) => ({ color, is: IS.print, of });
  /** Under a skirt a shirt is tucked in, and over trousers it hangs. */
  const tucked = [3, 4, 8].includes(look.bottom) && ![7, 8, 11, 12, 13].includes(look.top);
  /** Off the body: loose at the hem, close at the neck. */
  const loose = (much: number, hem = 0.01) => (y: number) => (tucked ? smooth(0.692, 0.79, y) : 1) * lerp(much + hem, 0.006, smooth(0.6, 1.02, y)) + 0.004;
  /** From where a shirt is there: what is inside a skirt is left out, or it would come through it. */
  const low = (y: number) => (tucked ? max(y, 0.664) : y);
  const sleeves = (long: number, wide: number, end: number, wear: Omit<Wear, 'bones' | 'uv'>, cuff = 0, line?: number) => {
    for (const s of both) t.add(sleeve(s, long, wide, end, t.n(12, 7), t.n(long > 0.2 ? 8 : 4, 3), cuff, line === undefined ? [] : [line]), { ...wear, bones: armBones(s), uv: roundArm(s), turn: TURN * 0.05, free: true });
  };
  const collar = (color: Lab, r = 0.0125, y = 1.034) => t.add(hoop(0.064, r, t.n(20, 10), t.n(6, 4)).size(1.06, 1, 0.96).tip(6).at(0, y, -0.004), { ...plain(color), bones: trunkBones });
  const buttons = (color: Lab, ys: number[], off: number, x = 0) => {
    if (t.near) for (const y of ys) t.add(ball([0.0085, 0.0085, 0.005], 1).at(x, y, girth(y)[1] + girth(y)[2] + off), { color, is: IS.hard, of: 90, bones: trunkBones });
  };
  const pocket = (color: Lab, x: number, y: number, w: number, h: number, off: number) => {
    if (t.near) t.add(ball([w, h, 0.009], 3).each((a, b, z) => [x + a, y + b, z + front(y + b, x + a, off - 0.004)]), { ...plain(color), bones: trunkBones });
  };
  /** The two sides of a collar that is turned down. */
  const flaps = (color: Lab, wide = 0.042) => {
    for (const s of [-1, 1])
      t.add(
        tube(curve<V3>([[s * 0.012, 1.0, 0.083], [s * 0.052, 1.022, 0.062], [s * 0.076, 1.034, 0.006], [s * 0.045, 1.042, -0.062], [0, 1.044, -0.071]], t.n(8, 4)), (u) => wide * 0.42 * (1 - 0.3 * u), t.n(6, 4), { flat: 0.4 }),
        { ...plain(color), bones: trunkBones },
      );
  };
  switch (look.top) {
    case 0:
      t.add(shell(low(0.578), 1.03, loose(0.018), n, k), { ...plain(c.main), ...trunk });
      sleeves(0.135, 0.058, 0.064, plain(c.main));
      collar(tone(c.main, -0.05));
      arms(t, c, 0.1);
      return;
    case 1:
      t.add(shell(low(0.565), 1.028, loose(0.022, 0.014), n, k), { ...print(c.main, PRINT.samakaka), ...trunk });
      sleeves(0.15, 0.06, 0.071, print(c.main, PRINT.samakaka));
      flaps(tone(c.main, -0.04));
      buttons(BONE_WHITE, [0.66, 0.74, 0.82, 0.9].filter((y) => !tucked || y > 0.72), 0.026);
      arms(t, c, 0.12);
      return;
    case 2: {
      const [w, d] = [tone(c.main, -0.05), 0.02];
      t.add(shell(low(0.572), 1.03, (y) => loose(0.026)(y) - 0.012 * smooth(0.62, 0.575, y), n, k), { ...plain(c.main), ...trunk });
      sleeves(S.upper + S.fore - 0.012, 0.062, 0.043, plain(c.main), 0.004);
      // The hood lies on the back, and its edge goes round the neck.
      t.add(
        tube(curve<V3>([[0.052, 1.0, 0.082], [0.094, 1.035, 0.03], [0.1, 1.048, -0.05], [0, 1.03, -0.12], [-0.1, 1.048, -0.05], [-0.094, 1.035, 0.03], [-0.052, 1.0, 0.082]], t.n(18, 9)), (u) => 0.021 + 0.03 * pow(sin(PI * u), 2), t.n(8, 5), { flat: 0.85 }),
        { ...plain(w), bones: trunkBones },
      );
      pocket(w, 0, tucked ? 0.745 : 0.665, 0.085, 0.05, d + 0.004);
      if (t.near) for (const s of [-1, 1]) t.add(tube(curve<V3>([[s * 0.03, 1.0, 0.093], [s * 0.034, 0.95, 0.112], [s * 0.031, 0.9, 0.118]], 5), (u) => (u > 0.86 ? 0.0075 : 0.005), 5), { ...plain(BONE_WHITE), bones: trunkBones });
      arms(t, c, S.upper + S.fore - 0.06);
      return;
    }
    case 3:
      t.add(shell(low(0.57), 1.03, loose(0.018), n, k), { ...print(c.main, PRINT.number), ...trunk });
      sleeves(0.15, 0.058, 0.066, plain(([, y]) => (y < S.shoulderY - 0.122 ? c.other : c.main)), 0, 0.122);
      collar(c.other, 0.0135);
      arms(t, c, 0.12);
      return;
    case 4:
      t.add(shell(low(0.578), 0.955, loose(0.013), n, k, [0.6, 0.94]), { ...plain(([, y]) => (y < 0.6 || y > 0.94 ? tone(c.main, -0.05) : c.main)), ...trunk });
      t.add(rings([0.93, 0.97, 1.0, 1.02, 1.05].map((y): Ring => [y, girth(y)[0], girth(y)[1], girth(y)[2]]), n, 0.88), { color: c.skin, bones: trunkBones });
      for (const s of [-1, 1]) t.add(tube(curve<V3>([[s * 0.075, 0.935, 0.108], [s * 0.082, 0.985, 0.075], [s * 0.084, 1.006, 0.0], [s * 0.08, 0.98, -0.085], [s * 0.072, 0.93, -0.112]], t.n(9, 5)), 0.0175, t.n(6, 4), { flat: 0.42 }), { ...plain(tone(c.main, -0.05)), bones: trunkBones });
      arms(t, c, -0.05);
      return;
    case 5:
      t.add(shell(low(0.575), 1.03, loose(0.014), n, k), { ...print(c.main, PRINT.stripes), ...trunk });
      sleeves(S.upper + S.fore - 0.01, 0.055, 0.037, print(c.main, PRINT.stripes));
      collar(c.main);
      arms(t, c, S.upper + S.fore - 0.06);
      return;
    case 6: {
      t.add(shell(low(0.6), 1.03, loose(0.012), n, k), { ...plain(BONE_WHITE), ...trunk });
      sleeves(0.135, 0.057, 0.062, plain(BONE_WHITE));
      collar(tone(BONE_WHITE, -0.05));
      const denim = hexToDenim(c.main);
      // The waist, the bib and what holds it.
      t.add(shell(low(0.6), 0.745, () => 0.033, n, t.n(4, 2)), { ...print(denim, PRINT.denim), ...trunk });
      const bib = plate(
        [[-0.1, -0.1], [0.1, -0.1], [0.08, 0.088], [-0.08, 0.088]].flatMap(([a, b], q, all) => {
          const [e, f] = all[(q + 1) % 4];
          return [0.12, 0.5, 0.88].map((u) => [lerp(a, e, u), lerp(b, f, u)] as const);
        }),
        0.012,
      )
        .tip(-90)
        .each((x, y, z) => {
          const at = 0.805 + y;
          return [x, at, front(at, x, 0.026) + z];
        });
      t.add(bib, { ...print(denim, PRINT.denim), bones: trunkBones, uv: ([x, y]) => [x, y] });
      pocket(tone(denim, -0.05), 0, 0.81, 0.046, 0.036, 0.031);
      for (const s of [-1, 1]) {
        t.add(tube(curve<V3>([[s * 0.068, 0.885, 0.128], [s * 0.076, 0.965, 0.108], [s * 0.078, 1.022, 0.004], [s * 0.062, 0.965, -0.107], [s * 0.04, 0.85, -0.126], [s * 0.035, 0.73, -0.128]], t.n(14, 7)), 0.0165, t.n(6, 4), { flat: 0.42 }), { ...print(denim, PRINT.denim), bones: trunkBones });
        t.add(ball([0.014, 0.014, 0.007], t.n(2, 1)).at(s * 0.066, 0.872, 0.137), { color: lch(0.84, 0.13, 85), is: IS.hard, of: 220, bones: trunkBones });
      }
      arms(t, c, 0.1);
      return;
    }
    case 7:
    case 8: {
      const wax = look.top === 8;
      const wear = wax ? print(c.main, PRINT.rounds) : plain(c.main);
      const hem = wax ? 0.29 : 0.335;
      const [a, b] = [t.n(30, 15), t.n(13, 7)];
      const rows: Ring[] = [];
      const row = (y: number, o: number): Ring => {
        const u = smooth(0.7, hem, y);
        const [w, d, f] = girth(max(0.6, y));
        const g = 0.075 * u + 0.012;
        return [y, w + g + o, d + g * 1.05 + o, f * (1 - u)];
      };
      rows.push(row(hem + 0.02, -0.014), row(hem, -0.004));
      for (const y of sharp(Array.from({ length: b + 1 }, (_, q) => lerp(hem + 0.007, 1.026, q / b)), wax ? [] : [hem + 0.03])) rows.push(row(y, -0.004 * smooth(0.95, 1.026, y)));
      const s = rings(rows, a, 0.93).each((x, y, z) => {
        const m = 1 + 0.045 * smooth(0.66, hem, y) * sin(atan2(x, z) * 6 + 1);
        return [x * m, y, z * m];
      });
      const under = skirtBones(0.66, hem);
      const band = wax ? null : c.other;
      t.add(s, { ...wear, color: ([, y]) => (band && y < hem + 0.03 ? band : c.main), bones: (p) => (p[1] < 0.66 ? under(p) : trunkBones(p)), uv: ([x, y, z]) => [atan2(x, z) * 0.16, y], turn: TURN * 0.16 });
      t.add(hoop(0.149, 0.013, t.n(26, 13), t.n(5, 4)).size(0.97, 1.4, 0.83).at(0, 0.715, 0.008), { ...plain(c.other), bones: trunkBones });
      sleeves(0.1, 0.066, 0.056, wear, 0.002);
      if (!wax) for (const q of [-1, 1]) t.add(ball([0.032, 0.02, 0.012], t.n(3, 1)).at(q * 0.03, 0.728, 0.142), { ...plain(c.other), bones: trunkBones });
      collar(wax ? c.other : c.other, 0.0115);
      arms(t, c, 0.06);
      return;
    }
    case 9: {
      t.add(shell(low(0.6), 1.0, (y) => loose(0.003)(y) - 0.012 * smooth(0.8, 0.95, y), n, k), { ...plain(BONE_WHITE), ...trunk });
      collar(tone(BONE_WHITE, -0.05), 0.009, 1.046);
      // Open in front: the same shell with its middle left out.
      const coat = shell(low(0.57), 1.02, loose(0.03, 0.006), t.n(30, 16), k, [0.6]);
      coat.i = coat.i.filter((_, q, all) => {
        // Two triangles at a time, or the edge would be a saw.
        const o = floor(q / 6) * 6;
        const six = [0, 1, 2, 3, 4, 5].filter((e) => o + e < all.length);
        const m = six.reduce((sum, e) => sum + coat.p[all[o + e] * 3], 0) / six.length;
        const z = six.reduce((sum, e) => sum + coat.p[all[o + e] * 3 + 2], 0) / six.length;
        return !(z > 0.02 && abs(m) < 0.045);
      });
      t.add(coat, { ...plain(([x, y, z]) => (y < 0.6 ? c.other : z > 0.05 && abs(x) < 0.066 ? tone(c.main, -0.06) : c.main)), ...trunk });
      for (const s of [-1, 1]) t.add(tube(Array.from({ length: t.n(9, 5) }, (_, q): V3 => { const y = lerp(low(0.572), 1.0, q / (t.n(9, 5) - 1)); return [s * (t.near ? 0.052 : 0.061), y, girth(y)[1] + girth(y)[2] + loose(0.03, 0.006)(y) - 0.006]; }), 0.0095, t.n(5, 4)), { ...plain(tone(c.main, -0.08)), bones: trunkBones });
      sleeves(S.upper + S.fore - 0.012, 0.064, 0.044, plain(([, y]) => (y < S.shoulderY - S.upper - S.fore + 0.045 ? c.other : c.main)), 0.003, S.upper + S.fore - 0.045);
      t.add(tube(curve<V3>([[0.05, 1.0, 0.082], [0.075, 1.036, 0.02], [0.06, 1.05, -0.055], [0, 1.052, -0.08], [-0.06, 1.05, -0.055], [-0.075, 1.036, 0.02], [-0.05, 1.0, 0.082]], t.n(14, 7)), 0.019, t.n(6, 4), { flat: 1.35 }), { ...plain(c.other), bones: trunkBones });
      arms(t, c, S.upper + S.fore - 0.06);
      return;
    }
    case 10:
      t.add(shell(low(0.582), 1.034, (y) => loose(0.03)(y) + 0.002 - 0.014 * smooth(0.625, 0.585, y), n, k), { ...print(c.main, PRINT.knit), ...trunk });
      sleeves(S.upper + S.fore - 0.006, 0.066, 0.046, print(c.main, PRINT.knit), -0.004);
      collar(tone(c.main, 0.04), 0.02, 1.04);
      arms(t, c, S.upper + S.fore - 0.06);
      return;
    case 11: {
      // White, and down to the knee: the coat of every school in Angola.
      const white = lch(0.955, 0.012, 95);
      const hem = 0.4;
      const [a, b] = [t.n(26, 14), t.n(12, 6)];
      const rows: Ring[] = [];
      const row = (y: number, o: number): Ring => {
        const u = smooth(0.7, hem, y);
        const [w, d, f] = girth(max(0.6, y));
        const g = 0.022 + (0.03 + flared(look)) * u;
        return [y, w + g + o, d + g + o, f * (1 - u)];
      };
      rows.push(row(hem + 0.02, -0.014), row(hem, -0.004));
      for (let q = 0; q <= b; q++) rows.push(row(lerp(hem + 0.007, 1.026, q / b), -0.013 * smooth(0.85, 1, q / b)));
      const under = skirtBones(0.66, hem);
      t.add(rings(rows, a, 0.92), { ...plain(white), bones: (p) => (p[1] < 0.66 ? under(p) : trunkBones(p)), uv: roundTrunk, turn: TURN * 0.13 });
      sleeves(S.upper + S.fore - 0.02, 0.061, 0.047, plain(white));
      flaps(white, 0.046);
      buttons(tone(c.main, 0), [0.56, 0.64, 0.72, 0.8, 0.88], 0.028);
      for (const s of [-1, 1]) pocket(tone(white, -0.03), s * 0.082, 0.61, 0.036, 0.04, 0.03);
      pocket(c.main, 0.066, 0.885, 0.024, 0.022, 0.023);
      arms(t, c, S.upper + S.fore - 0.07);
      return;
    }
    case 12: {
      const wax = { is: IS.hard, of: 60 };
      const a = t.n(26, 14);
      t.add(shell(0.5, 1.03, (y) => lerp(0.05 + flared(look), 0.008, smooth(0.5, 1.02, y)), a, k), { color: c.main, ...wax, ...trunk, bones: (p: V3) => (p[1] < 0.62 ? blend(BONE.root, BONE.spine, 0) : trunkBones(p)) });
      sleeves(S.upper + S.fore - 0.012, 0.066, 0.056, { color: c.main, ...wax });
      t.add(tube(curve<V3>([[0.05, 1.0, 0.084], [0.096, 1.035, 0.03], [0.1, 1.048, -0.05], [0, 1.03, -0.125], [-0.1, 1.048, -0.05], [-0.096, 1.035, 0.03], [-0.05, 1.0, 0.084]], t.n(18, 9)), (u) => 0.022 + 0.034 * pow(sin(PI * u), 2), t.n(8, 5), { flat: 0.85 }), { color: tone(c.main, -0.05), ...wax, bones: trunkBones });
      if (t.near) for (const y of [0.62, 0.72, 0.82, 0.92]) t.add(tube([[-0.024, y, girth(y)[1] + girth(y)[2] + lerp(0.05 + flared(look), 0.008, smooth(0.5, 1.02, y)) + 0.005], [0.024, y, girth(y)[1] + girth(y)[2] + lerp(0.05 + flared(look), 0.008, smooth(0.5, 1.02, y)) + 0.005]], 0.0085, 6), { color: c.other, is: IS.hard, of: 90, bones: trunkBones });
      arms(t, c, S.upper + S.fore - 0.06);
      return;
    }
    default: {
      const hem = 0.46;
      t.add(shell(hem, 1.028, (y) => lerp(0.052 + flared(look), 0.008, smooth(hem, 0.98, y)), t.n(26, 14), t.n(12, 6), [hem + 0.026]), { color: ([, y]) => (y < hem + 0.026 ? c.other : c.main), is: IS.cloth, uv: roundTrunk, turn: TURN * 0.13, bones: (p) => (p[1] < 0.62 ? skirtBones(0.66, hem)(p) : trunkBones(p)) });
      sleeves(0.24, 0.066, 0.086, plain(([, y]) => (y < S.shoulderY - 0.215 ? c.other : c.main)), 0, 0.215);
      // The embroidery: round the neck, and down the front.
      collar(c.other, 0.0135);
      const line = Array.from({ length: t.n(9, 5) }, (_, q): V3 => {
        const y = lerp(0.79, 1.0, q / (t.n(9, 5) - 1));
        return [0, y, girth(y)[1] + girth(y)[2] + lerp(0.052 + flared(look), 0.008, smooth(hem, 0.98, y)) + 0.002];
      });
      t.add(tube(line, 0.022, t.n(6, 4), { flat: 0.32 }), { ...print(c.other, PRINT.zigzag), bones: trunkBones, uv: ([x, y]) => [x, y] });
      if (t.near)
        for (let q = 0; q < 5; q++) {
          const y = 0.815 + q * 0.042;
          t.add(plate(star(0.011, 0.007, 4, 2), 0.006).tip(-90).at(0, y, girth(y)[1] + girth(y)[2] + lerp(0.052 + flared(look), 0.008, smooth(hem, 0.98, y)) + 0.01), { ...plain(c.main), bones: trunkBones });
        }
      arms(t, c, 0.2);
    }
  }
}
void [sqrt, KIT];
