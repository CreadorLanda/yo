import { clay, type Piece } from '@zwosocial/world';

/**
 * The houses of the bairro: plaster with a band of darker paint below, blocks where it fell off, bars on the windows, tin on top.
 * The walls take the colour of each house, so one shape is many houses, all drawn at once.
 */
const { KIT, PI, ball, hoop, lch, luck, mix, piece, sheet, sin, slab, smooth, tone, tube, vase } = clay;
type V3 = [number, number, number];
type Maker = Parameters<Parameters<typeof piece>[6]>[0];

const PLASTER = lch(0.95, 0.008, 90),
  CEMENT = lch(0.68, 0.012, 80),
  DUST = lch(0.56, 0.1, 44),
  GLASS = lch(0.3, 0.035, 250),
  IRON = lch(0.36, 0.012, 60),
  DOORS = [lch(0.46, 0.09, 245), lch(0.42, 0.1, 150), lch(0.5, 0.12, 32), lch(0.55, 0.02, 230)];
const TIN = lch(0.77, 0.018, 235),
  RUST = lch(0.5, 0.115, 46),
  WAVE = 0.24;

/** One of the four sides: how far along it, how high, and how far out of it, as a place. */
type Side = (along: number, up: number, out: number) => V3;
const sides = (w: number, l: number): [Side, number][] => [
  [(a, y, o) => [a, y, l / 2 + o], w],
  [(a, y, o) => [w / 2 + o, y, -a], l],
  [(a, y, o) => [-a, y, -l / 2 - o], w],
  [(a, y, o) => [-w / 2 - o, y, a], l],
];

