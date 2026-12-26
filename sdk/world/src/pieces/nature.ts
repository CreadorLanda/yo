import {
  KIT,
  PI,
  Shape,
  TAU,
  abs,
  atan2,
  ball,
  blade,
  clamp,
  cos,
  crown,
  curve,
  drift3,
  greens,
  grain,
  hypot,
  lathe,
  lch,
  lerp,
  line3,
  mix,
  piece,
  pow,
  rock,
  sheet,
  sin,
  smooth,
  tone,
  tube,
  unit,
  vase,
  type Clay,
  type Lab,
  type Piece,
  type V3,
} from './tools.ts';

const BARK = mix(KIT.wood, KIT.stone, 0.5);

/** A trunk that stands on its roots: wide where it meets the ground, and never quite round. */
function trunk(
  c: Clay,
  line: [number, number][],
  { sides = 12, roots = 5, flare = 0.5, folds = 0.05, bend = [0, 0] as [number, number], color = BARK as Lab, rows = line.length * 2 } = {},
) {
  const top = line[line.length - 1][1];
  c.add(
    lathe(curve(line, c.n(rows, line.length)).map(([r, y]) => [Math.max(0, r), y] as const), c.n(sides, 7)).each((x, y, z) => {
      const a = atan2(x, z);
      const u = clamp(y / top);
      const k = 1 + folds * sin(a * 3 + 1 + u * 2) + folds * 0.8 * sin(a * 7 + 2.3 - u * 3) + flare * pow(1 - smooth(0, 0.26, u), 2) * (0.45 + 0.55 * sin(a * roots + 0.7));
      return [x * k + bend[0] * u * u, y, z * k + bend[1] * u * u];
    }),
    { color: grain(color, (p) => atan2(p[0], p[2]) * 11 + p[1] * 1.3, 0.05), shade: (p) => lerp(0.86, 1.07, smooth(0, top, p[1])) },
  );
}
/** A branch that goes from one place to another, up first and then out. */
function branch(c: Clay, a: V3, b: V3, r0: number, r1: number, color: Lab, rise = 0.25, sides = 7) {
  const m: V3 = [lerp(a[0], b[0], 0.45) + c.between(-0.1, 0.1), lerp(a[1], b[1], 0.45) + rise * hypot(b[0] - a[0], b[2] - a[2]) * -0.4, lerp(a[2], b[2], 0.45) + c.between(-0.1, 0.1)];
  c.add(tube(line3([a, m, b], c.n(6, 3)), (u) => lerp(r0, r1, pow(u, 0.7)), c.n(sides, 4)), { color: grain(color, (p) => p[1] * 6 + p[0] * 4, 0.04) });
}
/** Leaves that come out of one place, all round. */
function rosette(c: Clay, at: V3, n: number, make: (k: number) => Shape, color: (k: number) => Lab, sway = 0.4, gold = 137.5) {
  for (let k = 0; k < n; k++) {
    const own = color(k);
    const s = make(k).turn(k * gold).at(...at);
    c.add(s, { color: ([x, y, z]) => tone(own, 0.09 * smooth(0, 1.2, hypot(x - at[0], z - at[2])) + 0.02 * sin(y * 9)), sway: ([x, , z]) => sway * smooth(0, 1.6, hypot(x - at[0], z - at[2])), open: ([, y]) => lerp(0.62, 1, smooth(at[1] - 0.3, at[1] + 0.35, y)) }, 'leaf');
  }
}
/** A palm leaf: a rib that bends down, and thin leaves along both sides of it. */
function frond(c: Clay, long: number, turn: number, rise: number, at: V3, green: Lab, sway = 0.6) {
  const rib = (u: number): V3 => {
    const a = rise - u * u * 1.35 * long * 0.36;
    return [0, long * (0.86 * u * Math.sin(rise * 0.9) - 0.42 * u * u * u) + a * 0, long * u * (0.96 - 0.12 * u)];
  };
  const n = c.n(12, 6);
  const p: number[] = [];
  const i: number[] = [];
  const [cs, sn] = [cos((turn * PI) / 180), sin((turn * PI) / 180)];
  const put = (v: V3) => {
    p.push(v[0] * cs + v[2] * sn + at[0], v[1] + at[1], v[2] * cs - v[0] * sn + at[2]);
    return p.length / 3 - 1;
  };
  for (const side of [-1, 1])
    for (let k = 0; k < n; k++) {
      const u = 0.1 + (k / n) * 0.9;
      const [a, b] = [rib(u), rib(Math.min(1, u + 0.085 * (13 / n) * 0.62))];
      const w = long * 0.34 * pow(sin(PI * (0.14 + 0.8 * u)), 0.8);
      const tip: V3 = [side * w * 0.92, a[1] - w * (0.42 + 0.35 * u), a[2] + w * 0.52];
      const m: V3 = [side * w * 0.5, (a[1] + b[1]) / 2 - w * 0.1, (a[2] + b[2]) / 2 + w * 0.27];
      const [q0, q1, q2, q3] = [put(a), put(b), put(m), put(tip)];
      if (side > 0) i.push(q0, q2, q1, q1, q2, q3, q0, q3, q2);
      else i.push(q0, q1, q2, q1, q3, q2, q0, q2, q3);
    }
  const middle = at;
  const s = new Shape(p, i);
  // They lie over each other, so each takes the light as the whole of them does.
  s.n = Array.from({ length: s.count }, (_, k) => unit([(p[k * 3] - middle[0]) * 0.35, 0.9 + (p[k * 3 + 1] - middle[1]) * 0.3, (p[k * 3 + 2] - middle[2]) * 0.35])).flat();
  c.add(s, { color: ([x, , z]) => mix(tone(green, -0.07), tone(green, 0.05), smooth(0.2, long, hypot(x - at[0], z - at[2]))), sway: ([x, , z]) => sway * smooth(0, long, hypot(x - at[0], z - at[2])), open: ([x, , z]) => lerp(0.6, 1, smooth(0, long * 0.5, hypot(x - at[0], z - at[2]))) }, 'leaf');
  c.add(
    tube([0, 0.3, 0.62, 0.97].map((u) => { const v = rib(u); return [v[0] * cs + v[2] * sn + at[0], v[1] + at[1] + 0.012, v[2] * cs - v[0] * sn + at[2]] as V3; }), (u) => long * 0.017 * (1 - 0.7 * u), c.n(5, 3)),
    { color: mix(green, KIT.sand, 0.45), sway: ([x, , z]) => sway * smooth(0, long, hypot(x - at[0], z - at[2])) },
    'leaf',
  );
}

