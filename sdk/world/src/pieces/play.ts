import {
  KIT,
  PI,
  Shape,
  TAU,
  abs,
  atan2,
  ball,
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
  min,
  mist,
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
  type Clay,
  type Lab,
  type Paint,
  type Piece,
  type V3,
} from './tools.ts';

/** What takes the colour of the thing is nearly white by itself. */
const PALE = lch(0.95, 0.006, 90);
export const dyed = (shade = 0, more: Partial<Paint> = {}): Paint => ({ color: tone(PALE, shade), tint: 1, ...more });
export const BONE: Lab = KIT.bone;
export const WOOD: Lab = KIT.wood;
const wood = (k = 0): Paint => ({ color: ([x, y, z]) => tone(WOOD, k + 0.022 * sin(x * 31 + z * 23 + y * 5) + 0.018 * sin(y * 17 + x * 3)) });
const degrees = (a: number) => (a * 180) / PI;

/** A row of small diamonds round something: the only ornament of the kit, small, and always the same. */
export function studs(c: Clay, n: number, at: (u: number) => { p: V3; turn: number }, color: Lab, r = 0.055) {
  if (!c.detail) return;
  for (let k = 0; k < n; k++) {
    const { p, turn } = at(k / n);
    c.add(ball([r, r * 1.25, r * 0.35], 1).turn(turn).at(...p), { color, open: 0.95 });
  }
}

/** The body of a platform with a round outline: a soft top, a pale lip under it, and a belly that goes in. */
function cushion(c: Clay, outline: (r: number, n: number) => readonly (readonly [number, number])[], wide: number, high: number, sides: number) {
  const ring = (inset: number, y: number) => outline(wide - inset, sides).map(([x, z]): V3 => [x, y, z]);
  const stack = (rows: V3[][], paint: Paint, cap: boolean, floorCap = false) => {
    const p: number[] = [];
    const i: number[] = [];
    const n = rows[0].length;
    for (const r of rows) for (const q of r) p.push(...q);
    for (let j = 0; j + 1 < rows.length; j++) for (let k = 0; k < n; k++) {
      const [a, b] = [j * n + k, j * n + ((k + 1) % n)];
      i.push(a, b, a + n, b, b + n, a + n);
    }
    for (const [yes, j] of [[floorCap, 0], [cap, rows.length - 1]] as const) {
      if (!yes) continue;
      const m = p.length / 3;
      p.push(0, rows[j][0][1], 0);
      for (let k = 0; k < n; k++) i.push(m, ...(j ? [j * n + k, j * n + ((k + 1) % n)] : [(k + 1) % n, k]));
    }
    c.add(new Shape(p, i), paint);
  };
  const h = high;
  // The top, with a shallow ring pressed into it.
  stack([ring(0.015, h - 0.17), ring(-0.02, h - 0.12), ring(-0.02, h - 0.075), ring(0.03, h - 0.018), ring(0.1, h), ring(0.2, h), ring(0.225, h - 0.014), ring(0.3, h - 0.014), ring(0.325, h)], dyed(0, { shade: ([x, , z]) => (hypot(x, z) > wide - 0.32 && hypot(x, z) < wide - 0.21 ? 0.9 : 1) }), true);
  stack([ring(wide * 0.45, 0), ring(wide * 0.26, 0.02), ring(0.13, h * 0.34), ring(0.05, h - 0.25), ring(0.035, h - 0.17), ring(0.06, h - 0.15)], { color: ([, y]) => mix(tone(WOOD, 0.06), BONE, smooth(h - 0.24, h - 0.2, y)) }, false, true);
}

/** A tube with stripes that go round it, for whatever hits people: it has to be seen. */
function stripes(c: Clay, from: V3, to: V3, r: number, many: number, sides = 14, round = true) {
  const n = many * 2 + 1;
  const at = (u: number): V3 => [lerp(from[0], to[0], u), lerp(from[1], to[1], u), lerp(from[2], to[2], u)];
  for (let k = 0; k < n; k++) c.add(tube([at(k / n), at((k + 0.5) / n), at((k + 1) / n)], r, c.n(sides, 7), { open: !(round && (k === 0 || k === n - 1)) }), k % 2 ? { color: PALE } : dyed(0, { shine: 0.12 }));
}

