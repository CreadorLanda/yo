import { KIT, TAU, abs, atan2, ball, cos, crown, greens, grain, hypot, lathe, lerp, line3, luck, mix, piece, pow, sin, smooth, tone, tube, type Clay, type Lab, type Piece, type V3 } from './tools.ts';

const BARK = mix(KIT.wood, KIT.stone, 0.55);

/** A trunk that stands on its roots: wide where it meets the ground, and never quite round. */
function trunk(c: Clay, line: [number, number][], { sides = 12, roots = 5, flare = 0.5, folds = 0.05, bend = [0, 0] as [number, number], color = BARK as Lab, high = 1 }) {
  const top = line[line.length - 1][1];
  c.add(
    lathe(line, c.n(sides, 7)).each((x, y, z) => {
      const a = atan2(x, z);
      const u = y / top;
      const k = 1 + folds * sin(a * 3 + 1 + u * 2) + folds * 0.7 * sin(a * 7 + 2.3 - u * 3) + flare * pow(1 - smooth(0, 0.28 * high, u), 2) * (0.45 + 0.55 * sin(a * roots + 0.7));
      return [x * k + bend[0] * u * u, y, z * k + bend[1] * u * u];
    }),
    { color: grain(color, (p) => atan2(p[0], p[2]) * 11 + p[1] * 1.3, 0.035), shade: (p) => lerp(0.84, 1.05, smooth(0, top, p[1])) },
  );
}

export const NATURE: Piece[] = [
  piece('nature', 'tree.baobab', ['Imbondeiro', 'Baobab'], 'imbondeiro embondeiro baobá mucua árvore planície tree savanna', [8.5, 8.6, 8.5], {}, (c) => {
    const bark = tone(mix(KIT.wood, KIT.stone, 0.62), 0.05, 0.9, -8);
    trunk(
      c,
      [
        [1.42, -0.3],
        [1.4, 0.1],
        [1.3, 0.7],
        [1.26, 1.5],
        [1.32, 2.4],
        [1.3, 3.2],
        [1.12, 3.9],
        [0.82, 4.4],
        [0.4, 4.65],
      ],
      { sides: 20, roots: 6, flare: 0.34, folds: 0.045, color: bark },
    );
    const green = greens(mix(KIT.leaf, KIT.olive, 0.45));
    const arms = 7;
    for (let k = 0; k < arms; k++) {
      const a = (k / arms) * TAU + c.between(-0.25, 0.25);
      const out = c.between(2.1, 3.1);
      const high = c.between(6.1, 7.5) - out * 0.22;
      const root: V3 = [sin(a) * 0.55, 3.75, cos(a) * 0.55];
      const tip: V3 = [sin(a) * out, high, cos(a) * out];
      const way = line3([root, [sin(a) * out * 0.52, 4.7, cos(a) * out * 0.52], [sin(a + 0.18) * out * 0.8, lerp(4.9, high, 0.6), cos(a + 0.18) * out * 0.8], tip], c.n(7, 4));
      c.add(tube(way, (u) => lerp(0.44, 0.09, pow(u, 0.75)), c.n(8, 5)), { color: grain(bark, (p) => p[1] * 6 + p[0] * 4, 0.03), shade: () => 1.02 });
      for (const s of [-1, 1]) {
        const b = a + s * c.between(0.35, 0.6);
        const end: V3 = [sin(b) * (out + 0.35), high + c.between(-0.3, 0.5), cos(b) * (out + 0.35)];
        c.add(tube(line3([way[Math.floor(way.length * 0.55)], [lerp(tip[0], end[0], 0.5), high - 0.35, lerp(tip[2], end[2], 0.5)], end], c.n(4, 2)), (u) => lerp(0.17, 0.05, u), c.n(6, 4)), bark);
        crown(c, [end[0], end[1] + 0.12, end[2]], [0.86 * c.between(0.85, 1.2), 0.42, 0.8 * c.between(0.85, 1.2)], green, { cards: 20, size: 0.72, sway: 0.42, of: 'long' });
      }
      crown(c, [tip[0], tip[1] + 0.3, tip[2]], [c.between(0.95, 1.25), c.between(0.5, 0.62), c.between(0.95, 1.25)], green, { cards: 26, size: 0.78, sway: 0.42, of: 'long' });
      // The fruit hangs on long stems.
      if (c.detail && k % 2 === 0) {
        const f: V3 = [tip[0] * 0.92, tip[1] - 0.95, tip[2] * 0.92];
        c.add(tube([[f[0], tip[1] - 0.1, f[2]], f], 0.014, 4), { color: tone(KIT.olive, -0.1), sway: 0.3 }, 'leaf');
        c.add(ball([0.11, 0.2, 0.11], 2).at(f[0], f[1] - 0.18, f[2]), { color: mix(KIT.olive, KIT.wood, 0.5), sway: 0.34 }, 'leaf');
      }
    }
    c.solid.push({ kind: 'post', r: 1.4, high: 4.5, at: [0, 0, 0] });
  }),
  piece('nature', 'tree.round', ['Árvore redonda', 'Round tree'], 'árvore copa folhas sombra tree leaves shade', [4.4, 5.4, 4.4], {}, (c) => {
    trunk(
      c,
      [
        [0.3, -0.25],
        [0.29, 0.05],
        [0.24, 0.6],
        [0.21, 1.3],
        [0.2, 2.1],
        [0.13, 2.9],
      ],
      { sides: 9, roots: 4, flare: 0.75, bend: [0.16, 0.06] },
    );
    const green = greens(KIT.leaf);
    const at: V3 = [0.16, 3.5, 0.06];
    crown(c, at, [1.75, 1.5, 1.7], green, { cards: 74, size: 1.05 });
    crown(c, [at[0] + 1.05, at[1] - 0.55, at[2] + 0.5], [0.95, 0.75, 0.9], green, { cards: 30, size: 0.85 });
    crown(c, [at[0] - 0.95, at[1] - 0.45, at[2] + 0.55], [0.9, 0.75, 0.95], green, { cards: 30, size: 0.85 });
    crown(c, [at[0] - 0.2, at[1] + 1.0, at[2] - 0.35], [1.05, 0.8, 1.0], green, { cards: 34, size: 0.9 });
    c.solid.push({ kind: 'post', r: 0.26, high: 2.6 });
  }),
];
void [abs, hypot, luck];
