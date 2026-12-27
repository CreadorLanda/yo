import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';

/** The cloths that people wear, painted once. Each is a square that meets itself, and each has its size in metres. */
const SIDE = 128;
export const TILE = [0.17, 0.15, 0.16, 0.078, 0.066, 0.075, 0.03, 0.022] as const;

type Dye = [other: number, white: number, dark: number, light: number];
const { abs, atan2, cos, floor, hypot, max, min, PI, sin } = Math;
/** 1 inside, 0 outside, and soft over the edge. */
const cut = (d: number, w = 0.012) => min(1, max(0, 0.5 - d / w));
const fr = (v: number) => v - floor(v);
/** Later ones go over the ones before. */
const over = (a: Dye, k: number, b: [number, number, number]): Dye => [a[0] * (1 - k) + b[0] * k, a[1] * (1 - k) + b[1] * k, a[2] * (1 - k) + b[2] * k, a[3]];
const OTHER: [number, number, number] = [1, 0, 0];
const WHITE: [number, number, number] = [0, 1, 0];
const INK: [number, number, number] = [0, 0, 1];
const MAIN: [number, number, number] = [0, 0, 0];

const CLOTHS: ((u: number, v: number) => Dye)[] = [
  // Samakaka, the cloth of the south of Angola: diamonds in diamonds, and teeth between the rows.
  (u, v) => {
    let c: Dye = [0, 0, 0, 1];
    const row = fr(v * 2);
    const x = abs(fr(u * 2 + (floor(v * 2) % 2) * 0.5) - 0.5);
    const band = abs(row - 0.5);
    if (row > 0.24) {
      const y = abs((row - 0.62) / 0.76);
      const d = x + y;
      c = over(c, cut(d - 0.47), INK);
      c = over(c, cut(d - 0.38), OTHER);
      c = over(c, cut(d - 0.25), WHITE);
      c = over(c, cut(d - 0.16), INK);
      c = over(c, cut(d - 0.08), OTHER);
    } else {
      const t = fr(u * 8);
      c = over(c, 1, INK);
      c = over(c, cut(row - 0.03 - abs(t - 0.5) * 0.34, 0.03), WHITE);
      c = over(c, cut(0.2 - row + 0.0, 0.02), OTHER);
    }
    return over(c, band > 2 ? 1 : 0, MAIN);
  },
  // Rounds with rays, as on the wax cloths of the markets.
  (u, v) => {
    let c: Dye = [0, 0, 0, 1];
    for (const [ox, oy, r] of [[0.5, 0.5, 0.36], [0, 0, 0.27], [1, 0, 0.27], [0, 1, 0.27], [1, 1, 0.27]]) {
      const [x, y] = [u - ox, v - oy];
      const d = hypot(x, y);
      const ray = cos(atan2(y, x) * 14);
      c = over(c, cut(d - r - 0.035 * ray), OTHER);
      c = over(c, cut(d - r * 0.82), INK);
      c = over(c, cut(d - r * 0.7), WHITE);
      c = over(c, cut(d - r * 0.52 - 0.016 * ray), OTHER);
      c = over(c, cut(d - r * 0.24), INK);
    }
    for (const [ox, oy] of [[0.5, 0], [0, 0.5], [0.5, 1], [1, 0.5]]) c = over(c, cut(hypot(u - ox, v - oy) - 0.055), WHITE);
    return c;
  },
  // Scales, as of a fish: rounds over rounds, each with rings.
  (u, v) => {
    let c: Dye = [0, 0, 0, 1];
    for (const row of [3, 2, 1, 0, -1]) {
      const y = v * 2 - row;
      const x = fr(u * 2 + (abs(row) % 2) * 0.5) - 0.5;
      const d = hypot(x, y * 0.94);
      if (y < -0.6 || d > 0.6) continue;
      const k = cut(d - 0.575, 0.03);
      c = over(c, k, INK);
      c = over(c, cut(d - 0.52, 0.03), MAIN);
      c = over(c, cut(abs(d - 0.36) - 0.055, 0.03), OTHER);
      c = over(c, cut(abs(d - 0.21) - 0.03, 0.03), WHITE);
      c = over(c, cut(d - 0.105, 0.03), OTHER);
    }
    return c;
  },
  (_, v) => [cut(abs(v - 0.5) - 0.24, 0.03), 0, 0, 1],
  (u, v) => [max(cut(hypot(u - 0.25, v - 0.25) - 0.13), cut(hypot(u - 0.75, v - 0.75) - 0.13)), 0, 0, 1],
  (u, v) => {
    const y = fr(v + abs(fr(u) - 0.5) * 0.9);
    let c: Dye = [0, 0, 0, 1];
    c = over(c, cut(abs(y - 0.3) - 0.14), OTHER);
    c = over(c, cut(abs(y - 0.3) - 0.05), INK);
    return over(c, cut(abs(y - 0.76) - 0.05), WHITE);
  },
  // Wool: one stitch leans to the left and the next to the right.
  (u, v) => {
    const x = abs(u - 0.5) * 2;
    const y = fr(v * 2 - x * 0.75);
    return [0, 0, 0, 0.62 + 0.5 * sin(PI * y) * (1 - 0.35 * cut(0.12 - x, 0.2)) * (0.55 + 0.45 * sin(PI * min(1, x)))];
  },
  // Denim: threads of two blues that cross.
  (u, v) => [0, 0, 0, 0.86 + 0.13 * sin((u + v) * PI * 8) + 0.05 * sin(u * PI * 16)],
];