/** A wall from `low` to `high`, painted in the colour of the house, with what rain and dust did to it. */
function wall(c: Maker, side: Side, wide: number, low: number, high: number, seed: number, floor: number) {
  const r = luck(seed),
    tall = high - low,
    spots = Array.from({ length: 3 + Math.round(wide / 3) }, () => [(r() - 0.5) * wide, low + r() * tall, 0.5 + r() * 1.3, r()] as const);
  const place = (q: V3): [number, number] => {
    // Where on the wall a place is, whatever way the wall looks.
    const o = side(0, 0, 0),
      e = side(1, 0, 0);
    return [(q[0] - o[0]) * (e[0] - o[0]) + (q[2] - o[2]) * (e[2] - o[2]), q[1]];
  };
  const bare = (a: number, y: number) => {
    let k = 0;
    for (const [x, h, s, much] of spots) if (much < 0.34) k = Math.max(k, smooth(s, s * 0.55, Math.hypot(a - x, (y - h) * 1.2) + 0.22 * sin(a * 5 + y * 7)));
    return k;
  };
  c.add(
    sheet((u, v) => side((u - 0.5) * wide, low + v * tall, 0), c.n(Math.max(4, Math.round(wide / 0.55)), Math.max(2, Math.round(wide / 2.2))), c.n(Math.max(6, Math.round(tall / 0.42)), 4)),
    {
      color: (q) => {
        const [a, y] = place(q);
        return mix(mix(PLASTER, CEMENT, bare(a, y)), DUST, 0.62 * smooth(floor + 1.15 + 0.25 * sin(a * 2.3), floor + 0.05, y));
      },
      tint: (q) => {
        const [a, y] = place(q);
        return (1 - bare(a, y)) * (1 - 0.62 * smooth(floor + 1.15 + 0.25 * sin(a * 2.3), floor + 0.05, y));
      },
      shade: (q) => {
        const [a, y] = place(q);
        let k = 1 + 0.035 * sin(a * 1.7 + y * 0.9 + seed) + 0.02 * sin(a * 6.1 - y * 3.3);
        // Darker paint below, as nearly every house has it, and what runs down from the roof.
        if (y < floor + 1.05) k *= 0.74;
        for (const [x, h, s, much] of spots) if (much > 0.6 && y < h + 0.2) k *= 1 - 0.16 * smooth(0.28, 0.05, Math.abs(a - x)) * smooth(h - 2.4 * s, h, y);
        return k * (1 - 0.18 * smooth(high - 0.55, high, y));
      },
    },
  );
  // Where the plaster is gone the blocks are seen.
  if (c.detail)
    for (const [x, h, s, much] of spots)
      if (much < 0.34)
        for (let j = -2; j <= 2; j++)
          for (let i = -2; i <= 2; i++) {
            const [a, y] = [x + (i + (j % 2 ? 0.5 : 0)) * 0.42, h + j * 0.21];
            if (Math.abs(a) > wide / 2 - 0.3 || y < low + 0.15 || y > high - 0.2 || Math.hypot(a - x, (y - h) * 1.2) > s * 0.62) continue;
            c.add(block(side, a, y, 0.39, 0.18, 0.03), tone(CEMENT, 0.05 * sin(i * 3 + j * 5) - 0.02));
          }
}
/** A flat box that lies on a wall. */
function block(side: Side, a: number, y: number, w: number, h: number, thick: number, out = 0) {
  const o = side(a, y, out + thick / 2 - 0.01),
    e = side(a + 1, y, out + thick / 2 - 0.01),
    along = Math.abs(e[0] - o[0]) > 0.5;
  // What is small has no round edges: nobody sees them.
  return slab(along ? w : thick, h, along ? thick : w, w * h < 0.12 || thick < 0.05 ? 0 : Math.min(0.02, thick * 0.3)).at(...o);
}
function window_(c: Maker, side: Side, a: number, y: number, w = 0.95, h = 0.95, seed = 0) {
  c.add(block(side, a, y, w + 0.2, h + 0.2, 0.09), { color: PLASTER, shade: () => 0.96 });
  c.add(block(side, a, y, w, h, 0.03, 0.075), { color: GLASS, shine: 0.62 });
  c.add(block(side, a, y - h / 2 - 0.13, w + 0.36, 0.09, 0.2), CEMENT);
  if (!c.detail) return;
  c.add(block(side, a, y, 0.05, h, 0.03, 0.1), PLASTER);
  if (seed % 3 < 2) {
    // Bars, with a little work in them.
    for (let k = 0; k < 4; k++) c.add(block(side, a - w / 2 + ((k + 0.5) / 4) * w, y, 0.028, h, 0.028, 0.155), { color: IRON, open: 0.9 });
    for (const k of [-0.28, 0.28]) c.add(block(side, a, y + k * h, w, 0.028, 0.028, 0.155), { color: IRON, open: 0.9 });
  } else for (const s of [-1, 1]) c.add(block(side, a + s * (w * 0.78), y, w * 0.48, h + 0.1, 0.05, 0.02), DOORS[seed % 4]);
}
function door(c: Maker, side: Side, a: number, floor: number, seed: number) {
  c.add(block(side, a, floor + 1.08, 1.24, 2.26, 0.09), { color: PLASTER, shade: () => 0.9 });
  c.add(block(side, a, floor + 1.03, 1, 2.05, 0.06, 0.06), DOORS[seed % 4]);
  if (c.detail) {
    for (const [y, h] of [[1.55, 0.72], [0.58, 0.72]]) c.add(block(side, a, floor + y, 0.72, h, 0.03, 0.11), tone(DOORS[seed % 4], 0.05));
    c.add(ball(0.045, 2).at(...side(a + 0.38, floor + 1.02, 0.17)), { color: KIT.sun, shine: 0.8 });
  }
  c.add(block(side, a, floor + 0.08, 1.5, 0.16, 0.55), CEMENT);
}
/** What hangs on a wall: the box of a cooler, with its drops. */
function cooler(c: Maker, side: Side, a: number, y: number) {
  c.add(block(side, a, y, 0.95, 0.62, 0.36, 0.05), lch(0.88, 0.01, 90));
  c.add(block(side, a - 0.14, y, 0.5, 0.5, 0.02, 0.4), { color: IRON });
  if (c.detail) c.add(tube([side(a + 0.36, y - 0.3, 0.2), side(a + 0.4, y - 0.8, 0.06), side(a + 0.4, y - 2, 0.05)], 0.018, 5), PLASTER);
}
export function dish(c: Maker, at: V3, turn = 0) {
  c.add(tube([at, [at[0], at[1] + 0.55, at[2]]], 0.03, 6), IRON);
  const plate = vase([[0, 0], [0.16, 0.012], [0.32, 0.06], [0.46, 0.14], [0.47, 0.16], [0.32, 0.085], [0, 0.03]], c.n(20, 9), c.n(12, 6)).tip(58).turn(turn).at(at[0], at[1] + 0.6, at[2]);
  c.add(plate, { color: lch(0.86, 0.01, 90), shine: 0.2 });
}

