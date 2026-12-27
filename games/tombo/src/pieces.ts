import { clay, type Piece } from '@zwosocial/world';

/** What stands in the bairro and is not in the kit: houses with roofs of tin, which one runs over, and the street. */
const { KIT, PI, ball, lch, luck, piece, sheet, sin, slab, tone, tube, mix, smooth, hoop } = clay;
type V3 = [number, number, number];

/** The walls of a bairro: paint that the sun has eaten a little. */
export const WALLS = [lch(0.76, 0.12, 62), lch(0.7, 0.1, 200), lch(0.8, 0.1, 95), lch(0.66, 0.14, 28), lch(0.72, 0.1, 150), lch(0.84, 0.035, 80)];
const TIN = lch(0.75, 0.018, 235),
  RUST = lch(0.5, 0.11, 48),
  WAVE = 0.24;

/** Where the tin is rusted: more at the edges of each sheet. */
const rusted = (seed: number, wide: number) => {
  const r = luck(seed);
  const spots = Array.from({ length: 7 }, () => [(r() - 0.5) * wide, r() * 9 - 4.5, 0.5 + r() * 1.1] as const);
  return (x: number, z: number) => {
    let k = 0;
    for (const [a, b, c] of spots) k = Math.max(k, smooth(c, c * 0.35, Math.hypot(x - a, (z - b) * 0.7) + 0.16 * sin(x * 7 + z * 3)));
    return k;
  };
};

/** A house whose roof is the way: `wide` along x, `long` along z, with its top at 0 and its walls going down. */
export function roof(name: string, wide: number, long: number, wall: number, deep = 7): Piece {
  return piece('houses', `my.${name}`, ['Telhado', 'Roof'], 'telhado roof', [wide, deep, long], { color: 'clay' }, (c) => {
    const rust = rusted(wide * 13 + long * 7 + wall, wide),
      [w, l] = [wide / 2, long / 2],
      waves = Math.round(wide / WAVE),
      paint = WALLS[wall % WALLS.length];
    // The tin, folded in waves. The feet go over it as over a floor.
    const across = c.n(waves * 4, waves * 2),
      along = c.n(8, 3);
    const tin = (y0: number) => sheet((u, v) => [(u - 0.5) * wide, y0 + 0.035 * Math.cos(u * waves * PI * 2) - 0.035, (0.5 - v) * long] as V3, across, along, 0.02);
    c.add(tin(0), {
      color: ([x, y, z]: V3) => {
        const each = Math.floor((z + l) / 2.6) + Math.floor((x + w) / 1.92) * 3;
        const base = tone(TIN, ((each * 37) % 5) * 0.018 - 0.04 + y * 1.4);
        // Two sheets lie one over the other here.
        const lap = Math.abs((((z + l) % 2.6) + 2.6) % 2.6 - 0.05) < 0.07 ? -0.1 : 0;
        return tone(mix(base, tone(RUST, 0.05 * sin(x * 9 + z * 5)), rust(x, z) * 0.85), lap);
      },
      shine: 0.34,
    });
    // Under it the beams, and the walls.
    for (const s of [-1, 1]) c.add(slab(wide - 0.3, 0.16, 0.16, 0.03).at(0, -0.17, s * (l - 0.32)), KIT.wood);
    c.add(slab(wide - 0.7, deep - 0.3, long - 0.7, 0.05).at(0, -0.3 - (deep - 0.3) / 2, 0), {
      color: ([x, y, z]: V3) => {
        const low = smooth(-deep + 2.2, -deep + 0.9, y);
        return mix(tone(paint, 0.025 * sin(x * 2.3 + z * 1.7) - 0.04 * smooth(-1.2, -0.3, y)), lch(0.52, 0.09, 45), low * 0.75);
      },
    });
    // Windows and a door, on the sides that are seen.
    for (const s of [-1, 1])
      for (let k = 0; k < Math.floor(long / 3); k++) {
        const z = (k + 0.5) * (long / Math.floor(long / 3)) - l;
        c.add(slab(0.08, 0.95, 0.95, 0.03).at(s * (w - 0.35), -1.75, z), KIT.wood);
        c.add(slab(0.1, 0.78, 0.78, 0.02).at(s * (w - 0.34), -1.75, z), { color: lch(0.3, 0.03, 250), shine: 0.5 });
        if (c.detail) for (const b of [-0.2, 0, 0.2]) c.add(tube([[s * (w - 0.27), -2.1, z + b], [s * (w - 0.27), -1.4, z + b]], 0.014, 5), KIT.bone);
      }
    for (let k = 0; k < Math.floor(wide / 3); k++) {
      const x = (k + 0.5) * (wide / Math.floor(wide / 3)) - w;
      c.add(slab(0.95, 0.95, 0.08, 0.03).at(x, -1.75, -(l - 0.35)), KIT.wood);
      c.add(slab(0.78, 0.78, 0.1, 0.02).at(x, -1.75, -(l - 0.34)), { color: lch(0.3, 0.03, 250), shine: 0.5 });
    }
    // Stones and old tyres, that hold the tin when the wind comes: at the corners, out of the way.
    const r = luck(wide * 3 + long + wall);
    for (const [x, z] of [[-w + 0.35, l - 0.4], [w - 0.35, -l + 0.4]]) {
      if (r() < 0.5) c.add(hoop(0.2, 0.085, c.n(18, 9), c.n(9, 5)).at(x, 0.085, z), { color: KIT.ink });
      else for (let k = 0; k < 2; k++) c.add(ball([0.15 + r() * 0.05, 0.1, 0.13], c.n(2, 1)).at(x + k * 0.2 - 0.1, 0.07, z + k * 0.12), tone(lch(0.6, 0.02, 60), r() * 0.1));
    }
    c.box([wide, 0.3, long], [0, -0.18, 0], { round: 0.02 });
    c.box([wide - 0.6, deep - 0.4, long - 0.6], [0, -0.35 - (deep - 0.4) / 2, 0]);
  });
}