/** How a number is drawn, as a hand would: lines and bows. */
const arc = (x: number, y: number, r: number, s: number, a: number, b: number, n = 12): [number, number][] =>
  Array.from({ length: n + 1 }, (_, k) => {
    const t = ((a + ((b - a) * k) / n) * PI) / 180;
    return [x + cos(t) * r, y + sin(t) * s];
  });
const DIGITS: [number, number][][][] = [
  [arc(0.5, 0.5, 0.21, 0.32, 0, 360, 24)],
  [[[0.36, 0.7], [0.53, 0.82], [0.53, 0.18]]],
  [[...arc(0.5, 0.62, 0.2, 0.2, 165, -30), [0.3, 0.18], [0.71, 0.18]]],
  [arc(0.48, 0.665, 0.19, 0.155, 150, -80), arc(0.48, 0.345, 0.215, 0.165, 85, -155)],
  [[[0.56, 0.82], [0.28, 0.38], [0.75, 0.38]], [[0.6, 0.55], [0.6, 0.18]]],
  [[[0.68, 0.82], [0.35, 0.82], [0.33, 0.52], ...arc(0.48, 0.38, 0.21, 0.2, 130, -150)]],
  [[[0.62, 0.83], ...arc(0.55, 0.42, 0.25, 0.36, 130, 190, 6)], arc(0.5, 0.37, 0.2, 0.19, 0, 360, 20)],
  [[[0.29, 0.82], [0.71, 0.82], [0.44, 0.18]]],
  [arc(0.5, 0.67, 0.165, 0.15, 0, 360, 18), arc(0.5, 0.34, 0.205, 0.165, 0, 360, 20)],
  [arc(0.5, 0.63, 0.2, 0.19, 0, 360, 20), [...arc(0.45, 0.58, 0.25, 0.36, 10, -50, 6), [0.38, 0.17]]],
];
/** The strokes of each number: where one begins, which way it goes, and one over its length squared. */
const STROKES = DIGITS.map((lines) =>
  lines.flatMap((line) =>
    line.slice(1).map(([bx, by], k) => {
      const [ax, ay] = line[k];
      const [dx, dy] = [bx - ax, by - ay];
      return { ax, ay, dx, dy, one: 1 / (dx * dx + dy * dy || 1) };
    }),
  ),
);
function digit(n: number, u: number, v: number): number {
  let best = 81;
  for (const { ax, ay, dx, dy, one } of STROKES[n]) {
    const x = u - ax;
    const y = v - ay;
    const t = min(1, max(0, (x * dx + y * dy) * one));
    const ex = x - dx * t;
    const ey = y - dy * t;
    best = min(best, ex * ex + ey * ey);
  }
  return cut(Math.sqrt(best) - 0.078, 0.025);
}

/** Red is where the other colour goes, green white, blue ink, and alpha how light the thread is. After the cloths come the ten numbers. */
export function clothTexture(): DataArrayTexture {
  const layers = CLOTHS.length + 10;
  const data = new Uint8Array(SIDE * SIDE * 4 * layers);
  for (let l = 0; l < layers; l++)
    for (let j = 0; j < SIDE; j++)
      for (let i = 0; i < SIDE; i++) {
        const [u, v] = [(i + 0.5) / SIDE, (j + 0.5) / SIDE];
        const dye: Dye = l < CLOTHS.length ? CLOTHS[l](u, v) : [digit(l - CLOTHS.length, u, v), 0, 0, 1];
        const o = (l * SIDE * SIDE + j * SIDE + i) * 4;
        for (let k = 0; k < 4; k++) data[o + k] = min(1, max(0, dye[k] * (k === 3 ? 0.75 : 1))) * 255;
      }
  const t = new DataArrayTexture(data, SIDE, SIDE, layers);
  t.format = RGBAFormat;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
