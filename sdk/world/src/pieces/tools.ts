import type { Chosen, Made, Option, Piece, V3 } from '../piece.ts';
import { Clay, KIT, Shape, TAU, abs, ball, clamp, cos, hypot, lerp, luck, mix, pow, sin, smooth, sqrt, tone, type Lab, type Paint } from '../clay.ts';

export * from '../clay.ts';
export type { Made, Option, Piece, V3 };

type Words = [pt: string, en: string];
type Rest = Omit<Piece, 'id' | 'group' | 'name' | 'make' | 'size' | 'words'> & { seed?: number; stands?: boolean };
/**
 * One piece of the kit. `form` heaps its shapes, and the heap knows whether it is near or far away.
 */
export function piece(group: Piece['group'], id: string, name: Words, words: string, size: V3, rest: Rest, form: (c: Clay, w: Chosen) => void): Piece {
  const { seed = [...id].reduce((n, l) => (n * 31 + l.charCodeAt(0)) | 0, 7), stands = true, ...more } = rest;
  return {
    id,
    group,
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
 * A head of leaves: a soft body that is dark inside, and leaves of its own shape all over it, so that its edge
 * against the sky is of leaves and not of a ball.
 */
export function crown(
  c: Clay,
  at: V3,
  r: V3,
  green: Greens,
  { leaves = 130, size = 0.3, sway = 0.5, wide = 0.5, droop = 0.25, up = 0.35, body = 0.88, bare = -0.6, tint = 0 }: { leaves?: number; size?: number; sway?: number; wide?: number; droop?: number; up?: number; body?: number; bare?: number; tint?: number } = {},
) {
  const [deep, mid, light] = green;
  const seed = Math.floor(c.luck() * 1e6);
  const next = luck(seed);
  const m = (r[0] + r[1] + r[2]) / 3;
  if (body)
    c.add(
      ball([r[0] * body, r[1] * body, r[2] * body], c.n(3, 2))
        .rough(m * 0.2, m * 0.62, seed & 255)
        .at(...at),
      { color: ([, y]) => mix(mix(deep, mid, 0.25), mix(mid, light, 0.45), smooth(at[1] - r[1], at[1] + r[1] * 0.9, y)), sway: sway * 0.55, open: (_, n) => lerp(0.42, 0.96, smooth(-0.8, 0.8, n[1])), shine: 1, tint },
      'leaf',
    );
  const many = c.n(leaves, Math.round(leaves * 0.2));
  const big = c.detail ? size : size * 1.9;
  const [p, n, i]: [number[], number[], number[]] = [[], [], []];
  const colors: Lab[] = [];
  const sways: number[] = [];
  const opens: number[] = [];
  for (let k = 0; k < many; k++) {
    const y = 1 - ((k + 0.5) / many) * (1 - bare);
    const l = sqrt(max0(1 - y * y));
    const a = k * 2.399963 + next() * 0.7;
    const d: V3 = [cos(a) * l, y, sin(a) * l];
    const out = 0.84 + next() * 0.24;
    const o = unit([d[0] / r[0], d[1] / r[1], d[2] / r[2]]);
    const base: V3 = [at[0] + d[0] * r[0] * out, at[1] + d[1] * r[1] * out, at[2] + d[2] * r[2] * out];
    const t = unit(cross(o, unit([next() - 0.5, next() - 0.5, next() - 0.5])));
    const along = unit([t[0] + o[0] * up, t[1] + o[1] * up - droop, t[2] + o[2] * up]);
    const side = unit(cross(along, o));
    const s = big * (0.7 + next() * 0.6);
    const w = s * wide * 0.5;
    const at0 = p.length / 3;
    const over = unit(cross(side, along));
    const lift = s * 0.1;
    p.push(...base);
    for (const k2 of [-1, 1]) p.push(base[0] + along[0] * s * 0.45 + side[0] * w * k2 + over[0] * lift, base[1] + along[1] * s * 0.45 + side[1] * w * k2 + over[1] * lift, base[2] + along[2] * s * 0.45 + side[2] * w * k2 + over[2] * lift);
    p.push(base[0] + along[0] * s, base[1] + along[1] * s, base[2] + along[2] * s);
    i.push(at0, at0 + 1, at0 + 2, at0 + 1, at0 + 3, at0 + 2);
    // The light falls on it as on the whole head, and a little as on itself.
    const nn = unit([o[0] + over[0] * 0.25, o[1] + over[1] * 0.25 + 0.25, o[2] + over[2] * 0.25]);
    for (let q = 0; q < 4; q++) n.push(...nn);
    const h = clamp(0.3 + 0.45 * d[1] + (next() - 0.5) * 0.4);
    const lab = tone(mix(mid, light, h), (next() - 0.5) * 0.05, 1, (next() - 0.5) * 12);
    colors.push(tone(lab, -0.05), lab, lab, tone(lab, 0.035));
    sways.push(sway * 0.6, sway * 0.8, sway * 0.8, sway);
    const open = lerp(0.5, 1, smooth(-0.85, 0.5, d[1])) * lerp(0.82, 1, (out - 0.84) / 0.24);
    opens.push(open * 0.8, open, open, open);
  }
  let [q1, q2, q3] = [0, 0, 0];
  c.add(new Shape(p, i, n), { color: () => colors[q1++], sway: () => sways[q2++], open: () => opens[q3++], tint }, 'leaf');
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