/** Where the tin is rusted: more at the edges of each sheet. */
export const rusted = (seed: number, wide: number, long: number) => {
  const r = luck(seed);
  const spots = Array.from({ length: Math.round(3 + (wide * long) / 26) }, () => [(r() - 0.5) * wide, (r() - 0.5) * long, 0.4 + r() * 1.1] as const);
  return (x: number, z: number) => {
    let k = 0;
    for (const [a, b, s] of spots) k = Math.max(k, smooth(s, s * 0.3, Math.hypot(x - a, (z - b) * 0.55) + 0.14 * sin(x * 7 + z * 3)));
    return k;
  };
};
/** Tin in waves, sheet by sheet, some of them newer than others. From far it is flat: waves would only flicker. */
export function tin(c: Maker, wide: number, long: number, y0: number, seed: number, lean = 0, dyed = 0) {
  const rust = rusted(seed, wide, long),
    waves = Math.round(wide / WAVE),
    high = c.detail ? 0.036 : 0.004;
  c.add(
    sheet((u, v) => [(u - 0.5) * wide, y0 + high * Math.cos(u * waves * PI * 2) - high + (0.5 - v) * -lean, (0.5 - v) * long] as V3, c.n(waves * 4, 6), c.n(Math.max(3, Math.round(long / 1.3)), 3)),
    {
      color: ([x, y, z]) => {
        const row = Math.floor((z + long / 2) / 2.6),
          col = Math.floor((x + wide / 2) / 1.92),
          each = ((row * 7 + col * 13 + seed) * 37) % 11;
        const base = tone(TIN, each * 0.014 - 0.09 + (y - y0) * 1.1);
        const lap = Math.abs((((z + long / 2) % 2.6) + 2.6) % 2.6 - 0.04) < 0.09 ? -0.11 : 0;
        const k = Math.min(1, rust(x, z) * 0.9 + (each === 3 ? 0.62 : each === 7 ? 0.25 : 0));
        return tone(mix(base, tone(RUST, 0.06 * sin(x * 9 + z * 5)), k), lap);
      },
      tint: dyed,
      shine: 0.3,
      // Nothing is over a roof, and the walls know by themselves that they are under one.
      open: 1,
    },
  );
  if (!c.detail) return;
  // Nails, in rows: two triangles each, for nobody ever sees one from beside it.
  for (let k = 0; k < long / 2.6; k++)
    for (let i = 2; i < waves; i += 8) {
      const [x, z] = [(i / waves - 0.5) * wide, (k + 0.5) * 2.6 - long / 2];
      c.add(sheet((u, v) => [x + (u - 0.5) * 0.06, y0 + 0.006 + z * (lean / long), z + (0.5 - v) * 0.06] as V3, 1, 1), { color: IRON, open: 1 });
    }
}

