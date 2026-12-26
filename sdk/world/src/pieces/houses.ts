import {
  Clay,
  KIT,
  PI,
  Shape,
  TAU,
  abs,
  atan2,
  ball,
  blade,
  block,
  circle,
  cos,
  crown,
  curve,
  dust,
  floor,
  hang,
  hoop,
  lathe,
  lch,
  lerp,
  line3,
  max,
  min,
  mix,
  number,
  oneOf,
  piece,
  plate,
  pole,
  pow,
  sheet,
  sin,
  slab,
  smooth,
  star,
  tone,
  tube,
  vase,
  yes,
  type Lab,
  type Paint,
  type Piece,
  type V3,
} from './tools.ts';
import { outline } from './play.ts';
import { layers } from './land.ts';

const PALE = lch(0.95, 0.008, 88);
const LIME = lch(0.93, 0.022, 88);
const TILE = lch(0.6, 0.128, 40);
const NIGHT = lch(0.3, 0.045, 250);
const wood = (k = 0): Paint => ({ color: ([x, y, z]) => tone(KIT.wood, k + 0.02 * sin(x * 29 + z * 31) + 0.016 * sin(y * 15 + x * 7)) });
/** A wall takes the colour of the thing, and is dirty near the ground, where the rain throws the earth at it. */
const wall = (k = 0): Paint => ({ color: tone(PALE, k), tint: 1, shade: ([x, y, z]) => lerp(0.8, 1, smooth(-0.05, 0.75, y + 0.12 * sin(x * 2.3 + z * 1.9))) });

/**
 * A door with its frame, its step and a handle. `z` is where the wall ends.
 */
function door(c: Clay, x: number, z: number, { wide = 1.05, high = 2.05, turn = 0, color = KIT.sea as Lab, arch = true } = {}) {
  const put = (s: Shape, p: Paint) => c.add(s.at(x, 0, z).turn(turn), p);
  const top = (w: number, h: number, n: number): [number, number][] =>
    arch
      ? [[-w, 0], [w, 0], ...Array.from({ length: n + 1 }, (_, k): [number, number] => { const a = (k / n) * PI; return [cos(a) * w, h - w * 0.62 + sin(a) * w * 0.62]; })]
      : [[-w, 0], [w, 0], [w, h], [-w, h]];
  const leaf = (w: number, h: number, t: number) => plate(top(w, h, c.n(12, 6)), t, 0.02, [0, h * 0.45]).tip(-90).size(1, 1, -1);
  put(leaf(wide / 2 + 0.13, high + 0.13, 0.16), { color: LIME });
  put(leaf(wide / 2, high, 0.14).at(0, 0, 0.035), { color: ([, y]) => tone(color, -0.05 + 0.05 * smooth(0, high, y)) });
  if (c.detail) {
    for (const s of [-1, 1]) for (const [y, h] of [[0.52, 0.66], [1.27, 0.6]]) put(slab(wide * 0.34, h, 0.05, 0.02).at(s * wide * 0.23, y, 0.105), { color: tone(color, 0.045) });
    put(ball(0.045, 2).at(wide * 0.38, 1.0, 0.15), { color: KIT.sun, shine: 0.7 });
  }
  put(block(wide + 0.55, 0.14, 0.55, 0.05, [2, 1, 1], 1).at(0, 0, 0.24), { color: KIT.stone });
}

/** Something flat that looks ahead. */
const quad = (w: number, h: number) => sheet((u, v) => [(u - 0.5) * w, (0.5 - v) * -h, 0], 1, 1);
/** A window with its shutters. It is dark in the day, and warm when the night comes. */
function sash(c: Clay, x: number, y: number, z: number, { wide = 0.8, high = 0.95, turn = 0, color = KIT.sea as Lab, open = true, sill = true } = {}) {
  const put = (s: Shape, p: Paint) => c.add(s.at(x, y, z).turn(turn), p);
  const night: Paint = { color: NIGHT, dusk: 0.9, shine: 0.35 };
  if (!c.detail) {
    // From far away it is three flat colours on the wall.
    put(quad(wide + 0.2, high + 0.2).at(0, 0, 0.06), { color: LIME, open: 0.9 });
    put(quad(wide, high).at(0, 0, 0.09), { ...night, open: 0.9 });
    if (open) for (const s of [-1, 1]) put(quad(wide * 0.52, high + 0.06).at(s * wide * 0.77, 0, 0.12), { color, open: 0.95 });
    return;
  }
  put(slab(wide + 0.2, high + 0.2, 0.14, 0.045), { color: LIME });
  put(slab(wide, high, 0.13, 0.02).at(0, 0, 0.02), night);
  put(slab(0.05, high, 0.04, 0.012).at(0, 0, 0.095), { color: LIME });
  put(slab(wide, 0.05, 0.04, 0.012).at(0, high * 0.12, 0.095), { color: LIME });
  if (sill) put(slab(wide + 0.36, 0.09, 0.26, 0.035).at(0, -high / 2 - 0.1, 0.08), { color: LIME });
  if (open)
    for (const s of [-1, 1]) {
      const l = slab(wide * 0.52, high + 0.06, 0.055, 0.02).at((s * wide) / 2 + s * wide * 0.27, 0, 0.1);
      put(l, { color });
      for (let k = 0; k < 4; k++) put(quad(wide * 0.38, 0.08).tip(-24).at(s * (wide / 2 + wide * 0.27), (k - 1.5) * high * 0.22, 0.142), { color: tone(color, 0.06), open: 1 });
    }
}