export const PLAY: Piece[] = [
  piece('play', 'pad.round', ['Plataforma redonda', 'Round pad'], 'plataforma disco pular saltar base platform jump disc', [2.7, 0.42, 2.7], { color: 'main' }, (c) => {
    cushion(c, circle, 1.34, 0.42, c.n(32, 14));
    studs(c, 18, (u) => ({ p: [sin(u * TAU) * 1.295, 0.205, cos(u * TAU) * 1.295], turn: u * 360 }), KIT.sun, 0.05);
    c.post(1.35, 0.42);
  }),
  piece('play', 'pad.square', ['Plataforma quadrada', 'Square pad'], 'plataforma pular saltar base platform jump', [2.6, 0.42, 2.6], { color: 'main' }, (c) => {
    const soft = (r: number, n: number) => outline(r, r, 0.42, n);
    cushion(c, soft, 1.3, 0.42, c.n(36, 16));
    c.box([2.6, 0.42, 2.6], [0, 0.21, 0], { round: 0.1 });
  }),
  piece('play', 'pad.long', ['Plataforma comprida', 'Long pad'], 'plataforma ponte viga pular saltar platform beam jump', [5, 0.42, 1.7], { color: 'main' }, (c) => {
    cushion(c, (r, n) => outline(r + 1.65, r, 0.42, n), 0.85, 0.42, c.n(44, 20));
    c.box([5, 0.42, 1.7], [0, 0.21, 0], { round: 0.1 });
  }),
  piece('play', 'pad.cloud', ['Nuvem', 'Cloud'], 'nuvem céu fofo plataforma cloud sky soft', [3.5, 1.05, 2.2], {}, (c) => {
    const white = lch(0.985, 0.008, 60);
    const cold = lch(0.84, 0.045, 265);
    for (const [x, y, z, r] of [
      [0, 0.55, 0, 0.78],
      [0.85, 0.5, 0.22, 0.62],
      [-0.9, 0.5, 0.12, 0.64],
      [0.42, 0.5, -0.5, 0.6],
      [-0.42, 0.5, -0.52, 0.58],
      [-0.35, 0.48, 0.55, 0.58],
      [0.42, 0.46, 0.6, 0.52],
      [1.32, 0.42, -0.12, 0.4],
      [-1.36, 0.42, -0.1, 0.4],
    ])
      c.add(
        ball([r, r * 0.72, r * 0.94], c.n(4, 2))
          // Flat enough above to stand on, and heavy below.
          .each((a, b, d) => [a, b > 0 ? min(b, r * 0.72) * 0.86 : b * 0.72, d])
          .rough(0.05, 0.5, floor(r * 100))
          .at(x, y, z),
        // A cloud is full of light, also below.
        { color: ([, h]) => mix(cold, white, smooth(0.06, 0.72, h)), open: ([, h]) => lerp(0.85, 1, smooth(0.05, 0.75, h)), glow: 0.3 },
      );
    c.box([2.9, 0.7, 1.7], [0, 0.72, 0], { round: 0.34 });
  }),
  piece('play', 'pad.leaf', ['Folha', 'Leaf'], 'folha verde plataforma flutua leaf green lily', [2.85, 0.45, 3.5], { color: 'leaf' }, (c) => {
    const [a, b] = [c.n(16, 8), c.n(14, 6)];
    const at = (u: number, v: number): V3 => {
      const x = u * 2 - 1;
      const w = pow(sin(PI * pow(clampv(v), 0.8) * 0.97 + 0.03), 0.62) * 1.42;
      const cup = 0.2 * x * x * (0.5 + 0.5 * v) + 0.05 * sin(v * 9) * abs(x);
      return [x * w, 0.12 + cup + 0.08 * smooth(0.8, 1, v) + 0.025 * pow(abs(sin(v * 17 + abs(x) * 3.4)), 3), (v - 0.5) * 3.1];
    };
    c.add(sheet((u, v) => at(1 - u, v), a, b, 0.06), dyed(0, { shade: ([x, , z]) => 0.86 + 0.18 * smooth(0, 1.2, abs(x)) + 0.05 * sin(z * 12 + abs(x) * 6), sway: 0.1 }), 'leaf');
    c.add(tube([0.04, 0.3, 0.6, 0.97].map((v): V3 => [0, at(0.5, v)[1] + 0.02, (v - 0.5) * 3.1]), (u) => 0.055 * (1 - 0.75 * u), c.n(6, 4)), dyed(0.04, { shade: () => 1.2 }));
    c.add(tube(curve<V3>([[0, 0.14, -1.5], [0, 0.02, -1.75], [0, -0.2, -1.85]], 5), (u) => 0.06 * (1 - 0.4 * u), 6), dyed(-0.1));
    c.box([2.3, 0.22, 2.7], [0, 0.13, 0], { round: 0.1 });
  }),
  piece('play', 'pad.spring', ['Mola', 'Spring'], 'mola trampolim saltar cogumelo bounce trampoline jump', [1.9, 0.86, 1.9], { color: 'coral', does: { bounce: { high: 6 } } }, (c) => {
    c.add(vase([[0, 0], [0.62, 0], [0.7, 0.05], [0.66, 0.13], [0.5, 0.16], [0, 0.16]], c.n(20, 10), c.n(12, 7)), { color: tone(WOOD, 0.02) });
    const coil = Array.from({ length: c.n(46, 20) }, (_, k): V3 => {
      const u = k / (c.n(46, 20) - 1);
      const r = 0.42 + 0.05 * sin(u * PI);
      return [sin(u * TAU * 3) * r, 0.14 + u * 0.42, cos(u * TAU * 3) * r];
    });
    c.add(tube(coil, 0.05, c.n(7, 4)), { color: lch(0.75, 0.015, 250), shine: 0.55 });
    // The top is a drum: pale skin that is laced to a red rim.
    c.add(vase([[0.5, 0.52], [0.82, 0.55], [0.95, 0.65], [0.93, 0.78], [0.84, 0.83], [0.76, 0.82]], c.n(30, 14), c.n(12, 6)), dyed(0, { shine: 0.1 }));
    c.add(lathe([[0.79, 0.815], [0.6, 0.83], [0.3, 0.85], [0, 0.855]], c.n(26, 12)), { color: ([x, , z]) => (abs(hypot(x, z) - 0.42) < 0.09 ? tone(BONE, -0.13) : BONE) });
    studs(c, 12, (u) => ({ p: [sin(u * TAU) * 0.95, 0.69, cos(u * TAU) * 0.95], turn: u * 360 }), KIT.sun, 0.055);
    c.post(0.95, 0.84);
  }),
  piece('play', 'bar.spin', ['Barra que roda', 'Spinning bar'], 'barra roda obstáculo saltar girar bar spin obstacle', [6.7, 0.95, 1.1], { color: 'coral', does: { spin: { in: 3.4 } }, options: { long: number(['Comprimento', 'Length'], 3, 12, 6.4, 0.2) } }, (c, w) => {
    const l = (w.long as number) / 2;
    c.add(vase([[0, 0], [0.5, 0], [0.55, 0.06], [0.42, 0.18], [0.27, 0.32], [0.27, 0.72], [0.34, 0.8], [0.28, 0.93], [0, 0.97]], c.n(18, 9), c.n(18, 9)), { color: ([, y]) => (y < 0.2 ? tone(WOOD, 0.02) : BONE) });
    stripes(c, [-l, 0.52, 0], [l, 0.52, 0], 0.17, c.detail ? 5 : 3);
    c.post(0.42, 0.95);
    c.box([l * 2 + 0.3, 0.34, 0.34], [0, 0.52, 0], { round: 0.16 });
  }),
  piece('play', 'hammer', ['Martelo', 'Hammer'], 'martelo pêndulo balança obstáculo hammer pendulum swing obstacle', [1.25, 4.75, 2.2], { color: 'coral', stands: false, does: { swing: { angle: 62, in: 3 } } }, (c) => {
    // It hangs from where it is put.
    c.add(tube([[0, 0.1, 0], [0.015, -1.5, 0], [0, -3.5, 0]], 0.1, c.n(9, 5)), wood(0.02));
    c.add(ball(0.2, c.n(3, 1)), { color: lch(0.7, 0.02, 250), shine: 0.6 });
    const head = lathe([[0, -1.1], [0.5, -1.1], [0.64, -1.0], [0.64, -0.72], [0.55, -0.62], [0.55, 0.62], [0.64, 0.72], [0.64, 1.0], [0.5, 1.1], [0, 1.1]], c.n(22, 11)).tip(90).at(0, -3.9, 0);
    c.add(head, { color: ([, , z]) => (abs(z) > 0.67 ? BONE : PALE), tint: ([, , z]) => (abs(z) > 0.67 ? 0 : 1), shine: 0.08 });
    for (const z of [-0.35, 0.35]) c.add(hoop(0.585, 0.045, c.n(22, 11), c.n(6, 4)).tip(90).at(0, -3.9, z), { color: KIT.sun });
    c.post(0.1, 3.4, [0, -3.4, 0]);
    c.solid.push({ kind: 'post', r: 0.62, high: 2.2, at: [0, -3.9, -1.1], tilt: [90, 0] });
  }),
  piece('play', 'swing', ['Baloiço', 'Swing'], 'baloiço balouço tábua cipó pendurado balança swing plank vine hanging', [3, 4.35, 1.75], { color: 'wood', stands: false, options: { high: number(['Altura', 'Height'], 2, 10, 4, 0.5) }, does: { swing: { angle: 24, in: 3.4, around: 'x' } } }, (c, w) => {
    // It hangs from where it is put, on two vines that were tied under a plank.
    const h = w.high as number;
    for (const k of [-1, 0, 1]) c.add(slab(2.9, 0.13, 0.52, 0.045, [c.n(3, 1), 1, 1]).lean(c.between(-0.8, 0.8)).at(c.between(-0.04, 0.04), -h - 0.07, k * 0.55), dyed(k * 0.02));
    for (const x of [-1.12, 1.12]) {
      c.add(slab(0.16, 0.12, 1.7, 0.04).at(x, -h - 0.19, 0), wood(-0.05));
      for (const z of [-0.78, 0.78]) {
        const top: V3 = [x * 0.32, 0, 0];
        c.add(tube(curve<V3>([top, [x * 0.7, -h * 0.5, z * 0.4 + c.between(-0.05, 0.05)], [x, -h + 0.1, z], [x, -h - 0.22, z]], c.n(9, 4)), 0.045, c.n(6, 4)), { color: tone(KIT.olive, -0.06) });
        if (c.detail) for (let k = 0; k < 3; k++) c.add(blade(0.3, 0.13, 0.5, { steps: 2, fold: 0.3 }).turn(k * 130 + x * 40).at(x * (0.45 + k * 0.2), -h * (0.28 + k * 0.24), z * (0.25 + k * 0.25)), { color: KIT.leaf, sway: 0.2 }, 'leaf');
      }
    }
    c.add(ball([0.42, 0.16, 0.16], c.n(3, 1)), wood(0.02));
    c.box([2.9, 0.16, 1.66], [0, -h - 0.08, 0], { round: 0.04 });
  }),
  piece('play', 'gust', ['Rajada', 'Gust'], 'rajada vento sopro névoa empurra corrente gust wind blow mist push', [4, 3.2, 4], { does: { push: { by: [0, 0, 7] } } }, (c) => {
    // Air that is seen: mist that goes by. It is felt in all of its room, and touched nowhere.
    for (let k = 0; k < c.n(7, 4); k++) c.add(mist([c.between(-1.5, 1.5), 0.6 + (k / 7) * 1.9, c.between(-1.5, 1.5)], c.between(2, 3.2)), { color: KIT.snow, open: 1 }, 'falls');
  }),
  piece('play', 'roller', ['Rolo', 'Roller'], 'rolo tronco roda cilindro roller log spin', [5.2, 1.5, 1.5], { color: 'sun', stands: false, does: { spin: { in: 5, around: 'x' } } }, (c) => {
    const n = c.n(24, 12);
    const body = lathe([[0, -2.6], [0.55, -2.6], [0.66, -2.5], [0.68, -2.38], [0.68, 2.38], [0.66, 2.5], [0.55, 2.6], [0, 2.6]], n).lean(90);
    c.add(body, { color: ([x]) => (abs(x) > 2.36 ? BONE : PALE), tint: ([x]) => (abs(x) > 2.36 ? 0 : 1) });
    // Slats to walk on, or nobody would see it turn.
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      c.add(slab(4.5, 0.09, 0.17, 0.035).at(0, 0.695, 0).tip(degrees(a)), wood(0.05));
    }
    c.solid.push({ kind: 'post', r: 0.71, high: 5.2, at: [2.6, 0, 0], tilt: [0, 90] });
  }),
  piece('play', 'wheel.big', ['Roda grande', 'Big wheel'], 'roda gigante gira plataformas moinho wheel turn mill', [7.45, 6.5, 2.3], { color: 'main', stands: false, does: { spin: { in: 16, around: 'z' } } }, (c) => {
    for (const z of [-0.85, 0.85]) {
      c.add(hoop(2.95, 0.1, c.n(44, 20), c.n(7, 4)).tip(90).at(0, 0, z), dyed());
      c.add(hoop(1.2, 0.075, c.n(24, 12), c.n(6, 4)).tip(90).at(0, 0, z), wood(0.04));
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        c.add(tube([[sin(a) * 0.3, cos(a) * 0.3, z], [sin(a) * 2.95, cos(a) * 2.95, z]], 0.075, c.n(7, 4)), wood());
      }
    }
    c.add(lathe([[0, -1.15], [0.24, -1.15], [0.32, -1.05], [0.32, 1.05], [0.24, 1.15], [0, 1.15]], c.n(16, 8)).tip(90), { color: KIT.sun, shine: 0.15 });
    for (let k = 0; k < 6; k++) {
      // Each blade is a shelf that one can stand on while it goes by.
      const a = (k / 6) * 360;
      const s = slab(1.35, 0.17, 2.1, 0.07, [1, 1, 2]).at(3.05, 0, 0).lean(a);
      c.add(s, wood(k % 2 ? 0.02 : -0.03));
      c.solid.push({ kind: 'box', half: [0.67, 0.085, 1.05], at: [cos((k / 6) * TAU) * 3.05, sin((k / 6) * TAU) * 3.05, 0], tilt: [0, a], round: 0.05 });
    }
    c.solid.push({ kind: 'post', r: 0.32, high: 2.3, at: [0, 0, -1.15], tilt: [90, 0] });
  }),
  piece('play', 'gate.check', ['Porta de passagem', 'Checkpoint'], 'checkpoint passagem ponto salvar arco bandeira gate save', [4, 2.9, 0.85], { color: 'sun', does: { check: { n: 1 } } }, (c) => {
    gate(c, 1.55, 2.6, dyed());
    const n = c.n(14, 7);
    // A cloth between the posts, and light at the foot of them.
    c.add(sheet((u, v) => [lerp(-1.4, 1.4, 1 - u), 2.62 - 0.1 * sin(u * PI) - v * 0.5 * (0.86 + 0.14 * cos(u * PI * 8)), 0.02 + 0.04 * sin(u * 9)], n, 4, 0.025), dyed(0, { sway: ([, y]) => 0.42 * smooth(2.5, 2.05, y) }), 'leaf');
    for (const x of [-1.55, 1.55]) c.add(hoop(0.37, 0.045, c.n(18, 9), c.n(6, 4)).at(x, 0.1, 0), { ...dyed(), glow: 0.75 });
    c.add(plate(star(0.19, 0.095, 4, 2), 0.05).tip(90).at(0, 2.33, 0.07), { color: BONE, sway: 0.24 }, 'leaf');
  }),
  piece('play', 'gate.finish', ['Meta', 'Finish'], 'meta chegada fim corrida arco finish goal race end', [6.6, 4.6, 0.65], { color: 'main', does: { finish: {} } }, (c) => {
    gate(c, 2.85, 2.9, dyed());
    const [n, m] = [16, 3];
    const dark = tone(KIT.ink, 0.02);
    // The board with the squares that every race ends under.
    c.add(slab(5.3, 1.02, 0.16, 0.06, [2, 1, 1]).at(0, 3.62, 0), { color: BONE });
    for (const z of [-0.088, 0.088])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++)
          if ((i + j) % 2) c.add(sheet((u, v) => [((z > 0 ? 1 : -1) * (u - 0.5)) * 0.31, (0.5 - v) * -0.29, 0], 1, 1).at((i - (n - 1) / 2) * 0.31, 3.62 + (j - 1) * 0.29, z), { color: dark, open: 1 });
    c.add(slab(5.5, 0.12, 0.26, 0.05).at(0, 4.17, 0), dyed());
    c.add(slab(5.5, 0.12, 0.26, 0.05).at(0, 3.07, 0), dyed());
    for (const x of [-2.4, 2.4]) c.add(ball([0.2, 0.24, 0.2], c.n(3, 1)).at(x, 4.36, 0), { color: KIT.sun, shine: 0.3 });
  }),
  piece('play', 'flag', ['Bandeira', 'Flag'], 'bandeira mastro vento flag pole wind', [1.85, 3.65, 0.6], { color: 'main' }, (c) => {
    c.add(pole(3.5, 0.055, 0.04, c.n(8, 5), 3), wood(0.12));
    c.add(ball(0.085, c.n(3, 1)).at(0, 3.55, 0), { color: KIT.sun, shine: 0.4 });
    c.add(vase([[0, 0], [0.26, 0], [0.28, 0.06], [0.16, 0.14], [0.06, 0.2]], c.n(12, 7), 8), { color: KIT.stone });
    const [a, b] = [c.n(12, 5), c.n(6, 3)];
    c.add(sheet((u, v) => [0.05 + u * 1.5, 3.42 - v * 0.95 * (1 - 0.12 * u) - 0.05 * u, 0.09 * sin(u * 6.5) * u], a, b, 0.02), { color: PALE, tint: ([, y]) => clampv(0.5 + (abs(y - 2.955) - 0.1) * 6), sway: ([x]) => pow(clampv(x / 1.55), 0.8) * 0.75 }, 'leaf');
    c.post(0.09, 3.4);
  }),
  piece('play', 'door.slide', ['Porta de correr', 'Sliding door'], 'porta abre fecha passagem door open close', [2.4, 2.7, 0.5], { color: 'main', does: { opens: { by: [0, 2.8, 0], when: 'near', stays: 3 } } }, (c) => {
    c.add(slab(2.4, 2.7, 0.3, 0.1, [2, 3, 1], 2).at(0, 1.35, 0), wood(0.0));
    for (const s of [-1, 1]) {
      for (const [x, y, w, h] of [[-0.53, 1.95, 0.92, 1.1], [0.53, 1.95, 0.92, 1.1], [-0.53, 0.72, 0.92, 1.06], [0.53, 0.72, 0.92, 1.06]]) c.add(slab(w, h, 0.07, 0.03).at(x, y, s * 0.15), dyed());
      c.add(plate(circle(0.26, c.n(20, 10)), 0.08, 0.03).tip(90).at(0, 1.35, s * 0.18), { color: KIT.sun, shine: 0.3 });
      c.add(plate(star(0.15, 0.075, 4, 2), 0.05, 0.015).tip(90).at(0, 1.35, s * 0.225), { color: BONE });
    }
    c.box([2.4, 2.7, 0.3], [0, 1.35, 0], { round: 0.06 });
  }),
  piece('play', 'button.floor', ['Botão no chão', 'Floor button'], 'botão pisar carregar abrir button press step', [1.3, 0.24, 1.3], { color: 'coral', does: { button: { for: '' } } }, (c) => {
    c.add(vase([[0, 0], [0.6, 0], [0.65, 0.04], [0.62, 0.1], [0.5, 0.13], [0.45, 0.1]], c.n(26, 12), c.n(12, 6)), { color: KIT.stone });
    c.add(vase([[0.44, 0.06], [0.45, 0.16], [0.4, 0.215], [0.2, 0.235], [0, 0.24]], c.n(24, 11), c.n(10, 5)), dyed(0, { shine: 0.25, glow: 0.18 }));
    c.post(0.62, 0.1);
    c.post(0.44, 0.23);
  }),
  piece('play', 'portal', ['Portal', 'Portal'], 'portal passagem magia teletransporte teleport magic', [2.85, 3.05, 0.6], { color: 'mint', does: { send: { to: '' } } }, (c) => {
    const [n, m] = [c.n(11, 11), 1.52];
    // Old stones that hold a round of light.
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU + PI / n;
      const s = c.between(0.92, 1.1);
      c.add(slab(0.7 * s, 0.4 * s, 0.5 * s, 0.1, [1, 1, 1], c.n(2, 1)).rough(0.05, 0.4, k).lean(-degrees(a)).at(sin(a) * 1.18, m + cos(a) * 1.28, 0), { color: tone(KIT.stone, c.between(-0.07, 0.04)) });
    }
    c.add(ball([1.15, 1.25, 0.09], c.n(6, 3)).at(0, m, 0), { ...dyed(0, { glow: 0.42 }), color: ([x, y]) => tone(PALE, -0.24 + 0.3 * smooth(0.2, 1.2, hypot(x, y - m))), open: 1 });
    c.turning({ around: 'z', in: 5, at: [0, m, 0] }, () => {
      for (let k = 0; k < 3; k++) {
        const a0 = (k / 3) * TAU;
        const arm = Array.from({ length: c.n(12, 6) }, (_, j): V3 => {
          const u = j / (c.n(12, 6) - 1);
          const a = a0 + u * 3.6;
          return [sin(a) * (0.12 + u * 0.9), m + cos(a) * (0.12 + u * 0.96), 0];
        });
        c.add(tube(arm, (u) => 0.09 * sin(PI * (0.15 + 0.8 * u)), c.n(6, 4), { flat: 1 }), { ...dyed(0, { glow: 0.95 }), open: 1 });
      }
    });
    c.lamps.push({ at: [0, m, 0.4], color: 'mint', reach: 5 });
    c.spots.out = { at: [0, 0, 1.2] };
    for (const x of [-1.15, 1.15]) c.solid.push({ kind: 'box', half: [0.25, 1.4, 0.24], at: [x, 1.4, 0], round: 0.1 });
  }),
  piece('play', 'fan', ['Ventoinha', 'Fan'], 'ventoinha vento ar empurra sobe fan wind air push', [2.4, 0.9, 2.4], { color: 'sky', does: { push: { by: [0, 9, 0] } } }, (c) => {
    c.add(vase([[0.75, 0], [1.02, 0], [1.14, 0.12], [1.08, 0.4], [1.1, 0.68], [1.2, 0.8], [1.14, 0.88], [1.02, 0.84], [0.98, 0.62], [0.95, 0.3]], c.n(32, 15), c.n(20, 10)), dyed());
    c.add(lathe([[0, 0.02], [0.97, 0.02]], c.n(28, 13)), { color: tone(KIT.ink, 0.06) });
    c.turning({ around: 'y', in: 0.5, at: [0, 0.5, 0] }, () => {
      for (let k = 0; k < 5; k++) c.add(ball([0.2, 0.03, 0.43], c.n(3, 2)).lean(26).at(0, 0.5, 0.5).turn(k * 72), { color: BONE });
      c.add(ball([0.19, 0.16, 0.19], c.n(3, 1)).at(0, 0.52, 0), { color: KIT.sun });
    });
    for (let k = 0; k < 4; k++) c.add(tube([[0, 0.8, -1.05], [0, 0.84, 0], [0, 0.8, 1.05]], 0.032, c.n(6, 4)).turn(k * 45), { color: tone(BONE, -0.05) });
    c.post(1.1, 0.12);
  }),
  piece('play', 'ladder', ['Escada de mão', 'Ladder'], 'escada subir trepar ladder climb up', [0.95, 4.2, 0.2], { color: 'wood', does: { climbs: {} }, options: { high: number(['Altura', 'Height'], 1.5, 12, 4.2, 0.3) } }, (c, w) => {
    const h = w.high as number;
    for (const x of [-0.4, 0.4]) c.add(tube([[x * 1.06, 0, 0], [x, h * 0.5, 0.012], [x * 0.96, h, 0]], 0.062, c.n(8, 5)), wood(0.02));
    const n = Math.round(h / 0.36);
    for (let k = 0; k < n; k++) c.add(tube([[-0.43, 0.25 + k * 0.36, 0], [0, 0.24 + k * 0.36, 0.012], [0.43, 0.25 + k * 0.36 + (k % 3) * 0.008, 0]], 0.045, c.n(7, 4)), wood(0.1));
    c.box([0.95, h, 0.14], [0, h / 2, 0], { round: 0.05 });
    c.spots.climb = { at: [0, 0, 0.42] };
    c.spots.top = { at: [0, h, -0.5] };
  }),
  piece('play', 'rope.climb', ['Corda de trepar', 'Climbing rope'], 'corda trepar subir balouçar rope climb swing', [0.2, 5.05, 0.2], { does: { climbs: {} }, options: { high: number(['Altura', 'Height'], 2, 14, 5, 0.5) } }, (c, w) => {
    const h = w.high as number;
    const rope = tone(KIT.sand, -0.08);
    const n = c.n(Math.round(h * 5), Math.round(h * 2));
    c.add(tube(Array.from({ length: n + 1 }, (_, k): V3 => [0.02 * sin(k * 0.9), 0.35 + (k / n) * (h - 0.35), 0.02 * cos(k * 0.7)]), 0.045, c.n(7, 4)), { color: ([, y]) => tone(rope, 0.03 * sin(y * 60)), sway: ([, y]) => 0.28 * (1 - y / h) }, 'leaf');
    for (let k = 0; k < h / 0.75 - 1; k++) c.add(ball([0.1, 0.085, 0.1], c.n(3, 1)).at(0, 0.45 + k * 0.75, 0), { color: tone(rope, -0.05), sway: 0.28 * (1 - (0.45 + k * 0.75) / h) }, 'leaf');
    c.add(ball([0.11, 0.14, 0.11], c.n(3, 1)).at(0, 0.32, 0), { color: tone(rope, -0.1), sway: 0.28 }, 'leaf');
    c.post(0.07, h - 0.3, [0, 0.3, 0]);
    c.spots.climb = { at: [0, 0.3, 0.3] };
    c.spots.top = { at: [0, h, 0] };
  }),
  piece('play', 'slide', ['Escorrega', 'Slide'], 'escorrega escorregar parque slide playground', [1.5, 3.6, 5.4], { color: 'coral', does: { slip: { much: 0.9 } } }, (c) => {
    // From a small tower with a ladder, down in one long wave.
    const line = (v: number): [y: number, z: number] => [lerp(0.28, 2.65, pow(1 - smooth(0, 0.96, v), 1.05)) + 0.12 * sin(v * PI * 2) * (1 - v), lerp(-0.7, 3.4, v)];
    const chute = sheet((u, v) => {
      const [y, z] = line(v);
      const x = (0.5 - u) * 2;
      return [x * 0.56 + 0.08 * pow(x, 5), y + 0.36 * pow(abs(x), 3.4), z];
    }, c.n(12, 6), c.n(18, 8), 0.055);
    c.add(chute, dyed(0, { shine: 0.35 }));
    for (const s of [-1, 1]) c.add(tube(Array.from({ length: c.n(17, 8) }, (_, k): V3 => { const [y, z] = line(k / (c.n(17, 8) - 1)); return [s * 0.63, y + 0.37, z]; }), 0.05, c.n(7, 4)), { color: BONE });
    c.add(slab(1.5, 0.14, 1.3, 0.05).at(0, 2.6, -1.3), wood(0.05));
    for (const x of [-0.62, 0.62]) for (const z of [-0.78, -1.82]) c.add(tube([[x * 1.06, 0, z], [x, 1.8, z], [x, 3.55, z]], 0.075, c.n(8, 5)), wood());
    for (const x of [-0.62, 0.62]) c.add(tube([[x, 3.35, -0.78], [x, 3.3, -1.3], [x, 3.35, -1.82]], 0.05, c.n(7, 4)), dyed());
    for (let k = 0; k < 7; k++) c.add(tube([[-0.62, 0.32 + k * 0.36, -1.86], [0.62, 0.32 + k * 0.36, -1.86]], 0.045, c.n(7, 4)), wood(0.12));
    c.add(tube([[0, 0, 2.1], [0, 0.46, 2.1]], 0.07, c.n(8, 5)), wood());
    c.mesh(chute);
    c.box([1.5, 0.14, 1.3], [0, 2.6, -1.3], { round: 0.04 });
    c.box([1.25, 2.5, 0.12], [0, 1.25, -1.86], { round: 0.04 });
    for (const x of [-0.65, 0.65]) c.box([0.1, 0.9, 1.1], [x, 3.1, -1.3], { round: 0.04 });
    c.spots.climb = { at: [0, 0, -2.3] };
    c.spots.top = { at: [0, 2.7, -1.3] };
  }),
  piece('play', 'seesaw', ['Balancé', 'Seesaw'], 'balancé baloiço prancha seesaw plank playground', [5.55, 1.1, 1.05], { color: 'sun', body: { kilos: 40, slide: 0.3 } }, (c) => {
    c.add(tube([[-2.45, 0.7, 0], [0, 0.74, 0], [2.45, 0.7, 0]], 0.36, c.n(12, 6), { flat: 0.2 }), dyed());
    c.add(vase([[0, 0], [0.48, 0], [0.5, 0.05], [0.3, 0.3], [0.17, 0.62], [0, 0.66]], c.n(16, 8), c.n(12, 6)), wood());
    for (const s of [-1, 1]) {
      c.add(tube(curve<V3>([[s * 1.55, 0.74, -0.16], [s * 1.5, 1.05, -0.16], [s * 1.5, 1.06, 0.16], [s * 1.55, 0.74, 0.16]], c.n(9, 5)), 0.035, c.n(6, 4)), { color: BONE });
      c.add(ball([0.32, 0.055, 0.3], c.n(3, 2)).at(s * 2.05, 0.785, 0), { color: KIT.coral });
    }
    c.box([4.9, 0.14, 0.72], [0, 0.72, 0], { round: 0.06 });
    c.post(0.3, 0.62);
    c.spots.left = { at: [-2.05, 0.82, 0], turn: 90 };
    c.spots.right = { at: [2.05, 0.82, 0], turn: -90 };
  }),
  piece('play', 'belt', ['Tapete rolante', 'Moving belt'], 'tapete rolante passadeira leva belt conveyor carry', [1.9, 0.42, 4.4], { color: 'sun', does: { push: { by: [0, 0, 3] } } }, (c) => {
    c.add(slab(1.3, 0.3, 4.1, 0.14, [1, 1, 3], c.n(3, 1)).at(0, 0.24, 0), { color: tone(KIT.ink, 0.07) });
    // Arrows that say which way it goes.
    for (let k = 0; k < 4; k++) {
      const z = -1.5 + k;
      for (const s of [-1, 1]) c.add(tube([[s * 0.42, 0.398, z - 0.2], [0, 0.398, z + 0.2]], 0.075, c.n(6, 4), { flat: 0.18 }), { ...dyed(0, { glow: 0.3 }), open: 1 });
    }
    for (const s of [-1, 1]) {
      c.add(slab(0.26, 0.36, 4.4, 0.1, [1, 1, 3], c.n(2, 1)).at(s * 0.79, 0.2, 0), { color: BONE });
      studs(c, 7, (u) => ({ p: [s * 0.925, 0.21, -1.8 + u * 4.2], turn: 90 }), KIT.coral, 0.055);
    }
    c.box([1.5, 0.4, 4.3], [0, 0.2, 0], { round: 0.1 });
    for (const s of [-1, 1]) c.box([0.26, 0.38, 4.4], [s * 0.79, 0.19, 0], { round: 0.08 });
  }),
  piece('play', 'ring', ['Arco', 'Ring'], 'arco anel passar saltar voar ring hoop pass fly', [2.9, 2.9, 0.35], { color: 'sun', stands: false }, (c) => {
    c.add(hoop(1.28, 0.13, c.n(40, 18), c.n(9, 5)).tip(90), dyed(0, { shine: 0.35, glow: 0.35 }));
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * 360;
      c.add(hoop(0.135, 0.035, c.n(12, 6), c.n(5, 3)).lean(90).at(0, 1.28, 0).lean(a), { color: BONE });
    }
  }),
  piece('play', 'cannon', ['Canhão', 'Cannon'], 'canhão atira voar lança cannon shoot launch fly', [1.95, 2.35, 2.7], { color: 'main', does: { bounce: { high: 14 } } }, (c) => {
    const barrel = lathe([[0, -0.95], [0.4, -0.92], [0.58, -0.72], [0.62, -0.4], [0.56, 0.2], [0.55, 0.85], [0.66, 0.95], [0.68, 1.12], [0.62, 1.2], [0.5, 1.2], [0.47, 1.1], [0.46, 0.0], [0, -0.05]], c.n(24, 12));
    c.add(barrel.tip(38).at(0, 1.02, 0), { color: ([x, y, z]) => (hypot(x, y - 1.02, z) < 0.72 && y > 1.1 ? tone(PALE, -0.02) : PALE), tint: 1, shine: 0.2 });
    for (const [v, r] of [[0.52, 0.575], [-0.42, 0.64]]) c.add(hoop(r, 0.05, c.n(24, 12), c.n(6, 4)).at(0, v, 0).tip(38).at(0, 1.02, 0), { color: KIT.sun, shine: 0.4 });
    for (const s of [-1, 1]) {
      c.add(lathe([[0, -0.09], [0.5, -0.09], [0.58, -0.05], [0.58, 0.05], [0.5, 0.09], [0, 0.09]], c.n(22, 11)).lean(90).at(s * 0.78, 0.58, 0), wood(0.02));
      c.add(ball([0.09, 0.15, 0.15], c.n(3, 1)).at(s * 0.88, 0.58, 0), { color: KIT.sun });
    }
    c.add(tube([[-0.8, 0.58, 0], [0.8, 0.58, 0]], 0.09, c.n(8, 5)), wood());
    c.add(slab(0.7, 0.22, 1.5, 0.07).tip(-12).at(0, 0.42, -0.72), wood(0.04));
    c.post(0.72, 1.35);
    c.spots.out = { at: [0, 2.1, 0.85] };
  }),
  piece('play', 'net', ['Rede', 'Net'], 'rede corda trampolim apanha net catch rope', [4.2, 1.1, 4.2], { color: 'main', does: { bounce: { high: 3 } } }, (c) => {
    const at = (x: number, z: number): V3 => {
      const d = max(abs(x), abs(z)) / 1.95;
      return [x, 0.62 + 0.34 * pow(d, 2), z];
    };
    const n = c.n(9, 5);
    const rope: Paint = { color: tone(KIT.sand, -0.02) };
    for (let k = 0; k <= n; k++) {
      const x = lerp(-1.95, 1.95, k / n);
      const line = (f: (u: number) => V3) => c.add(tube(Array.from({ length: c.n(9, 5) }, (_, j) => f(lerp(-1.95, 1.95, j / (c.n(9, 5) - 1)))), 0.026, c.n(5, 3)), rope);
      line((u) => at(x, u));
      line((u) => at(u, x));
    }
    for (const x of [-2, 2]) for (const z of [-2, 2]) {
      c.add(tube([[x * 1.03, 0, z * 1.03], [x, 1.02, z]], 0.09, c.n(8, 5)), wood());
      c.add(ball(0.13, c.n(3, 1)).at(x, 1.05, z), dyed());
    }
    for (const s of [-1, 1]) for (const f of [(u: number): V3 => [u, 0.97, s * 2], (u: number): V3 => [s * 2, 0.97, u]]) c.add(tube([-2, 0, 2].map(f), 0.055, c.n(7, 4)), dyed());
    c.box([4, 0.12, 4], [0, 0.72, 0], { round: 0.05 });
  }),
];

