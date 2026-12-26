import { boxOf } from '../shell.ts';
import type { Chosen, Made, Option, Piece, V3 } from '../piece.ts';
import { Clay, KIT, Shape, TAU, abs, ball, clamp, cos, hypot, lerp, luck, mix, pow, sin, smooth, sqrt, tone, type Lab, type Paint } from '../clay.ts';

import { BUNCHES, type Bunch } from '../seen/leaves.ts';

export * from '../clay.ts';
export type { Made, Option, Piece, V3 };

type Words = [pt: string, en: string];
type Rest = Omit<Piece, 'id' | 'group' | 'name' | 'make' | 'size' | 'words'> & { seed?: number; stands?: boolean };
/**
 * One piece of the kit. `form` heaps its shapes, and the heap knows whether it is near or far away.
 */
export function piece(group: Piece['group'], id: string, name: Words, words: string, size: V3, rest: Rest, form: (c: Clay, w: Chosen) => void): Piece {
  const { seed = [...id].reduce((n, l) => (n * 31 + l.charCodeAt(0)) | 0, 7), stands = true, ...more } = rest;
  let box: [V3, V3] | undefined;
  return {
    id,
    group,
    // Out of what is seen of it, the first time that somebody asks.
    get box() {
      return (box ??= boxOf(this.make({}, 0), size));
    },
    name: { pt: name[0], en: name[1] },
    words,
    size,
    ...more,
    make(chosen, detail) {
      const all: Record<string, number | string | boolean> = {};
      for (const [k, o] of Object.entries(more.options ?? {})) all[k] = chosen[k] ?? o.start;
      const c = new Clay(detail, seed, stands);
      form(c, all);
      return c.done();
    },
  };
}
export const number = (name: Words, min: number, max: number, start: number, step?: number): Option => ({
  kind: 'number',
  name: { pt: name[0], en: name[1] },
  min,
  max,
  start,
  ...(step ? { step } : {}),
});
export const yes = (name: Words, start: boolean): Option => ({ kind: 'yes', name: { pt: name[0], en: name[1] }, start });
export const oneOf = (name: Words, of: Record<string, Words>, start: string): Option => ({
  kind: 'one',
  name: { pt: name[0], en: name[1] },
  of: Object.entries(of).map(([id, n]) => ({ id, name: { pt: n[0], en: n[1] } })),
  start,
});
export const text = (name: Words, most: number, start: string): Option => ({ kind: 'text', name: { pt: name[0], en: name[1] }, most, start });

/** Red dust climbs up whatever stands on the ground. */
export const dust = (color: Lab, high = 0.7, much = 0.5) => (p: V3) => mix(tone(mix(color, KIT.clay, 0.55), -0.1), color, 1 - much + much * smooth(-0.05, high, p[1]));
/** One colour below and another above. */
export const rise = (a: Lab, b: Lab, from: number, to: number) => (p: V3) => mix(a, b, smooth(from, to, p[1]));

export type Greens = [deep: Lab, mid: Lab, light: Lab];
export const greens = (c: Lab, turn = 0): Greens => [tone(c, -0.17, 0.95, 14 + turn), tone(c, -0.02, 1.02, turn), tone(c, 0.12, 1.08, -14 + turn)];

/**
 * A head of leaves: a soft body that is dark inside, and cards all over it with bunches of leaves cut out of them,
 * so that its edge against the sky is of leaves and not of a ball.
 */
