import { KIT, PI, TAU, abs, ball, cos, curve, drift3, floor, hang, hoop, lch, lerp, mix, number, piece, pow, rock, sin, smooth, tone, tube, vase, type Clay, type Paint, type Piece, type V3 } from './tools.ts';
import { dyed } from './play.ts';
import { BULB } from './street.ts';

/** Flames are tongues that sway, bright inside and red at their ends. */
function flames(c: Clay, at: V3, wide: number, high: number, many: number) {
  for (let k = 0; k < many; k++) {
    const a = k * 2.4;
    const inner = k / many;
    const r = wide * 0.55 * pow(1 - inner, 0.6);
    const h = high * lerp(0.62, 1, inner) * c.between(0.9, 1.1);
    const w = wide * lerp(0.3, 0.42, inner);
    c.add(
      ball([w, h * 0.5, w], c.n(4, 2)).each((x, y, z) => {
        const u = (y / h + 0.5) as number;
        const k2 = u < 0.35 ? 1 : pow(1 - (u - 0.35) / 0.66, 0.75);
        return [x * k2 + 0.18 * w * sin(u * 5 + k), y + h * 0.5, z * k2 + 0.18 * w * cos(u * 4 + k)];
      }).at(at[0] + sin(a) * r, at[1] - 0.02, at[2] + cos(a) * r),
      { color: ([, y]) => { const u = smooth(at[1], at[1] + h, y); return mix(mix(lch(0.95, 0.1, 92), lch(0.8, 0.17, 66), smooth(0.05, 0.45, u + (1 - inner) * 0.25)), lch(0.62, 0.21, 36), smooth(0.45, 1, u)); }, glow: 1, sway: ([, y]) => 0.75 * smooth(at[1], at[1] + h, y), open: 1 },
      'leaf',
    );
  }
}
const char = (k = 0): Paint => ({ color: ([x, y, z]) => tone(mix(KIT.wood, KIT.ink, 0.45), k + 0.05 * sin(x * 21 + z * 17 + y * 9)) });

export const LIGHT: Piece[] = [
  piece('light', 'fire.camp', ['Fogueira', 'Campfire'], 'fogueira fogo lume acampar noite campfire fire camp night', [1.7, 1.5, 1.7], {}, (c) => {
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; const s = c.between(0.15, 0.21); c.add(rock([s, s * 0.75, s], k + 40, c.n(4, 2)).at(sin(a) * 0.68, s * 0.42, cos(a) * 0.68), { color: tone(KIT.stone, c.between(-0.1, 0.0)) }); }
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; c.add(tube([[sin(a) * 0.5, 0.06, cos(a) * 0.5], [sin(a) * 0.05, 0.42, cos(a) * 0.05]], 0.065, c.n(7, 4)), char()); }
    c.add(ball([0.4, 0.08, 0.4], c.n(4, 2)).rough(0.04, 0.12, 2).at(0, 0.03, 0), { color: ([x, , z]) => (drift3(x * 14, 0, z * 14, 2) > 0 ? lch(0.68, 0.19, 42) : tone(KIT.ink, -0.02)), glow: 0.5 });
    flames(c, [0, 0.1, 0], 0.42, 1.05, c.n(7, 3));
    c.lamps.push({ at: [0, 0.75, 0], color: '#FF9A3C', reach: 8.5 });
    c.post(0.8, 0.22);
    c.spots.smoke = { at: [0, 1.2, 0] };
  }),
  piece('light', 'torch', ['Tocha', 'Torch'], 'tocha fogo archote parede torch fire flame', [0.45, 2.3, 0.45], {}, (c) => {
    c.add(tube([[0, -0.1, 0], [0.015, 0.8, 0], [0, 1.6, 0]], (u) => lerp(0.04, 0.055, u), c.n(7, 4)), char(0.1));
    c.add(vase([[0.05, 1.45], [0.1, 1.5], [0.15, 1.68], [0.165, 1.78], [0.12, 1.77]], c.n(12, 6), c.n(10, 5)), { color: tone(KIT.ink, 0.06), shine: 0.2 });
    for (const y of [1.3, 1.38]) c.add(hoop(0.055, 0.018, c.n(10, 6), 4).at(0, y, 0), { color: KIT.sand });
    flames(c, [0, 1.72, 0], 0.17, 0.55, c.n(4, 2));
    c.lamps.push({ at: [0, 2.0, 0], color: '#FF9A3C', reach: 6 });
    c.post(0.06, 1.7);
  }),
  piece('light', 'lantern.paper', ['Lanterna de papel', 'Paper lantern'], 'lanterna papel festa balão luz lantern paper party light', [0.7, 1.05, 0.7], { color: 'coral', stands: false }, (c) => {
    // It hangs from where it is put.
    const n = c.n(24, 12);
    c.add(tube([[0, 0, 0], [0, -0.18, 0]], 0.008, 3), { color: KIT.bone });
    const rows = c.n(23, 9);
    c.add(vase(Array.from({ length: rows }, (_, k) => { const v = k / (rows - 1); return [0.11 + 0.225 * pow(sin(PI * (0.04 + 0.92 * v)), 0.75) + (c.detail ? 0.009 * (k % 2) : 0), -0.82 + v * 0.62] as const; }), n, rows * (c.detail ? 1 : 1)), dyed(0.02, { glow: 0.5, sway: 0.16, open: 1 }), 'leaf');
    for (const y of [-0.19, -0.83]) c.add(hoop(0.115, 0.02, c.n(16, 8), c.n(5, 3)).at(0, y, 0), { color: KIT.ink, sway: 0.16 }, 'leaf');
    for (let k = 0; k < c.n(5, 2); k++) c.add(tube([[sin(k * 1.26) * 0.02, -0.84, cos(k * 1.26) * 0.02], [sin(k * 1.26) * 0.035, -1.04, cos(k * 1.26) * 0.035]], 0.008, 3), { color: KIT.sun, sway: 0.24 }, 'leaf');
    c.lamps.push({ at: [0, -0.5, 0], color: '#FFB066', reach: 4.5 });
  }),
  piece('light', 'string.lights', ['Fio de luzes', 'String lights'], 'luzes fio festa lâmpadas pisca quintal lights string party bulbs yard', [6, 1, 0.2], { stands: false, options: { long: number(['Comprimento', 'Length'], 2, 20, 6, 0.5), sag: number(['Barriga', 'Sag'], 0, 2.5, 0.6, 0.1) } }, (c, w) => {
    // As the bunting: both ends are at the height where it is put.
    const [l, sag] = [w.long as number, w.sag as number];
    c.add(tube(hang([-l / 2, 0, 0], [l / 2, 0, 0], sag, c.n(16, 8)), 0.013, 3), { color: tone(KIT.ink, 0.02) });
    const n = Math.round(l / 0.55);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n;
      const [x, y] = [(u - 0.5) * l, -4 * sag * u * (1 - u)];
      c.add(vase([[0.02, 0], [0.026, -0.05], [0.02, -0.06]].reverse() as [number, number][], c.n(6, 4), 3).at(x, y, 0), { color: KIT.ink });
      c.add(ball([0.052, 0.066, 0.052], c.n(3, 1)).at(x, y - 0.105, 0), { ...BULB, glow: 0 });
    }
    for (let k = 0; k < Math.max(1, Math.round(l / 3)); k++) { const u = (k + 0.5) / Math.max(1, Math.round(l / 3)); c.lamps.push({ at: [(u - 0.5) * l, -4 * sag * u * (1 - u) - 0.1, 0], color: '#FFC977', reach: 4.6 }); }
  }),
];
void [abs, curve, floor];