/** A house whose roof is the way: `wide` along x, `long` along z, with its top at 0 and two floors of walls going down. */
export function roof(name: string, wide: number, long: number, seed: number, deep = 7.4): Piece {
  return piece('houses', `my.${name}`, ['Telhado', 'Roof'], 'telhado roof', [wide, deep, long], { color: 'clay' }, (c) => {
    const [w, l] = [wide - 0.7, long - 0.7],
      floor = -7;
    tin(c, wide, long, 0, wide * 13 + long * 7 + seed);
    // The beams that hold it, with their ends out.
    for (let k = 0; k <= Math.round(long / 2.4); k++) c.add(slab(wide - 0.12, 0.13, 0.1, 0.02).at(0, -0.145, (k / Math.round(long / 2.4) - 0.5) * (long - 0.3)), { color: tone(KIT.wood, -0.03), open: 0.5 });
    for (const s of [-1, 1]) c.add(slab(0.09, 0.2, long - 0.05, 0.02).at(s * (wide / 2 - 0.06), -0.13, 0), tone(KIT.wood, 0.02));
    sides(w, l).forEach(([side, much], i) => {
      wall(c, side, much, -deep, -0.2, seed * 17 + i * 5 + Math.round(wide), floor);
      // Concrete between the floors, and at the corners.
      c.add(block(side, 0, -3.45, much + 0.16, 0.26, 0.09), { color: CEMENT, shade: (q) => 0.96 + 0.05 * sin(q[0] * 3 + q[2] * 3) });
      for (const s of [-1, 1]) c.add(block(side, s * (much / 2 - 0.13), -deep / 2 - 0.1, 0.28, deep - 0.3, 0.07), { color: CEMENT, shade: ([, y]) => 0.93 - 0.25 * smooth(floor + 0.9, floor, y) });
      const many = Math.max(1, Math.floor(much / 3.1));
      for (let k = 0; k < many; k++) {
        const a = ((k + 0.5) / many - 0.5) * (much - 0.6),
          n = seed + i * 3 + k;
        window_(c, side, a, -1.75, 0.98, 1, n);
        if (n % 3 === 1) door(c, side, a, floor, n);
        else window_(c, side, a, -5.15, 0.98, 0.95, n + 1);
        if (n % 5 === 2 && many > 1) cooler(c, side, a + 1.35, -1.6);
      }
    });
    if (wide > 8) {
      // At the corners, out of the way: what holds the tin when the wind comes, and what brings the match.
      const r = luck(wide * 3 + long + seed);
      for (const [x, z] of [[-wide / 2 + 0.4, long / 2 - 0.45], [wide / 2 - 0.4, -long / 2 + 0.45]]) {
        if (r() < 0.5) c.add(hoop(0.2, 0.085, c.n(18, 9), c.n(9, 5)).at(x, 0.085, z), { color: KIT.ink });
        else for (let k = 0; k < 3; k++) c.add(slab(0.38, 0.18, 0.18, 0.02).at(x + k * 0.05, 0.09 + (k > 1 ? 0.18 : 0), z + (k % 2) * 0.2), tone(CEMENT, r() * 0.08));
      }
      dish(c, [-wide / 2 + 0.7, 0, -long / 2 + 0.7], 40);
    }
    c.box([wide, 0.3, long], [0, -0.18, 0], { round: 0.02 });
    c.box([w, deep - 0.4, l], [0, -0.35 - (deep - 0.4) / 2, 0]);
  });
}

/** A house on the ground, in the colour that it is given, its door to +z: with a porch, or without. */
export const HOUSES: Piece[] = [
  [6.4, 5.2, 2.75, 1, true],
  [8.4, 6, 2.9, 4, false],
  [5.2, 7.4, 2.7, 7, true],
].map(([w, l, high, seed, porch], n) =>
  piece('houses', `my.casa${n}`, ['Casa', 'House'], 'casa house', [Number(w) + 0.8, Number(high) + 0.7, Number(l) + 2.6], { color: 'clay' }, (c) => {
    const [wide, long, h, s] = [Number(w), Number(l), Number(high), Number(seed)];
    c.add(slab(wide + 0.5, 0.2, long + 0.5, 0.04).at(0, 0.06, 0), { color: CEMENT });
    sides(wide, long).forEach(([side, much], i) => {
      wall(c, side, much, 0, h + (i % 2 ? 0.28 : i ? 0.06 : 0.5), s * 11 + i, 0.1);
      const many = Math.max(1, Math.floor(much / 2.5));
      for (let k = 0; k < many; k++) {
        const a = ((k + 0.5) / many - 0.5) * (much - 0.4);
        if (i === 0 && k === (many >> 1)) door(c, side, a, 0.1, s + n);
        else window_(c, side, a, 1.62, 0.9, 0.9, s + i + k);
      }
    });
    const t = long + 0.9;
    c.add(slab(wide + 0.55, 0.12, 0.12, 0.02).at(0, h + 0.44, long / 2), KIT.wood);
    // The tin leans to the back, for the rain.
    const at = (z: number) => h + 0.3 + (z / t) * 0.46;
    const before = c;
    tin(before, wide + 0.8, t, h + 0.32, s * 7 + n, 0.46);
    if (porch) {
      c.add(sheet((u, v) => [(u - 0.5) * (wide * 0.82), h - 0.18 - v * 0.42 + 0.02 * Math.cos(u * 30 * PI), long / 2 + 0.05 + v * 1.7] as V3, c.n(60, 8), 2, 0.02).flip(), { color: tone(TIN, -0.05), shine: 0.25 });
      for (const x of [-1, 1]) c.add(tube([[x * wide * 0.38, 0, long / 2 + 1.55], [x * wide * 0.38, h - 0.52, long / 2 + 1.55]], 0.055, c.n(8, 5)), KIT.wood);
      c.add(slab(wide * 0.86, 0.14, 1.7, 0.04).at(0, 0.06, long / 2 + 0.95), tone(CEMENT, -0.03));
    }
    dish(c, [wide / 2 - 0.6, at(-long / 2 + 0.7), -long / 2 + 0.7], 210);
    c.box([wide, h, long], [0, h / 2, 0]);
  }),
);