export function crown(
  c: Clay,
  at: V3,
  r: V3,
  green: Greens,
  { cards = 60, size = 0.8, sway = 0.5, droop = 0.12, body = 0.8, bare = -0.62, tint = 0, of = 'round' as Bunch, lay = 0.55 }: { cards?: number; size?: number; sway?: number; droop?: number; body?: number; bare?: number; tint?: number; of?: Bunch; lay?: number } = {},
) {
  const [deep, mid, light] = green;
  const seed = Math.floor(c.luck() * 1e6);
  const next = luck(seed);
  const m = (r[0] + r[1] + r[2]) / 3;
  if (body)
    c.add(
      ball([r[0] * body, r[1] * body, r[2] * body], c.n(m < 1.1 ? 2 : 3, 2))
        .rough(m * 0.2, m * 0.62, seed & 255)
        .at(...at),
      { color: ([, y]) => mix(deep, mid, smooth(at[1] - r[1] * 0.9, at[1] + r[1] * 1.1, y) * 0.55), sway: sway * 0.6, open: (_, n) => lerp(0.38, 0.8, smooth(-0.8, 0.8, n[1])), shine: 0.6, tint },
      'leaf',
    );
  const many = c.n(cards, Math.max(5, Math.round(cards * 0.3)));
  const big = c.detail ? size : size * 1.55;
  const [p, n, i, cut]: [number[], number[], number[], number[]] = [[], [], [], []];
  const colors: Lab[] = [];
  const opens: number[] = [];
  const tile = BUNCHES.indexOf(of);
  for (let k = 0; k < many; k++) {
    const y = 1 - ((k + 0.5) / many) * (1 - bare);
    const l = sqrt(max0(1 - y * y));
    const a = k * 2.399963 + next() * 0.6;
    const d: V3 = [cos(a) * l, y, sin(a) * l];
    const out = 0.86 + next() * 0.2;
    const o = unit([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
    const middle: V3 = [at[0] + d[0] * r[0] * out, at[1] + d[1] * r[1] * out, at[2] + d[2] * r[2] * out];
    // It lies on the head, more or less: some stand out of it, and those make its edge.
    const tilt = unit([o[0] + (next() - 0.5) * 2 * lay, o[1] + (next() - 0.5) * 2 * lay + 0.1, o[2] + (next() - 0.5) * 2 * lay]);
    const e1 = unit(cross(tilt, unit([next() - 0.5, next() - 0.5, next() - 0.5])));
    const e2 = cross(tilt, e1);
    const s = big * (0.75 + next() * 0.5) * 0.5;
    const at0 = p.length / 3;
    const h = clamp(0.36 + 0.5 * d[1] + (next() - 0.5) * 0.34);
    const lab = tone(mix(mid, light, h), (next() - 0.5) * 0.05, 1, (next() - 0.5) * 10);
    for (const [u, w] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const q: V3 = [middle[0] + (e1[0] * u + e2[0] * w) * s, middle[1] + (e1[1] * u + e2[1] * w) * s - droop * s * (u * u + w * w) * 0.5, middle[2] + (e1[2] * u + e2[2] * w) * s];
      p.push(...q);
      // The light falls on it as on the whole head.
      n.push(...unit([o[0] + (q[0] - at[0]) / r[0] * 0.5, o[1] + (q[1] - at[1]) / r[1] * 0.5 + 0.2, o[2] + (q[2] - at[2]) / r[2] * 0.5]));
      cut.push(u * 0.5 + 0.5, w * 0.5 + 0.5, tile, 1);
      colors.push(lab);
      opens.push(lerp(0.52, 1, smooth(-0.8, 0.45, d[1])) * lerp(0.86, 1, (out - 0.86) / 0.2));
    }
    i.push(at0, at0 + 1, at0 + 2, at0, at0 + 2, at0 + 3);
  }
  let [q1, q2] = [0, 0];
  c.add(new Shape(p, i, n, cut), { color: () => colors[q1++], sway, open: () => opens[q2++], tint }, 'leaf');
}
/** Cards with grass cut out of them, that stand up where they are put: `places` are where, and how tall. */
export function turf(c: Clay, places: readonly (readonly [x: number, y: number, z: number, tall: number])[], green: Lab, sway = 0.5) {
  const tile = BUNCHES.indexOf('grass');
  const [p, n, i, cut]: [number[], number[], number[], number[]] = [[], [], [], []];
  const colors: Lab[] = [];
  const tops: number[] = [];
  places.forEach(([x, y, z, tall], k) => {
    const own = tone(green, (c.luck() - 0.5) * 0.07, 1, (c.luck() - 0.5) * 14);
    for (const q of c.detail ? [0, 1] : [0]) {
      const a = k * 2.4 + q * 1.45;
      const w = tall * 0.62;
      const [dx, dz] = [cos(a) * w, sin(a) * w];
      const at0 = p.length / 3;
      for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
        p.push(x + dx * u, y + v * tall - 0.02, z + dz * u);
        n.push(...unit([dx * u * 0.5, 1, dz * u * 0.5]));
        cut.push(u * 0.5 + 0.5, v, tile, 1);
        colors.push(v ? tone(own, 0.075, 1.05, -6) : tone(own, -0.06));
        tops.push(v);
      }
      i.push(at0, at0 + 1, at0 + 2, at0, at0 + 2, at0 + 3);
    }
  });
  let [a, b, d] = [0, 0, 0];
  c.add(new Shape(p, i, n, cut), { color: () => colors[a++], sway: () => tops[b++] * sway, open: () => 0.72 + 0.28 * tops[d++] }, 'leaf');
}
const max0 = (v: number) => (v > 0 ? v : 0);
export const unit = (v: V3): V3 => {
  const l = hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const add3 = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Bark, wood and stone have a grain: a little lighter and darker in lines. */
export const grain = (color: Lab, across: (p: V3) => number, much = 0.05) => (p: V3) => tone(color, sin(across(p)) * much * 0.6 + sin(across(p) * 2.7 + 1) * much * 0.4);
export type { Lab, Paint };
void [abs, pow, TAU];
