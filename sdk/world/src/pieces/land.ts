import {
  Clay,
  KIT,
  PI,
  Shape,
  TAU,
  abs,
  atan2,
  ball,
  blade,
  block,
  clamp,
  cos,
  crown,
  curve,
  drift3,
  greens,
  hang,
  hypot,
  lathe,
  lch,
  lerp,
  max,
  mix,
  number,
  oneOf,
  piece,
  pow,
  rock,
  sheet,
  sin,
  slab,
  smooth,
  tone,
  tube,
  turf,
  yes,
  type Lab,
  type Paint,
  type Piece,
  type V3,
} from './tools.ts';

const STONE = mix(KIT.stone, KIT.sand, 0.32);
const EARTH = lch(0.56, 0.088, 48);
/** Stone lies in layers, warm and cold, and is green where the rain stays. */
export const layers = (color: Lab, moss = 0.75, size = 1): Paint => ({
  color: ([x, y, z], n) => {
    const wave = y / size + drift3(x / size / 1.7, y / size / 2, z / size / 1.7, 3) * 0.32;
    let c = tone(color, 0.028 * sin(wave * 8.3) + 0.02 * sin(wave * 19 + 1) + 0.05 * drift3(x * 1.7, y * 1.7, z * 1.7, 12), 1 + 0.35 * sin(wave * 5), 8 * sin(wave * 4.1));
    if (moss) c = mix(c, lch(0.6, 0.095, 122), moss * smooth(0.72, 0.94, n[1] + 0.25 * drift3(x * 2.3, y, z * 2.3, 8)));
    return c;
  },
});
const plank = (k: number): Paint => ({ color: ([x, y, z]) => tone(KIT.wood, 0.07 + k + 0.022 * sin(z * 27 + x * 9 + k * 70) + 0.015 * sin(x * 41 + y * 13)) });

/**
 * An island that floats: grass above that hangs over its edge, a belt of earth, and soft stone that comes to a point.
 * `long` and `deep` are half of its measures, and `down` is how far it goes below.
 */