const clampv = (v: number) => min(1, max(0, v));
/** A square with round corners. */
export function outline(w: number, d: number, r: number, n: number): [number, number][] {
  const k = max(2, Math.round(n / 4));
  const q = min(r, w * 0.95, d * 0.95);
  const out: [number, number][] = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [1, -1, 90], [-1, -1, 180], [-1, 1, 270]])
    for (let i = 0; i < k; i++) {
      const a = ((a0 + (i / (k - 1)) * 90) * PI) / 180;
      out.push([sx * (w - q) + sin(a) * q, sz * (d - q) + cos(a) * q]);
    }
  return out;
}
/** Two posts and what goes over them, a little drawn in, as if somebody had made it by hand. */
function gate(c: Clay, half: number, high: number, paint: Paint) {
  for (const s of [-1, 1]) {
    c.add(tube(line3([[s * half * 1.03, 0, 0], [s * half, high * 0.55, 0], [s * half * 0.985, high, 0]], c.n(6, 3)), 0.125, c.n(10, 6)), wood(0.02));
    c.add(vase([[0, 0], [0.3, 0], [0.33, 0.08], [0.24, 0.2], [0.15, 0.3]], c.n(14, 7), 9).at(s * half * 1.03, 0, 0), { color: KIT.stone });
    c.add(ball([0.19, 0.2, 0.19], c.n(3, 1)).at(s * half * 0.985, high + 0.1, 0), paint);
    c.post(0.14, high, [s * half, 0, 0]);
  }
  const top = hang([-half - 0.35, high - 0.02, 0], [half + 0.35, high - 0.02, 0], -0.09, c.n(10, 5));
  c.add(tube(top, 0.105, c.n(10, 6)), wood(0.05));
}
void [atan2, oneOf];