/** A roof of clay tiles on two sides, in waves, thick at its edge and a little sunk in the middle, as old roofs are. */
function tiles(c: Clay, wide: number, deep: number, base: number, high: number, over = 0.4, color: Lab = TILE) {
  const [w, d] = [wide / 2 + over, deep / 2 + over];
  const [n, m] = [c.n(Math.round((wide + over * 2) / 0.2), Math.round((wide + over * 2) / 0.6)), c.n(5, 3)];
  const waves = (wide + over * 2) / 0.62;
  const at = (u: number, v: number, side: number, lift: number): V3 => {
    const x = (u - 0.5) * 2 * w;
    const down = 0.12 * pow(1 - abs(u - 0.5) * 2, 1) * smooth(1, 0, v);
    const y = lerp(base + high, base - 0.12, v) - down + (c.detail ? 0.05 * sin(u * waves * TAU) : 0) + (c.detail ? 0.028 * ((v * m) % 1) : 0) + 0.06 * pow(v, 6);
    return [x, y + lift, side * lerp(0, d, v)];
  };
  for (const side of [-1, 1])
    c.add(sheet((u, v) => at(side > 0 ? u : 1 - u, v, side, 0.1), n, m, 0.13), { color: ([x, y, z]) => tone(color, 0.035 * sin(floor(x * 3.2 + 0.2) * 12.9 + floor(z * 2.4) * 7.7) + 0.045 * smooth(base, base + high, y), 1, 7 * sin(floor(x * 3.2) * 4.1)) });
  // The ridge.
  c.add(tube(Array.from({ length: c.n(9, 4) }, (_, k): V3 => { const u = k / (c.n(9, 4) - 1); return [at(u, 0, 1, 0)[0] * 1.01, at(u, 0, 1, 0.16)[1] - 0.03, 0]; }), 0.13, c.n(8, 5)), { color: tone(color, 0.03) });
}
/** The wall under the end of a roof. */
function gable(c: Clay, x: number, deep: number, base: number, high: number, paint: Paint) {
  const p: number[] = [];
  const h = deep / 2;
  for (const dx of [-0.09, 0.09]) p.push(x + dx, base - 0.05, -h, x + dx, base - 0.05, h, x + dx, base + high - 0.02, 0);
  c.add(new Shape(p, [0, 1, 2, 3, 5, 4]), paint);
}
/** Straw in layers that hang over each other, with ends that nobody cut straight. */
export function thatch(c: Clay, rows: readonly (readonly [r: number, y: number])[], sides: number, color: Lab = lch(0.78, 0.082, 82)) {
  const n = c.n(sides, Math.round(sides / 2.4));
  for (let k = 0; k + 1 < rows.length; k++) {
    const [[r0, y0], [r1, y1]] = [rows[k], rows[k + 1]];
    const long = r1 * 0.985;
    const s = lathe([[long * 0.93, y1 - 0.13], [r1 * 1.0, y1 - 0.1], [r1 * 1.01, y1 + 0.03], [lerp(r1, r0, 0.5), lerp(y1, y0, 0.52) + 0.07], [r0 * 0.8, y0 + 0.05]], n).each((x, y, z) => {
      const a = atan2(x, z);
      const e = smooth(y1 + 0.12, y1 - 0.08, y);
      return [x * (1 + 0.03 * sin(a * 7 + k) + 0.02 * sin(a * 23 + k * 2) * e), y - 0.09 * e * abs(sin(a * 13 + k * 1.7)) - 0.06 * e * abs(sin(a * 31 + k)), z * (1 + 0.03 * sin(a * 7 + k) + 0.02 * sin(a * 23 + k * 2) * e)];
    });
    c.add(s, { color: ([x, y, z]) => { const a = atan2(x, z); return tone(color, 0.05 * sin(a * 41 + k * 2) + 0.035 * sin(a * 17 + k) - 0.13 * smooth(y1 + 0.2, y1 - 0.12, y) + k * -0.012); } });
  }
  // Ends of straw that hang from each layer, and loose ones that lie on it.
  for (let k = 0; k + 1 < rows.length; k++) {
    const [r1, y1] = rows[k + 1];
    const [r0, y0] = rows[k];
    const many = c.n(Math.round(r1 * 15), Math.round(r1 * 5));
    straws(c, Array.from({ length: many }, (_, q) => [((q + c.luck() * 0.6) / many) * TAU, r1 * 1.015, y1 + 0.05, 0.36, 0.1] as const), color);
    if (c.detail) straws(c, Array.from({ length: Math.round(many * 0.8) }, () => { const u = c.between(0.25, 0.8); return [c.luck() * TAU, lerp(r0, r1, u) * 1.02, lerp(y0, y1, u) + 0.2, 0.42, r1 - r0] as const; }), tone(color, 0.03));
  }
  const [r, y] = rows[0];
  c.add(vase([[r * 1.0, y - 0.04], [r * 0.95, y + 0.1], [r * 0.45, y + 0.28], [0, y + 0.34]], c.n(14, 8), c.n(8, 4)), { color: tone(color, -0.06) });
  for (const h of [0.03, 0.2]) c.add(hoop(r * (h < 0.1 ? 1.04 : 0.72), 0.03, c.n(14, 8), c.n(5, 3)).at(0, y + h, 0), { color: tone(KIT.wood, 0.02) });
}
/** Cards of straw that hang down and out: round where, how far out, how high, how long, and how much they lie down. */
function straws(c: Clay, all: readonly (readonly [a: number, r: number, y: number, long: number, out: number])[], color: Lab) {
  const [p, n, i, cut]: [number[], number[], number[], number[]] = [[], [], [], []];
  for (const [a, r, y, long, out] of all) {
    const [sx, cx] = [sin(a), cos(a)];
    const w = 0.27;
    const lie = min(0.75, out);
    const at0 = p.length / 3;
    for (const [u, v] of [[-1, 1], [1, 1], [1, 0], [-1, 0]]) {
      // The bunch of grass is upside down here: its feet are above.
      const d = (1 - v) * long;
      const e = v ? 0 : 1;
      p.push((r + e * lie * long * 0.9) * sx + cx * w * u, y - (e ? d * (1 - lie * 0.45) : 0), (r + e * lie * long * 0.9) * cx - sx * w * u);
      n.push(sx * 0.75, 0.66, cx * 0.75);
      cut.push(u * 0.5 + 0.5, e, 7, 1);
    }
    i.push(at0, at0 + 2, at0 + 1, at0, at0 + 3, at0 + 2);
  }
  c.add(new Shape(p, i, n, cut), { color: () => tone(color, c.between(-0.09, -0.01), 0.85), open: 0.92, sway: 0.06 }, 'leaf');
}
/** A pot with something green in it. */
function pot(c: Clay, x: number, z: number, k = 1, color: Lab = KIT.clay) {
  c.add(vase([[0, 0], [0.15 * k, 0], [0.2 * k, 0.2 * k], [0.24 * k, 0.36 * k], [0.25 * k, 0.4 * k], [0.2 * k, 0.38 * k], [0, 0.34 * k]], c.n(14, 7), c.n(14, 7)).at(x, 0, z), { color });
  crown(c, [x, 0.58 * k, z], [0.24 * k, 0.24 * k, 0.24 * k], [lch(0.45, 0.09, 142), lch(0.6, 0.12, 136), lch(0.72, 0.13, 124)], { cards: 9, size: 0.42 * k, body: 0.7, sway: 0.2, bare: -0.3 });
}
/** A lamp on a wall. */
function sconce(c: Clay, x: number, y: number, z: number, turn = 0) {
  const at = new Shape([x, y, z + 0.2], []).turn(turn).p;
  c.add(tube(curve<V3>([[0, 0.1, 0], [0, 0.18, 0.12], [0, 0.12, 0.2]], 5), 0.022, c.n(5, 3)).at(x, y, z).turn(turn), { color: KIT.ink });
  c.add(ball([0.085, 0.1, 0.085], c.n(3, 2)).at(x, y, z + 0.2).turn(turn), { color: lch(0.92, 0.09, 82), dusk: 1, glow: 0 });
  c.add(vase([[0.12, 0.06], [0.09, 0.11], [0, 0.14]], c.n(12, 6), 5).at(x, y, z + 0.2).turn(turn), { color: KIT.ink });
  c.lamps.push({ at: [at[0], at[1], at[2]], color: '#FFC36B', reach: 6 });
}