/** Three floors, and the irons that wait for the next one: everybody means to go on building. */
export const TALL = piece('houses', 'my.predio', ['Prédio por acabar', 'Unfinished building'], 'predio obra building', [10.5, 13, 9.5], { color: 'sand' }, (c) => {
  const [w, l, f] = [9.6, 8.6, 3.1];
  for (let k = 0; k < 4; k++) c.add(slab(w + 0.7, 0.26, l + 0.7, 0.03).at(0, k * f + 0.13, 0), CEMENT);
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) {
    if (!x && !z) continue;
    c.add(slab(0.34, f * 3 + 1.1, 0.34, 0.03).at((x * w) / 2 - x * 0.1, (f * 3 + 1.1) / 2, (z * l) / 2 - z * 0.1), tone(CEMENT, -0.03));
    const [px, pz] = [(x * w) / 2 - x * 0.1, (z * l) / 2 - z * 0.1];
    if (c.detail) for (const [i, j] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) c.add(tube([[px + i, f * 3 + 1, pz + j], [px + i * 1.2, f * 3 + 1.9 + i * 2, pz + j * 1.3]], 0.016, 4), RUST);
  }
  sides(w - 0.3, l - 0.3).forEach(([side, much], i) => {
    for (let k = 0; k < 2; k++) {
      // The first floor is lived in, and has paint. The next is blocks.
      if (k === 0) wall(c, side, much, 0.26, f, 60 + i, 0.3);
      else c.add(sheet((u, v) => side((u - 0.5) * much, f + 0.26 + v * (f - 0.26), 0), c.n(16, 4), c.n(14, 3)), { color: CEMENT, shade: ([x, y, z]) => 0.94 + 0.07 * sin(y * 29.9) + 0.03 * sin((x + z) * 14) });
      for (const a of [-0.27, 0.27]) {
        if (k === 0 && i === 0 && a < 0) door(c, side, a * much, 0.26, 2);
        else if (k === 0) window_(c, side, a * much, 1.75, 1.05, 1, i + k);
        else c.add(block(side, a * much, f + 1.75, 1.2, 1.15, 0.03), { color: lch(0.2, 0.01, 60) });
      }
    }
    // The third is open, with a low wall.
    c.add(block(side, 0, f * 2 + 0.6, much, 0.75, 0.14), tone(CEMENT, 0.03));
  });
  c.box([w, f * 3, l], [0, (f * 3) / 2, 0]);
});