function island(c: Clay, long: number, deep: number, down: number, seed: number, grass: Lab, tufts: number) {
  const n = c.n(46, 20);
  const edge = (a: number) => 1 + 0.085 * sin(a * 3 + seed) + 0.06 * sin(a * 5 + seed * 2.3) + 0.03 * sin(a * 9 + seed);
  const rows: [r: number, y: number, k: number][] = [];
  const m = c.n(12, 6);
  // From its lowest point up: narrow for long, and then all at once as wide as it is above.
  for (let j = 0; j <= m; j++) {
    const u = j / m;
    rows.push([pow(sin(u * PI * 0.5), 1.05) * (0.93 + 0.07 * sin(u * 9 + seed)), -down * pow(1 - u, 1.25) - 0.42, 1]);
  }
  const under = lathe(rows.map(([r, y]) => [r, y] as const), n).each((x, y, z) => {
    const a = atan2(x, z);
    const u = smooth(-down, -0.42, y);
    const k = edge(a) * (1 + (0.1 * sin(a * 4 + y * 1.7 / down * 4 + seed) + 0.075 * sin(a * 7 - y * 1.3 + seed)) * (1 - u * 0.55));
    const lean = (1 - u) * 0.12;
    return [(x * k + lean) * long * 0.97, y, (z * k - lean * 0.6) * deep * 0.97];
  });
  const stone = layers(mix(STONE, KIT.clay, 0.25), 0, max(1, down * 0.42)).color as (p: V3, n: V3) => Lab;
  c.add(under, { color: (p, q) => mix(stone(p, q), EARTH, smooth(-1.05, -0.62, p[1] + 0.16 * sin(atan2(p[0], p[2]) * 11))), open: (p, q) => lerp(0.42, 0.95, smooth(-down * 1.1, 0.1, p[1])) * lerp(0.75, 1, smooth(-1, 0.2, q[1])) });
  // The grass: a cushion with a lip that goes up and down.
  const lip: [r: number, y: number][] = [[0.9, -0.5], [0.985, -0.42], [1.03, -0.25], [1.02, -0.1], [0.965, -0.012], [0.85, 0], [0.55, 0.0], [0.25, 0.0], [0, 0]];
  const top = lathe(lip, n).each((x, y, z) => {
    const a = atan2(x, z);
    const drop = y < -0.05 ? 0.2 * sin(a * 11 + seed) * sin(a * 4 + 1) - 0.09 * abs(sin(a * 19)) : 0;
    return [x * edge(a) * long, y + drop * smooth(-0.05, -0.4, y), z * edge(a) * deep];
  });
  c.add(top, { color: ([x, y, z]) => mix(tone(grass, -0.075, 1, 6), tone(grass, 0.035 * drift3(x * 0.9, 0, z * 0.9, seed) + 0.02), smooth(-0.5, -0.02, y)), open: ([, y]) => lerp(0.6, 1, smooth(-0.5, 0, y)) });
  // What grows on it: grass that is higher at the edge, and a few flowers.
  if (tufts)
    turf(
      c,
      Array.from({ length: c.n(tufts, round2(tufts * 0.4)) }, (_, k) => {
        const a = k * 2.399963 + seed;
        const r = edge(a) * lerp(0.25, 0.97, pow(c.luck(), 0.45));
        return [sin(a) * r * long, 0, cos(a) * r * deep, c.between(0.22, 0.4) * lerp(0.7, 1.15, smooth(0.5, 0.95, r))] as const;
      }),
      tone(grass, 0.015),
      0.4,
    );
  for (let k = 0; k < c.n(round2(tufts * 0.28), 0); k++) {
    const a = k * 2.1 + seed * 3;
    const r = 0.86 * pow(c.luck(), 0.5);
    const at: V3 = [sin(a) * r * long, c.between(0.13, 0.2), cos(a) * r * deep];
    const own = [KIT.bone, KIT.sun, KIT.rose][k % 3];
    for (let q = 0; q < 5; q++) c.add(blade(0.085, 0.075, 20, { rise: 24, steps: 2, fold: 0.1, point: 0.6 }).turn(q * 72 + k).at(...at), { color: own, sway: 0.25, open: 1 }, 'leaf');
    c.add(ball(0.03, 1).at(at[0], at[1] + 0.014, at[2]), { color: k % 3 === 1 ? KIT.wood : KIT.sun, sway: 0.25, open: 1 }, 'leaf');
  }
  if (c.detail)
    for (let k = 0; k < Math.round(tufts * 0.3); k++) {
      const a = k * 1.7 + seed * 2;
      const e = edge(a) * 0.95;
      const [x, z] = [sin(a) * e * long, cos(a) * e * deep];
      const l = c.between(0.5, 1.3);
      c.add(tube(curve<V3>([[x, -0.42, z], [x * 1.03, -0.42 - l * 0.4, z * 1.03], [x * 0.99, -0.42 - l, z * 0.99]], 4), (u) => 0.03 * (1 - 0.7 * u), 4), { color: k % 3 ? tone(EARTH, -0.08) : tone(grass, -0.05), sway: ([, y]) => 0.3 * smooth(-0.45, -1.6, y), open: 0.8 }, 'leaf');
    }
  // What of it is touched is as round as it is seen, down to where nobody stands any more.
  const solid: number[] = [];
  for (const [r, y] of [[1.0, -0.02], [0.98, -0.45], [0.62, -down * 0.42], [0.18, -down * 0.9]]) for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU; solid.push(sin(a) * r * edge(a) * long, y, cos(a) * r * edge(a) * deep); }
  c.solid.push({ kind: 'hull', points: new Float32Array(solid) });
}
const round2 = (v: number) => Math.round(v);

/** Boards that one walks on: `at` says where the bridge is, from 0 to 1. */
function boards(c: Clay, many: number, wide: number, at: (u: number) => V3, gap = 0.86) {
  for (let k = 0; k < many; k++) {
    const [a, m, b] = [at(k / many), at((k + 0.5) / many), at((k + 1) / many)];
    const long = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const tip = (Math.asin(clamp((b[1] - a[1]) / long, -1, 1)) * 180) / PI;
    c.add(slab(wide * c.between(0.97, 1.02), 0.085, long * gap, 0.025, c.detail ? [2, 1, 1] : [1, 1, 1]).lean(c.between(-1.2, 1.2)).turn(c.between(-1.5, 1.5)).tip(-tip).at(m[0], m[1], m[2]), plank(c.between(-0.05, 0.04)));
  }
}

