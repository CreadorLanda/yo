import { clay, type Piece } from '@zwosocial/world';
import { tin } from './houses';

/** What stands in the bairro and is not in the kit, but for its houses (`houses.ts`): the street over its bridge, loose tin, and the final. */
const { KIT, PI, lch, piece, sin, slab, smooth, tone, tube, hang, sheet, ball } = clay;
type V3 = [number, number, number];
const CEMENT = lch(0.7, 0.012, 80),
  ROAD = lch(0.42, 0.012, 260),
  STEEL = lch(0.5, 0.012, 240);

/** Nothing that is seen: whoever goes through it, wherever on the roof, has got this far. */
export const PASSED = piece('play', 'my.passagem', ['Passagem', 'Passage'], 'passagem', [15, 6, 0.8], {}, (c) => {
  c.box([15, 6, 0.8], [0, 3, 0]);
  c.spots.out = { at: [0, 0, 1.2] };
});

/** One sheet of tin that nobody nailed, in a colour of its own. */
export const LOOSE = piece('play', 'my.chapa', ['Chapa solta', 'Loose tin'], 'chapa tin', [2.5, 0.2, 2.5], { color: 'coral' }, (c) => {
  tin(c, 2.5, 2.5, 0, 5, 0, 0.78);
  // Seen from the floor below, too.
  c.add(sheet((u, v) => [(u - 0.5) * 2.5, -0.085, (v - 0.5) * 2.5] as V3, 1, 1), { color: tone(CEMENT, -0.12), tint: 0.6, open: 0.6 });
  for (const s of [-1, 1]) c.add(slab(2.4, 0.1, 0.12, 0.02).at(0, -0.14, s * 0.9), KIT.wood);
  c.box([2.5, 0.22, 2.5], [0, -0.12, 0], { round: 0.02 });
});

/** So much of the street, over its bridge. `middle`: where one crosses it, and nothing is in the way. */
const street = (id: string, middle: boolean): Piece =>
  piece('street', id, ['Viaduto', 'Flyover'], 'rua viaduto street', [26, 8, 20], { color: 'stone' }, (c) => {
    c.add(sheet((u, v) => [(u - 0.5) * 26, 0, (0.5 - v) * 14.6] as V3, c.n(40, 8), c.n(24, 6)), {
      color: ([x, , z]: V3) => {
        // Darker where the wheels go, and mended here and there.
        const lane = Math.abs((((z + 40) % 4) + 4) % 4 - 2);
        return tone(ROAD, 0.02 * sin(x * 1.1 + z * 2.1) + 0.05 * smooth(0.5, 1.6, lane) - 0.02);
      },
    });
    for (const s of [-1, 1]) {
      // Pavements of slabs, with their kerb in two colours.
      for (let k = 0; k < 13; k++) {
        c.add(slab(1.96, 0.2, 2.5, 0.03).at(-12 + k * 2, 0.02, s * 8.6), { color: lch(0.78, 0.03, 75), shade: () => 0.95 + 0.06 * sin(k * 5.3 + s) });
        c.add(slab(1.94, 0.2, 0.24, 0.03).at(-12 + k * 2, 0.03, s * 7.3), k % 2 ? lch(0.84, 0.16, 88) : lch(0.3, 0.01, 260));
      }
      c.add(slab(26, 0.9, 0.3, 0.04).at(0, -0.42, s * 9.85), { color: CEMENT, shade: ([x, y]: V3) => 0.95 + 0.05 * sin(x * 2.4) - 0.12 * smooth(-0.3, -0.8, y) });
      if (middle) continue;
      // Where nobody crosses there is a rail, and lamps.
      for (const y of [0.55, 0.95]) c.add(tube([[-13, y, s * 9.75], [13, y, s * 9.75]], 0.045, c.n(7, 4)), { color: STEEL, shine: 0.4 });
      for (let k = 0; k < 9; k++) c.add(slab(0.09, 0.9, 0.09, 0.01).at(-12.2 + k * 3.05, 0.5, s * 9.75), STEEL);
      c.add(tube([[s * 5, 0, s * 9.5], [s * 5, 5.4, s * 9.5], [s * 5, 6.1, s * 9], [s * 5, 6.25, s * 7.6]], 0.075, c.n(8, 5)), STEEL);
      c.add(slab(0.3, 0.1, 0.9, 0.04).at(s * 5, 6.22, s * 7.2), { color: KIT.bone });
    }
    // Lines between the lanes, and stripes to cross by.
    for (const z of [-4, 0, 4]) for (let k = 0; k < 9; k++) if (!middle || Math.abs(-12 + k * 3) > 2.8) c.add(slab(1.5, 0.02, 0.15, 0.008).at(-12 + k * 3, 0.012, z), { color: z ? KIT.bone : lch(0.84, 0.16, 88), open: 1 });
    if (middle) for (let k = 0; k < 15; k++) c.add(slab(4.2, 0.02, 0.5, 0.008).at(0, 0.014, -6.72 + k * 0.96), { color: KIT.bone, open: 1 });
    // Under it: beams, and what holds them.
    for (const z of [-7, -2.4, 2.4, 7]) c.add(slab(26, 0.8, 0.7, 0.04).at(0, -0.9, z), tone(CEMENT, -0.06));
    c.add(slab(26, 0.4, 19.6, 0.03).at(0, -0.35, 0), tone(CEMENT, -0.03));
    for (const x of [-6.5, 6.5]) {
      c.add(slab(1.3, 0.8, 16, 0.08).at(x, -1.7, 0), CEMENT);
      for (const z of [-5, 5]) c.add(tube([[x, -8, z], [x, -1.9, z]], 0.62, c.n(16, 8)), { color: CEMENT, shade: ([, y]: V3) => 1 - 0.28 * smooth(-5.6, -7.5, y) });
    }
    c.box([26, 1, 20], [0, -0.5, 0]);
    for (const s of [-1, 1]) c.box([26, 0.24, 2.7], [0, 0, s * 8.65]);
  });
