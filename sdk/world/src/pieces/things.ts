import { BONE, dyed, WOOD } from './play.ts';
import { KIT, PI, Shape, TAU, abs, ball, blade, block, circle, cos, curve, heart, hoop, hypot, lathe, lch, lerp, max, mix, piece, plate, pow, sin, slab, smooth, star, tone, tube, vase, type Piece, type V3 } from './tools.ts';

const GOLD = lch(0.85, 0.145, 86);
/** What is taken floats at the height of a hand, and turns by itself. */
const FLOATS: V3 = [0, 0.55, 0];

export const THINGS: Piece[] = [
  piece('things', 'coin', ['Moeda', 'Coin'], 'moeda ouro ponto apanhar kwanza coin gold point take', [0.64, 0.9, 0.2], { color: 'sun', stands: false, does: { take: { gives: { moedas: 1 }, back: 8 } } }, (c) => {
    c.turning({ around: 'y', in: 2.6, at: FLOATS }, () => {
      const n = c.n(26, 12);
      c.add(lathe([[0, -0.028], [0.22, -0.028], [0.235, -0.048], [0.275, -0.058], [0.31, -0.042], [0.32, 0], [0.31, 0.042], [0.275, 0.058], [0.235, 0.048], [0.22, 0.028], [0, 0.028]], n).tip(90).at(...FLOATS), dyed(0, { shine: 0.9, glow: 0.22, open: 1 }));
      for (const s of [-1, 1]) c.add(plate(star(0.14, 0.065, 4, c.n(2, 1)), 0.05, 0.02).tip(90).at(FLOATS[0], FLOATS[1], s * 0.028), dyed(0.04, { shine: 0.9, glow: 0.4, open: 1 }));
    });
  }),
  piece('things', 'gem', ['Pedra preciosa', 'Gem'], 'joia diamante cristal pedra gem jewel diamond', [0.5, 0.8, 0.55], { color: 'mint', stands: false, does: { take: { gives: { joias: 1 } } } }, (c) => {
    c.turning({ around: 'y', in: 4, at: FLOATS }, () => {
      const cut = (r: number, y: number, k: number) => Array.from({ length: 6 }, (_, i): V3 => [sin(((i + k) / 6) * TAU) * r, y, cos(((i + k) / 6) * TAU) * r]);
      const rows = [cut(0.012, -0.36, 0), cut(0.285, 0.05, 0), cut(0.285, 0.12, 0), cut(0.18, 0.27, 0)];
      const p: number[] = [];
      const i: number[] = [];
      // Every face has its own points, or it would look like a pebble. Its edges are round all the same, by the light.
      const face = (...q: V3[]) => {
        const at = p.length / 3;
        const m = q.reduce<V3>((s, v) => [s[0] + v[0] / q.length, s[1] + v[1] / q.length, s[2] + v[2] / q.length], [0, 0, 0]);
        for (const v of q) p.push(...v.map((x, a) => lerp(x, m[a], 0.07)));
        for (let k = 1; k + 1 < q.length; k++) i.push(at, at + k, at + k + 1);
      };
      for (let r = 0; r + 1 < rows.length; r++)
        for (let k = 0; k < 6; k++) {
          const [a, b, d, e] = [rows[r][k], rows[r][(k + 1) % 6], rows[r + 1][k], rows[r + 1][(k + 1) % 6]];
          face(a, b, e, d);
        }
      face(...rows[3]);
      c.add(new Shape(p, i).at(...FLOATS), dyed(-0.04, { shine: 0.62, glow: 0.18, open: 1 }));
      // Between the faces there is a line of light, which is what a cut stone is known by.
      const q = new Shape([], []);
      rows.forEach((r) => r.forEach((v) => q.p.push(v[0] * 0.985, v[1] * 0.985, v[2] * 0.985)));
      for (let r = 0; r + 1 < rows.length; r++) for (let k = 0; k < 6; k++) {
        const [a, b] = [r * 6 + k, r * 6 + ((k + 1) % 6)];
        q.i.push(a, b, b + 6, a, b + 6, a + 6);
      }
      for (let k = 1; k < 5; k++) q.i.push(18, 18 + k, 19 + k);
      c.add(q.at(...FLOATS), dyed(0.04, { shine: 0.3, glow: 0.75, open: 1 }));
    });
  }),
  piece('things', 'star', ['Estrela', 'Star'], 'estrela prémio brilho star prize shine', [0.9, 1.1, 0.35], { color: 'sun', stands: false, does: { take: { gives: { estrelas: 1 } } } }, (c) => {
    c.turning({ around: 'y', in: 3.4, at: FLOATS }, () => {
      c.add(plate(star(0.45, 0.25, 5, c.n(3, 2)), 0.17, 0.07, [0, 0], 0.085).tip(90).turn(180).at(...FLOATS), dyed(0, { shine: 0.45, glow: 0.4, open: 1 }));
      if (c.detail) for (const x of [-0.075, 0.075]) for (const s of [-1, 1]) c.add(ball([0.026, 0.045, 0.02], 2).at(x, FLOATS[1] + 0.02, s * 0.168), { color: KIT.ink, shine: 0.5, open: 1 });
    });
  }),
  piece('things', 'key', ['Chave', 'Key'], 'chave abrir porta key open door', [0.45, 1.1, 0.14], { color: 'sun', stands: false, does: { take: { gives: { chaves: 1 } } } }, (c) => {
    c.turning({ around: 'y', in: 3, at: FLOATS }, () => {
      const y = FLOATS[1];
      const gold = dyed(0, { shine: 0.86, glow: 0.2, open: 1 });
      for (const [dx, dy] of [[0, 0.33], [-0.105, 0.2], [0.105, 0.2]]) c.add(hoop(0.085, 0.036, c.n(16, 8), c.n(7, 4)).tip(90).at(dx, y + dy, 0), gold);
      c.add(tube([[0, y + 0.16, 0], [0, y - 0.36, 0]], 0.042, c.n(8, 5)), gold);
      c.add(slab(0.17, 0.075, 0.06, 0.025).at(0.1, y - 0.31, 0), gold);
      c.add(slab(0.13, 0.075, 0.06, 0.025).at(0.08, y - 0.18, 0), gold);
      c.add(ball(0.065, c.n(3, 1)).at(0, y + 0.13, 0), gold);
    });
  }),
  piece('things', 'heart', ['Coração', 'Heart'], 'coração vida amor heart life love', [0.9, 0.95, 0.35], { color: 'coral', stands: false, does: { take: { gives: { vidas: 1 } } } }, (c) => {
    c.turning({ around: 'y', in: 3, at: FLOATS }, () => {
      c.add(plate(heart(0.4, c.n(36, 16)), 0.2, 0.085, [0, 0.04], 0.07).tip(90).lean(180).turn(0).at(...FLOATS), dyed(0, { shine: 0.4, glow: 0.3, open: 1 }));
    });
  }),
  piece('things', 'ball.beach', ['Bola de praia', 'Beach ball'], 'bola praia chutar rolar ball beach kick roll', [1, 1, 1], { color: 'main', body: { kilos: 1.2, bounce: 0.75, slide: 0.4 } }, (c) => {
    for (let k = 0; k < 6; k++)
      c.add(
        lathe(Array.from({ length: c.n(13, 7) }, (_, j) => { const a = (j / (c.n(13, 7) - 1)) * PI; return [max(0.001, sin(a) * 0.5), 0.5 - cos(a) * 0.5] as const; }), c.n(6, 4), [k * 60, k * 60 + 60]).each((x, y, z) => { const l = hypot(x, y - 0.5, z) * 2 || 1; return [x / l, 0.5 + (y - 0.5) / l, z / l]; }),
        { color: k % 2 ? lch(0.96, 0.006, 90) : lch(0.95, 0.006, 90), tint: k % 2 ? 0 : 1, shine: 0.2, open: ([, y]) => lerp(0.62, 1, smooth(0, 0.5, y)) },
      );
    for (const y of [0.012, 0.988]) c.add(ball([0.085, 0.03, 0.085], c.n(3, 1)).at(0, y, 0), { color: KIT.sun });
    c.ball(0.5, [0, 0.5, 0]);
  }),
  piece('things', 'ball.foot', ['Bola de futebol', 'Football'], 'bola futebol chutar rolar ball football soccer kick', [0.44, 0.44, 0.44], { color: 'main', body: { kilos: 0.45, bounce: 0.66, slide: 0.5 } }, (c) => {
    // The twelve patches are where a ball of five and six sides has them.
    const t = (1 + Math.sqrt(5)) / 2;
    const l = hypot(1, t);
    const spots = [[0, 1, t], [0, 1, -t], [1, t, 0], [-1, t, 0], [t, 0, 1], [-t, 0, 1]].map((v) => v.map((x) => x / l));
    c.add(ball(0.22, c.n(9, 4)).at(0, 0.22, 0), {
      color: lch(0.95, 0.008, 90),
      tint: ([x, y, z]) => 0.5 + (max(...spots.map((s) => abs((x * s[0] + (y - 0.22) * s[1] + z * s[2]) / 0.22))) - 0.925) * 4,
      shine: 0.12,
      open: ([, y]) => lerp(0.6, 1, smooth(0, 0.22, y)),
    });
    c.ball(0.22, [0, 0.22, 0]);
  }),
  piece('things', 'crate', ['Caixote', 'Crate'], 'caixote caixa madeira empurrar crate box wood push', [1, 1, 1], { color: 'wood', body: { kilos: 25, slide: 0.35 } }, (c) => {
    const board = (k: number) => dyed(0, { color: ([x, y, z]) => tone(lch(0.93, 0.03, 80), k + 0.03 * sin(x * 37 + y * 31 + z * 29), 1) });
    // Boards that do not quite meet, in a frame.
    c.add(slab(0.86, 0.86, 0.86, 0.03).at(0, 0.5, 0), dyed(-0.42));
    for (const [turn, tip] of [[0, 0], [90, 0], [180, 0], [270, 0], [0, -90], [0, 90]]) {
      const put = (s: Shape) => s.at(0, 0, 0.455).tip(-tip).turn(turn).at(0, 0.5, 0);
      if (c.detail) for (let k = 0; k < 4; k++) c.add(put(slab(0.21, 0.84, 0.045, 0.014).at(-0.318 + k * 0.212, 0, 0)), board(c.between(-0.08, 0.02)));
      else c.add(put(slab(0.86, 0.86, 0.04, 0.02)), board(-0.03));
      for (const s of [-1, 1]) c.add(put(slab(0.98, 0.15, 0.075, 0.025).at(0, s * 0.415, 0.02)), board(0.02));
    }
    for (const x of [-1, 1]) for (const z of [-1, 1]) c.add(slab(0.15, 0.96, 0.15, 0.035).at(x * 0.42, 0.5, z * 0.42), board(0.04));
    c.box([1, 1, 1], [0, 0.5, 0], { round: 0.05 });
  }),
  piece('things', 'barrel', ['Barril', 'Barrel'], 'barril tambor rolar barrel drum roll', [0.86, 1.1, 0.86], { color: 'main', body: { kilos: 22, slide: 0.35 } }, (c) => {
    const n = c.n(26, 13);
    c.add(vase([[0, 0.02], [0.3, 0.02], [0.35, 0.04], [0.4, 0.3], [0.425, 0.55], [0.4, 0.8], [0.35, 1.06], [0.31, 1.08], [0.3, 1.04], [0, 1.03]], n, c.n(26, 12)).each((x, y, z) => { const k = 1 + 0.012 * pow(abs(sin((Math.atan2(x, z) * n) / 4)), 0.4); return [x * k, y, z * k]; }), dyed(0, { shade: ([x, y, z]) => (y > 1.02 && hypot(x, z) < 0.29 ? 0.8 : 1) }));
    for (const [y, r] of [[0.17, 0.386], [0.4, 0.42], [0.72, 0.418], [0.94, 0.384]]) c.add(hoop(r, 0.026, n, c.n(6, 4)).size(1, 1.35, 1).at(0, y, 0), { color: lch(0.5, 0.02, 60), shine: 0.35 });
    c.post(0.42, 1.08);
  }),
  piece('things', 'gift', ['Presente', 'Gift'], 'presente prenda surpresa festa gift present surprise', [0.9, 1.05, 0.9], { color: 'main', body: { kilos: 4, slide: 0.4 } }, (c) => {
    c.add(block(0.8, 0.6, 0.8, 0.05, [1, 1, 1], c.n(2, 1)), dyed());
    c.add(block(0.88, 0.2, 0.88, 0.05, [1, 1, 1], c.n(2, 1)).at(0, 0.56, 0), dyed(0.03));
    const ribbon = { color: KIT.sun, shine: 0.25 };
    for (const t of [0, 90]) {
      c.add(slab(0.16, 0.57, 0.82, 0.02).at(0, 0.29, 0).turn(t), ribbon);
      c.add(slab(0.17, 0.22, 0.9, 0.02).at(0, 0.66, 0).turn(t), ribbon);
    }
    for (const s of [-1, 1]) c.add(tube(curve<V3>([[0, 0.78, 0], [s * 0.18, 0.99, 0.05], [s * 0.34, 0.95, 0.02], [s * 0.22, 0.82, -0.02], [0, 0.78, 0]], c.n(12, 6)), (u) => 0.05 + 0.03 * sin(u * PI), c.n(7, 4), { flat: 0.5 }), ribbon);
    c.add(ball([0.09, 0.075, 0.09], c.n(3, 1)).at(0, 0.8, 0), ribbon);
    c.box([0.86, 0.78, 0.86], [0, 0.39, 0], { round: 0.05 });
  }),
  piece('things', 'lantern', ['Candeeiro', 'Lantern'], 'candeeiro petróleo luz lanterna lantern oil light', [0.44, 0.75, 0.44], { color: 'clay' }, (c) => {
    c.add(vase([[0, 0], [0.19, 0], [0.21, 0.04], [0.2, 0.12], [0.11, 0.17], [0.13, 0.2], [0.09, 0.22]], c.n(18, 9), c.n(14, 7)), dyed(0, { shine: 0.3 }));
    c.add(vase([[0.1, 0.2], [0.155, 0.28], [0.15, 0.4], [0.1, 0.48]], c.n(16, 8), 8), { color: lch(0.95, 0.05, 90) }, 'glass');
    c.add(ball([0.045, 0.09, 0.045], c.n(3, 1)).each((x, y, z) => [x * (1 - max(0, y) * 5), y, z * (1 - max(0, y) * 5)]).at(0, 0.32, 0), { color: lch(0.88, 0.15, 72), glow: 1, open: 1 });
    c.add(vase([[0.12, 0.47], [0.15, 0.5], [0.09, 0.58], [0.1, 0.62], [0, 0.66]], c.n(16, 8), 8), dyed(0, { shine: 0.3 }));
    for (const s of [-1, 1]) c.add(tube(curve<V3>([[s * 0.19, 0.1, 0], [s * 0.21, 0.32, 0], [s * 0.13, 0.5, 0]], c.n(6, 3)), 0.015, c.n(5, 3)), dyed(-0.05));
    c.add(hoop(0.12, 0.013, c.n(16, 8), c.n(5, 3), [-90, 90]).tip(-90).at(0, 0.62, 0), { color: lch(0.5, 0.02, 60) });
    c.lamps.push({ at: [0, 0.36, 0], color: '#FFB75A', reach: 5 });
    c.post(0.2, 0.66);
  }),
  piece('things', 'balloon', ['Balão', 'Balloon'], 'balão festa voa balloon party float', [0.7, 2, 0.7], { color: 'coral' }, (c) => {
    c.add(ball([0.33, 0.42, 0.33], c.n(6, 3)).each((x, y, z) => [x * (1 - 0.22 * smooth(0.05, -0.42, y)), y, z * (1 - 0.22 * smooth(0.05, -0.42, y))]).at(0, 1.55, 0), dyed(0, { shine: 0.42, sway: 0.5, open: ([, y]) => lerp(0.75, 1, smooth(1.2, 1.7, y)) }), 'body');
    c.add(ball([0.045, 0.035, 0.045], c.n(2, 1)).at(0, 1.115, 0), dyed(-0.05));
    c.add(tube(curve<V3>([[0, 1.1, 0], [0.03, 0.8, 0.02], [-0.03, 0.45, -0.02], [0, 0.02, 0]], c.n(10, 5)), 0.009, 4), { color: BONE });
  }),
  piece('things', 'kite', ['Papagaio', 'Kite'], 'papagaio de papel voar vento kite fly wind', [1.25, 2.5, 0.1], { color: 'main', stands: false }, (c) => {
    const at = (x: number, y: number): V3 => [x, y, 0.1 - abs(x) * 0.16];
    const corner: V3[] = [at(0, 2.5), at(0.6, 2.0), at(0, 1.05), at(-0.6, 2.0)];
    corner.forEach((a, k) => {
      const b = corner[(k + 1) % 4];
      c.add(sheet3([0, 2.0, 0.1], a, b, c.n(4, 2)), { color: k % 2 ? lch(0.93, 0.02, 90) : lch(0.95, 0.006, 90), tint: k % 2 ? 0 : 1, sway: 0.18 }, 'leaf');
    });
    c.add(tube([corner[0], corner[2]], 0.016, 5), { color: WOOD });
    c.add(tube([corner[1], [0, 2.0, 0.1], corner[3]], 0.014, 5), { color: WOOD });
    const tail = curve<V3>([[0, 1.05, 0.1], [0.12, 0.75, 0.05], [-0.1, 0.42, 0.02], [0.08, 0.08, 0]], c.n(14, 7));
    c.add(tube(tail, 0.01, 4), { color: BONE, sway: 0.5 }, 'leaf');
    for (const k of c.detail ? [3, 6, 9, 12] : [2, 5]) for (const s of [-1, 1]) c.add(ball([0.075, 0.04, 0.014], 1).lean(s * 18).at(tail[k][0] + s * 0.065, tail[k][1], tail[k][2]), { color: k % 2 ? KIT.sun : KIT.coral, sway: 0.5 }, 'leaf');
  }),
  piece('things', 'fruit.mango', ['Manga', 'Mango'], 'manga fruta comer mango fruit eat', [0.3, 0.34, 0.3], { body: { kilos: 0.4, bounce: 0.3 } }, (c) => {
    c.add(ball([0.13, 0.155, 0.12], c.n(5, 2)).each((x, y, z) => [x + 0.028 * smooth(0, -0.15, y), y, z]).at(0, 0.155, 0), { color: ([x, y]) => mix(mix(lch(0.8, 0.15, 82), lch(0.62, 0.17, 32), smooth(-0.02, 0.13, x + (y - 0.15) * 0.4)), lch(0.62, 0.12, 125), 0.6 * smooth(0.22, 0.32, y)), shine: 0.22 });
    c.add(tube([[0, 0.3, 0], [0.012, 0.35, 0]], 0.012, 5), { color: WOOD });
    c.add(blade(0.17, 0.055, 60, { rise: 40 }).turn(60).at(0.01, 0.33, 0), { color: KIT.leaf }, 'leaf');
    c.ball(0.14, [0, 0.15, 0]);
  }),
  piece('things', 'fruit.melon', ['Melancia', 'Watermelon'], 'melancia fruta comer melon watermelon fruit', [0.62, 0.52, 0.52], { body: { kilos: 5, bounce: 0.15 } }, (c) => {
    c.add(ball([0.31, 0.255, 0.255], c.n(7, 3)).at(0, 0.255, 0), { color: ([x, y, z]) => { const a = Math.atan2(z, y - 0.255) * 5 + 0.5 * sin(x * 24); return mix(lch(0.44, 0.1, 142), lch(0.8, 0.1, 128), smooth(0.35, 0.75, cos(a) * 0.5 + 0.5)); }, shine: 0.25 });
    c.add(tube(curve<V3>([[0.3, 0.27, 0], [0.35, 0.29, 0.01], [0.37, 0.34, 0.03]], 5), (u) => 0.018 * (1 - 0.5 * u), 5), { color: lch(0.56, 0.09, 120) });
    c.ball(0.255, [0, 0.255, 0]);
  }),
  piece('things', 'fruit.pineapple', ['Ananás', 'Pineapple'], 'ananás abacaxi fruta pineapple fruit', [0.55, 0.7, 0.55], { body: { kilos: 1.5, bounce: 0.15 } }, (c) => {
    const n = c.n(20, 10);
    c.add(vase([[0, 0.01], [0.11, 0.01], [0.165, 0.1], [0.18, 0.24], [0.155, 0.38], [0.09, 0.46], [0, 0.47]], n, c.n(20, 9)).each((x, y, z) => { const a = Math.atan2(x, z); const k = 1 + 0.07 * pow(abs(sin(a * 4 + y * 26)) * abs(sin(a * 4 - y * 26)), 0.6); return [x * k, y, z * k]; }), { color: ([x, y, z]) => { const a = Math.atan2(x, z); return tone(lch(0.7, 0.14, 72), -0.13 + 0.2 * pow(abs(sin(a * 4 + y * 26)) * abs(sin(a * 4 - y * 26)), 0.5)); } });
    for (let r = 0; r < 3; r++) for (let k = 0; k < c.n(8, 4); k++) c.add(blade(0.36 - r * 0.05, 0.075, 58 - r * 22, { rise: 58 + r * 12, steps: c.n(4, 2) }).turn((k / c.n(8, 4)) * 360 + r * 22).at(0, 0.44, 0), { color: ([, y]) => mix(lch(0.46, 0.09, 145), lch(0.68, 0.12, 132), smooth(0.44, 0.8, y)), sway: 0.15 }, 'leaf');
    c.post(0.17, 0.46);
  }),
  piece('things', 'cup', ['Taça', 'Cup'], 'taça troféu prémio vencer campeão cup trophy win', [1.05, 1.15, 0.7], { color: 'sun' }, (c) => {
    const gold = dyed(0, { shine: 0.9, glow: 0.1 });
    c.add(block(0.5, 0.2, 0.5, 0.05), { color: tone(WOOD, -0.06) });
    c.add(vase([[0, 0.2], [0.18, 0.2], [0.17, 0.26], [0.06, 0.34], [0.06, 0.44], [0.12, 0.5], [0.28, 0.66], [0.335, 0.9], [0.35, 1.12], [0.36, 1.15], [0.33, 1.15], [0.3, 1.0], [0, 0.7]], c.n(28, 14), c.n(34, 15)), gold);
    for (const s of [-1, 1]) c.add(tube(curve<V3>([[s * 0.31, 1.03, 0], [s * 0.47, 1.04, 0], [s * 0.47, 0.8, 0], [s * 0.26, 0.64, 0]], c.n(11, 6)), 0.034, c.n(7, 4)), gold);
    c.add(plate(star(0.14, 0.072, 5, 2), 0.05, 0.02).tip(90).turn(180).at(0, 0.92, 0.335), { color: BONE, shine: 0.3 });
    c.post(0.34, 1.15);
  }),
];

/** A corner of a cloth between three places. */
function sheet3(a: V3, b: V3, d: V3, n: number): Shape {
  const p: number[] = [];
  const i: number[] = [];
  const at: number[][] = [];
  for (let u = 0; u <= n; u++) {
    at.push([]);
    for (let v = 0; v <= n - u; v++) {
      const [f, g] = [u / n, v / n];
      at[u].push(p.length / 3);
      p.push(...[0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * f + (d[k] - a[k]) * g));
    }
  }
  for (let u = 0; u < n; u++)
    for (let v = 0; v < n - u; v++) {
      i.push(at[u][v], at[u + 1][v], at[u][v + 1]);
      if (v + 1 < n - u) i.push(at[u + 1][v], at[u + 1][v + 1], at[u][v + 1]);
    }
  return new Shape(p, i);
}
void [GOLD, circle];
