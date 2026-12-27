import {
  KIT,
  PI,
  Shape,
  TAU,
  abs,
  atan2,
  ball,
  block,
  blade,
  circle,
  cos,
  curve,
  floor,
  hang,
  hoop,
  hypot,
  lathe,
  lch,
  lerp,
  line3,
  max,
  number,
  oneOf,
  piece,
  plate,
  pow,
  rock,
  sheet,
  sin,
  slab,
  smooth,
  star,
  text,
  tone,
  tube,
  vase,
  yes,
  type Clay,
  type Lab,
  type Paint,
  type Piece,
  type V3,
} from './tools.ts';
import { dyed, outline } from './play.ts';

const wood = (k = 0): Paint => ({ color: ([x, y, z]) => tone(KIT.wood, k + 0.022 * sin(x * 29 + z * 33) + 0.016 * sin(y * 15 + x * 7)) });
const IRON: Paint = { color: tone(KIT.ink, 0.03), shine: 0.12 };
export const BULB: Paint = { color: lch(0.94, 0.09, 84), dusk: 1 };
const LIT = '#FFC36B';

/** A light on a post, with what it stands on. */
function lampAt(c: Clay, at: V3, reach: number, color = LIT) {
  c.lamps.push({ at, color, reach });
}
/** Letters, each made of a few round strokes, for signs. In a square of 1 by 1.4. */
const STROKES: Record<string, string> = {
  A: '0 0 .5 1.4 1 0|.2 .5 .8 .5', B: '0 0 0 1.4 .6 1.4 .9 1.1 .6 .75 0 .75|.6 .75 1 .4 .7 0 0 0', C: '1 1.2 .6 1.4 .1 1.1 0 .7 .1 .3 .6 0 1 .2', D: '0 0 0 1.4 .5 1.4 1 1 1 .4 .5 0 0 0', E: '1 1.4 0 1.4 0 0 1 0|0 .75 .8 .75', F: '1 1.4 0 1.4 0 0|0 .75 .8 .75',
  G: '1 1.2 .6 1.4 .1 1.1 0 .7 .1 .3 .6 0 1 .2 1 .65 .6 .65', H: '0 0 0 1.4|1 0 1 1.4|0 .7 1 .7', I: '.5 0 .5 1.4', J: '.8 1.4 .8 .3 .5 0 .1 .2', K: '0 0 0 1.4|1 1.4 0 .6|.3 .85 1 0', L: '0 1.4 0 0 .9 0', M: '0 0 .05 1.4 .5 .6 .95 1.4 1 0', N: '0 0 0 1.4 1 0 1 1.4',
  O: '.5 0 .1 .25 0 .7 .1 1.15 .5 1.4 .9 1.15 1 .7 .9 .25 .5 0', P: '0 0 0 1.4 .7 1.4 1 1.05 .7 .7 0 .7', Q: '.5 0 .1 .25 0 .7 .1 1.15 .5 1.4 .9 1.15 1 .7 .9 .25 .5 0|.6 .4 1.05 -.1', R: '0 0 0 1.4 .7 1.4 1 1.05 .7 .7 0 .7|.45 .7 1 0', S: '.95 1.2 .5 1.4 .05 1.1 .3 .8 .75 .6 .95 .3 .5 0 0 .2', T: '0 1.4 1 1.4|.5 1.4 .5 0',
  U: '0 1.4 0 .4 .5 0 1 .4 1 1.4', V: '0 1.4 .5 0 1 1.4', W: '0 1.4 .25 0 .5 .9 .75 0 1 1.4', X: '0 0 1 1.4|0 1.4 1 0', Y: '0 1.4 .5 .7 1 1.4|.5 .7 .5 0', Z: '0 1.4 1 1.4 0 0 1 0', '0': '.5 0 .1 .25 0 .7 .1 1.15 .5 1.4 .9 1.15 1 .7 .9 .25 .5 0', '1': '.2 1.1 .55 1.4 .55 0', '2': '0 1.1 .5 1.4 .95 1.05 0 0 1 0', '3': '0 1.4 .9 1.4 .4 .85 .95 .45 .5 0 0 .2',
  '4': '.75 0 .75 1.4 0 .45 1 .45', '5': '.95 1.4 .1 1.4 .05 .8 .6 .85 .95 .45 .5 0 0 .2', '6': '.85 1.4 .2 .8 .05 .35 .5 0 .95 .4 .5 .8 .1 .5', '7': '0 1.4 1 1.4 .4 0', '8': '.5 .75 .1 1.1 .5 1.4 .9 1.1 .5 .75 0 .35 .5 0 1 .35 .5 .75', '9': '.15 0 .8 .6 .95 1.05 .5 1.4 .05 1 .5 .6 .9 .9', '?': '0 1.1 .5 1.4 .95 1.05 .5 .7 .5 .45|.5 .05 .5 0', '!': '.5 1.4 .5 .45|.5 .05 .5 0', '-': '.15 .7 .85 .7', '.': '.5 .05 .5 0', "'": '.5 1.4 .45 1.1',
};
/** A word on something flat that looks ahead: in the middle of `at`, no wider than `wide`. */
export function word(c: Clay, say: string, at: V3, high: number, wide: number, paint: Paint) {
  const plain = [...say.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')].slice(0, 18);
  const step = 1.34;
  const k = Math.min(high / 1.4, wide / max(1, plain.length * step - 0.34));
  plain.forEach((l, i) => {
    const s = STROKES[l];
    if (!s) return;
    const x0 = at[0] + (i * step - (plain.length * step - 0.34) / 2) * k;
    for (const line of s.split('|')) {
      const n = line.split(' ').map(Number);
      const p = Array.from({ length: n.length / 2 }, (_, q): V3 => [x0 + n[q * 2] * k, at[1] + (n[q * 2 + 1] - 0.7) * k, at[2]]);
      c.add(tube(p.length > 4 && c.detail ? curve(p, p.length * 2) : p, 0.115 * k, c.n(5, 3), { flat: 1 }).size(1, 1, 1), paint);
    }
  });
}
/** A chair, a bench: boards on legs. */
function boardsOn(c: Clay, wide: number, y: number, deep: number, many: number, paint: Paint) {
  for (let k = 0; k < many; k++) c.add(slab(wide * c.between(0.985, 1.01), 0.055, (deep / many) * 0.86, 0.018, [c.n(3, 1), 1, 1]).at(0, y, (k - (many - 1) / 2) * (deep / many)), paint);
}

export const STREET: Piece[] = [
  piece('street', 'lamp.street', ['Candeeiro de rua', 'Street lamp'], 'candeeiro poste luz rua noite lamp street light night post', [1.5, 4.2, 0.5], { color: 'ink' }, (c) => {
    const p = dyed(0, { shine: 0.14 });
    c.add(vase([[0, 0], [0.23, 0], [0.24, 0.07], [0.17, 0.14], [0.13, 0.3], [0.15, 0.42], [0.085, 0.56], [0.065, 0.7]], c.n(14, 7), c.n(18, 9)), p);
    c.add(tube([[0, 0.6, 0], [0.006, 2, 0], [0, 3.35, 0]], (u) => lerp(0.066, 0.045, u), c.n(8, 5)), p);
    c.add(tube(curve<V3>([[0, 3.3, 0], [0.02, 3.86, 0], [0.4, 4.12, 0], [0.82, 3.98, 0], [0.86, 3.78, 0]], c.n(14, 6)), 0.036, c.n(7, 4)), p);
    c.add(tube(curve<V3>([[0, 3.1, 0], [0.28, 3.3, 0], [0.32, 3.62, 0], [0.14, 3.72, 0], [0.1, 3.56, 0]], c.n(12, 5)), 0.02, c.n(5, 3)), p);
    c.add(ball([0.075, 0.09, 0.075], c.n(3, 1)).at(0, 3.38, 0), { color: KIT.sun, shine: 0.6 });
    c.add(vase([[0.06, 3.8], [0.1, 3.76], [0.27, 3.6], [0.3, 3.52], [0.27, 3.53]], c.n(16, 8), c.n(9, 4)).flip().at(0.86, 0, 0), p);
    c.add(ball([0.16, 0.17, 0.16], c.n(4, 2)).at(0.86, 3.5, 0), BULB);
    lampAt(c, [0.86, 3.45, 0], 8);
    c.post(0.13, 3.8);
  }),
  piece('street', 'bench', ['Banco', 'Bench'], 'banco sentar jardim praça bench seat sit garden square', [2, 0.95, 0.75], { color: 'leaf', does: { sits: {} } }, (c) => {
    const p = dyed(-0.01);
    boardsOn(c, 1.9, 0.47, 0.5, 4, p);
    for (let k = 0; k < 3; k++) c.add(slab(1.9, 0.105, 0.045, 0.018, [c.n(3, 1), 1, 1]).tip(-11).at(0, 0.64 + k * 0.13, -0.27 - k * 0.026), p);
    for (const x of [-0.78, 0.78]) {
      c.add(tube(curve<V3>([[x, 0, 0.27], [x, 0.24, 0.17], [x, 0.44, 0.22], [x, 0.45, -0.18], [x, 0.7, -0.32], [x, 0.97, -0.37]], c.n(14, 7)), 0.032, c.n(6, 4)), IRON);
      c.add(tube(curve<V3>([[x, 0, -0.32], [x, 0.24, -0.19], [x, 0.45, -0.18]], c.n(6, 3)), 0.032, c.n(6, 4)), IRON);
      c.add(tube(curve<V3>([[x, 0.46, 0.22], [x, 0.7, 0.25], [x, 0.7, 0], [x, 0.68, -0.31]], c.n(9, 4)), 0.026, c.n(6, 4)), IRON);
    }
    c.box([1.95, 0.5, 0.56], [0, 0.25, 0], { round: 0.04 });
    c.box([1.95, 0.5, 0.08], [0, 0.74, -0.31], { round: 0.03 });
    c.spots.left = { at: [-0.5, 0.5, 0.02], turn: 0 };
    c.spots.right = { at: [0.5, 0.5, 0.02], turn: 0 };
  }),
  piece('street', 'sign', ['Tabuleta', 'Sign'], 'tabuleta placa sinal escrever nome seta sign board name write arrow', [1.7, 2.2, 0.3], { color: 'bone', options: { text: text(['Texto', 'Text'], 18, 'LARGO'), arrow: oneOf(['Seta', 'Arrow'], { none: ['Nenhuma', 'None'], left: ['Esquerda', 'Left'], right: ['Direita', 'Right'] }, 'none') } }, (c, w) => {
    c.add(tube([[0, -0.1, 0], [0.012, 1.1, 0], [0, 2.1, 0]], 0.075, c.n(8, 5)), wood(-0.02));
    c.add(ball([0.1, 0.075, 0.1], c.n(3, 1)).at(0, 2.13, 0), wood(0.03));
    const [l, r] = [w.arrow === 'left' ? 0.3 : 0, w.arrow === 'right' ? 0.3 : 0];
    const face: [number, number][] = [[-0.8 - l * 0.2, 0.28], [0.8 + r * 0.2, 0.28], ...(r ? [[1.12, 0] as [number, number]] : []), [0.8 + r * 0.2, -0.28], [-0.8 - l * 0.2, -0.28], ...(l ? [[-1.12, 0] as [number, number]] : [])];
    c.add(plate(face.flatMap((p, i, all) => { const q = all[(i + 1) % all.length]; return [[lerp(p[0], q[0], 0.06), lerp(p[1], q[1], 0.1)], [lerp(p[0], q[0], 0.94), lerp(p[1], q[1], 0.9)]] as [number, number][]; }), 0.085, 0.03).tip(90).lean(-1.6).at(0, 1.66, 0.1), dyed());
    word(c, String(w.text), [0, 1.66, 0.152], 0.27, 1.38, { color: tone(KIT.ink, 0.02), open: 1 });
    c.post(0.09, 2.1);
    c.box([1.6, 0.56, 0.12], [0, 1.66, 0.09], { round: 0.03 });
  }),
  piece('street', 'post.wires', ['Poste de luz', 'Power pole'], 'poste eletricidade fios bairro luz pole wires electricity', [1.65, 6.3, 0.7], { options: { wires: number(['Fios até', 'Wires, metres'], 0, 30, 0, 1) } }, (c, w) => {
    c.add(tube([[0, -0.2, 0], [0.04, 3, 0], [0, 6.2, 0.02]], (u) => lerp(0.125, 0.085, u), c.n(8, 5)), { color: ([x, y, z]) => tone(KIT.wood, -0.06 + 0.03 * sin(atan2(x, z) * 5 + y * 2)) });
    const tops: V3[] = [];
    for (const [y, half] of [[5.75, 0.82], [5.2, 0.62]] as const) {
      c.add(slab(half * 2, 0.11, 0.1, 0.03).lean(y > 5.5 ? 1.5 : -1).at(0, y, 0.1), wood(-0.04));
      for (const s of [-1, -0.42, 0.42, 1]) {
        c.add(vase([[0.03, 0], [0.055, 0.03], [0.05, 0.07], [0.03, 0.09], [0.045, 0.12], [0, 0.15]], c.n(8, 5), c.n(9, 4)).at(s * half * 0.92, y + 0.05, 0.1), { color: lch(0.88, 0.03, 200), shine: 0.4 });
        tops.push([s * half * 0.92, y + 0.17, 0.1]);
      }
    }
    c.add(vase([[0, 0], [0.17, 0.02], [0.19, 0.08], [0.19, 0.46], [0.14, 0.52], [0, 0.54]], c.n(12, 6), c.n(12, 6)).at(0.24, 4.2, 0), { color: KIT.stone });
    c.add(tube(curve<V3>([[0.02, 3.62, 0], [0.34, 3.92, 0.18], [0.5, 3.8, 0.34]], c.n(6, 3)), 0.022, 5), IRON);
    c.add(vase([[0.17, 0], [0.15, 0.07], [0.04, 0.14]], c.n(12, 6), 5).at(0.5, 3.67, 0.34), IRON);
    c.add(ball(0.085, c.n(3, 1)).at(0.5, 3.66, 0.34), BULB);
    lampAt(c, [0.5, 3.6, 0.34], 6.5);
    const far = w.wires as number;
    // Eight lines that are thinner than a point of the picture are only noise, so from far away there are two.
    if (far > 0) for (const [i, t] of tops.entries()) if (c.detail || i === 0 || i === 3) c.add(tube(hang(t, [t[0], t[1], t[2] + far], 0.028 * far + (i % 3) * 0.05, c.n(12, 6)), c.detail ? 0.011 : 0.024, 3), { color: tone(KIT.ink, -0.04), sway: 0 });
    c.post(0.13, 6);
  }),
  piece('street', 'umbrella.sun', ['Guarda-sol', 'Parasol'], 'guarda-sol praia sombra umbrella parasol beach shade', [2.7, 2.6, 2.7], { color: 'coral' }, (c) => {
    c.add(tube([[0, 0, 0], [0.04, 1.3, 0], [0.12, 2.5, 0]], 0.035, c.n(7, 4)), { color: KIT.bone });
    const n = 8;
    for (let k = 0; k < n; k++) {
      const gore = sheet(
        (u, v) => {
          const a = ((k + u) / n) * TAU;
          const r = 1.32 * pow(v, 0.94) * (1 - 0.055 * sin(u * PI) * v);
          return [sin(a) * r, 2.45 - 0.56 * pow(v, 1.75) - 0.05 * sin(u * PI) * v - (v > 0.9 ? (v - 0.9) * 1.1 : 0), cos(a) * r];
        },
        c.n(4, 2),
        c.n(8, 4),
        0.018,
      ).lean(-4).at(0.0, 0, 0);
      c.add(gore, { color: k % 2 ? KIT.bone : lch(0.95, 0.006, 90), tint: k % 2 ? 0 : 1, sway: ([x, , z]) => 0.16 * smooth(0.8, 1.35, hypot(x, z)) }, 'leaf');
    }
    c.add(ball(0.055, c.n(3, 1)).at(0.17, 2.5, 0), { color: KIT.sun });
    c.post(0.05, 2.4);
    c.solid.push({ kind: 'cone', r: 1.3, high: 0.6, at: [0.1, 1.86, 0] });
  }),
  piece('street', 'table', ['Mesa', 'Table'], 'mesa quintal comer table yard eat', [1.7, 0.78, 1.7], { color: 'wood' }, (c) => {
    c.add(plate(circle(0.82, c.n(30, 14)), 0.075, 0.028).at(0, 0.74, 0), dyed(0, { color: ([x, y, z]) => tone(lch(0.95, 0.012, 80), 0.022 * sin(x * 21) + 0.015 * sin(z * 9 + x * 40) + y * 0) }));
    for (let k = 0; k < 4; k++) c.add(tube(line3([[sin(k * 1.5708 + 0.7854) * 0.62, 0, cos(k * 1.5708 + 0.7854) * 0.62], [sin(k * 1.5708 + 0.7854) * 0.42, 0.45, cos(k * 1.5708 + 0.7854) * 0.42], [sin(k * 1.5708 + 0.7854) * 0.5, 0.72, cos(k * 1.5708 + 0.7854) * 0.5]], 5), 0.045, c.n(7, 4)), dyed(-0.05));
    c.post(0.82, 0.78);
  }),
  piece('street', 'chair', ['Cadeira', 'Chair'], 'cadeira plástico sentar quintal chair seat sit', [0.6, 0.95, 0.62], { color: 'sea', does: { sits: {} }, body: { kilos: 4, slide: 0.5 } }, (c) => {
    // The one of every yard, with its back full of holes.
    const p = dyed(0, { shine: 0.2 });
    c.add(sheet((u, v) => { const x = (u - 0.5) * 0.5 * (1 - 0.06 * v); return [x, 0.45 - 0.035 * cos((u - 0.5) * PI) * sin(v * PI), lerp(-0.23, 0.27, 1 - v) + 0.0]; }, c.n(6, 3), c.n(6, 3), 0.03), p);
    for (let k = 0; k < 5; k++) c.add(tube(curve<V3>([[-0.2 + k * 0.1, 0.46, -0.21], [-0.2 + k * 0.1, 0.68, -0.27], [-0.17 + k * 0.085, 0.9, -0.31]], c.n(5, 3)), 0.024, c.n(5, 3), { flat: 0.6 }), p);
    c.add(tube(curve<V3>([[-0.25, 0.44, -0.2], [-0.27, 0.7, -0.27], [-0.2, 0.91, -0.315], [0, 0.96, -0.33], [0.2, 0.91, -0.315], [0.27, 0.7, -0.27], [0.25, 0.44, -0.2]], c.n(18, 9)), 0.027, c.n(6, 4)), p);
    for (const s of [-1, 1]) {
      c.add(tube(curve<V3>([[s * 0.27, 0.66, -0.25], [s * 0.3, 0.66, 0], [s * 0.3, 0.63, 0.2], [s * 0.26, 0.45, 0.24]], c.n(9, 5)), 0.026, c.n(6, 4), { flat: 1.4 }), p);
      for (const z of [-0.24, 0.24]) c.add(tube([[s * 0.24, 0.45, z * 0.9], [s * 0.28, 0, z * 1.14]], (u) => lerp(0.036, 0.024, u), c.n(6, 4)), p);
    }
    c.box([0.55, 0.46, 0.52], [0, 0.23, 0], { round: 0.03 });
    c.box([0.5, 0.5, 0.07], [0, 0.7, -0.28], { round: 0.03 });
    c.spots.seat = { at: [0, 0.46, 0.02], turn: 0 };
  }),
  piece('street', 'drum', ['Batuque', 'Drum'], 'batuque tambor ngoma música festa drum music party', [0.75, 1.1, 0.75], { color: 'coral' }, (c) => {
    c.add(vase([[0, 0], [0.22, 0], [0.23, 0.05], [0.2, 0.2], [0.21, 0.42], [0.29, 0.68], [0.345, 0.92], [0.34, 1.0], [0.3, 1.02]], c.n(22, 11), c.n(18, 9)), { color: ([x, y, z]) => { const a = atan2(x, z); return abs(y - 0.3) < 0.055 ? lch(0.93, 0.02, 88) : tone(KIT.wood, -0.01 + 0.03 * sin(a * 9 + y * 3)); }, shine: 0.14 });
    c.add(lathe([[0.33, 1.0], [0.3, 1.035], [0.15, 1.045], [0, 1.046]], c.n(22, 11)), { color: ([x, , z]) => tone(lch(0.88, 0.045, 80), -0.1 * smooth(0.18, 0, hypot(x, z)) + 0.02 * sin(x * 30)) });
    c.add(hoop(0.342, 0.022, c.n(22, 11), c.n(5, 3)).at(0, 0.975, 0), dyed());
    c.add(hoop(0.292, 0.018, c.n(20, 10), c.n(5, 3)).at(0, 0.68, 0), dyed());
    // The skin is held by ropes in a zigzag.
    const n = 9;
    for (let k = 0; k < n; k++) for (const s of [0, 1]) { const [a, b] = [((k + s) / n) * TAU, ((k + 0.5) / n) * TAU]; c.add(tube([[sin(a) * 0.35, 0.96, cos(a) * 0.35], [sin((a + b) / 2) * 0.33, 0.82, cos((a + b) / 2) * 0.33], [sin(b) * 0.3, 0.69, cos(b) * 0.3]], 0.011, 3), { color: lch(0.9, 0.03, 85) }); }
    c.post(0.33, 1.04);
  }),
  piece('street', 'speaker', ['Coluna de som', 'Speaker'], 'coluna som música festa kuduro speaker sound music party', [1.25, 1.85, 0.85], { color: 'main' }, (c) => {
    c.add(block(1, 1.85, 0.75, 0.09, [1, 2, 1], c.n(2, 1)), { color: tone(KIT.ink, 0.05) });
    for (const [y, r] of [[0.58, 0.39], [1.32, 0.29]] as const) {
      c.add(lathe([[0, -0.02], [r * 0.3, 0.0], [r * 0.32, 0.01], [r * 0.86, 0.075], [r * 0.95, 0.06], [r * 1.02, 0.08], [r * 1.12, 0.05], [r * 1.14, 0]], c.n(24, 12)).flip().tip(90).at(0, y, 0.38), { color: ([x, yy]) => { const d = hypot(x, yy - y) / r; return d > 0.9 ? lch(0.95, 0.006, 90) : tone(KIT.ink, 0.02 + 0.09 * d); }, tint: ([x, yy]) => (hypot(x, yy - y) / r > 0.92 ? 1 : 0), shine: 0.12 });
      c.add(ball([r * 0.33, r * 0.33, r * 0.17], c.n(4, 2)).at(0, y, 0.39), { color: lch(0.6, 0.02, 260), shine: 0.45 });
    }
    c.add(slab(0.5, 0.11, 0.05, 0.02).at(0, 1.72, 0.37), dyed(0, { glow: 0.45 }));
    for (const x of [-0.5, 0.5]) c.add(tube(curve<V3>([[x, 1.05, -0.14], [x * 1.16, 1.08, -0.1], [x * 1.16, 1.08, 0.1], [x, 1.05, 0.14]], 6), 0.024, c.n(5, 3)), { color: KIT.stone, shine: 0.4 });
    c.box([1, 1.85, 0.78], [0, 0.92, 0], { round: 0.07 });
  }),
  piece('street', 'bunting', ['Bandeirinhas', 'Bunting'], 'bandeirinhas festa rua fio papel bunting flags party street string', [6, 0.85, 0.05], { color: 'main', stands: false, options: { long: number(['Comprimento', 'Length'], 2, 20, 6, 0.5), sag: number(['Barriga', 'Sag'], 0, 2, 0.5, 0.1) } }, (c, w) => {
    // It hangs from where it is put: both ends are at that height.
    const [l, sag] = [w.long as number, w.sag as number];
    const at = (u: number): V3 => [(u - 0.5) * l, -4 * sag * u * (1 - u), 0];
    c.add(tube(Array.from({ length: c.n(17, 9) }, (_, k) => at(k / (c.n(17, 9) - 1))), 0.012, 3), { color: KIT.bone });
    const n = Math.round(l / 0.42);
    const colors: (Lab | null)[] = [null, KIT.sun, KIT.bone, KIT.coral, null, KIT.mint];
    for (let k = 0; k < n; k++) {
      const p = at((k + 0.5) / n);
      const own = colors[k % colors.length];
      const s = 0.27;
      // Cut like the paper of the feasts: with a small tail of two points.
      c.add(new Shape([-s / 2, 0, 0, s / 2, 0, 0, s / 2, -0.36, 0.01, 0, -0.27, 0.015, -s / 2, -0.36, 0.01], [0, 4, 3, 0, 3, 1, 1, 3, 2]).at(p[0], p[1], p[2]), { color: own ?? lch(0.95, 0.006, 90), tint: own ? 0 : 1, sway: ([, y]) => 0.62 * smooth(p[1], p[1] - 0.36, y), open: 1 }, 'leaf');
    }
  }),
  piece('street', 'goal', ['Baliza', 'Goal'], 'baliza futebol golo rede trumuno goal football soccer net', [5.3, 2.3, 1.9], { color: 'bone' }, (c) => {
    const [x, h, d, r] = [2.5, 2.12, 1.7, 0.06];
    const p = dyed(0, { shine: 0.1 });
    c.add(tube([[-x, 0, 0], [-x - 0.012, h * 0.5, 0], [-x, h, 0]], r, c.n(9, 5)), p);
    c.add(tube([[x, 0, 0], [x + 0.014, h * 0.5, 0.008], [x + 0.01, h, 0]], r, c.n(9, 5)), p);
    c.add(tube([[-x - 0.12, h, 0], [0, h + 0.016, 0], [x + 0.13, h + 0.012, 0]], r * 0.98, c.n(9, 5)), p);
    for (const s of [-1, 1]) { c.add(tube([[s * x, h - 0.02, 0], [s * x, h * 0.62, -d * 0.72], [s * x, 0.03, -d]], r * 0.5, c.n(6, 4)), p); c.add(tube([[s * x, 0.03, 0], [s * x, 0.03, -d]], r * 0.42, c.n(5, 3)), p); }
    c.add(tube([[-x, 0.03, -d], [x, 0.03, -d]], r * 0.42, c.n(5, 3)), p);
    // The net: lines that cross and hang a little.
    const net: Paint = { color: lch(0.93, 0.01, 90), sway: 0.1, open: 0.95 };
    const back = (u: number, v: number): V3 => [lerp(-x, x, u), h * (1 - v) + 0.03, -d * (v < 0.38 ? v * 1.9 : 0.722 + (v - 0.38) * 0.448) - 0.12 * sin(u * PI) * sin(v * PI)];
    const side = (s: number, u: number, v: number): V3 => { const q = back(0, v); return [s * (x + 0.05 * sin(u * PI) * sin(v * PI)), q[1], q[2] * u]; };
    const [m, n] = [c.n(18, 7), c.n(8, 4)];
    const line = (f: (t: number) => V3) => c.add(tube(Array.from({ length: c.n(7, 4) }, (_, k) => f(k / (c.n(7, 4) - 1))), 0.0095, 3), net, 'leaf');
    for (let k = 1; k < m; k++) line((t) => back(k / m, t));
    for (let k = 1; k <= n; k++) line((t) => back(t, k / n));
    for (const s of [-1, 1]) { for (let k = 1; k < c.n(6, 3); k++) line((t) => side(s, k / c.n(6, 3), t)); for (let k = 1; k < n; k++) line((t) => side(s, t, k / n)); }
    c.post(r, h, [-x, 0, 0]);
    c.post(r, h, [x, 0, 0]);
    c.solid.push({ kind: 'post', r, high: x * 2, at: [x, h, 0], tilt: [0, 90] });
    c.box([x * 2, h * 1.05, 0.08], [0, h * 0.5, -d * 0.86], { tilt: [-14, 0] });
    for (const s of [-1, 1]) c.box([0.06, h * 0.9, d * 0.9], [s * x, h * 0.45, -d * 0.5]);
  }),
  piece('street', 'hoop', ['Cesto de básquete', 'Basketball hoop'], 'cesto basquetebol tabela hoop basketball basket board', [1.9, 4, 1.7], { color: 'coral' }, (c) => {
    c.add(tube(curve<V3>([[0, 0, -0.75], [0, 1.8, -0.75], [0, 2.9, -0.6], [0, 3.25, -0.1]], c.n(14, 7)), 0.075, c.n(9, 5)), { color: KIT.stone, shine: 0.25 });
    c.add(vase([[0, 0], [0.34, 0], [0.36, 0.06], [0.2, 0.16], [0.09, 0.24]], c.n(14, 7), c.n(10, 5)).at(0, 0, -0.75), { color: KIT.stone });
    c.add(slab(1.8, 1.15, 0.07, 0.04, [1, 1, 1], 1).at(0, 3.4, 0), { color: KIT.bone });
    for (const [w, h, y] of [[1.66, 1.0, 3.4], [0.6, 0.45, 3.22]] as const) { c.add(tube([[-w / 2, y - h / 2, 0.045], [w / 2, y - h / 2, 0.045], [w / 2, y + h / 2, 0.045], [-w / 2, y + h / 2, 0.045], [-w / 2, y - h / 2, 0.045]], 0.022, 4, { flat: 1, open: true }), dyed()); }
    c.add(hoop(0.25, 0.024, c.n(22, 11), c.n(6, 4)).at(0, 3.05, 0.34), dyed(0, { shine: 0.3 }));
    c.add(slab(0.18, 0.09, 0.12, 0.02).at(0, 3.05, 0.07), dyed());
    const n = c.n(12, 6);
    for (let k = 0; k < n; k++) for (const s of [-1, 1]) c.add(tube([0, 0.5, 1].map((v): V3 => { const a = ((k + s * v * 1.4) / n) * TAU; const r = lerp(0.25, 0.15, pow(v, 0.7)); return [sin(a) * r, 3.04 - v * 0.42, 0.34 + cos(a) * r]; }), 0.009, 3), { color: KIT.bone, sway: ([, y]) => 0.3 * smooth(3.05, 2.6, y), open: 0.95 }, 'leaf');
    c.post(0.09, 2.9, [0, 0, -0.75]);
    c.box([1.8, 1.15, 0.09], [0, 3.4, 0], { round: 0.03 });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; c.ball(0.03, [sin(a) * 0.25, 3.05, 0.34 + cos(a) * 0.25]); }
  }),
  piece('street', 'cone', ['Cone', 'Cone'], 'cone trânsito obra pista cone traffic road', [0.5, 0.72, 0.5], { color: 'coral', body: { kilos: 2, slide: 0.4 } }, (c) => {
    const n = c.n(18, 9);
    c.add(slab(0.48, 0.06, 0.48, 0.025, [1, 1, 1], 1).at(0, 0.03, 0), dyed(-0.06));
    for (const [a, b, white] of [[0.05, 0.26, 0], [0.26, 0.4, 1], [0.4, 0.53, 0], [0.53, 0.62, 1], [0.62, 0.7, 0]] as const) { const r = (y: number) => lerp(0.18, 0.035, (y - 0.05) / 0.65); c.add(lathe(b < 0.7 ? [[r(a), a], [r(b), b]] : [[r(a), a], [r(b), b - 0.012], [r(b) * 0.6, b], [0, b]], n), white ? { color: KIT.snow } : dyed()); }
    c.solid.push({ kind: 'cone', r: 0.2, high: 0.7, at: [0, 0.02, 0] });
    c.box([0.48, 0.06, 0.48], [0, 0.03, 0]);
  }),
  piece('street', 'tires', ['Pneus', 'Tyres'], 'pneus carro empilhar pista muro tires tyres stack track', [1.1, 1.2, 1.1], { color: 'sun' }, (c) => {
    for (let k = 0; k < 4; k++) {
      const [x, z, y] = [c.between(-0.05, 0.05), c.between(-0.05, 0.05), 0.14 + k * 0.27];
      const s = hoop(0.37, 0.14, c.n(26, 12), c.n(10, 6)).each((a, b, d) => { const q = atan2(a, d); const r = hypot(a, d); const g = 1 + 0.018 * (floor(q * 9) % 2) * smooth(0.42, 0.5, r); return [a * g, b * 0.95, d * g]; });
      c.add(s.lean(c.between(-2, 2)).at(x, y, z), k % 2 ? { color: tone(KIT.ink, 0.0) } : { color: lch(0.95, 0.006, 90), tint: 1 });
    }
    c.post(0.52, 1.1);
  }),
  piece('street', 'clothesline', ['Estendal', 'Clothesline'], 'estendal roupa secar quintal vento clothesline laundry yard wind', [4.6, 2.2, 0.8], { color: 'main' }, (c) => {
    for (const s of [-1, 1]) {
      c.add(tube([[s * 2.12, -0.1, 0], [s * 2.1, 1.1, 0], [s * 2.05, 2.1, 0]], 0.055, c.n(7, 4)), wood(0.02));
      c.add(tube([[s * 2.05, 1.95, -0.34], [s * 2.05, 1.95, 0.34]], 0.035, c.n(6, 4)), wood(0.05));
      c.post(0.07, 2.1, [s * 2.1, 0, 0]);
    }
    const rope = (z: number, sag: number) => hang([-2.05, 1.95, z], [2.05, 1.95, z], sag, c.n(12, 6));
    c.add(tube(rope(0.27, 0.16), 0.01, 3), { color: KIT.bone });
    c.add(tube(rope(-0.27, 0.13), 0.01, 3), { color: KIT.bone });
    const y = (x: number, sag: number) => 1.95 - sag * (1 - pow(x / 2.05, 2));
    const hung = (x: number, z: number, wide: number, high: number, color: Lab | null, cut: (u: number, v: number) => number = () => 1) => {
      const sag = z > 0 ? 0.16 : 0.13;
      c.add(sheet((u, v) => { const k = cut(u, v); const a = x + (u - 0.5) * wide * k; return [a, y(a, sag) - v * high, z + 0.035 * sin(u * 8 + v * 2) * v + 0.02]; }, c.n(7, 3), c.n(7, 3), 0.012), { color: color ?? lch(0.95, 0.006, 90), tint: color ? 0 : 1, sway: ([, b]) => 0.85 * smooth(1.9, 1.9 - high, b) }, 'leaf');
      if (c.detail) for (const s of [-0.4, 0.4]) c.add(slab(0.022, 0.08, 0.03, 0.008).at(x + s * wide, y(x + s * wide, sag) + 0.01, z), wood(0.15));
    };
    const shirt = (u: number, v: number) => (v < 0.36 ? 1 : 0.62) + u * 0;
    hung(-1.45, 0.27, 0.72, 0.66, null, shirt);
    hung(-0.55, 0.27, 0.78, 1.0, KIT.bone);
    hung(0.42, 0.27, 0.72, 0.64, KIT.sun, shirt);
    hung(1.32, 0.27, 0.62, 0.72, KIT.sea);
    hung(-0.95, -0.27, 1.05, 1.15, KIT.coral);
    hung(0.4, -0.27, 0.9, 0.95, KIT.mint);
    hung(1.4, -0.27, 0.5, 0.6, KIT.bone, shirt);
  }),
];
void [abs, block, blade, rock, star, yes, outline];