/** Nothing that is seen: whoever goes through it, wherever on the roof, has got this far. */
export const PASSED = piece('play', 'my.passagem', ['Passagem', 'Passage'], 'passagem', [15, 6, 0.8], {}, (c) => {
  c.box([15, 6, 0.8], [0, 3, 0]);
  c.spots.out = { at: [0, 0, 1.2] };
});

/** One sheet of tin that nobody nailed. */
export const LOOSE = piece('play', 'my.chapa', ['Chapa solta', 'Loose tin'], 'chapa tin', [2.5, 0.2, 2.5], { color: 'coral' }, (c) => {
  const waves = 10,
    rust = rusted(5, 2.5);
  c.add(sheet((u, v) => [(u - 0.5) * 2.5, 0.05 * Math.cos(u * waves * PI * 2) - 0.05, (0.5 - v) * 2.5] as V3, c.n(waves * 4, waves * 2), 3, 0.025), {
    color: ([x, y, z]: V3) => mix(tone(lch(0.7, 0.13, 40), y * 1.6), RUST, rust(x, z) * 0.7),
    shine: 0.3,
  });
  for (const s of [-1, 1]) c.add(slab(2.4, 0.1, 0.12, 0.02).at(0, -0.16, s * 0.9), KIT.wood);
  c.box([2.5, 0.22, 2.5], [0, -0.12, 0], { round: 0.02 });
});

/** The street: asphalt with a kerb and lines, over which cars go from side to side. */
export const STREET = piece('street', 'my.rua', ['Rua', 'Street'], 'rua street', [26, 7, 20], { color: 'stone' }, (c) => {
  const road = lch(0.46, 0.012, 260);
  c.add(slab(26, 0.5, 20, 0.08).at(0, -0.25, 0), {
    color: ([x, y, z]: V3) => tone(road, 0.018 * sin(x * 3.1 + z * 2.3) + (y < -0.02 ? -0.05 : 0)),
  });
  for (const s of [-1, 1]) {
    // Pavements, with their kerb in two colours.
    c.add(slab(26, 0.14, 2.6, 0.04).at(0, 0.05, s * 8.65), lch(0.8, 0.035, 75));
    for (let k = 0; k < 13; k++) c.add(slab(1.94, 0.16, 0.22, 0.03).at(-12 + k * 2, 0.05, s * 7.3), k % 2 ? lch(0.82, 0.16, 88) : KIT.ink);
  }
  for (const z of [-2.4, 2.4]) for (let k = 0; k < 9; k++) c.add(slab(1.5, 0.02, 0.16, 0.008).at(-12 + k * 3, 0.012, z), { color: KIT.bone, open: 1 });
  c.add(slab(25.4, 6.4, 19.4, 0.1).at(0, -3.7, 0), { color: ([, y]: V3) => tone(lch(0.6, 0.07, 55), y * 0.02) });
  c.box([26, 6.9, 20], [0, -3.45, 0]);
  for (const s of [-1, 1]) c.box([26, 0.24, 2.7], [0, 0, s * 8.65]);
});

/** A tank of water on its legs, as on every other roof. */
export const TANK = piece('things', 'my.tanque', ['Tanque de água', 'Water tank'], 'tanque tank', [1.5, 2.5, 1.5], { color: 'sea' }, (c) => {
  const blue = lch(0.55, 0.13, 250);
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) c.add(tube([[x, 0, z], [x * 0.9, 1.05, z * 0.9]], 0.05, c.n(7, 4)), KIT.wood);
  c.add(slab(1.35, 0.1, 1.35, 0.03).at(0, 1.08, 0), KIT.wood);
  c.add(clay.vase([[0, 1.13], [0.55, 1.14], [0.62, 1.22], [0.61, 1.5], [0.64, 1.54], [0.61, 1.58], [0.61, 1.86], [0.64, 1.9], [0.6, 1.98], [0.36, 2.22], [0.22, 2.25], [0.22, 2.36], [0, 2.37]], c.n(28, 12), c.n(26, 12)), { color: blue, shine: 0.35 });
  c.post(0.62, 2.35, [0, 0, 0]);
});
