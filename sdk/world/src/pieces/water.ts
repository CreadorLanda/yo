import { KIT, PI, TAU, atan2, ball, block, bow, cos, crown, curve, falling, greens, hoop, hypot, lathe, lch, lerp, max, min, mist, number, piece, pow, rock, round, sheet, sin, slab, smooth, tone, tube, vase, yes, type Paint, type Piece, type V3 } from './tools.ts';
import { layers } from './land.ts';

const WATER: Paint = { color: lch(0.74, 0.085, 204), shine: 0.62, open: 1 };
const FALL: Paint = { color: ([x, y, z]) => tone(lch(0.93, 0.035, 215), 0.05 * sin(y * 18 + x * 30 + z * 26)), glow: 0.32, open: 0.97 };
const STONE = tone(KIT.stone, 0.05);

export const WATERS: Piece[] = [
  piece('water', 'pool.round', ['Lago pequeno', 'Small pond'], 'lago tanque poça água jardim peixes pond pool water garden', [4.65, 1.1, 4.5], { does: { swims: {} } }, (c) => {
    const n = c.n(15, 9);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + c.between(-0.05, 0.05);
      const s = c.between(0.36, 0.5);
      c.add(rock([s, s * 0.62, s * 0.86], k * 3 + 1, c.n(3, 2)).turn(-(a * 180) / PI).at(sin(a) * 2.02, s * 0.2, cos(a) * 1.96), layers(tone(KIT.stone, c.between(-0.02, 0.05)), 0.7, 0.9));
    }
    c.add(lathe([[2.05, 0.13], [1.2, 0.14], [0, 0.14]], c.n(30, 14)), { ...WATER, color: ([x, , z]) => tone(lch(0.7, 0.09, 200), -0.16 * smooth(1.9, 0.4, hypot(x, z))) });
    for (const [x, z, r] of [[0.8, 0.55, 0.42], [-0.65, 0.95, 0.34], [-0.95, -0.5, 0.38]]) c.add(sheet((u, v) => { const a = lerp(0.2, TAU - 0.2, u); return [x + sin(a) * r * v, 0.165 + 0.02 * smooth(0.8, 1, v), z + cos(a) * r * v]; }, c.n(16, 8), 2, 0.018), { color: ([px, , pz]) => tone(lch(0.6, 0.12, 138), 0.05 * sin(atan2(px - x, pz - z) * 9)) }, 'leaf');
    for (let q = 0; q < c.n(8, 5); q++) c.add(ball([0.05, 0.028, 0.12], 2).tip(-34).at(0, 0.02, 0.1).turn(q * (360 / c.n(8, 5))).at(0.86, 0.21, 0.6), { color: KIT.rose, open: 1 }, 'leaf');
    c.add(ball(0.045, 2).at(0.86, 0.25, 0.6), { color: KIT.sun });
    for (const [x, z] of [[-1.85, 0.9], [1.6, -1.35]]) for (let k = 0; k < c.n(6, 3); k++) c.add(tube(curve<V3>([[x, 0, z], [x + 0.06 * sin(k), 0.6, z + 0.06 * cos(k)], [x + 0.32 * sin(k * 1.9), 1.0 + 0.1 * sin(k), z + 0.32 * cos(k * 1.9)]], 5), (u) => 0.018 * (1 - 0.8 * u), 4), { color: lch(0.6, 0.12, 128), sway: ([, y]) => 0.4 * smooth(0, 1.1, y) }, 'leaf');
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; c.ball(0.42, [sin(a) * 2.02, 0.05, cos(a) * 1.96]); }
  }),
  piece('water', 'fountain', ['Fonte', 'Fountain'], 'fonte chafariz praça água centro fountain square water', [4.4, 3, 4.4], {}, (c) => {
    const n = c.n(34, 16);
    const p: Paint = { color: ([x, y, z]) => tone(STONE, 0.02 * sin(atan2(x, z) * 16) + 0.015 * sin(y * 20)) };
    c.add(vase([[2.05, 0], [2.18, 0.03], [2.2, 0.12], [2.05, 0.2], [2.0, 0.45], [2.08, 0.55], [2.12, 0.62], [2.05, 0.68], [1.86, 0.67], [1.8, 0.55], [1.78, 0.3]], n, c.n(24, 11)), p);
    c.add(lathe([[1.85, 0.5], [0.8, 0.51], [0, 0.51]], n), WATER);
    c.add(vase([[0.5, 0.3], [0.46, 0.55], [0.24, 0.72], [0.19, 1.0], [0.24, 1.2], [0.2, 1.32], [0.5, 1.45], [0.86, 1.56], [0.94, 1.64], [0.9, 1.68], [0.7, 1.62]], c.n(22, 11), c.n(26, 12)), p);
    c.add(lathe([[0.86, 1.61], [0, 1.62]], c.n(20, 10)), WATER);
    c.add(vase([[0.16, 1.5], [0.13, 1.75], [0.1, 2.0], [0.2, 2.1], [0.36, 2.2], [0.4, 2.26], [0.36, 2.28], [0.25, 2.24]], c.n(16, 8), c.n(18, 9)), p);
    c.add(ball([0.09, 0.14, 0.09], c.n(3, 1)).at(0, 2.32, 0), p);
    // The water jumps, and comes down as a cloth that is never still.
    c.add(vase([[0.03, 2.35], [0.05, 2.75], [0.1, 2.95], [0.13, 2.86], [0.24, 2.5], [0.33, 2.24]], c.n(12, 7), c.n(14, 7)), FALL, 'glass');
    for (const [r0, r1, y0, y1, many] of [[0.4, 0.62, 2.26, 1.64, 6], [0.94, 1.28, 1.65, 0.53, 9]])
      for (let k = 0; k < many; k++) {
        const a = (k / many) * TAU;
        const w = (TAU / many) * 0.62;
        c.add(sheet((u, v) => { const b = a + (u - 0.5) * w * (1 - 0.25 * v); const r = lerp(r0, r1, pow(v, 0.6)); return [sin(b) * r, lerp(y0, y1, pow(v, 1.7)), cos(b) * r]; }, c.n(3, 2), c.n(6, 3), 0.015), FALL, 'glass');
      }
    for (let k = 0; k < c.n(14, 7); k++) { const a = (k / c.n(14, 7)) * TAU; c.add(ball([0.14, 0.035, 0.12], c.n(2, 1)).at(sin(a) * 1.28, 0.52, cos(a) * 1.28), { color: KIT.snow, open: 1 }); }
    for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; c.box([0.98, 0.68, 0.32], [sin(a) * 1.98, 0.34, cos(a) * 1.98], { turn: (a * 180) / PI, round: 0.08 }); }
    c.post(0.5, 1.6);
    c.spots.foam = { at: [0, 0.6, 1.25] };
  }),
  piece('water', 'falls', ['Quedas', 'Falls'], 'quedas cascata catarata kalandula rio falésia alta larga falls cataract cliff river wide', [16.7, 21, 10.35], { stands: false, options: { wide: number(['Largura', 'Width'], 4, 80, 16, 1), high: number(['Altura', 'Height'], 3, 60, 20, 1), bend: number(['Curva', 'Bend'], 0, 160, 0, 5), river: number(['Rio em cima', 'River above'], 0, 60, 6, 1), mist: yes(['Névoa', 'Mist'], true) } }, (c, w) => {
    // It hangs from its lip, in the middle of it, and falls towards +z. With a bend its two sides come forward, as arms do.
    const [wide, high, bend, river] = [w.wide as number, w.high as number, ((w.bend as number) * PI) / 180, w.river as number];
    const r = bend > 0.05 ? wide / bend : 0;
    const at = (s: number, out: number): [number, number] => (r ? [sin(s / r) * (r - out), r - cos(s / r) * (r - out)] : [s, out]);
    const top = river / (river + high * 1.12);
    for (const [k, color] of [lch(0.72, 0.07, 212), lch(0.86, 0.045, 208)].entries())
      c.add(
        falling((u, v) => {
          const s = (u - 0.5) * wide * (1 - k * 0.04);
          // Tongues of it come over sooner than others.
          const own = 0.5 * sin(u * wide * 0.41 + k * 2) + 0.3 * sin(u * wide * 1.13 + k);
          const f = max(0, (v - top) / (1 - top));
          const out = v < top ? (v / max(top, 0.01) - 1) * river + own * 0.3 : own * 0.3 + (1.5 + 0.5 * own + k * 0.5) * pow(f, 0.42);
          const [x, z] = at(s, out);
          return [x, 0.06 * k + (v < top ? 0 : -high * pow(f, 1.55)), z];
        }, c.n(max(6, round(wide / 1.6)), max(4, round(wide / 5))), c.n(18, 9), wide),
        { color, open: high / 255 },
        'falls',
      );
    if (w.mist) {
      const many = c.n(round(5 + wide / 5), round(3 + wide / 10));
      for (let k = 0; k < many; k++) {
        const [x, z] = at(((k + 0.5) / many - 0.5) * wide * 0.96, 2.6 + 1.6 * sin(k * 2.4));
        c.add(mist([x, -high + 1 + (k % 3) * 0.6, z], min(16, 5 + high * 0.18) * c.between(0.8, 1.2)), { color: KIT.snow, open: 1 }, 'falls');
      }
    }
    c.spots.foam = { at: [at(0, 2.4)[0], -high, at(0, 2.4)[1]] };
  }),
  piece('water', 'rainbow', ['Arco-íris', 'Rainbow'], 'arco-íris cores luz céu chuva rainbow colours light sky rain', [22, 11, 0.1], { options: { wide: number(['Largura', 'Width'], 4, 80, 20, 1) } }, (c, w) => {
    const r = (w.wide as number) / 2;
    c.add(bow(r, max(0.6, r * 0.2), c.n(48, 24)), { color: KIT.snow, open: 1 }, 'falls');
  }),
  piece('water', 'well', ['Poço', 'Well'], 'poço água balde aldeia well water bucket village', [2.5, 2.75, 2.2], { color: 'clay' }, (c) => {
    const m = c.n(12, 8);
    for (let r = 0; r < 4; r++) for (let k = 0; k < m; k++) { const a = ((k + (r % 2) * 0.5) / m) * TAU; const w = (0.82 * TAU) / m; c.add(slab(w * 0.95, 0.225, 0.26, 0.06).turn((a * 180) / PI).at(sin(a) * 0.82, 0.12 + r * 0.225, cos(a) * 0.82), { color: tone(KIT.stone, c.between(-0.06, 0.05)) }); }
    c.add(hoop(0.83, 0.13, c.n(26, 13), c.n(7, 4)).size(1, 0.7, 1).at(0, 0.95, 0), { color: tone(KIT.stone, 0.05) });
    c.add(lathe([[0.72, 0.35], [0, 0.35]], c.n(20, 10)), { ...WATER, color: lch(0.4, 0.07, 215) });
    const wood = (k: number): Paint => ({ color: ([x, y, z]) => tone(KIT.wood, k + 0.02 * sin(x * 30 + z * 26 + y * 9)) });
    for (const s of [-1, 1]) c.add(tube([[s * 0.86, 0, 0], [s * 0.84, 2.1, 0]], 0.07, c.n(8, 5)), wood(-0.02));
    c.add(tube([[-1.02, 1.75, 0], [1.02, 1.75, 0]], 0.055, c.n(8, 5)), wood(0.03));
    c.add(tube(curve<V3>([[1.0, 1.75, 0], [1.12, 1.75, 0], [1.12, 1.5, 0.1], [1.24, 1.5, 0.1]], c.n(8, 4)), 0.024, c.n(5, 3)), { color: KIT.ink });
    c.add(tube([[-0.3, 1.75, 0], [0.3, 1.75, 0]], 0.09, c.n(9, 5)), { color: KIT.sand });
    c.add(tube([[0.12, 1.7, 0.05], [0.12, 1.28, 0.06]], 0.014, 4), { color: KIT.sand });
    c.add(vase([[0.11, 0], [0.13, 0.02], [0.16, 0.26], [0.17, 0.28], [0.14, 0.27], [0, 0.22]], c.n(14, 7), c.n(10, 5)).at(0.12, 0.98, 0.06), wood(0.08));
    c.add(hoop(0.15, 0.012, c.n(14, 7), 4).at(0.12, 1.18, 0.06), { color: KIT.stone, shine: 0.4 });
    for (const s of [-1, 1]) c.add(sheet((u, v) => [(0.5 - u) * 2.35 * s, 2.72 - v * 0.62 + 0.035 * (((v * 4) % 1)) + 0.03 * sin(u * 26), s * v * 0.82], c.n(26, 9), c.n(8, 4), 0.07), { color: ([x, y, z]) => tone(lch(0.95, 0.006, 90), 0.03 * sin(x * 9 + z * 5) - 0.04 * smooth(2.7, 2.1, y)), tint: 1 });
    crown(c, [-0.75, 0.2, 0.75], [0.34, 0.28, 0.3], greens(KIT.leaf, 5), { cards: 9, size: 0.4, bare: -0.2, sway: 0.2 });
    c.post(0.95, 1.02);
    c.box([2.3, 0.5, 1.6], [0, 2.4, 0], { round: 0.1 });
  }),
];
void [block, cos];