export const LAND: Piece[] = [
  piece('land', 'rock.round', ['Pedra redonda', 'Round rock'], 'pedra rocha redonda rock stone boulder round', [2, 1.35, 1.8], {}, (c) => {
    const s = rock([1, 0.85, 0.88], 3, c.n(8, 3)).each((x, y, z) => [x, y < -0.35 ? lerp(y, -0.35, 0.7) : y, z]).at(0, 0.45, 0);
    c.add(s, layers(STONE, 0.8, 1.1));
    c.add(rock([0.42, 0.32, 0.38], 9, c.n(5, 2)).at(0.95, 0.16, 0.45), layers(tone(STONE, -0.02), 0.6, 0.8));
    c.hull(rock([1, 0.85, 0.88], 3, 3).at(0, 0.45, 0));
  }),
  piece('land', 'rock.flat', ['Laje', 'Flat rock'], 'laje pedra plana rocha saltar rock flat stone slab', [2.7, 0.62, 2.2], {}, (c) => {
    const make = (n: number) => rock([1.35, 0.62, 1.1], 5, n, { cuts: 9, rough: 0.09 }).each((x, y, z) => [x, y > 0 ? 0.28 * pow(y / 0.62, 0.34) * (hypot(x / 1.35, z / 1.1) > 0.98 ? 0.9 : 1) + 0.02 * drift3(x * 2, 0, z * 2, 4) : y * 0.55, z]).at(0, 0.3, 0);
    c.add(make(c.n(9, 3)), layers(tone(STONE, 0.02), 0.35, 0.9));
    c.hull(make(3));
  }),
  piece('land', 'rock.tall', ['Pedra alta', 'Tall rock'], 'pedra alta rocha pungo andongo rock tall stone pillar', [2.3, 4.4, 2], {}, (c) => {
    const make = (n: number) => rock([1, 1, 1], 11, n, { cuts: 13, rough: 0.14 }).each((x, y, z) => { const u = clamp((y + 1) / 2); const w = lerp(1.12, 0.62, pow(u, 1.3)) * (1 + 0.1 * sin(u * 9)); return [x * w + 0.25 * u * u, -0.35 + u * 4.7, z * w * 0.88]; });
    c.add(make(c.n(9, 4)), layers(mix(STONE, KIT.clay, 0.22), 0.8, 1.5));
    c.add(rock([0.62, 0.55, 0.55], 21, c.n(5, 2)).at(1.0, 0.25, 0.45), layers(mix(STONE, KIT.clay, 0.15), 0.8, 1));
    c.hull(make(3));
  }),
  piece('land', 'rock.arch', ['Arco de pedra', 'Stone arch'], 'arco pedra passagem rocha tundavala rock arch natural gate', [6.4, 4.6, 2.2], {}, (c) => {
    const way = curve<V3>([[-2.5, -0.4, 0], [-2.45, 1.4, 0.1], [-1.5, 3.3, 0.05], [0.2, 3.75, -0.05], [1.8, 3.1, 0], [2.45, 1.3, -0.05], [2.55, -0.4, 0]], c.n(26, 12));
    const s = tube(way, (u) => 0.72 + 0.28 * pow(abs(u - 0.5) * 2, 2.2) + 0.09 * sin(u * 19), c.n(15, 8)).rough(0.42, 1.25, 4).rough(0.12, 0.42, 9);
    c.add(s, layers(mix(STONE, KIT.clay, 0.32), 0.85, 1.6));
    c.add(rock([0.72, 0.5, 0.66], 31, c.n(5, 2)).at(-2.9, 0.16, 0.95), layers(mix(STONE, KIT.clay, 0.2), 0.8, 1));
    c.add(rock([0.5, 0.36, 0.5], 33, c.n(4, 2)).at(2.95, 0.12, 0.85), layers(mix(STONE, KIT.clay, 0.2), 0.8, 1));
    c.mesh(tube(curve(way, 14), (u) => 0.74 + 0.28 * pow(abs(u - 0.5) * 2, 2.2), 8).rough(0.42, 1.25, 4));
  }),
  ...(
    [
      ['island.small', ['Ilha pequena', 'Small island'], [3.6, 3.2, 3.6], 1.75, 1.75, 2.7, 1.3, 26],
      ['island.wide', ['Ilha larga', 'Wide island'], [9.4, 5.6, 8.6], 4.6, 4.2, 5.0, 4.1, 110],
      ['island.long', ['Ilha comprida', 'Long island'], [10.4, 4.4, 4.2], 5.1, 2.05, 3.8, 2.6, 70],
    ] as const
  ).map(([id, name, size, long, deep, down, seed, tufts]) =>
    piece('land', id, [...name] as [string, string], 'ilha flutuante voa céu relva plataforma island floating sky grass platform', [...size] as V3, { color: 'leaf', stands: false, options: { ground: oneOf(['Chão', 'Ground'], { grass: ['Relva', 'Grass'], sand: ['Areia', 'Sand'], snow: ['Neve', 'Snow'], red: ['Terra vermelha', 'Red earth'] }, 'grass') } }, (c, w) => {
      const grass = { grass: lch(0.655, 0.128, 129), sand: tone(KIT.sand, -0.01), snow: lch(0.95, 0.014, 235), red: lch(0.6, 0.12, 43) }[w.ground as string] ?? KIT.leaf;
      island(c, long, deep, down, seed, grass, w.ground === 'grass' ? tufts : 0);
    }),
  ),
  piece('land', 'steps.stone', ['Degraus de pedra', 'Stone steps'], 'degraus escada pedra subir steps stairs stone climb', [2.4, 1.6, 3.3], { options: { many: number(['Degraus', 'Steps'], 2, 16, 5, 1) } }, (c, w) => {
    const n = w.many as number;
    for (let k = 0; k < n; k++) {
      const [y, z] = [0.32 * (k + 1), -0.62 * k];
      const long = 0.62 * (n - k) + 0.12;
      // Each goes on under the ones above it, so that no light gets between them.
      c.add(slab(2.35 + c.between(-0.1, 0.08), 0.34, long, 0.075, [3, 1, c.detail ? 2 : 1]).rough(0.05, 0.6, k + 3).at(c.between(-0.04, 0.04), y - 0.17, z - long / 2 + 0.31), layers(tone(STONE, c.between(-0.03, 0.03)), 0.3, 1));
      c.box([2.3, 0.32, long], [0, y - 0.16, z - long / 2 + 0.31], { round: 0.05 });
    }
    for (const [x, z, s] of [[1.25, 0.1, 0.24], [-1.28, -0.5, 0.3]]) c.add(rock([s, s * 0.7, s], s * 90, c.n(4, 2)).at(x, s * 0.3, z), layers(STONE, 0.7, 0.8));
  }),
  piece('land', 'bridge.wood', ['Ponte de madeira', 'Wooden bridge'], 'ponte madeira rio atravessar bridge wood river cross', [2.3, 1.75, 6.4], { options: { long: number(['Comprimento', 'Length'], 3, 16, 6, 0.5) } }, (c, w) => {
    const l = w.long as number;
    const at = (u: number): V3 => [0, 0.12 + 0.5 * sin(u * PI) * min1(l / 6), (0.5 - u) * l];
    boards(c, Math.round(l / 0.32) - (c.detail ? 0 : Math.round(l / 0.64)), 1.95, at, 0.9);
    const steps = c.n(10, 5);
    for (const s of [-1, 1]) {
      c.add(tube(Array.from({ length: steps + 1 }, (_, k): V3 => { const p = at(k / steps); return [s * 0.86, p[1] - 0.12, p[2]]; }), 0.1, c.n(7, 4)), plank(-0.1));
      const posts = Math.max(2, Math.round(l / 1.5));
      for (let k = 0; k <= posts; k++) {
        const p = at(k / posts);
        c.add(tube([[s * 1.0, p[1] - 0.25, p[2]], [s * 1.02, p[1] + 1.0, p[2]]], 0.07, c.n(7, 4)), plank(-0.04));
        c.add(ball([0.1, 0.085, 0.1], c.n(3, 1)).at(s * 1.02, p[1] + 1.03, p[2]), plank(0.02));
      }
      c.add(tube(Array.from({ length: steps + 1 }, (_, k): V3 => { const p = at(k / steps); return [s * 1.02, p[1] + 0.86, p[2]]; }), 0.055, c.n(7, 4)), plank(0.03));
      c.add(tube(Array.from({ length: steps + 1 }, (_, k): V3 => { const p = at(k / steps); return [s * 1.02, p[1] + 0.48, p[2]]; }), 0.04, c.n(6, 4)), plank(0.0));
    }
    const top = sheet((u, v) => { const p = at(v); return [(0.5 - u) * 2, p[1] + 0.045, p[2]]; }, 1, 8, 0.12);
    c.mesh(top);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const p = at((k + 0.5) / 3); c.box([0.12, 1.0, l / 3], [s * 1.02, p[1] + 0.5, p[2]], { round: 0.04 }); }
  }),
  piece('land', 'bridge.rope', ['Ponte de corda', 'Rope bridge'], 'ponte corda balança suspensa bridge rope hanging', [2, 1.9, 8], { options: { long: number(['Comprimento', 'Length'], 4, 24, 8, 0.5) } }, (c, w) => {
    const l = w.long as number;
    const sag = 0.055 * l;
    const at = (u: number): V3 => [0.03 * sin(u * 9), sag * (4 * (u - 0.5) ** 2 - 1), (0.5 - u) * l];
    const rope: Paint = { color: ([x, y, z]) => tone(KIT.sand, -0.09 + 0.03 * sin(z * 70 + y * 50 + x * 30)) };
    boards(c, Math.round(l / (c.detail ? 0.36 : 0.6)), 1.35, at, 0.8);
    const steps = c.n(16, 7);
    for (const s of [-1, 1]) {
      for (const [h, r, x] of [[0, 0.035, 0.66], [0.95, 0.045, 0.8]]) c.add(tube(Array.from({ length: steps + 1 }, (_, k): V3 => { const p = at(k / steps); return [p[0] + s * x, p[1] + h * (1 - 0.12 * sin((k / steps) * PI)), p[2]]; }), r, c.n(6, 4)), rope);
      const ties = Math.round(l / 0.8);
      for (let k = 1; k < ties; k++) { const p = at(k / ties); c.add(tube([[p[0] + s * 0.66, p[1], p[2]], [p[0] + s * 0.8, p[1] + 0.95 * (1 - 0.12 * sin((k / ties) * PI)), p[2]]], 0.018, 4), rope); }
      for (const e of [0, 1]) {
        const p = at(e);
        c.add(tube([[s * 0.8, -0.9, p[2]], [s * 0.82, 1.15, p[2]]], 0.105, c.n(8, 5)), plank(-0.08));
        c.add(ball([0.14, 0.12, 0.14], c.n(3, 1)).at(s * 0.82, 1.17, p[2]), plank(0));
        c.post(0.11, 2.1, [s * 0.81, -0.9, p[2]]);
      }
    }
    c.mesh(sheet((u, v) => { const p = at(v); return [(0.5 - u) * 1.4, p[1] + 0.05, p[2]]; }, 1, 10, 0.1));
  }),
  piece('land', 'ramp.earth', ['Rampa de terra', 'Earth ramp'], 'rampa terra subir monte salto ramp earth hill jump', [3.4, 1.5, 4.6], {}, (c) => {
    const make = (a: number, b: number) =>
      sheet(
        (u, v) => {
          const x = (u - 0.5) * 2;
          const up = 1.42 * smooth(-0.02, 1.0, v < 0.86 ? v / 0.86 : 1 - (v - 0.86) / 0.14 * 1.25);
          const side = 1 - pow(abs(x), 3.4);
          return [x * (1.45 + 0.28 * (1 - side) + 0.1 * sin(v * 9)), up * side - 0.12 * (1 - side) + 0.03 * drift3(x * 3, v * 6, 1, 6), lerp(2.3, -2.3, v)];
        },
        a,
        b,
      );
    c.add(make(c.n(14, 7), c.n(18, 8)), { color: ([x, y, z]) => mix(mix(EARTH, lch(0.66, 0.085, 60), 0.75 * smooth(0.85, 0.15, abs(x + 0.12 * sin(z * 2)))), lch(0.62, 0.11, 126), smooth(1.0, 1.4, abs(x) + 0.22 * drift3(x * 2, y, z * 1.6, 3))), open: ([, y]) => lerp(0.75, 1, smooth(0, 0.4, y)) });
    for (const [x, z, s] of [[1.5, 0.6, 0.26], [-1.45, -0.7, 0.32], [1.35, -1.5, 0.2]]) c.add(rock([s, s * 0.75, s], s * 70, c.n(4, 2)).at(x, s * 0.25, z), layers(STONE, 0.6, 0.8));
    c.mesh(make(8, 10));
  }),
  piece('land', 'waterfall', ['Cascata', 'Waterfall'], 'cascata queda água kalandula rocha waterfall falls rock', [5.6, 5.4, 4], { options: { mist: yes(['Névoa', 'Mist'], true) } }, (c, w) => {
    const back = mix(STONE, KIT.clay, 0.12);
    for (const [x, y, z, a, b, d, s] of [[-2.0, 2.0, -0.6, 1.15, 2.75, 1.05, 2], [2.05, 1.85, -0.55, 1.1, 2.55, 1.05, 4], [0, 2.1, -1.3, 1.9, 2.7, 0.9, 6], [-1.35, 0.35, 0.75, 0.75, 0.62, 0.62, 8], [1.45, 0.3, 0.85, 0.8, 0.55, 0.65, 12], [0.35, 0.12, 1.35, 0.42, 0.34, 0.36, 14]])
      c.add(rock([a, b, d], s, c.n(b > 1 ? 8 : 5, 3)).at(x, y, z), layers(tone(back, s * 0.003), 0.95, 1.4));
    // Water: strands that fall beside each other, and foam where they come down.
    const water = lch(0.82, 0.07, 205);
    for (let k = 0; k < 5; k++) {
      const x0 = -0.8 + k * 0.4;
      c.add(
        sheet((u, v) => { const o = pow(v, 0.55); return [x0 + (u - 0.5) * (0.52 + 0.1 * sin(v * 7 + k)) + 0.05 * sin(v * 6 + k * 2), 4.66 - 0.05 * k * (k % 2) - 4.6 * pow(max(0, v - 0.06), 1.45), -1.5 + 2.0 * o + 0.08 * sin(u * PI) + (k % 2) * 0.06]; }, c.n(3, 2), c.n(12, 6), 0.03),
        { color: ([x, y]) => mix(water, KIT.snow, clamp(0.25 + 0.5 * pow(abs(sin(x * 9 + y * 0.4)), 2) + 0.5 * smooth(0.9, 0, y))), sway: ([, y]) => 0.22 * smooth(4.6, 2, y), glow: 0.12, open: 0.95, shine: 0.3 },
        'leaf',
      );
    }
    if (w.mist) for (let k = 0; k < c.n(9, 5); k++) c.add(ball([0.3, 0.2, 0.26], c.n(4, 1)).rough(0.05, 0.2, k).at(-0.95 + k * (1.9 / c.n(9, 5)) + 0.1, 0.12 + 0.07 * sin(k * 2), 0.62 + 0.16 * sin(k * 1.7)), { color: KIT.snow, open: 0.96, glow: 0.12 });
    c.add(lathe([[0, 0.05], [1.3, 0.05], [1.62, 0.03]], c.n(26, 12)).size(1, 1, 0.75).at(0, 0, 0.95), { color: lch(0.75, 0.085, 200), shine: 0.55, open: 1 });
    crown(c, [-2.2, 4.75, -0.6], [0.75, 0.35, 0.6], greens(KIT.leaf, 6), { cards: 14, size: 0.66, sway: 0.3, bare: -0.2 });
    crown(c, [2.2, 4.4, -0.55], [0.65, 0.35, 0.6], greens(KIT.leaf, 2), { cards: 12, size: 0.62, sway: 0.3, bare: -0.2 });
    c.hull(rock([1.15, 2.75, 1.05], 2, 2).at(-2.0, 2.0, -0.6));
    c.hull(rock([1.1, 2.55, 1.05], 4, 2).at(2.05, 1.85, -0.55));
    c.hull(rock([1.9, 2.7, 0.9], 6, 2).at(0, 2.1, -1.3));
    c.spots.foam = { at: [0, 0.2, 0.7] };
  }),
];
const min1 = (v: number) => Math.min(1.5, Math.max(0.5, v));
void [Shape, block, cos, hang];