export const STREET = street('my.rua', true);
export const BRIDGE = street('my.viaduto', false);

/** A block of flats that the street goes through: cars come out of it, and go into it. */
export const BLOCK = piece('houses', 'my.torre', ['Prédio', 'Block of flats'], 'predio torre flats', [16, 34, 26], { color: 'sand' }, (c) => {
  const paint = (k: number) => ({ color: lch(0.95, 0.008, 90), tint: 1, shade: ([x, y, z]: V3) => k + 0.03 * sin(x + z) - 0.1 * smooth(3, 0, y) });
  const [h, gate] = [26, 5.4];
  for (const s of [-1, 1]) c.add(slab(15, 8 + gate, 3.4, 0.05).at(0, (gate - 8) / 2, s * 11.2), paint(0.92));
  c.add(slab(15, h - gate, 25.8, 0.05).at(0, gate + (h - gate) / 2, 0), paint(1));
  c.add(slab(14.6, 0.1, 19, 0.02).at(0, gate - 0.02, 0), { color: lch(0.25, 0.01, 60), open: 0.25 });
  for (const s of [-1, 1])
    for (let f = 0; f < 6; f++) {
      const y = gate + 1.9 + f * 3.1;
      c.add(slab(15.3, 0.22, 0.4, 0.02).at(0, y - 1.45, s * 12.9), CEMENT);
      c.add(slab(0.4, 0.22, 26.2, 0.02).at(s * 7.55, y - 1.45, 0), CEMENT);
      for (let k = 0; k < 6; k++) {
        const z = -10.5 + k * 4.2,
          lit = (f * 5 + k * 3 + (s > 0 ? 1 : 0)) % 7;
        c.add(slab(0.08, 1.35, 1.7, 0.02).at(s * 7.55, y, z), { color: lit === 2 ? lch(0.7, 0.05, 80) : lch(0.32, 0.035, 250), shine: 0.6 });
        if (!c.detail) continue;
        // Balconies with their washing, and coolers.
        if (lit % 2) {
          c.add(slab(1.1, 0.14, 2.6, 0.02).at(s * 8.05, y - 1.05, z), CEMENT);
          for (const g of [0, 0.42, 0.84]) c.add(tube([[s * 8.55, y - 0.95 + g * 0.9, z - 1.25], [s * 8.55, y - 0.95 + g * 0.9, z + 1.25]], 0.025, 4), STEEL);
          if (lit === 5) for (const q of [-0.8, -0.1, 0.6]) c.add(slab(0.03, 0.62, 0.5, 0.01).at(s * 8.6, y - 0.55, z + q), [KIT.coral, KIT.sun, KIT.sea][Math.round(q * 1.4 + 1)] ?? KIT.bone);
        } else if (lit === 4) c.add(slab(0.4, 0.6, 0.9, 0.04).at(s * 7.75, y - 1.1, z + 1.5), lch(0.88, 0.01, 90));
      }
    }
  c.add(slab(15.6, 0.7, 26.4, 0.05).at(0, h + 0.2, 0), CEMENT);
  for (const [x, z] of [[-4, 6], [3, -5], [4, 7]]) c.add(clay.vase([[0, 0], [0.9, 0], [1, 0.2], [1, 1.7], [0.6, 2.1], [0, 2.2]], c.n(18, 8), 9).at(x, h + 0.5, z), { color: lch(0.55, 0.13, 250), shine: 0.35 });
  c.box([15, 8 + gate, 3.4], [0, (gate - 8) / 2, 11.2]);
  c.box([15, 8 + gate, 3.4], [0, (gate - 8) / 2, -11.2]);
});

/** Chalk on red earth: where one plays ball. */
export const PITCH = piece('street', 'my.campo', ['Campo de bola', 'Pitch'], 'campo bola pitch', [34, 0.1, 22], { color: 'bone' }, (c) => {
  const chalk = { color: KIT.bone, open: 1 };
  for (const s of [-1, 1]) {
    c.add(slab(34, 0.03, 0.14, 0.01).at(0, 0.04, s * 11), chalk);
    c.add(slab(0.14, 0.03, 22, 0.01).at(s * 17, 0.04, 0), chalk);
    c.add(slab(0.14, 0.03, 10, 0.01).at(s * 12.4, 0.04, 0), chalk);
    for (const z of [-5, 5]) c.add(slab(4.6, 0.03, 0.14, 0.01).at(s * 14.7, 0.04, z), chalk);
  }
  c.add(slab(0.14, 0.03, 22, 0.01).at(0, 0.04, 0), chalk);
  c.add(clay.hoop(3.2, 0.06, c.n(40, 16), 4).at(0, 0.02, 0), chalk);
});