const tints = oneOf(['Portas', 'Doors'], { sea: ['Azul', 'Blue'], leaf: ['Verde', 'Green'], coral: ['Coral', 'Coral'], wood: ['Madeira', 'Wood'] }, 'sea');
const paintOf = (id: unknown): Lab => ({ sea: KIT.sea, leaf: lch(0.52, 0.095, 150), coral: KIT.coral, wood: KIT.wood })[id as string] ?? KIT.sea;

export const HOUSES: Piece[] = [
  piece('houses', 'house.small', ['Casa pequena', 'Small house'], 'casa pequena bairro telha house home small tiles', [5.8, 4.6, 5.1], { color: '#F2C98A', options: { doors: tints } }, (c, w) => {
    const [W, D, H] = [4.8, 4.0, 2.75];
    const ink = paintOf(w.doors);
    c.add(block(W, H, D, 0.16, [c.n(6, 2), c.n(6, 3), c.n(4, 2)], 1).rough(0.035, 1.4, 3), wall());
    c.add(block(W + 0.14, 0.42, D + 0.14, 0.07, [3, 1, 2]), { color: dust(tone(KIT.stone, 0.02), 0.4) });
    for (const x of [-W / 2 + 0.09, W / 2 - 0.09]) gable(c, x, D - 0.1, H, 1.35, wall());
    tiles(c, W, D, H, 1.35);
    door(c, -1.05, D / 2, { color: ink });
    sash(c, 1.05, 1.5, D / 2, { color: ink });
    sash(c, 0, 1.55, W / 2, { color: ink, turn: 90, wide: 0.75 });
    sash(c, 0.6, 1.55, W / 2, { color: ink, turn: -90, wide: 0.75 });
    sash(c, 0, 1.5, D / 2, { color: ink, turn: 180 });
    sconce(c, -0.22, 1.95, D / 2 + 0.02);
    pot(c, 0.1, D / 2 + 0.42, 0.95);
    pot(c, 2.0, D / 2 + 0.36, 0.8, KIT.sea);
    // A chimney that is not straight.
    c.add(slab(0.5, 1.1, 0.5, 0.07).lean(2).at(1.4, H + 1.35, -0.75), wall(-0.02));
    c.add(slab(0.64, 0.14, 0.64, 0.05).lean(2).at(1.38, H + 1.92, -0.75), { color: TILE });
    c.box([W, H, D], [0, H / 2, 0], { round: 0.1 });
    c.hull(new Shape([-1, 1].flatMap((s) => [s * (W / 2 + 0.4), H - 0.1, D / 2 + 0.4, s * (W / 2 + 0.4), H - 0.1, -D / 2 - 0.4, s * (W / 2 + 0.4), H + 1.45, 0]), []));
    c.spots.door = { at: [-1.05, 0, D / 2 + 0.9], turn: 0 };
    c.spots.smoke = { at: [1.38, H + 2.1, -0.75] };
  }),
  piece('houses', 'house.tall', ['Casa alta', 'Tall house'], 'casa alta sobrado varanda baixa cidade house tall balcony town', [4.7, 7.25, 5.6], { color: '#E98F7A', options: { doors: tints } }, (c, w) => {
    // As the old ones of the town below: thick walls, tall windows, and a balcony of iron.
    const [W, D, H] = [4.2, 4.2, 5.6];
    const ink = paintOf(w.doors);
    c.add(block(W, H, D, 0.14, [c.n(5, 2), c.n(9, 4), c.n(4, 2)], 1).rough(0.035, 1.6, 7), wall());
    c.add(block(W + 0.14, 0.5, D + 0.14, 0.07, [3, 1, 2]), { color: dust(LIME, 0.5) });
    for (const [y, o, h] of [[2.95, 0.16, 0.16], [H - 0.08, 0.3, 0.22]]) c.add(slab(W + o, h, D + o, 0.06, [2, 1, 2]).at(0, y, 0), { color: LIME });
    // Corners of cut stone.
    if (c.detail) for (const x of [-1, 1]) for (const z of [-1, 1]) for (let k = 0; k < 6; k++) c.add(slab(k % 2 ? 0.34 : 0.48, 0.42, k % 2 ? 0.48 : 0.34, 0.05).at(x * (W / 2 - (k % 2 ? 0.13 : 0.2)), 0.78 + k * 0.88, z * (D / 2 - (k % 2 ? 0.2 : 0.13))), { color: tone(LIME, -0.02) });
    const roof = (k: number) => lathe([[2.42, -0.1 - k], [2.5, -0.02 - k], [2.42, 0.05 - k], [1.2, 0.72 - k], [0.02, 1.28 - k]], 4, [45, 405]).size(1.33, 1, 1.33);
    c.add(roof(0).turn(0).at(0, H + 0.1, 0), { color: ([x, y, z]) => tone(TILE, 0.03 * sin(floor(y * 7) * 5.3) + 0.02 * sin((x + z) * 9)) });
    c.add(ball([0.13, 0.2, 0.13], c.n(3, 1)).at(0, H + 1.45, 0), { color: LIME });
    door(c, -0.95, D / 2, { color: ink, high: 2.25 });
    sash(c, 0.95, 1.55, D / 2, { color: ink, high: 1.1 });
    for (const x of [-0.95, 0.95]) sash(c, x, 4.05, D / 2, { color: ink, high: 1.55, wide: 0.82, sill: false });
    for (const t of [90, -90]) for (const [x, y] of [[-0.85, 1.55], [0.85, 1.55], [-0.85, 4.15], [0.85, 4.15]]) sash(c, x, y, W / 2, { color: ink, turn: t, wide: 0.7, high: 1.15, open: c.detail === 1 });
    // The balcony.
    c.add(slab(3.7, 0.16, 0.95, 0.06, [2, 1, 1]).at(0, 3.02, D / 2 + 0.44), { color: LIME });
    for (const x of [-1.5, 0, 1.5]) c.add(tube(curve<V3>([[x, 2.5, D / 2 + 0.02], [x, 2.62, D / 2 + 0.3], [x, 2.92, D / 2 + 0.7]], 5), 0.06, c.n(6, 4)), { color: LIME });
    const rail: V3[] = [[-1.78, 3.95, D / 2 + 0.02], [-1.78, 3.95, D / 2 + 0.84], [1.78, 3.95, D / 2 + 0.84], [1.78, 3.95, D / 2 + 0.02]];
    const iron = { color: KIT.ink };
    for (let k = 0; k < 3; k++) c.add(tube([rail[k], rail[k + 1]], 0.035, c.n(6, 4)), iron);
    for (let k = 0; k <= c.n(15, 6); k++) { const x = lerp(-1.78, 1.78, k / c.n(15, 6)); c.add(tube([[x, 3.1, D / 2 + 0.84], [x, 3.95, D / 2 + 0.84]], 0.016, 4), iron); }
    if (c.detail) for (const s of [-1, 1]) for (let k = 1; k < 4; k++) c.add(tube([[s * 1.78, 3.1, D / 2 + 0.84 * (k / 4)], [s * 1.78, 3.95, D / 2 + 0.84 * (k / 4)]], 0.016, 4), iron);
    crown(c, [-1.2, 3.62, D / 2 + 0.78], [0.4, 0.3, 0.24], [lch(0.45, 0.09, 142), lch(0.6, 0.12, 136), lch(0.72, 0.13, 124)], { cards: 9, size: 0.42, sway: 0.25, bare: -0.6 });
    crown(c, [-1.15, 3.72, D / 2 + 0.88], [0.38, 0.26, 0.2], [lch(0.62, 0.15, 8), lch(0.72, 0.15, 5), lch(0.82, 0.11, 0)], { cards: 7, size: 0.36, of: 'petal', body: 0, sway: 0.25, bare: -0.4 });
    sconce(c, -0.1, 2.2, D / 2 + 0.02);
    c.box([W, H, D], [0, H / 2, 0], { round: 0.1 });
    c.box([3.7, 0.16, 0.95], [0, 3.02, D / 2 + 0.44], { round: 0.05 });
    c.box([3.6, 0.9, 0.08], [0, 3.5, D / 2 + 0.84]);
    for (const s of [-1, 1]) c.box([0.08, 0.9, 0.9], [s * 1.78, 3.5, D / 2 + 0.42]);
    c.solid.push({ kind: 'cone', r: 3, high: 1.35, at: [0, H, 0] });
    c.spots.door = { at: [-0.95, 0, D / 2 + 0.9], turn: 0 };
  }),
  piece('houses', 'house.round', ['Cubata', 'Round house'], 'cubata cabana redonda palha aldeia house hut round straw village', [5.4, 4.8, 5.4], { color: '#D9A071' }, (c) => {
    const [R, H] = [1.95, 2.05];
    const n = c.n(30, 14);
    c.add(
      lathe([[R * 1.08, -0.1], [R * 1.07, 0.12], [R * 1.01, 0.32], [R, 1.0], [R * 0.985, 1.6], [R * 0.97, H + 0.25]], n).rough(0.05, 0.8, 5),
      { ...wall(), color: ([x, y, z]) => { const a = atan2(x, z); const band = abs(y - 0.72) < 0.23 ? 1 : 0; const t = abs(((a * 11) / PI + 40) % 2 - 1) * 0.36 + 0.5; return band && y < 0.55 + (t - 0.5) ? LIME : PALE; } },
    );
    // A belt of painted triangles, by hand.
    const m = 26;
    for (let k = 0; k < (c.detail ? m : 0); k++) {
      const a = ((k + 0.5) / m) * TAU;
      if (abs(a - PI * 2) < 0.42 || a < 0.42) continue;
      const r = R * 1.012;
      const p = [[-0.2, 0.62], [0.2, 0.62], [0, 0.98]].flatMap(([x, y]) => [sin(a + x / R) * r, y, cos(a + x / R) * r]);
      c.add(new Shape(p, [0, 1, 2]), { color: k % 2 ? LIME : tone(KIT.clay, -0.12), open: 0.95 });
    }
    thatch(c, [[0.42, 4.15], [1.35, 3.35], [2.05, 2.7], [2.72, 2.12]], 44);
    door(c, 0, R * 1.0, { wide: 1.0, high: 1.9, color: tone(KIT.wood, -0.02) });
    for (const t of [90, -90]) sash(c, 0, 1.35, R - 0.03, { turn: t, wide: 0.5, high: 0.55, open: false, sill: false });
    sconce(c, 0.8, 1.6, R * 0.9, 0);
    for (let k = 0; k < c.n(12, 6); k++) { const a = ((k + 0.5) / c.n(12, 6)) * TAU; if (a > 0.4 && a < TAU - 0.4) c.add(tube([[sin(a) * R * 1.02, 1.55, cos(a) * R * 1.02], [sin(a) * 2.5, 2.12, cos(a) * 2.5]], 0.045, c.n(5, 3)), wood(0.02)); }
    c.post(R * 1.05, H + 0.2);
    c.solid.push({ kind: 'cone', r: 2.75, high: 2.4, at: [0, 2.05, 0] });
    c.spots.door = { at: [0, 0, R + 0.9], turn: 0 };
    c.spots.smoke = { at: [0, 4.6, 0] };
  }),
  piece('houses', 'kiosk', ['Quiosque', 'Kiosk'], 'quiosque roulote venda comida bebida loja kiosk shop food drink', [3.7, 3.6, 3.25], { color: 'mint' }, (c) => {
    const n = c.n(32, 16);
    const shape = (r: number) => outline(r, r * 0.8, r * 0.6, n);
    const ring = (r: number, y: number): V3[] => shape(r).map(([x, z]) => [x, y, z]);
    const skin = (rows: V3[][], paint: Paint) => {
      const p = rows.flat(2);
      const i: number[] = [];
      const m = rows[0].length;
      for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < m; k++) { const [a, b] = [j * m + k, j * m + ((k + 1) % m)]; i.push(a, b, a + m, b, b + m, a + m); }
      c.add(new Shape(p, i), paint);
    };
    skin([ring(1.3, 0), ring(1.36, 0.06), ring(1.36, 0.95), ring(1.32, 1.0)], { color: PALE, tint: 1, shade: ([x, y, z]) => (abs(sin(atan2(x, z * 1.2) * 14)) < 0.12 ? 0.86 : 1) * lerp(0.86, 1, smooth(0, 0.5, y)) });
    skin([ring(1.2, 1.0), ring(1.52, 1.0), ring(1.56, 1.05), ring(1.52, 1.11), ring(1.1, 1.12), ring(0.2, 1.12)], { color: tone(KIT.wood, 0.1), shine: 0.12 });
    skin([ring(0.7, 1.13), ring(0.72, 2.5)], { color: tone(PALE, -0.22), tint: 1 });
    for (const [x, z] of [[-1.16, 0.93], [1.16, 0.93], [-1.16, -0.93], [1.16, -0.93]]) c.add(tube([[x, 1.05, z], [x, 2.55, z]], 0.06, c.n(8, 5)), { color: KIT.bone });
    // The roof: a cloth in stripes with a scalloped edge, and a mango on top so that nobody misses it.
    const m = c.n(48, 24);
    for (let k = 0; k < 16; k++) {
      const gore = lathe([[0.12, 3.05], [0.7, 2.94], [1.3, 2.72], [1.82, 2.46], [1.86, 2.4], [1.84, 2.2]], m / 16, [k * 22.5, k * 22.5 + 22.5]).flip().each((x, y, z) => {
        const a = (((atan2(x, z) * 180) / PI + 360) % 22.5) / 22.5;
        return [x, y < 2.3 ? y - 0.1 * sin(a * PI) : y, z * 0.88];
      });
      c.add(gore, { color: k % 2 ? KIT.bone : PALE, tint: k % 2 ? 0 : 1, sway: ([, y]) => (y < 2.3 ? 0.16 : 0), open: ([, y]) => (y < 2.35 ? 0.9 : 1) }, 'leaf');
    }
    c.add(ball([0.2, 0.235, 0.18], c.n(5, 2)).at(0, 3.28, 0), { color: ([x, y]) => mix(lch(0.8, 0.15, 82), lch(0.62, 0.17, 32), smooth(-0.02, 0.16, x + (y - 3.28) * 0.4)), shine: 0.2 });
    c.add(blade(0.3, 0.1, 70, { rise: 40, steps: 3 }).turn(50).at(0, 3.5, 0), { color: KIT.leaf }, 'leaf');
    // What is sold: fruit in boxes, bottles, and a lamp.
    const fruit: Lab[] = [lch(0.78, 0.15, 75), lch(0.62, 0.17, 30), lch(0.62, 0.12, 130)];
    for (let b = 0; b < 3; b++) {
      const x = -0.72 + b * 0.62;
      c.add(slab(0.54, 0.13, 0.36, 0.025).tip(16).at(x, 1.2, 1.0), wood(0.09));
      for (let k = 0; k < c.n(8, 4); k++) c.add(ball(0.075, c.n(2, 1)).at(x - 0.18 + (k % 4) * 0.12, 1.3 - floor(k / 4) * 0.05, 0.93 + floor(k / 4) * 0.13), { color: tone(fruit[b], 0.03 * sin(k * 3)) });
    }
    for (let k = 0; k < c.n(4, 2); k++) c.add(vase([[0.05, 0], [0.055, 0.02], [0.055, 0.17], [0.022, 0.24], [0.022, 0.3], [0, 0.305]], c.n(8, 5), 8).at(0.98 + (k % 2) * 0.13, 1.12, 0.62 + floor(k / 2) * 0.14), { color: [KIT.leaf, KIT.coral, KIT.sun, KIT.sea][k], shine: 0.5 });
    c.add(ball(0.09, c.n(3, 1)).at(0, 2.42, 0.85), { color: lch(0.93, 0.09, 84), dusk: 1 });
    c.lamps.push({ at: [0, 2.35, 0.9], color: '#FFC36B', reach: 6.5 });
    c.box([2.9, 1.1, 2.3], [0, 0.55, 0], { round: 0.3 });
    c.box([1.4, 1.5, 1.1], [0, 1.8, 0], { round: 0.2 });
    c.solid.push({ kind: 'cone', r: 1.85, high: 0.75, at: [0, 2.4, 0] });
    c.spots.shop = { at: [0, 0, 2.0], turn: 180 };
  }),
  piece('houses', 'stall', ['Banca de mercado', 'Market stall'], 'banca mercado praça zungueira fruta venda market stall sell fruit', [3, 2.5, 2.15], { color: 'coral' }, (c) => {
    for (const x of [-1.3, 1.3]) for (const [z, h] of [[-0.8, 2.1], [0.8, 2.45]]) c.add(tube([[x * 1.02, 0, z], [x, h, z]], 0.06, c.n(7, 4)), wood(0.02));
    // The cloth hangs a little between its poles.
    const strips = 7;
    for (let k = 0; k < strips; k++)
      c.add(
        sheet((u, v) => { const [a, b] = [(k + u) / strips, v]; const x = lerp(-1.5, 1.5, a); return [x, lerp(2.08, 2.5, b < 0.86 ? b / 0.86 : 1) - 0.13 * sin(a * PI) * sin(min(1, b) * PI) - (b > 0.86 ? (b - 0.86) * 1.9 + 0.05 * sin(u * PI) * smooth(0.9, 1, b) : 0), lerp(-1.02, 1.1, min(1, b / 0.86)) + (b > 0.86 ? 0.03 : 0)]; }, c.n(4, 2), c.n(8, 5), 0.02),
        { color: k % 2 ? KIT.bone : PALE, tint: k % 2 ? 0 : 1, sway: 0.13 },
        'leaf',
      );
    c.add(slab(2.75, 0.09, 1.25, 0.03, [3, 1, 1]).tip(8).at(0, 0.88, 0.1), wood(0.08));
    for (const x of [-1.15, 1.15]) for (const z of [-0.4, 0.55]) c.add(tube([[x, 0, z], [x, 0.85, z]], 0.05, c.n(6, 4)), wood(-0.03));
    const goods: [number, Lab, number][] = [[-0.98, lch(0.78, 0.15, 74), 0.075], [-0.33, lch(0.6, 0.17, 30), 0.065], [0.33, lch(0.62, 0.13, 132), 0.08], [0.98, lch(0.44, 0.11, 350), 0.055]];
    for (const [x, color, r] of goods) {
      c.add(vase([[0.16, 0], [0.27, 0.05], [0.31, 0.15], [0.28, 0.15], [0.2, 0.06], [0, 0.05]], c.n(14, 7), 8).at(x, 0.92, 0.1), { color: ([px, y, z]) => tone(KIT.sand, -0.08 + 0.05 * sin(atan2(px - x, z - 0.1) * 16) * sin(y * 130)) });
      for (let k = 0; k < c.n(9, 5); k++) { const [a, d] = [k * 2.4, 0.2 * pow((k % 7) / 7, 0.5)]; c.add(ball(r, c.n(2, 1)).at(x + sin(a) * d, 1.04 + (k > 6 ? 0.09 : 0) + 0.05 * (1 - d * 4), 0.1 + cos(a) * d), { color: tone(color, 0.035 * sin(k * 5)) }); }
    }
    c.add(ball([0.075, 0.09, 0.075], c.n(3, 1)).at(0, 2.05, 0.2), { color: lch(0.93, 0.09, 84), dusk: 1 });
    c.lamps.push({ at: [0, 2.0, 0.2], color: '#FFC36B', reach: 5.5 });
    c.box([2.75, 0.95, 1.25], [0, 0.48, 0.1], { round: 0.05 });
    c.box([3, 0.12, 2.1], [0, 2.32, 0], { round: 0.05, tilt: [-11, 0] });
    c.spots.shop = { at: [0, 0, 1.6], turn: 180 };
  }),
  piece('houses', 'tower', ['Torre', 'Tower'], 'torre forte castelo miradouro subir tower fort lookout', [4.2, 9.4, 4.75], { color: '#E9D9B8', options: { flag: yes(['Bandeira', 'Flag'], true) } }, (c, w) => {
    const n = c.n(30, 15);
    c.add(lathe([[2.1, -0.2], [2.08, 0.1], [1.9, 0.9], [1.72, 2.5], [1.62, 4.6], [1.6, 6.4], [1.75, 6.75], [2.05, 6.95], [2.1, 7.05], [2.1, 7.35]], n).rough(0.05, 1.2, 4), { ...wall(), color: ([x, y, z]) => { const a = atan2(x, z); const row = floor(y / 0.42); return tone(PALE, 0.028 * sin(floor(a * 5 + (row % 2) * 0.5) * 7.1 + row * 3.3) - (abs((y / 0.42) % 1) < 0.1 ? 0.03 : 0)); } });
    c.add(lathe([[2.1, 7.2], [1.8, 7.2], [0, 7.22]], n), { color: tone(KIT.stone, 0.02) });
    for (let k = 0; k < 10; k++) c.add(slab(0.78, 0.68, 0.36, 0.1, [1, 1, 1], 1).at(0, 7.6, 1.93).turn(k * 36), { color: PALE, tint: 1 });
    door(c, 0, 1.96, { wide: 1.1, high: 2.05, color: KIT.wood });
    for (const [t, y] of [[140, 2.6], [230, 3.7], [40, 4.4], [120, 5.3], [320, 5.7], [200, 1.6]]) sash(c, 0, y, y < 2 ? 1.72 : 1.6, { turn: t, wide: 0.42, high: 0.75, open: false });
    // A ladder of iron up its back.
    for (const x of [-0.26, 0.26]) c.add(tube([[x, 0.1, -2.18], [x, 1.2, -1.98], [x, 4.5, -1.8], [x, 7.9, -2.22]], 0.035, c.n(6, 4)), { color: KIT.ink });
    for (let k = 0; k < c.n(20, 10); k++) { const y = 0.45 + k * (7.2 / c.n(20, 10)); const z = y < 1.2 ? lerp(-2.18, -1.98, y / 1.2) : y < 4.5 ? lerp(-1.98, -1.8, (y - 1.2) / 3.3) : lerp(-1.8, -2.22, (y - 4.5) / 3.4); c.add(tube([[-0.26, y, z], [0.26, y, z]], 0.024, c.n(5, 3)), { color: KIT.ink }); }
    if (w.flag) {
      c.add(pole(2.2, 0.05, 0.035, c.n(7, 4)).at(0, 7.2, 0), wood(0.1));
      c.add(sheet((u, v) => [0.04 + u * 1.15, 9.32 - v * 0.7 - 0.05 * u, 0.07 * sin(u * 6.5) * u], c.n(9, 4), c.n(4, 2), 0.02), { color: KIT.coral, sway: ([x]) => 0.7 * smooth(0, 1.15, x) }, 'leaf');
    }
    c.solid.push({ kind: 'post', r: 1.85, high: 6.9, at: [0, 0, 0] });
    c.post(2.1, 0.5, [0, 6.75, 0]);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; if (k !== 5) c.box([1.2, 0.7, 0.3], [sin(a) * 1.93, 7.58, cos(a) * 1.93], { turn: k * 36 }); }
    c.box([0.6, 7.2, 0.12], [0, 3.7, -2.02], { tilt: [0, 0] });
    c.spots.climb = { at: [0, 0, -2.6] };
    c.spots.top = { at: [0, 7.25, -1.2] };
    c.spots.door = { at: [0, 0, 3], turn: 0 };
  }),
  piece('houses', 'lighthouse', ['Farol', 'Lighthouse'], 'farol mar costa luz ilha lighthouse sea coast light', [3.4, 12.4, 3.85], { color: 'coral' }, (c) => {
    const n = c.n(30, 15);
    const rows: [number, number][] = [[1.72, -0.2], [1.7, 0.1], [1.52, 1.6], [1.36, 3.4], [1.22, 5.2], [1.1, 7.0], [1.02, 8.6]];
    for (let k = 0; k + 1 < rows.length; k++) c.add(lathe(curve([rows[k], [(rows[k][0] + rows[k + 1][0]) / 2 - 0.01, (rows[k][1] + rows[k + 1][1]) / 2], rows[k + 1]], 3).map(([r, y]) => [r, y] as const), n), { color: k % 2 ? KIT.bone : PALE, tint: k % 2 ? 0 : 1, shade: ([, y]) => lerp(0.86, 1, smooth(0, 1, y)) });
    c.add(lathe([[1.0, 8.5], [1.2, 8.62], [1.55, 8.75], [1.6, 8.85], [1.55, 8.95], [0, 8.96]], n), { color: KIT.bone });
    for (let k = 0; k < c.n(16, 8); k++) { const a = (k / c.n(16, 8)) * TAU; c.add(tube([[sin(a) * 1.48, 8.9, cos(a) * 1.48], [sin(a) * 1.48, 9.72, cos(a) * 1.48]], 0.022, 4), { color: KIT.ink }); }
    for (const y of [9.35, 9.72]) c.add(hoop(1.48, 0.03, n, c.n(5, 3)).at(0, y, 0), { color: KIT.ink });
    c.add(lathe([[0.86, 8.95], [0.86, 9.4], [0.82, 9.45]], c.n(22, 11)), { color: PALE, tint: 1 });
    c.add(lathe([[0.8, 9.4], [0.8, 10.55]], c.n(22, 11)), { color: lch(0.92, 0.04, 90), glow: 0.05 }, 'glass');
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; c.add(tube([[sin(a) * 0.82, 9.4, cos(a) * 0.82], [sin(a) * 0.82, 10.6, cos(a) * 0.82]], 0.028, 4), { color: KIT.ink }); }
    c.add(ball([0.36, 0.44, 0.36], c.n(4, 2)).at(0, 9.98, 0), { color: lch(0.95, 0.09, 90), dusk: 1, glow: 0 });
    // Its light goes round.
    c.turning({ around: 'y', in: 7, at: [0, 9.98, 0] }, () => { for (const s of [1, -1]) c.add(ball([0.16, 0.42, 0.42], c.n(4, 2)).at(s * 0.44, 9.98, 0), { color: lch(0.98, 0.05, 95), glow: 0.95, open: 1 }); });
    c.add(vase([[0.98, 10.52], [1.05, 10.6], [0.9, 10.85], [0.45, 11.3], [0.1, 11.6], [0, 11.62]], c.n(24, 12), c.n(14, 7)), { color: PALE, tint: 1 });
    c.add(ball(0.14, c.n(3, 1)).at(0, 11.72, 0), { color: KIT.sun });
    c.add(tube([[0, 11.7, 0], [0, 12.4, 0]], 0.025, 5), { color: KIT.ink });
    door(c, 0, 1.6, { wide: 0.95, high: 1.95, color: KIT.sea });
    for (const [t, y, r] of [[60, 2.7, 1.42], [180, 3.9, 1.33], [300, 5.1, 1.22], [60, 6.4, 1.13], [180, 7.6, 1.06]]) sash(c, 0, y, r, { turn: t, wide: 0.36, high: 0.6, open: false, sill: false });
    c.lamps.push({ at: [0, 9.98, 0], color: '#FFE2A0', reach: 14 });
    c.solid.push({ kind: 'post', r: 1.5, high: 4, at: [0, 0, 0] }, { kind: 'post', r: 1.2, high: 4.9, at: [0, 4, 0] });
    c.post(1.6, 0.3, [0, 8.66, 0]);
    c.post(0.86, 2.6, [0, 8.9, 0]);
    c.spots.door = { at: [0, 0, 2.5], turn: 0 };
    c.spots.top = { at: [0, 8.97, 1.2] };
  }),
  piece('houses', 'wall.low', ['Muro baixo', 'Low wall'], 'muro baixo quintal sentar wall low yard', [3, 0.8, 0.5], { color: '#F3E3C3', does: { sits: {} } }, (c) => masonry(c, 3, 0.68, 0.38)),
  piece('houses', 'wall.long', ['Muro comprido', 'Long wall'], 'muro comprido alto quintal bairro wall long high yard', [6, 2.1, 0.5], { color: '#F3E3C3' }, (c) => {
    masonry(c, 6, 1.95, 0.36);
    // Diamonds, as somebody painted them one Sunday.
    for (const z of [-1, 1]) for (let k = 0; k < c.n(11, 6); k++) c.add(plate([[0, 0.17], [0.13, 0], [0, -0.17], [-0.13, 0]], 0.03, 0.01).tip(90).at(-2.6 + (k * 5.2) / (c.n(11, 6) - 1), 1.35, z * 0.185), { color: k % 2 ? KIT.sun : KIT.clay, open: 0.96 });
  }),
  piece('houses', 'wall.arch', ['Muro com arco', 'Wall with an arch'], 'muro arco porta passagem quintal wall arch gate passage', [4.9, 3.5, 1.4], { color: '#F3E3C3' }, (c) => {
    // The hole is in the outline, so the wall is one piece all round it.
    const [W, H, r] = [2.0, 2.55, 0.92];
    const [a, b] = [c.n(18, 9), 3];
    for (const z of [-1, 1]) {
      const face = sheet((u, v) => {
        const t = u * PI;
        const inner: [number, number] = [-cos(t) * r, 1.55 + sin(t) * r];
        // Up one side, along the top, and down the other.
        const e = 0.17;
        const k = clamp01((u - e) / (1 - 2 * e));
        const outer: [number, number] = [lerp(-W, W, k), u < e ? lerp(1.55, H, u / e) : u > 1 - e ? lerp(H, 1.55, (u - 1 + e) / e) : H + 0.45 * sin(k * PI)];
        return [lerp(inner[0], outer[0], v), lerp(inner[1], outer[1], v), z * 0.19];
      }, a, b);
      c.add(z > 0 ? face : face.flip(), wall());
      for (const s of [-1, 1]) c.add(slab(W - r + 0.001, 1.56, 0.38, 0.001, [2, 3, 1]).at((s * (W + r)) / 2, 0.78, 0), wall());
    }
    const arc = Array.from({ length: c.n(17, 9) }, (_, k): V3 => { const t = (k / (c.n(17, 9) - 1)) * PI; return [-cos(t) * (r + 0.03), 1.55 + sin(t) * (r + 0.03), 0]; });
    c.add(tube([[-r - 0.03, 0, 0], ...arc, [r + 0.03, 0, 0]], 0.13, c.n(8, 5), { flat: 1.9 }), { color: LIME });
    c.add(tube(Array.from({ length: c.n(13, 7) }, (_, k): V3 => { const u = k / (c.n(13, 7) - 1); return [lerp(-W - 0.05, W + 0.05, u), H + 0.02 + 0.45 * sin(u * PI), 0]; }), 0.2, c.n(8, 5), { flat: 0.55 }), { color: TILE });
    for (const s of [-1, 1]) c.add(slab(0.42, 2.7, 0.52, 0.08, [1, 3, 1]).at(s * W, 1.35, 0), wall(0.01));
    for (const s of [-1, 1]) c.add(ball([0.2, 0.22, 0.2], c.n(4, 2)).at(s * W, 2.86, 0), { color: LIME });
    for (const s of [-1, 1]) c.box([W - r + 0.1, 2.7, 0.42], [(s * (W + r)) / 2, 1.35, 0], { round: 0.05 });
    c.box([4, 0.7, 0.42], [0, 2.83, 0], { round: 0.05 });
    crown(c, [1.75, 2.75, 0.12], [0.75, 0.5, 0.36], [lch(0.45, 0.09, 142), lch(0.6, 0.12, 136), lch(0.72, 0.13, 124)], { cards: 13, size: 0.58, sway: 0.25, bare: -0.6 });
    crown(c, [1.7, 2.8, 0.2], [0.8, 0.55, 0.36], [lch(0.6, 0.17, 350), lch(0.68, 0.17, 352), lch(0.78, 0.13, 350)], { cards: 13, size: 0.52, of: 'petal', body: 0, sway: 0.28, bare: -0.6 });
  }),
  piece('houses', 'fence.wood', ['Cerca de madeira', 'Wooden fence'], 'cerca vedação madeira jardim fence wood garden', [3, 1.05, 0.1], { color: 'bone' }, (c) => {
    const p: Paint = { color: ([x, y, z]) => tone(PALE, 0.02 * sin(x * 37 + z * 11) - 0.02 + 0.015 * sin(y * 23)), tint: 1, shade: ([, y]) => lerp(0.85, 1, smooth(0, 0.4, y)) };
    for (let k = 0; k < 8; k++) {
      const x = -1.31 + k * 0.375;
      const h = c.between(0.93, 1.06);
      c.add(plate([[-0.115, 0], [0.115, 0], [0.115, h - 0.12], [0.05, h], [-0.05, h], [-0.115, h - 0.12]], 0.06, 0.02, [0, h / 2]).tip(-90).size(1, 1, -1).lean(c.between(-1.6, 1.6)).at(x, 0, 0.05), p);
    }
    for (const y of [0.34, 0.74]) c.add(slab(3, 0.1, 0.06, 0.02, [3, 1, 1]).lean(c.between(-0.6, 0.6)).at(0, y, -0.01), p);
    c.box([3, 1.05, 0.16], [0, 0.52, 0.02], { round: 0.03 });
  }),
  piece('houses', 'gate.wood', ['Portão', 'Wooden gate'], 'portão entrada quintal madeira gate wood entrance yard', [3.1, 2.65, 0.35], { color: 'bone' }, (c) => {
    for (const s of [-1, 1]) {
      c.add(tube([[s * 1.22, 0, 0], [s * 1.2, 2.45, 0]], 0.13, c.n(9, 5)), wood(-0.02));
      c.add(ball([0.18, 0.16, 0.18], c.n(3, 1)).at(s * 1.2, 2.5, 0), wood(0.03));
      const half = (x: number) => s * (1.06 - x);
      for (let k = 0; k < 4; k++) c.add(slab(0.23, 1.35 + 0.14 * k, 0.07, 0.025).at(half(0.12 + k * 0.255), 0.14 + (1.35 + 0.14 * k) / 2, 0), { color: tone(PALE, c.between(-0.03, 0.01)), tint: 1 });
      for (const y of [0.42, 1.18]) c.add(slab(1.02, 0.12, 0.05, 0.02).at(s * 0.55, y, 0.055), { color: tone(PALE, -0.05), tint: 1 });
      c.add(slab(1.12, 0.11, 0.05, 0.02).lean(s * -36).at(s * 0.55, 0.8, 0.06), { color: tone(PALE, -0.05), tint: 1 });
      c.box([0.28, 2.5, 0.28], [s * 1.2, 1.25, 0], { round: 0.1 });
    }
    c.add(tube(hang([-1.45, 2.42, 0], [1.45, 2.42, 0], -0.12, c.n(8, 4)), 0.11, c.n(8, 5)), wood(0.02));
    c.box([2.2, 1.6, 0.12], [0, 0.85, 0], { round: 0.03 });
    c.box([2.9, 0.25, 0.25], [0, 2.52, 0], { round: 0.08 });
  }),
  piece('houses', 'tent', ['Tenda', 'Tent'], 'tenda campismo acampar tent camping', [3.05, 2.1, 5.25], { color: 'sun' }, (c) => {
    const [n, m] = [c.n(16, 8), c.n(8, 4)];
    const at = (u: number, v: number, o: number): V3 => {
      const x = (u - 0.5) * 2;
      const s = 1 - 0.06 * sin(v * PI);
      const y = 1.95 * (1 - pow(abs(x), 1.35)) * s;
      return [x * 1.5 * (0.96 + 0.04 * cos(v * TAU)) + o * x, max(0, y) + o * (1 - abs(x)), lerp(1.6, -1.6, v)];
    };
    for (let k = 0; k < 4; k++) c.add(sheet((u, v) => at(u, (k + v) / 4, 0.02), n, m / 4 < 1 ? 1 : Math.round(m / 4), 0.03), { color: k % 2 ? KIT.bone : PALE, tint: k % 2 ? 0 : 1, sway: 0.08 }, 'leaf');
    c.add(sheet((u, v) => { const p = at(u, 1, 0); return [lerp(p[0], 0, v * 0.999), lerp(p[1], 0, v * 0.999), p[2] + 0.02]; }, n, 2), { color: tone(PALE, -0.1), tint: 1 }, 'leaf');
    // Its doors are tied open.
    for (const s of [-1, 1]) c.add(sheet((u, v) => { const x = s * lerp(0.42 + 0.35 * v, 1.42, u); const top = 1.92 * (1 - pow(abs(x) / 1.5, 1.35)); return [x, lerp(max(0.02, top), 0.02, v), 1.6 + 0.07 * sin(u * 9 + v * 3) * (0.3 + v)]; }, c.n(6, 3), c.n(6, 3), 0.02), { color: tone(PALE, -0.04), tint: 1, sway: 0.1 }, 'leaf');
    c.add(tube([[0, 0, 1.62], [0, 2.05, 1.62]], 0.045, c.n(7, 4)), wood(0.05));
    c.add(tube([[0, 0, -1.62], [0, 2.05, -1.62]], 0.045, c.n(7, 4)), wood(0.05));
    for (const s of [-1, 1]) { c.add(tube([[0, 2.0, s * 1.64], [0, 0.03, s * 2.6]], 0.012, 4), { color: KIT.bone }); c.add(tube([[0, 0.12, s * 2.6], [0, -0.05, s * 2.56]], 0.03, 5), wood()); }
    c.hull(new Shape([-1.5, 0, 1.6, 1.5, 0, 1.6, -1.5, 0, -1.6, 1.5, 0, -1.6, 0, 1.95, 1.6, 0, 1.95, -1.6, 0.8, 1.25, 1.6, -0.8, 1.25, 1.6, 0.8, 1.25, -1.6, -0.8, 1.25, -1.6], []));
  }),
  piece('houses', 'roof.straw', ['Alpendre de palha', 'Straw shelter'], 'alpendre palha jango sombra teto shelter straw roof shade jango', [5.6, 4.1, 5.6], {}, (c) => {
    // A jango: the roof that everybody sits under to talk.
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU + 0.3;
      c.add(tube(line3([[sin(a) * 1.98, -0.1, cos(a) * 1.98], [sin(a) * 1.94, 1.2, cos(a) * 1.96], [sin(a) * 1.95, 2.25, cos(a) * 1.95]], 4), (u) => 0.095 - 0.02 * u, c.n(8, 5)), wood(0.0));
      c.post(0.1, 2.3, [sin(a) * 1.96, 0, cos(a) * 1.96]);
      if (c.detail) c.add(tube([[sin(a) * 1.95, 2.2, cos(a) * 1.95], [0, 3.5, 0]], 0.05, 5), wood(0.03));
    }
    c.add(hoop(1.95, 0.06, c.n(28, 14), c.n(6, 4)).at(0, 2.22, 0), wood(0.03));
    thatch(c, [[0.4, 3.55], [1.25, 2.98], [2.05, 2.5], [2.8, 2.02]], 46);
    c.add(lathe([[2.62, 1.98], [1.4, 2.85], [0.1, 3.5]], c.n(30, 14)).flip(), { color: tone(lch(0.6, 0.08, 78), -0.06) });
    c.solid.push({ kind: 'cone', r: 2.8, high: 1.75, at: [0, 2.05, 0] });
  }),
];

