import { KIT, PI, Shape, TAU, abs, ball, blade, block, circle, cos, curve, hoop, hypot, lathe, lch, lerp, max, min, mix, piece, plate, pow, sheet, sin, slab, smooth, tone, tube, vase, type Clay, type Lab, type Paint, type Piece, type V3 } from './tools.ts';
import { dyed, outline } from './play.ts';
import { word } from './street.ts';

const RUBBER: Lab = tone(KIT.ink, -0.02);
const CHROME: Paint = { color: lch(0.8, 0.012, 250), shine: 0.8 };
const wood = (k = 0): Paint => ({ color: ([x, y, z]) => tone(KIT.wood, k + 0.03 * sin(z * 3 + y * 22) + 0.02 * sin(x * 31 + z * 9)) });

/** A wheel that stands and turns around `x`: tyre, rim and hub. */
function wheel(c: Clay, at: V3, r: number, wide: number, rim: Paint = { color: KIT.bone, shine: 0.3 }) {
  const n = c.n(24, 12);
  const w = wide / 2;
  c.add(lathe([[r * 0.62, -w], [r * 0.9, -w], [r * 0.985, -w * 0.72], [r, -w * 0.3], [r, w * 0.3], [r * 0.985, w * 0.72], [r * 0.9, w], [r * 0.62, w]], n).lean(90).at(...at), { color: RUBBER });
  for (const s of [-1, 1]) {
    c.add(lathe([[r * 0.66, 0], [r * 0.6, 0.02], [r * 0.52, -0.01], [r * 0.3, 0.012], [r * 0.2, 0.05], [0, 0.055]], n).lean(-90 * s).at(at[0] + s * w * 0.94, at[1], at[2]), rim);
    if (c.detail) for (let k = 0; k < 5; k++) c.add(ball([0.012, r * 0.05, r * 0.05], 1).at(at[0] + s * (w + 0.012), at[1] + cos((k / 5) * TAU) * r * 0.4, at[2] + sin((k / 5) * TAU) * r * 0.4), { color: KIT.ink });
  }
}
/** A body made of outlines that lie over each other: `[how high, half wide, half long, how round, how far forward]`. */
function hull(c: Clay, rows: [y: number, w: number, d: number, r: number, f?: number][], n: number, paint: Paint, bottom = true) {
  const p: number[] = [];
  const i: number[] = [];
  let m = 0;
  for (const [y, w, d, r, f = 0] of rows) {
    const o = outline(w, d, r, n);
    m = o.length;
    for (const [x, z] of o) p.push(x, y, z + f);
  }
  for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < m; k++) { const [a, b] = [j * m + k, j * m + ((k + 1) % m)]; i.push(a, b, a + m, b, b + m, a + m); }
  for (const top of bottom ? [0, 1] : [1]) {
    const j = top ? rows.length - 1 : 0;
    const q = p.length / 3;
    p.push(0, rows[j][0] + (top ? 0.02 : 0), rows[j][4] ?? 0);
    for (let k = 0; k < m; k++) i.push(q, ...(top ? [j * m + k, j * m + ((k + 1) % m)] : [j * m + ((k + 1) % m), j * m + k]));
  }
  const s = new Shape(p, i);
  c.add(s, paint);
  return s;
}
const lampOf = (c: Clay, at: V3, r: number, color: Lab, dusk = 1) => c.add(ball([r, r, r * 0.45], c.n(4, 2)).at(...at), { color, dusk, shine: 0.3 });