/** Where everything is sold: a shutter that goes up, a counter, crates of drinks, and a painted front. */
export const SHOP = piece('houses', 'my.cantina', ['Cantina', 'Corner shop'], 'cantina loja shop', [5, 3.6, 5], { color: 'coral' }, (c) => {
  const [w, l, h] = [4.4, 3.4, 2.7];
  sides(w, l).forEach(([side, much], i) => wall(c, side, much, 0, h, 90 + i, 0.05));
  const [front] = sides(w, l)[0];
  c.add(block(front, 0, 1.62, 2.9, 1.35, 0.03, 0.01), { color: lch(0.24, 0.02, 60) });
  c.add(block(front, 0, 2.36, 3.1, 0.22, 0.24), IRON);
  c.add(slab(3.1, 0.09, 0.5, 0.02).at(0, 0.93, l / 2 + 0.2), KIT.wood);
  // What there is on the counter and behind it.
  const r = luck(31),
    goods = [KIT.sun, KIT.coral, KIT.leaf, KIT.sea, KIT.bone];
  for (let k = 0; k < c.n(16, 6); k++) c.add(vase([[0, 0], [0.055, 0], [0.06, 0.02], [0.06, 0.17], [0.025, 0.22], [0.022, 0.28], [0, 0.285]], c.n(9, 5), 7).at(-1.25 + (k % 8) * 0.35, 1.0 + (k > 7 ? 0.42 : 0), l / 2 - (k > 7 ? 0.15 : -0.12)), { color: goods[Math.floor(r() * 5)], shine: 0.5 });
  c.add(slab(2.9, 0.05, 0.3, 0.01).at(0, 1.38, l / 2 - 0.12), KIT.wood);
  // The board over it, with a pattern in place of a name.
  c.add(slab(4.2, 0.72, 0.1, 0.04).at(0, 3.02, l / 2 + 0.12), { color: KIT.sun });
  for (let k = 0; k < 9; k++) c.add(slab(0.26, 0.26, 0.04, 0.02).lean(45).at(-1.7 + k * 0.425, 3.02, l / 2 + 0.18), { color: k % 2 ? KIT.coral : KIT.ink });
  tin(c, w + 0.5, l + 0.7, h + 0.06, 77);
  // Cloth over whoever waits, in stripes.
  for (let k = 0; k < 8; k++) c.add(sheet((u, v) => [-1.8 + (k + u) * 0.45, 2.62 - v * 0.55 - 0.05 * sin(v * PI), l / 2 + 0.1 + v * 1.25] as V3, 2, c.n(5, 2), 0.02).flip(), { color: k % 2 ? KIT.bone : PLASTER, tint: k % 2 ? 0 : 1 }, 'leaf');
  for (const x of [-1.7, 1.7]) c.add(tube([[x, 0, l / 2 + 1.3], [x, 2.08, l / 2 + 1.3]], 0.03, 6), IRON);
  for (const [x, y, k] of [[1.75, 0.15, 0], [1.75, 0.46, 1], [1.3, 0.15, 2]]) c.add(slab(0.44, 0.29, 0.34, 0.03).at(x, y, l / 2 + 0.55), goods[k]);
  c.box([w, h, l], [0, h / 2, 0]);
});

/** A wall of blocks around a yard, with a row of them set as a pattern. */
export const YARD = piece('houses', 'my.muro', ['Muro de blocos', 'Block wall'], 'muro wall', [6, 1.9, 0.3], { color: 'bone' }, (c) => {
  for (const s of [0, 1])
    c.add(sheet((u, v) => (s ? [(0.5 - u) * 6, v * 1.35, -0.09] : [(u - 0.5) * 6, v * 1.35, 0.09]) as V3, c.n(20, 5), c.n(12, 3)), { color: CEMENT, tint: 0.35, shade: ([x, y]) => (0.95 + 0.06 * sin(y * 31.4) + 0.03 * sin(x * 15.7 + Math.floor(y / 0.2) * 3)) * (1 - 0.2 * smooth(0.5, 0, y)) });
  for (let k = 0; k < 15; k++) {
    const x = -2.8 + k * 0.4;
    c.add(slab(0.07, 0.36, 0.18, 0.01).at(x - 0.16, 1.53, 0), CEMENT);
    c.add(slab(0.34, 0.07, 0.18, 0.01).lean(k % 2 ? 42 : -42).at(x + 0.02, 1.53, 0), CEMENT);
  }
  c.add(slab(6, 0.1, 0.26, 0.02).at(0, 1.76, 0), tone(CEMENT, 0.05));
  for (const x of [-2.92, 2.92]) c.add(slab(0.24, 1.95, 0.24, 0.02).at(x, 0.97, 0), tone(CEMENT, -0.04));
  c.box([6, 1.8, 0.24], [0, 0.9, 0]);
});