const clamp01 = (v: number) => min(1, max(0, v));
/** A wall made by hand: plaster over stones, a coping that is not level. */
function masonry(c: Clay, long: number, high: number, deep: number) {
  c.add(block(long, high, deep, 0.09, [c.n(Math.round(long * 2.2), Math.round(long)), c.n(4, 2), 1], 1).rough(0.055, 0.9, Math.round(long * 7)), wall());
  // Where the plaster fell off, one sees what it is made of.
  if (c.detail)
    for (let k = 0; k < Math.round(long * 1.1); k++) {
      const [x, y, s] = [c.between(-long / 2 + 0.25, long / 2 - 0.25), c.between(0.12, high * 0.62), k % 2 ? 1 : -1];
      c.add(slab(c.between(0.17, 0.3), c.between(0.1, 0.16), 0.05, 0.02).at(x, y, s * (deep / 2 + 0.004)), layers(tone(KIT.clay, 0.04), 0, 1));
    }
  const n = c.n(Math.round(long * 1.7), Math.round(long * 0.8));
  for (let k = 0; k < n; k++) c.add(slab((long / n) * 0.985, 0.12, deep + 0.14, 0.04).lean(c.between(-1, 1)).at(-long / 2 + ((k + 0.5) * long) / n, high + 0.045 + c.between(-0.008, 0.008), 0), { color: tone(KIT.stone, c.between(-0.03, 0.04)) });
  c.box([long, high + 0.1, deep], [0, (high + 0.1) / 2, 0], { round: 0.05 });
  if (high < 1) c.spots.seat = { at: [0, high + 0.1, 0], turn: 0 };
}
void [circle, star, number, min];