export const NATURE: Piece[] = [
  piece('nature', 'tree.baobab', ['Imbondeiro', 'Baobab'], 'imbondeiro embondeiro baobá mucua árvore planície tree savanna', [9.1, 8.25, 8.85], {}, (c) => {
    const bark = tone(mix(KIT.wood, KIT.stone, 0.62), 0.02, 0.95, -10);
    trunk(
      c,
      [
        [1.46, -0.35],
        [1.42, 0.1],
        [1.3, 0.8],
        [1.27, 1.6],
        [1.34, 2.5],
        [1.3, 3.3],
        [1.1, 4.0],
        [0.78, 4.55],
        [0.3, 4.85],
      ],
      { sides: 22, roots: 6, flare: 0.36, folds: 0.045, color: bark, rows: 15 },
    );
    const green = greens(mix(KIT.leaf, KIT.olive, 0.3));
    const arms = 7;
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * TAU + c.between(-0.22, 0.22);
      const out = c.between(2.2, 3.2);
      const high = c.between(6.4, 7.7) - out * 0.24;
      const tip: V3 = [sin(a) * out, high, cos(a) * out];
      const way = line3([[sin(a) * 0.35, 3.5, cos(a) * 0.35], [sin(a) * out * 0.46, 4.75, cos(a) * out * 0.46], [sin(a + 0.18) * out * 0.8, lerp(5.0, high, 0.6), cos(a + 0.18) * out * 0.8], tip], c.n(7, 4));
      // Thick where it leaves the trunk, so that the one runs into the other.
      c.add(tube(way, (u) => lerp(0.6, 0.09, pow(u, 0.62)), c.n(8, 5)), { color: grain(bark, (p) => p[1] * 6 + p[0] * 4, 0.035), shade: () => 1.03 });
      for (const s of [-1, 1]) {
        const b = a + s * c.between(0.36, 0.62);
        const end: V3 = [sin(b) * (out + 0.4), high + c.between(-0.3, 0.5), cos(b) * (out + 0.4)];
        if (c.detail) c.add(tube(line3([way[4], [lerp(tip[0], end[0], 0.5), high - 0.35, lerp(tip[2], end[2], 0.5)], end], 3), (u) => lerp(0.17, 0.05, u), 5), bark);
        crown(c, [end[0], end[1] + 0.12, end[2]], [0.92, 0.5, 0.88], green, { cards: 13, size: 1.0, sway: 0.42, body: 0.7, lay: 0.4 });
      }
      crown(c, [tip[0], tip[1] + 0.32, tip[2]], [1.2, 0.62, 1.2], green, { cards: 19, size: 1.1, sway: 0.42, body: 0.7, lay: 0.4 });
      // The fruit hangs on long stems.
      if (c.detail && k % 2 === 0) {
        const f: V3 = [tip[0] * 0.92, tip[1] - 0.95, tip[2] * 0.92];
        c.add(tube([[f[0], tip[1] + 0.1, f[2]], f], 0.014, 4), { color: tone(KIT.olive, -0.1), sway: 0.3 }, 'leaf');
        c.add(ball([0.11, 0.2, 0.11], 2).at(f[0], f[1] - 0.18, f[2]), { color: mix(KIT.olive, KIT.wood, 0.5), sway: 0.34 }, 'leaf');
      }
    }
    c.post(1.4, 4.5);
  }),
  piece('nature', 'tree.palm', ['Coqueiro', 'Coconut palm'], 'palmeira coqueiro coco praia tree palm beach coconut', [4.3, 7.7, 4.2], {}, (c) => {
    const top: V3 = [1.25, 6.1, 0.35];
    const way = line3([[0, -0.3, 0], [0.1, 1.2, 0.02], [0.5, 3.4, 0.12], [1.25, 6.1, 0.35]], c.n(22, 9));
    const bark = mix(KIT.wood, KIT.sand, 0.35);
    // Rings all the way up, where its old leaves were.
    c.add(tube(way, (u) => lerp(0.235, 0.125, pow(u, 0.6)) * (1 + 0.075 * (Math.round(u * c.n(22, 9)) % 2)) + 0.12 * pow(1 - smooth(0, 0.12, u), 2), c.n(10, 6)), { color: ([, y]) => tone(bark, 0.045 * sin(y * 22) - 0.04 * smooth(1, 0, y)) });
    const green = tone(mix(KIT.leaf, KIT.olive, 0.2), -0.045, 1.12);
    const n = c.n(12, 8);
    for (let k = 0; k < n; k++) frond(c, c.between(2.2, 2.6), k * 137.5, k % 3 === 0 ? 1.15 : k % 3 === 1 ? 0.55 : 0.05, [top[0], top[1] + 0.05, top[2]], tone(green, c.between(-0.04, 0.04), 1, c.between(-8, 8)));
    for (let k = 0; k < c.n(5, 3); k++) c.add(ball([0.145, 0.165, 0.145], c.n(2, 1)).at(top[0] + sin(k * 1.35) * 0.2, top[1] - 0.12 - (k % 2) * 0.08, top[2] + cos(k * 1.35) * 0.2), { color: k % 3 ? lch(0.56, 0.1, 118) : tone(KIT.wood, -0.05) });
    for (let k = 0; k < 6; k++) c.solid.push({ kind: 'post', r: 0.2, high: 1.05, at: [way[Math.min(way.length - 1, Math.round((k / 6) * (way.length - 1)))][0], k, way[Math.round((k / 6) * (way.length - 1))][2]] });
  }),
  piece('nature', 'tree.acacia', ['Acácia', 'Acacia'], 'acácia savana sombra árvore chapéu tree savanna shade umbrella', [7.4, 5.6, 7.4], {}, (c) => {
    const bark = tone(BARK, -0.04);
    trunk(c, [[0.34, -0.25], [0.32, 0.05], [0.25, 0.7], [0.22, 1.4], [0.2, 2.1]], { sides: 9, roots: 4, flare: 0.6, bend: [0.22, 0.1], color: bark });
    const green = greens(mix(KIT.leaf, KIT.olive, 0.6), 4);
    const from: V3 = [0.22, 2.0, 0.1];
    // Flat as a table, on arms that open like the ribs of an umbrella.
    const ends: [number, number, number, number][] = [[0, 0, 4.95, 1.5], [0.4, 2.1, 4.55, 1.35], [1.65, 2.2, 4.75, 1.4], [2.95, 2.0, 4.5, 1.3], [4.1, 2.3, 4.7, 1.35], [5.35, 2.1, 4.6, 1.3]];
    ends.forEach(([a, r, y, w], k) => {
      const at: V3 = [from[0] + sin(a) * r, y, from[2] + cos(a) * r];
      branch(c, from, [at[0] * 0.92, y - 0.12, at[2] * 0.92], k ? 0.125 : 0.15, 0.04, bark, 0.35);
      crown(c, at, [w, 0.36, w], green, { cards: 36, size: 1.0, sway: 0.4, of: 'fine', body: 0.72, bare: -0.4, lay: 0.62 });
    });
    c.post(0.3, 2.2);
  }),
  piece('nature', 'tree.mango', ['Mangueira', 'Mango tree'], 'mangueira manga fruta sombra árvore quintal tree mango fruit yard', [6.4, 6.6, 6.4], {}, (c) => {
    trunk(c, [[0.42, -0.25], [0.4, 0.05], [0.33, 0.6], [0.31, 1.2], [0.33, 1.7]], { sides: 11, roots: 5, flare: 0.55, folds: 0.06 });
    const green = greens(lch(0.52, 0.115, 142), 0);
    for (const [x, y, z] of [[1.0, 3.0, 0.3], [-0.95, 3.1, 0.35], [0.1, 3.2, -1.0], [0.2, 3.6, 0.7]] as V3[]) branch(c, [0, 1.5, 0], [x, y, z], 0.21, 0.07, BARK);
    const heads: [V3, V3, number][] = [
      [[0, 4.3, 0], [2.1, 1.6, 2.1], 74],
      [[1.6, 3.5, 0.6], [1.25, 1.0, 1.2], 30],
      [[-1.5, 3.55, 0.75], [1.3, 1.05, 1.2], 30],
      [[-0.2, 3.5, -1.6], [1.3, 1.0, 1.2], 30],
      [[0.3, 3.3, 1.65], [1.2, 0.95, 1.1], 28],
      [[0.5, 5.4, -0.2], [1.25, 0.95, 1.2], 30],
    ];
    for (const [at, r, n] of heads) crown(c, at, r, green, { cards: n, size: 1.18, of: 'long', body: 0.84 });
    // New leaves are red for a week, and there is always one branch that has them.
    crown(c, [1.7, 4.5, 1.0], [0.55, 0.42, 0.55], [lch(0.42, 0.1, 30), lch(0.53, 0.12, 36), lch(0.62, 0.12, 48)], { cards: 10, size: 0.72, of: 'long', body: 0 });
    for (let k = 0; k < c.n(11, 4); k++) {
      const a = k * 2.4;
      const f: V3 = [sin(a) * 2.05, 2.5 + (k % 4) * 0.42, cos(a) * 2.05];
      if (c.detail) c.add(tube([[f[0] * 0.93, f[1] + 0.5, f[2] * 0.93], f], 0.012, 4), { color: tone(KIT.olive, -0.1), sway: 0.4 }, 'leaf');
      c.add(ball([0.115, 0.145, 0.105], c.n(3, 1)).at(f[0], f[1] - 0.12, f[2]), { color: ([, y]) => mix(lch(0.64, 0.17, 38), lch(0.8, 0.15, 84), smooth(f[1] - 0.24, f[1], y)), sway: 0.42 }, 'leaf');
    }
    c.post(0.36, 2.2);
  }),
  piece('nature', 'tree.round', ['Árvore redonda', 'Round tree'], 'árvore copa folhas sombra tree leaves shade', [4.5, 5.6, 4.2], {}, (c) => {
    trunk(c, [[0.3, -0.25], [0.29, 0.05], [0.23, 0.6], [0.2, 1.3], [0.19, 2.1], [0.12, 2.9]], { sides: 9, roots: 4, flare: 0.75, bend: [0.16, 0.06] });
    const green = greens(KIT.leaf, 3);
    const at: V3 = [0.16, 3.6, 0.06];
    crown(c, at, [1.7, 1.45, 1.65], green, { cards: 66, size: 1.0 });
    crown(c, [at[0] + 1.05, at[1] - 0.55, at[2] + 0.5], [0.95, 0.75, 0.9], green, { cards: 26, size: 0.82 });
    crown(c, [at[0] - 0.95, at[1] - 0.45, at[2] + 0.55], [0.9, 0.75, 0.95], green, { cards: 26, size: 0.82 });
    crown(c, [at[0] - 0.2, at[1] + 1.0, at[2] - 0.35], [1.05, 0.8, 1.0], green, { cards: 30, size: 0.86 });
    c.post(0.26, 2.6);
  }),
  piece('nature', 'tree.pine', ['Pinheiro', 'Pine'], 'pinheiro casuarina árvore frio natal tree pine cold', [3.95, 6.7, 4.35], {}, (c) => {
    trunk(c, [[0.24, -0.25], [0.23, 0.05], [0.18, 0.8], [0.15, 2.4], [0.08, 4.8], [0.03, 6.3]], { sides: 8, roots: 4, flare: 0.5, color: tone(BARK, -0.06) });
    const green = greens(lch(0.49, 0.085, 158), 0);
    for (let k = 0; k < 6; k++) {
      const u = k / 5;
      const r = lerp(1.62, 0.42, pow(u, 0.85));
      crown(c, [c.between(-0.06, 0.06), lerp(1.65, 6.05, u), c.between(-0.06, 0.06)], [r, lerp(0.62, 0.55, u), r], green, { cards: Math.round(lerp(30, 9, u)), size: lerp(1.12, 0.74, u), sway: 0.3 + 0.2 * u, of: 'needle', droop: 0.5, body: 0.74, bare: -0.5, lay: 0.35 });
    }
    c.post(0.22, 5);
  }),
  piece('nature', 'bush.round', ['Arbusto', 'Bush'], 'arbusto moita folhas jardim bush shrub leaves garden', [2.4, 1.55, 1.95], { color: 'leaf' }, (c) => {
    const green = greens(KIT.leaf, 5);
    crown(c, [0, 0.55, 0], [0.75, 0.66, 0.72], green, { cards: 30, size: 0.62, sway: 0.3, bare: -0.35 });
    crown(c, [0.55, 0.4, 0.25], [0.45, 0.42, 0.45], green, { cards: 13, size: 0.52, sway: 0.3, bare: -0.3 });
    crown(c, [-0.52, 0.36, 0.2], [0.45, 0.4, 0.45], green, { cards: 13, size: 0.52, sway: 0.3, bare: -0.3 });
    c.ball(0.5, [0, 0.4, 0]);
  }),
  piece('nature', 'bush.flower', ['Buganvília', 'Bougainvillea'], 'buganvília flores arbusto jardim muro bush flowers garden', [2.4, 1.75, 1.95], { color: 'rose' }, (c) => {
    const green = greens(KIT.leaf, 6);
    const pink = lch(0.94, 0.01, 90);
    const flowers: [Lab, Lab, Lab] = [tone(pink, -0.22), tone(pink, -0.06), pink];
    crown(c, [0, 0.6, 0], [0.78, 0.66, 0.74], green, { cards: 22, size: 0.62, sway: 0.32, bare: -0.35 });
    crown(c, [0.12, 0.98, 0.05], [0.72, 0.5, 0.68], flowers, { cards: 24, size: 0.6, sway: 0.36, of: 'petal', body: 0, bare: -0.2, tint: 1 });
    crown(c, [0.62, 0.62, 0.3], [0.45, 0.5, 0.42], flowers, { cards: 12, size: 0.55, sway: 0.36, of: 'petal', body: 0, bare: -0.4, tint: 1 });
    crown(c, [-0.6, 0.58, 0.28], [0.44, 0.46, 0.42], flowers, { cards: 12, size: 0.55, sway: 0.36, of: 'petal', body: 0, bare: -0.4, tint: 1 });
    crown(c, [-0.35, 0.35, 0.5], [0.42, 0.34, 0.38], green, { cards: 10, size: 0.5, sway: 0.3, bare: -0.3 });
    c.ball(0.52, [0, 0.45, 0]);
  }),
  piece('nature', 'plant.welwitschia', ['Welwitschia', 'Welwitschia'], 'welwitschia deserto namibe planta folhas desert plant namib', [2.75, 0.35, 2.55], {}, (c) => {
    // Two leaves that never stop growing, torn by the wind into many.
    c.add(vase([[0, -0.1], [0.3, -0.1], [0.36, 0.05], [0.33, 0.18], [0.2, 0.2], [0.12, 0.13], [0, 0.12]], c.n(16, 8), c.n(14, 7)).size(1.25, 1, 0.8).rough(0.05, 0.3, 2), { color: tone(KIT.wood, -0.08) });
    const green = mix(KIT.olive, lch(0.62, 0.07, 150), 0.45);
    const n = c.n(13, 7);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1;
      const a = (side > 0 ? 0 : PI) + lerp(-1.15, 1.15, (k + 0.5) / n) * 1.05;
      const long = c.between(0.85, 1.35);
      const curl = c.between(0.6, 1.4);
      const w = c.between(0.13, 0.2);
      const s = sheet(
        (u, v) => {
          const x = 0.26 + v * long;
          const y = 0.17 + 0.24 * sin(v * PI * 0.9) * (1 - v * 0.45) - 0.14 * v + 0.05 * sin(v * 10 * curl + k) * v + 0.06 * abs(u - 0.5) * 2;
          return [(0.5 - u) * w * (1.1 - 0.55 * pow(v, 3)) * 2, Math.max(0.02, y), x];
        },
        2,
        c.n(8, 4),
      ).turn((a * 180) / PI + 90);
      c.add(s, { color: ([x, , z]) => mix(tone(green, 0.02 * sin(k)), lch(0.62, 0.09, 72), smooth(0.85, 1.55, hypot(x, z))), sway: ([x, , z]) => 0.16 * smooth(0.4, 1.4, hypot(x, z)) }, 'leaf');
    }
    for (let k = 0; k < c.n(5, 2); k++) c.add(ball([0.035, 0.07, 0.035], 2).at(sin(k * 1.3) * 0.17, 0.27, cos(k * 1.3) * 0.11), { color: lch(0.58, 0.13, 40) });
    c.post(0.35, 0.2);
  }),
  piece('nature', 'plant.agave', ['Agave', 'Agave'], 'agave sisal aloé planta pontas seco plant desert succulent', [1.25, 1.05, 1.3], {}, (c) => {
    const green = lch(0.62, 0.06, 165);
    const n = c.n(21, 11);
    rosette(
      c,
      [0, 0.05, 0],
      n,
      (k) => {
        const u = k / n;
        const s = blade(lerp(0.82, 1.05, u), 0.19, lerp(-32, 6, u), { rise: lerp(22, 82, u), fold: 0.42, point: 0.32, steps: c.n(4, 2) });
        return s;
      },
      (k) => tone(green, -0.05 + (k / n) * 0.1, 1, sin(k * 3) * 6),
      0.06,
    );
    c.post(0.3, 0.7);
  }),
  piece('nature', 'plant.reed', ['Caniço', 'Reeds'], 'caniço junco água rio lagoa reed water river', [1.35, 1.95, 1.3], {}, (c) => {
    const green = lch(0.62, 0.11, 125);
    const n = c.n(17, 9);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4;
      const r = 0.34 * Math.sqrt(k / n);
      const s = blade(c.between(1.2, 1.9), 0.05, c.between(8, 34), { rise: 86, fold: 0.3, point: 0.3, steps: c.n(5, 3) }).turn(k * 137.5).at(sin(a) * r, 0, cos(a) * r);
      c.add(s, { color: ([, y]) => mix(tone(green, -0.12), tone(green, 0.06, 1, -8), smooth(0, 1.6, y)), sway: ([, y]) => 0.62 * smooth(0, 1.9, y), open: ([, y]) => lerp(0.55, 1, smooth(0, 0.9, y)) }, 'leaf');
    }
    for (let k = 0; k < c.n(5, 3); k++) {
      const a = k * 1.9;
      const [x, z, h] = [sin(a) * 0.2, cos(a) * 0.2, c.between(1.5, 1.95)];
      c.add(tube([[x, 0, z], [x * 1.3, h, z * 1.3]], 0.012, 4), { color: green, sway: ([, y]) => 0.62 * smooth(0, 1.9, y) }, 'leaf');
      c.add(ball([0.036, 0.15, 0.036], c.n(3, 1)).at(x * 1.3, h, z * 1.3), { color: tone(KIT.wood, -0.1), sway: 0.6 }, 'leaf');
    }
  }),
  piece('nature', 'flower.tall', ['Flor alta', 'Tall flower'], 'flor girassol jardim pétalas flower sunflower garden petals', [0.75, 1.75, 0.75], { color: 'sun' }, (c) => {
    const stem = lch(0.56, 0.12, 132);
    const sway = ([, y]: V3) => 0.55 * smooth(0, 1.7, y);
    c.add(tube(line3([[0, 0, 0], [0.05, 0.6, 0.02], [0, 1.2, 0.03], [0.02, 1.5, 0.12]], c.n(8, 4)), (u) => lerp(0.035, 0.024, u), c.n(6, 4)), { color: stem, sway }, 'leaf');
    for (const [y, t, l] of [[0.35, 40, 0.42], [0.62, 210, 0.4], [0.88, 100, 0.34]]) c.add(blade(l, 0.17, 78, { rise: 48, fold: 0.22, steps: c.n(4, 2) }).turn(t).at(0.02, y, 0.01), { color: tone(stem, 0.03), sway }, 'leaf');
    const head: V3 = [0.02, 1.52, 0.15];
    for (let r = 0; r < 2; r++) for (let k = 0; k < c.n(11, 6); k++) c.add(blade(r ? 0.27 : 0.32, 0.115, 25, { rise: r ? 30 : 12, fold: 0.2, point: 0.55, steps: c.n(3, 2) }).turn((k / c.n(11, 6)) * 360 + r * 16).tip(62).at(...head), { color: lch(0.95 - r * 0.02, 0.006, 90), tint: 1, sway: 0.55, open: r ? 1 : 0.88 }, 'leaf');
    c.add(ball([0.125, 0.06, 0.125], c.n(4, 2)).tip(62).at(head[0], head[1] + 0.012, head[2] + 0.026), { color: ([x, y, z]) => tone(lch(0.42, 0.07, 50), 0.05 * sin(x * 160) * sin(y * 150 + z * 60)), sway: 0.55 }, 'leaf');
  }),
  piece('nature', 'grass.tall', ['Capim alto', 'Tall grass'], 'capim erva alta savana relva grass savanna field', [1.65, 1.35, 1.35], { color: 'sand' }, (c) => {
    const n = c.n(30, 13);
    const gold = lch(0.78, 0.1, 90);
    for (let k = 0; k < n; k++) {
      const a = k * 2.4;
      const r = 0.42 * Math.sqrt(k / n);
      const long = c.between(0.75, 1.3);
      c.add(blade(long, 0.055, c.between(18, 62), { rise: 84, fold: 0.3, point: 0.3, steps: c.n(4, 2) }).turn(k * 137.5).at(sin(a) * r, -0.02, cos(a) * r), { color: ([, y]) => mix(lch(0.56, 0.09, 112), tone(gold, c.detail ? 0.03 * sin(k) : 0), smooth(0.05, 0.85, y)), sway: ([, y]) => 0.72 * smooth(0, 1.2, y), open: ([, y]) => lerp(0.5, 1, smooth(0, 0.6, y)) }, 'leaf');
    }
    for (let k = 0; k < c.n(8, 0); k++) {
      const a = k * 1.7 + 0.4;
      const [x, z, h] = [sin(a) * 0.24, cos(a) * 0.24, c.between(1.05, 1.32)];
      c.add(tube(line3([[x * 0.6, 0, z * 0.6], [x, h * 0.6, z], [x * 1.7, h, z * 1.7]], 5), 0.008, 3), { color: gold, sway: ([, y]) => 0.75 * smooth(0, 1.2, y) }, 'leaf');
      c.add(ball([0.022, 0.1, 0.022], 1).at(x * 1.72, h, z * 1.72), { color: tone(gold, 0.06), sway: 0.76 }, 'leaf');
    }
  }),
  piece('nature', 'mushroom.big', ['Cogumelo gigante', 'Giant mushroom'], 'cogumelo gigante saltar floresta magia mushroom giant forest', [3, 2.5, 3], { color: 'coral', does: { bounce: { high: 4 } } }, (c) => {
    c.add(vase([[0.5, -0.1], [0.46, 0.05], [0.33, 0.4], [0.27, 0.9], [0.3, 1.4], [0.42, 1.65]], c.n(16, 9), c.n(16, 8)).each((x, y, z) => [x + 0.1 * smooth(0, 1.6, y), y, z]), { color: ([, y]) => tone(KIT.bone, -0.07 + 0.07 * smooth(0, 0.8, y)) });
    c.add(lathe([[0.3, 1.62], [0.7, 1.58], [1.1, 1.5], [1.32, 1.44]], c.n(30, 14)).flip().each((x, y, z) => { const a = atan2(x, z); return [x + 0.1, y + 0.02 * pow(abs(sin(a * 15)), 0.5) * smooth(0.3, 1, hypot(x, z)), z]; }), { color: tone(KIT.bone, -0.05) });
    c.add(vase([[1.32, 1.44], [1.42, 1.47], [1.46, 1.58], [1.34, 1.88], [1.0, 2.18], [0.5, 2.36], [0, 2.41]], c.n(32, 15), c.n(20, 10)).at(0.1, 0, 0), { color: lch(0.95, 0.006, 90), tint: 1, shine: 0.14 });
    for (const [a, r, s] of [[0.3, 0.55, 0.2], [1.6, 0.9, 0.16], [2.7, 0.5, 0.14], [3.6, 0.98, 0.2], [4.7, 0.6, 0.17], [5.6, 1.02, 0.14], [0.95, 1.18, 0.12], [2.3, 1.2, 0.13], [0, 0, 0.16]]) {
      const y = 2.41 - 0.42 * pow(r / 1.1, 2.4) - 0.0;
      c.add(ball([s, s * 0.3, s], c.n(3, 1)).lean(-(r * 38) * sin(a)).tip(r * 38 * cos(a)).at(0.1 + sin(a) * r, y, cos(a) * r), { color: KIT.bone, open: 1 });
    }
    c.post(0.32, 1.6, [0.05, 0, 0]);
    c.solid.push({ kind: 'cone', r: 1.45, high: 0.95, at: [0.1, 1.46, 0] });
    c.post(0.8, 0.8, [0.1, 1.55, 0]);
  }),
  piece('nature', 'lily.giant', ['Nenúfar gigante', 'Giant lily pad'], 'nenúfar vitória régia lagoa água saltar lily pad pond water', [2.8, 0.25, 2.8], {}, (c) => {
    const green = lch(0.62, 0.12, 138);
    const n = c.n(34, 16);
    // A round leaf with one cut in it and a rim that is turned up.
    const s = sheet(
      (u, v) => {
        const a = lerp(0.09, TAU - 0.09, u);
        const r = pow(v, 0.8) * 1.42;
        const rim = smooth(0.86, 1, v);
        return [sin(a) * r * (1 - 0.02 * rim), 0.05 + 0.17 * rim + 0.02 * sin(a * 13) * smooth(0.2, 0.8, v) * (1 - rim), cos(a) * r * (1 - 0.02 * rim)];
      },
      n,
      c.n(8, 4),
      0.045,
    );
    c.add(s, { color: ([x, y, z]) => { const r = hypot(x, z); const rib = pow(abs(cos(atan2(x, z) * 6.5)), 18); return mix(tone(green, 0.05 * smooth(0, 1.2, r) + 0.07 * rib * smooth(1.3, 0.2, r)), lch(0.56, 0.12, 12), smooth(0.13, 0.22, y) * 0.7); }, sway: 0.05 }, 'leaf');
    if (c.detail) for (let k = 0; k < 2; k++) for (let q = 0; q < 8; q++) c.add(blade(0.3 - k * 0.06, 0.13, 40, { rise: 42 + k * 28, fold: 0.35, point: 0.5, steps: 3 }).turn(q * 45 + k * 22).at(0.85, 0.07, -0.55), { color: tone(KIT.rose, 0.08 + k * 0.05), sway: 0.1 }, 'leaf');
    if (c.detail) c.add(ball([0.07, 0.06, 0.07], 2).at(0.85, 0.14, -0.55), { color: KIT.sun });
    c.post(1.4, 0.1);
  }),
  piece('nature', 'log', ['Tronco caído', 'Fallen log'], 'tronco caído madeira ponte floresta log fallen wood', [3.55, 1.3, 1.25], {}, (c) => {
    const bark = tone(BARK, -0.03);
    const way = line3([[-1.75, 0.36, 0], [-0.6, 0.38, 0.07], [0.6, 0.37, 0.02], [1.75, 0.36, -0.07]], c.n(12, 6));
    const body = tube(way, (u) => lerp(0.39, 0.33, u), c.n(14, 8), { round: false }).each((x, y, z) => { const a = atan2(y - 0.37, z); const k = 1 + 0.05 * sin(a * 7 + x * 2) + 0.03 * sin(a * 13 - x); return [x, 0.37 + (y - 0.37) * k, z * k]; });
    c.add(body, { color: ([x, y, z]) => (abs(x) > 1.742 ? tone(lch(0.78, 0.06, 74), 0.05 * sin(hypot(y - 0.36, z) * 55)) : mix(grain(bark, (p) => atan2(p[1] - 0.37, p[2]) * 12 + p[0], 0.05)([x, y, z]), lch(0.6, 0.11, 128), 0.85 * smooth(0.6, 0.74, y + 0.08 * sin(x * 4) + 0.05 * sin(x * 11 + z * 9)))) });
    branch(c, [0.5, 0.5, 0.1], [0.85, 0.98, 0.42], 0.1, 0.055, bark, 0);
    crown(c, [0.9, 1.02, 0.46], [0.2, 0.17, 0.2], greens(KIT.leaf, 6), { cards: 7, size: 0.36, body: 0, sway: 0.25 });
    for (const [x, z, s] of [[-0.9, 0.36, 1], [-0.72, 0.38, 0.7], [-1.05, 0.35, 0.6]]) c.add(ball([0.13 * s, 0.035, 0.12 * s], c.n(3, 1)).at(x, 0.42 + s * 0.06, z), { color: lch(0.77, 0.1, 62) });
    c.solid.push({ kind: 'post', r: 0.36, high: 3.5, at: [1.75, 0.36, 0], tilt: [0, 90] });
  }),
  piece('nature', 'log.roll', ['Tronco que roda', 'Rolling log'], 'tronco roda gira madeira rio log roll spin turn wood', [5.3, 1.75, 1.75], { stands: false, does: { spin: { in: 6, around: 'x' } } }, (c) => {
    const bark = tone(BARK, -0.09);
    const body = tube(line3([[-2.6, 0, 0], [2.6, 0, 0]], c.n(16, 8)), (u) => 0.72 - 0.03 * u, c.n(22, 11), { round: false }).each((x, y, z) => {
      const a = atan2(y, z);
      const k = 1 + (abs(x) > 2.59 ? 0 : 0.035 * sin(a * 9 + x * 1.3) + 0.02 * sin(a * 17 - x * 2));
      return [x, y * k, z * k];
    });
    // Moss on one side of it, and the bark gone from another: so one sees that it turns.
    c.add(body, {
      color: ([x, y, z]) => {
        const a = atan2(y, z);
        if (abs(x) > 2.592) return tone(lch(0.78, 0.06, 74), 0.05 * sin(hypot(y, z) * 42));
        const skin = grain(bark, (p) => atan2(p[1], p[2]) * 16 + p[0], 0.05)([x, y, z]);
        const bald = smooth(0.8, 0.95, Math.cos(a + 1.9) + 0.12 * sin(x * 5) - 0.1 * abs(x));
        return mix(mix(skin, lch(0.6, 0.075, 62), bald), lch(0.6, 0.12, 128), 0.9 * smooth(0.45, 0.75, Math.cos(a - 0.9) + 0.2 * sin(x * 3.1) + 0.1 * sin(x * 9 + z * 7)));
      },
    });
    for (const [x, a, s] of [[-1.6, 0.4, 1], [0.7, 2.5, 0.85], [1.9, 4.4, 1], [-0.6, 5.2, 0.7]]) c.add(tube([[x, sin(a) * 0.6, Math.cos(a) * 0.6], [x + 0.05, sin(a) * 0.84 * (0.9 + 0.1 * s), Math.cos(a) * 0.84 * (0.9 + 0.1 * s)]], 0.12 * s, c.n(8, 5)), { color: tone(lch(0.7, 0.06, 72), 0) });
    c.solid.push({ kind: 'post', r: 0.71, high: 5.2, at: [2.6, 0, 0], tilt: [0, 90] });
  }),
  piece('nature', 'stump', ['Cepo', 'Stump'], 'cepo tronco cortado banco madeira stump wood seat', [1.15, 0.62, 1.15], { does: { sits: {} } }, (c) => {
    trunk(c, [[0.42, -0.15], [0.4, 0.04], [0.35, 0.22], [0.335, 0.4], [0.33, 0.52], [0.31, 0.55]], { sides: 18, roots: 6, flare: 0.5, folds: 0.045 });
    c.add(lathe([[0.315, 0.548], [0.2, 0.556], [0, 0.558]], c.n(18, 9)), { color: ([x, , z]) => tone(lch(0.79, 0.062, 76), 0.055 * sin(hypot(x * 1.08, z) * 62 + sin(atan2(x, z) * 3))) });
    c.add(ball([0.1, 0.05, 0.09], c.n(3, 1)).at(0.32, 0.3, 0.18), { color: lch(0.77, 0.1, 62) });
    c.add(blade(0.3, 0.05, 50, { rise: 78, steps: 3 }).turn(200).at(-0.4, 0, -0.2), { color: KIT.leaf, sway: 0.2 }, 'leaf');
    c.post(0.36, 0.56);
    c.spots.seat = { at: [0, 0.56, 0], turn: 0 };
  }),
];
void [drift3, rock];