export const RIDES: Piece[] = [
  piece('rides', 'car.candongueiro', ['Candongueiro', 'Candongueiro'], 'candongueiro hiace táxi azul branco luanda carro van taxi blue white bus minibus', [2.15, 2.25, 4.8], { color: '#4C9BD6', does: { rides: { speed: 13, seats: 4, kind: 'car' } } }, (c) => {
    // It looks ahead to +z. Blue below and white above, as all of them are.
    const n = c.n(44, 20);
    const blue = dyed(0, { shine: 0.28 });
    const white: Paint = { color: lch(0.955, 0.008, 90), shine: 0.28 };
    hull(c, [[0.36, 0.84, 2.1, 0.3], [0.42, 0.93, 2.24, 0.34], [0.62, 0.975, 2.32, 0.36], [0.95, 0.985, 2.32, 0.36], [1.1, 0.975, 2.29, 0.36, -0.01]], n, blue);
    const cabin: [number, number, number, number, number][] = [[1.1, 0.965, 2.28, 0.36, -0.01], [1.17, 0.962, 2.24, 0.36, -0.05], [1.45, 0.935, 2.1, 0.36, -0.16], [1.82, 0.885, 1.94, 0.36, -0.28], [2.0, 0.83, 1.84, 0.36, -0.32], [2.1, 0.72, 1.7, 0.36, -0.33], [2.14, 0.5, 1.44, 0.36, -0.33]];
    /** The cabin at a height, somewhere between two of its rows. */
    const at = (y: number) => { let k = 0; while (k < cabin.length - 2 && y > cabin[k + 1][0]) k++; const [a, b] = [cabin[k], cabin[k + 1]]; const t = (y - a[0]) / (b[0] - a[0]); return a.map((v, q) => lerp(v, b[q], t)) as (typeof cabin)[number]; };
    const [sill, brow] = [1.24, 1.8];
    // White below the windows and above them, and between those only what holds the roof: one sees who is inside.
    hull(c, [cabin[0], cabin[1], at(sill), [sill + 0.002, at(sill)[1] - 0.07, at(sill)[2] - 0.07, 0.36, at(sill)[4]]], n, white, false);
    hull(c, [[brow - 0.002, at(brow)[1] - 0.07, at(brow)[2] - 0.07, 0.36, at(brow)[4]], at(brow), ...cabin.slice(3)], n, white);
    // The side ones end where the corner begins, and that is further back higher up.
    const side = (s: number) => sheet((u, v) => { const y = lerp(sill - 0.01, brow + 0.01, v); const [, w, d, , f] = at(y); return [s * (w - 0.012), y, f + lerp(0.36 - d, d - 0.36, s > 0 ? 1 - u : u)]; }, 2, 3, 0);
    const end = (front: 1 | -1, inner: number) => sheet((u, v) => { const y = lerp(sill - 0.01, brow + 0.01, v); const [, w, d, , f] = at(y); return [(u - 0.5) * 2 * (w - inner) * front, y, front * (d - 0.012) + f]; }, c.n(4, 1), 3, 0);
    const glass: Paint = { color: lch(0.5, 0.05, 225), shine: 0.6, open: 1 };
    const post = (x: number, z: (y: number) => number, r: number) => c.add(tube([sill - 0.03, (sill + brow) / 2, brow + 0.03].map((y): V3 => [x * (at(y)[1] - 0.045), y, z(y)]), r, c.n(6, 4), { flat: 1 }), white);
    for (const s of [-1, 1]) {
      c.add(side(s), glass, 'glass');
      for (const z of [-1.12, -0.18, 0.72]) post(s, () => z, 0.055);
      for (const f of [-1, 1]) for (const [k, r] of [[0.02, 0.06], [0.3, 0.05]]) c.add(tube([sill - 0.1, (sill + brow) / 2, brow + 0.05].map((y): V3 => { const [, w, d, , q] = at(y); return [s * (w - 0.055 - k), y, f * (d - 0.36 + (k > 0.1 ? 0.3 : 0.03)) + q]; }), r, c.n(6, 4)), white);
    }
    for (const f of [1, -1] as const) c.add(end(f, 0.3), glass, 'glass');
    // Benches of sand colour, and a wheel to hold.
    c.add(slab(1.7, 0.06, 4.0, 0.02).at(0, 0.72, -0.1), { color: tone(KIT.ink, 0.04) });
    for (const z of [0.86, -0.38, -1.46]) {
      c.add(slab(1.6, 0.16, 0.5, 0.06, [1, 1, 1], 1).at(0, 0.9, z), { color: KIT.sand });
      c.add(slab(1.6, 0.56, 0.13, 0.055, [1, 1, 1], 1).tip(-9).at(0, 1.2, z - 0.3), { color: KIT.sand });
    }
    c.add(hoop(0.18, 0.022, c.n(16, 8), c.n(5, 3)).tip(55).at(0.42, 1.24, 1.42), { color: KIT.ink });
    c.add(slab(1.62, 0.16, 0.3, 0.06).at(0, 1.13, 1.72), { color: tone(KIT.ink, 0.06) });
    // The face of it: lamps, a grille, bumpers.
    for (const s of [-1, 1]) {
      lampOf(c, [s * 0.68, 0.86, 2.27], 0.155, lch(0.96, 0.05, 92));
      c.add(ball([0.09, 0.075, 0.05], c.n(3, 1)).at(s * 0.9, 0.86, 2.14), { color: lch(0.75, 0.16, 62), shine: 0.3 });
      c.add(slab(0.13, 0.34, 0.06, 0.025).at(s * 0.84, 0.92, -2.27), { color: lch(0.58, 0.19, 28), dusk: 0.7, shine: 0.3 });
      c.add(tube(curve<V3>([[s * 0.93, 1.28, 1.42], [s * 1.12, 1.36, 1.5], [s * 1.12, 1.5, 1.5]], 5), 0.018, 4), { color: KIT.ink });
      c.add(slab(0.06, 0.22, 0.14, 0.03).at(s * 1.13, 1.45, 1.5), { color: KIT.ink });
      for (const z of [-0.02, 0.68]) c.add(slab(0.03, 0.035, 0.16, 0.012).at(s * 0.99, 1.02, z), CHROME);
    }
    c.add(slab(0.94, 0.2, 0.07, 0.03).at(0, 0.87, 2.305), { color: KIT.ink });
    for (let k = 0; k < c.n(3, 0); k++) c.add(slab(0.88, 0.022, 0.03, 0.008).at(0, 0.81 + k * 0.06, 2.345), CHROME);
    for (const z of [2.27, -2.27]) c.add(tube(curve<V3>([[-0.95, 0.5, z * 0.93], [-0.7, 0.5, z * 1.02], [0.7, 0.5, z * 1.02], [0.95, 0.5, z * 0.93]], c.n(10, 5)), 0.085, c.n(8, 5)), { color: tone(KIT.ink, 0.08) });
    c.add(slab(0.5, 0.13, 0.03, 0.012).at(0, 0.52, 2.415), { color: KIT.bone });
    // Where it goes, over the glass.
    if (c.detail) { c.add(slab(1.3, 0.2, 0.03, 0.03).tip(-8).at(0, 1.93, 1.63), { color: KIT.sun }); word(c, 'LARGO', [0, 1.932, 1.655], 0.13, 1.1, { color: KIT.ink, open: 1 }); }
    // Everything that did not fit inside goes on the roof.
    for (const s of [-1, 1]) { c.add(tube([[s * 0.55, 2.24, 0.7], [s * 0.55, 2.24, -1.5]], 0.025, 5), CHROME); for (const z of [0.6, -0.4, -1.4]) c.add(tube([[s * 0.55, 2.08, z], [s * 0.55, 2.24, z]], 0.02, 4), CHROME); }
    for (const z of [0.55, -0.1, -0.75, -1.4]) c.add(tube([[-0.56, 2.24, z], [0.56, 2.24, z]], 0.02, 4), CHROME);
    for (const x of [-0.94, 0.94]) for (const z of [-1.45, 1.4]) {
      wheel(c, [x * 0.93, 0.36, z], 0.36, 0.24);
      c.add(hoop(0.43, 0.05, c.n(16, 8), c.n(5, 3), [-8, 188]).lean(90).at(x * 1.02, 0.4, z), blue);
    }
    c.box([1.95, 0.8, 4.6], [0, 0.72, 0], { round: 0.25 });
    c.box([1.8, 1.0, 4.0], [0, 1.6, -0.25], { round: 0.25 });
    c.spots.driver = { at: [0.42, 0.98, 0.9], turn: 0 };
    for (const [k, x, z] of [[1, -0.42, 0.9], [2, 0.42, -0.34], [3, -0.42, -0.34]]) c.spots[`seat${k}`] = { at: [x, 0.98, z], turn: 0 };
  }),
  piece('rides', 'car.buggy', ['Buggy', 'Buggy'], 'buggy carro areia praia corrida duna car sand beach race dune', [2.2, 1.75, 3.2], { color: 'coral', does: { rides: { speed: 17, seats: 2, kind: 'car' } } }, (c) => {
    const p = dyed(0, { shine: 0.35 });
    const n = c.n(40, 18);
    hull(c, [[0.4, 0.55, 1.15, 0.25], [0.46, 0.62, 1.28, 0.3], [0.62, 0.66, 1.34, 0.32], [0.74, 0.62, 1.3, 0.32]], n, p);
    // The nose, and what the engine is under.
    c.add(ball([0.58, 0.3, 0.62], c.n(6, 3)).at(0, 0.72, 0.95), p);
    c.add(ball([0.5, 0.34, 0.42], c.n(6, 3)).at(0, 0.8, -1.05), p);
    c.add(ball([0.52, 0.12, 0.62], c.n(4, 2)).at(0, 0.74, -0.12), { color: tone(KIT.ink, 0.04) });
    for (const x of [-0.27, 0.27]) {
      c.add(slab(0.42, 0.12, 0.44, 0.05, [1, 1, 1], 1).at(x, 0.76, -0.08), { color: KIT.sand });
      c.add(slab(0.42, 0.62, 0.13, 0.055, [1, 1, 1], 1).tip(-13).at(x, 1.06, -0.36), { color: KIT.sand });
      for (const y of [0.95, 1.12]) c.add(slab(0.36, 0.03, 0.02, 0.008).tip(-13).at(x, y, -0.27 - (y - 0.95) * 0.22), { color: tone(KIT.sand, -0.12) });
    }
    // A cage of tubes over it.
    const bar: Paint = { color: KIT.bone, shine: 0.25 };
    for (const s of [-1, 1]) {
      c.add(tube(curve<V3>([[s * 0.6, 0.72, 0.52], [s * 0.54, 1.25, 0.28], [s * 0.5, 1.66, -0.12], [s * 0.5, 1.68, -0.5], [s * 0.56, 1.2, -0.95], [s * 0.6, 0.72, -1.25]], c.n(18, 8)), 0.04, c.n(7, 4)), bar);
      c.add(tube([[s * 0.5, 1.68, -0.5], [s * 0.6, 0.74, -0.55]], 0.035, c.n(6, 4)), bar);
      lampOf(c, [s * 0.36, 0.92, 1.35], 0.12, lch(0.96, 0.05, 92));
      c.add(hoop(0.12, 0.022, c.n(16, 8), c.n(5, 3)).tip(90).at(s * 0.36, 0.92, 1.37), CHROME);
      c.add(tube([[s * 0.5, 0.52, 0.95], [s * 0.86, 0.45, 0.98]], 0.04, 5), CHROME);
      c.add(tube([[s * 0.5, 0.55, -0.98], [s * 0.86, 0.5, -0.98]], 0.05, 5), CHROME);
    }
    for (const z of [-0.12, -0.5]) c.add(tube([[-0.5, 1.67, z], [0.5, 1.67, z]], 0.035, c.n(6, 4)), bar);
    c.add(hoop(0.16, 0.022, c.n(18, 9), c.n(5, 3)).tip(62).at(0.27, 1.06, 0.36), { color: KIT.ink });
    c.add(tube([[0.27, 1.05, 0.38], [0.27, 0.86, 0.62]], 0.022, 4), { color: KIT.ink });
    for (const s of [-1, 1]) { wheel(c, [s * 0.88, 0.37, 0.98], 0.37, 0.27, { color: KIT.sun, shine: 0.3 }); wheel(c, [s * 0.9, 0.44, -0.98], 0.44, 0.36, { color: KIT.sun, shine: 0.3 }); }
    c.add(tube(curve<V3>([[-0.45, 0.42, 1.42], [0, 0.42, 1.56], [0.45, 0.42, 1.42]], c.n(8, 4)), 0.045, c.n(6, 4)), CHROME);
    c.add(tube([[0.2, 0.7, -1.4], [0.24, 0.98, -1.62]], 0.05, c.n(7, 4)), CHROME);
    c.box([1.3, 0.5, 2.7], [0, 0.62, 0], { round: 0.15 });
    for (const s of [-1, 1]) for (const z of [0.98, -0.98]) c.box([0.34, 0.8, 0.8], [s * 0.89, 0.42, z], { round: 0.2 });
    c.spots.driver = { at: [0.27, 0.84, 0.0], turn: 0 };
    c.spots.seat1 = { at: [-0.27, 0.84, 0.0], turn: 0 };
  }),
  piece('rides', 'moto.kupapata', ['Kupapata', 'Three-wheeler'], 'kupapata kaleluia motorizada três rodas caixa carga moto three wheels cargo trike', [1.65, 1.55, 3.65], { color: 'coral', does: { rides: { speed: 11, seats: 3, kind: 'car' } } }, (c) => {
    const p = dyed(0, { shine: 0.35 });
    // In front, half of a motorbike.
    wheel(c, [0, 0.36, 1.32], 0.36, 0.14, CHROME);
    c.add(hoop(0.42, 0.075, c.n(14, 7), c.n(6, 4), [22, 165]).size(1, 1.5, 1).lean(90).at(0, 0.38, 1.32), p);
    for (const s of [-1, 1]) {
      c.add(tube([[s * 0.12, 0.36, 1.34], [s * 0.11, 1.12, 0.98]], 0.036, c.n(6, 4)), CHROME);
      c.add(tube(curve<V3>([[0, 1.18, 0.95], [s * 0.2, 1.24, 0.96], [s * 0.42, 1.22, 0.8]], c.n(6, 3)), 0.022, c.n(5, 3)), CHROME);
      c.add(tube([[s * 0.36, 1.225, 0.86], [s * 0.5, 1.21, 0.75]], 0.034, c.n(6, 4)), { color: KIT.ink });
      c.add(tube([[s * 0.24, 1.25, 0.92], [s * 0.33, 1.46, 0.9]], 0.01, 3), CHROME);
      c.add(ball([0.075, 0.052, 0.018], c.n(3, 1)).at(s * 0.35, 1.49, 0.9), CHROME);
    }
    c.add(ball([0.15, 0.15, 0.13], c.n(4, 2)).at(0, 1.03, 1.14), p);
    lampOf(c, [0, 1.03, 1.24], 0.12, lch(0.96, 0.05, 92));
    c.add(ball([0.2, 0.185, 0.36], c.n(6, 3)).at(0, 0.98, 0.5), p);
    c.add(ball([0.185, 0.09, 0.4], c.n(5, 2)).at(0, 0.98, -0.08), { color: tone(KIT.ink, 0.03) });
    c.add(slab(0.3, 0.32, 0.42, 0.08, [1, 1, 1], 1).at(0, 0.56, 0.4), { color: lch(0.6, 0.012, 260), shine: 0.45 });
    if (c.detail) for (let k = 0; k < 4; k++) c.add(slab(0.36, 0.022, 0.36, 0.01).at(0, 0.48 + k * 0.06, 0.4), { color: lch(0.66, 0.012, 260), shine: 0.45 });
    c.add(tube(curve<V3>([[0.14, 0.5, 0.55], [0.22, 0.34, 0.3], [0.22, 0.34, -0.5]], c.n(7, 4)), 0.04, c.n(6, 4)), CHROME);
    c.add(tube([[0, 0.62, 0.85], [0, 0.45, 0.2], [0, 0.45, -0.7]], 0.05, c.n(6, 4)), { color: KIT.ink });
    // Behind, a box for everything: cement, goats, a wedding.
    for (const s of [-1, 1]) wheel(c, [s * 0.7, 0.34, -0.95], 0.34, 0.17, { color: KIT.sun, shine: 0.3 });
    c.add(tube([[-0.7, 0.34, -0.95], [0.7, 0.34, -0.95]], 0.045, 6), CHROME);
    c.add(slab(1.32, 0.09, 1.72, 0.03, [2, 1, 2]).at(0, 0.66, -0.95), wood(0.02));
    for (const s of [-1, 1]) {
      c.add(slab(0.06, 0.38, 1.72, 0.025, [1, 1, 2]).at(s * 0.65, 0.9, -0.95), p);
      c.add(slab(0.08, 0.05, 1.76, 0.02).at(s * 0.65, 1.11, -0.95), { color: KIT.sun });
      if (c.detail) for (let k = 0; k < 4; k++) c.add(plate([[0, 0.1], [0.075, 0], [0, -0.1], [-0.075, 0]], 0.02, 0.006).tip(90).turn(90).at(s * 0.69, 0.9, -1.55 + k * 0.4), { color: k % 2 ? KIT.sun : KIT.bone, open: 1 });
    }
    for (const z of [-0.1, -1.8]) c.add(slab(1.3, 0.38, 0.06, 0.025, [2, 1, 1]).at(0, 0.9, z), p);
    for (const s of [-1, 1]) c.add(slab(0.12, 0.09, 0.04, 0.02).at(s * 0.5, 0.78, -1.85), { color: lch(0.58, 0.19, 28), dusk: 0.7 });
    // Two sacks that are always there.
    for (const [x, z, t] of [[-0.3, -1.4, 20], [0.28, -1.45, -12]]) c.add(ball([0.27, 0.17, 0.36], c.n(5, 2)).rough(0.05, 0.2, 5).turn(t).at(x, 0.84, z), { color: tone(KIT.sand, -0.04 + x * 0.06) });
    c.box([1.4, 0.55, 1.8], [0, 0.8, -0.95], { round: 0.08 });
    c.box([0.45, 0.75, 1.7], [0, 0.72, 0.7], { round: 0.12 });
    c.spots.driver = { at: [0, 1.08, 0.0], turn: 0 };
    c.spots.seat1 = { at: [-0.3, 0.74, -0.6], turn: 180 };
    c.spots.seat2 = { at: [0.3, 0.74, -0.6], turn: 180 };
  }),
  piece('rides', 'boat.dongo', ['Dongo', 'Dugout canoe'], 'dongo canoa piroga pesca rio mar boat canoe dugout fishing river', [1, 0.75, 5], { does: { rides: { speed: 6, seats: 2, kind: 'boat' } } }, (c) => {
    // One trunk, hollowed out: thick below, thin at its edge, with both ends drawn up.
    const [n, m] = [c.n(12, 6), c.n(22, 10)];
    const L = 2.5;
    const wide = (z: number) => 0.44 * pow(max(0, 1 - pow(abs(z) / L, 2.6)), 0.62) + 0.015;
    const keel = (z: number) => 0.42 * pow(abs(z) / L, 3.2);
    const edge = (z: number) => 0.46 + 0.24 * pow(abs(z) / L, 3);
    const skin = (k: number, up: number) => sheet((u, v) => { const z = lerp(L * k, -L * k, v); const a = (u - 0.5) * PI; const w = wide(z / k) * k; return [sin(a) * w, lerp(edge(z), keel(z) + up, pow(cos(a), 0.62)), z]; }, n, m);
    c.add(skin(1, 0).flip(), wood(0.0));
    c.add(skin(0.93, 0.075), wood(-0.07));
    for (const s of [-1, 1]) c.add(tube(Array.from({ length: c.n(19, 9) }, (_, k): V3 => { const z = lerp(L * 0.985, -L * 0.985, k / (c.n(19, 9) - 1)); return [s * wide(z) * 0.965, edge(z) + 0.005, z]; }), 0.034, c.n(6, 4)), wood(0.07));
    for (const z of [0.85, -0.75]) c.add(slab(0.84 * (wide(z) / 0.44), 0.05, 0.24, 0.018).at(0, 0.4, z), wood(0.1));
    // Painted signs at the bow, and the paddle inside.
    if (c.detail) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 1.05 + k * 0.24; c.add(ball([0.018, 0.07, 0.055], 1).at(s * (wide(z) * 0.985 + 0.004), 0.4 + 0.02 * k, z), { color: [KIT.sun, KIT.bone, KIT.coral, KIT.bone][k], open: 1 }); }
    c.add(tube([[0.16, 0.44, 1.2], [0.1, 0.4, -0.9]], 0.022, c.n(6, 4)), wood(0.12));
    c.add(ball([0.09, 0.016, 0.24], c.n(4, 2)).at(0.09, 0.4, -1.1), { color: KIT.sun });
    c.box([0.8, 0.42, 4.2], [0, 0.24, 0], { round: 0.15 });
    c.spots.driver = { at: [0, 0.44, -0.75], turn: 0 };
    c.spots.seat1 = { at: [0, 0.44, 0.85], turn: 0 };
  }),
  piece('rides', 'boat.small', ['Barco de pesca', 'Fishing boat'], 'barco pesca mar chata motor remos boat fishing sea', [1.85, 1.2, 4.65], { color: 'sea', does: { rides: { speed: 10, seats: 4, kind: 'boat' } } }, (c) => {
    const [n, m] = [c.n(16, 8), c.n(20, 9)];
    const wide = (z: number) => (z > -0.2 ? 0.86 * pow(max(0, 1 - pow((z + 0.2) / 2.45, 2.3)), 0.6) : 0.86 - 0.1 * pow((-0.2 - z) / 1.9, 2)) + 0.012;
    const edge = (z: number) => 0.72 + 0.3 * pow(max(0, (z + 0.6) / 2.85), 2.2);
    const keel = (z: number) => 0.5 * pow(max(0, (z + 0.2) / 2.45), 3.4);
    const [a, b] = [2.24, -2.1];
    const skin = (k: number, up: number) => sheet((u, v) => { const z = lerp(a * k, b, v); const q = (u - 0.5) * 2; const w = wide(z) * k; const s = Math.sign(q) * pow(abs(q), 0.75); const side = pow(abs(q), 2.6); return [s * w * (0.72 + 0.28 * side), lerp(keel(z) + up, edge(z), side), z]; }, n, m);
    const band = (y: number, z: number) => edge(z) - y;
    c.add(skin(1, 0).flip(), { color: ([, y, z]) => (band(y, z) < 0.15 ? lch(0.955, 0.008, 90) : lch(0.95, 0.006, 90)), tint: ([, y, z]) => 0.5 + (band(y, z) - 0.17) * 6, shine: 0.14 });
    c.add(skin(0.955, 0.09), { color: ([x, y, z]) => tone(KIT.sand, -0.02 + 0.02 * sin(z * 24) + 0 * (x + y)) });
    // The stern is flat.
    c.add(new Shape(Array.from({ length: n + 1 }, (_, k) => { const q = (k / n - 0.5) * 2; const w = wide(b); const s = Math.sign(q) * pow(abs(q), 0.75); const side = pow(abs(q), 2.6); return [s * w * (0.72 + 0.28 * side), lerp(keel(b), edge(b), side), b]; }).flat().concat([0, edge(b), b]), Array.from({ length: n }, (_, k) => [n + 1, k + 1, k]).flat()), dyed(-0.02));
    for (const s of [-1, 1]) c.add(tube(Array.from({ length: c.n(17, 8) }, (_, k): V3 => { const z = lerp(a * 0.99, b, k / (c.n(17, 8) - 1)); return [s * wide(z), edge(z) + 0.01, z]; }), 0.05, c.n(7, 4)), wood(0.06));
    c.add(tube([[-wide(b), edge(b) + 0.01, b], [wide(b), edge(b) + 0.01, b]], 0.05, c.n(7, 4)), wood(0.06));
    for (const z of [-1.35, -0.2, 0.95]) c.add(slab(wide(z) * 1.9, 0.06, 0.32, 0.022).at(0, 0.5, z), wood(0.1));
    // An eye on each side, to find the way home.
    for (const s of [-1, 1]) { const z = 1.45; const x = s * (wide(z) * 0.975 + 0.012); c.add(ball([0.018, 0.085, 0.12], c.n(3, 1)).turn(s * -24).at(x, edge(z) - 0.27, z), { color: KIT.snow, open: 1 }); c.add(ball([0.02, 0.045, 0.045], c.n(3, 1)).turn(s * -24).at(x + s * 0.01, edge(z) - 0.27, z), { color: KIT.ink, open: 1 }); }
    // The engine at the back, and nets in the bow.
    c.add(slab(0.3, 0.4, 0.34, 0.1, [1, 1, 1], c.n(2, 1)).at(0, 1.02, b - 0.14), { color: KIT.coral, shine: 0.3 });
    c.add(tube([[0, 0.85, b - 0.12], [0, 0.05, b - 0.16]], 0.065, c.n(7, 4)), { color: tone(KIT.ink, 0.06) });
    c.add(tube([[0.05, 1.02, b + 0.05], [0.16, 1.1, b + 0.55]], 0.026, c.n(6, 4)), { color: KIT.ink });
    c.add(ball([0.34, 0.17, 0.3], c.n(5, 2)).rough(0.09, 0.12, 3).at(0, 0.62, 1.5), { color: lch(0.68, 0.1, 165) });
    for (const [x, z, col] of [[0.15, 1.62, KIT.coral], [-0.16, 1.4, KIT.sun]] as const) c.add(ball(0.075, c.n(3, 1)).at(x, 0.8, z), { color: col });
    c.box([1.55, 0.6, 3.6], [0, 0.32, -0.25], { round: 0.2 });
    c.spots.driver = { at: [0.12, 0.55, -1.35], turn: 0 };
    for (const [k, x, z] of [[1, -0.35, -0.2], [2, 0.35, -0.2], [3, 0, 0.95]]) c.spots[`seat${k}`] = { at: [x, 0.55, z], turn: 0 };
  }),
  piece('rides', 'glider', ['Asa', 'Glider'], 'asa delta planar voar papagaio glider wing fly glide', [4.6, 1.9, 2.4], { color: 'main', stands: false, does: { rides: { speed: 12, seats: 1, kind: 'kite' } } }, (c) => {
    // A cloth of two halves over a frame, to hang from.
    const [n, m] = [c.n(12, 6), c.n(8, 4)];
    for (const s of [-1, 1])
      c.add(
        sheet((u, v) => { const x = u; const nose = 1.15 - x * 1.75; const tail = -0.75 - 0.5 * x + 0.22 * sin(x * PI * 3); return [s * x * 2.25, 1.78 - 0.24 * x * x - 0.1 * sin(v * PI) * (1 - x * 0.5) + 0.16 * sin(v * PI) * sin(x * PI), lerp(nose, tail, s > 0 ? v : 1 - v)]; }, n, m, 0.018),
        { color: lch(0.95, 0.006, 90), tint: ([x]) => clampv(0.5 + (abs(abs(x) - 1.35) - 0.28) * 7), sway: ([x, , z]) => 0.13 * smooth(0.4, 2.2, abs(x)) * smooth(0.6, -1, z) },
        'leaf',
      );
    const bar: Paint = { color: KIT.bone, shine: 0.2 };
    for (const s of [-1, 1]) c.add(tube([[0, 1.8, 1.16], [s * 2.26, 1.55, -0.6]], 0.032, c.n(6, 4)), bar);
    c.add(tube([[0, 1.81, 1.16], [0, 1.79, -0.78]], 0.032, c.n(6, 4)), bar);
    c.add(tube([[-1.15, 1.7, 0.2], [1.15, 1.7, 0.2]], 0.026, c.n(6, 4)), bar);
    for (const s of [-1, 1]) c.add(tube([[0, 1.76, 0.25], [s * 0.42, 0.12, 0.3]], 0.024, c.n(6, 4)), bar);
    c.add(tube([[-0.46, 0.12, 0.3], [0.46, 0.12, 0.3]], 0.034, c.n(7, 4)), { color: KIT.coral });
    c.box([4.2, 0.16, 1.7], [0, 1.72, 0.1], { round: 0.05 });
    c.spots.hold = { at: [0, 0.12, 0.3] };
  }),
];
const clampv = (v: number) => min(1, max(0, v));
void [blade, block, circle, hypot, mix, vase, smooth];