/** Four masts over the pitch, and all that hangs between them: the floors of the final are in the middle. */
export const MASTS = piece('play', 'my.mastros', ['Mastros', 'Masts'], 'mastros final', [44, 34, 44], { color: 'main' }, (c) => {
  const [r, h] = [19, 31];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const [px, pz] = [x * r, z * r];
      for (const [i, j] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) c.add(tube([[px + i * 1.5, 0, pz + j * 1.5], [px + i * 0.7, h, pz + j * 0.7]], 0.07, c.n(6, 4)), { color: k(0), shine: 0.2 });
      for (let q = 0; q < c.n(15, 6); q++) {
        const y = (q / c.n(15, 6)) * h,
          y2 = ((q + 1) / c.n(15, 6)) * h,
          a = 0.75 - (y / h) * 0.4,
          b = 0.75 - (y2 / h) * 0.4;
        for (const s of [-1, 1]) {
          c.add(tube([[px - a, y, pz + s * a], [px + b, y2, pz + s * b]], 0.035, 4), { color: k(q) });
          c.add(tube([[px + s * a, y, pz - a], [px + s * b, y2, pz + b]], 0.035, 4), { color: k(q) });
        }
      }
      // Lamps that look at the middle.
      c.add(slab(2.6, 1.5, 0.25, 0.06).tip(24).turn((Math.atan2(-px, -pz) * 180) / PI).at(px, h + 0.7, pz), STEEL);
      for (let q = 0; q < 6; q++) c.add(ball([0.32, 0.32, 0.14], c.n(3, 1)).at(-0.8 + (q % 3) * 0.8, 0.35 - (q > 2 ? 0.7 : 0), 0.16).tip(24).turn((Math.atan2(-px, -pz) * 180) / PI).at(px, h + 0.7, pz), { color: KIT.bone, glow: 0.8 });
      c.add(slab(2.6, 0.5, 2.6, 0.05).at(px, 0.2, pz), CEMENT);
      c.post(0.8, h, [px, 0, pz]);
    }
  const INKS = [KIT.sun, KIT.coral, KIT.sea, KIT.bone, KIT.leaf];
  const rope = (a: V3, b: V3, sag: number, flags: number) => {
    const line = hang(a, b, sag, c.n(20, 8));
    c.add(tube(line, 0.03, 4), KIT.bone);
    for (let q = 1; q < flags; q++) {
      const f = (q / flags) * (line.length - 1),
        p = line[Math.floor(f)],
        n = line[Math.min(line.length - 1, Math.floor(f) + 1)],
        at = p.map((v, i) => v + (n[i] - v) * (f % 1)) as V3,
        turn = Math.atan2(b[0] - a[0], b[2] - a[2]);
      c.add(sheet((u, v) => [at[0] + Math.sin(turn) * (u - 0.5) * 0.8 * (1 - v), at[1] - v * 1.05, at[2] + Math.cos(turn) * (u - 0.5) * 0.8 * (1 - v)] as V3, 2, 2, 0.02), { color: INKS[q % 5], sway: 0.35 }, 'leaf');
    }
  };
  for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) for (const y of [30.5, 25]) rope([a[0] * r, y, a[1] * r], [b[0] * r, y, b[1] * r], 2.6, c.n(22, 14));
  for (const s of [-1, 1]) rope([-r, 31, -r * s], [r, 31, r * s], 1.4, c.n(26, 16));
  function k(q: number) {
    return q % 2 ? KIT.bone : lch(0.6, 0.19, 30);
  }
});

/** A tank of water on its legs, as on every other roof. */
export const TANK = piece('things', 'my.tanque', ['Tanque de água', 'Water tank'], 'tanque tank', [1.5, 2.5, 1.5], { color: 'sea' }, (c) => {
  const blue = lch(0.55, 0.13, 250);
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) c.add(tube([[x, 0, z], [x * 0.9, 1.05, z * 0.9]], 0.05, c.n(7, 4)), KIT.wood);
  c.add(slab(1.35, 0.1, 1.35, 0.03).at(0, 1.08, 0), KIT.wood);
  c.add(clay.vase([[0, 1.13], [0.55, 1.14], [0.62, 1.22], [0.61, 1.5], [0.64, 1.54], [0.61, 1.58], [0.61, 1.86], [0.64, 1.9], [0.6, 1.98], [0.36, 2.22], [0.22, 2.25], [0.22, 2.36], [0, 2.37]], c.n(28, 12), c.n(26, 12)), { color: blue, shine: 0.35 });
  c.post(0.62, 2.35, [0, 0, 0]);
});
