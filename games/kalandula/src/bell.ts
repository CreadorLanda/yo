import { clay } from '@zwosocial/world';

const { KIT, PI, ball, curve, lch, piece, sin, slab, tone, tube, vase } = clay;

/** The colours of the band around the frame, as on the cloths of the south: black, red, white and yellow. */
const BAND = [KIT.ink, lch(0.55, 0.19, 29), KIT.bone, lch(0.8, 0.16, 82)];

/** The bell that hangs at the top of the falls. It is rung by whoever gets there. */
export const BELL = piece('things', 'my.sino', ['Sino', 'Bell'], 'sino bell', [2.5, 2.85, 0.5], { color: 'sun' }, (c) => {
  const wood = { color: ([x, y, z]: [number, number, number]) => tone(KIT.wood, -0.03 + 0.025 * sin(y * 9 + x * 5 + z * 20)) };
  for (const s of [-1, 1]) {
    c.add(tube([[s * 1.02, -0.1, 0], [s * 0.98, 1.3, 0], [s * 0.92, 2.6, 0]], 0.11, c.n(9, 5)), wood);
    c.post(0.12, 2.6, [s * 0.97, 0, 0]);
    // Triangles, point to point, up both posts.
    for (let k = 0; k < c.n(9, 5); k++) {
      const y = 0.5 + (k / c.n(9, 5)) * 1.7;
      for (const [i, x] of [-1, 1].entries()) c.add(ball([0.055, 0.075, 0.03], c.n(3, 1)).at(s * (1.0 - y * 0.03) + x * 0.045, y + i * 0.09, 0.105), { color: BAND[(k * 2 + i) % 4], open: 1 });
    }
  }
  c.add(tube(curve<[number, number, number]>([[-1.2, 2.58, 0], [0, 2.72, 0], [1.2, 2.58, 0]], c.n(10, 5)), 0.1, c.n(9, 5)), wood);
  for (let k = 0; k < c.n(16, 8); k++) {
    const u = (k + 0.5) / c.n(16, 8);
    c.add(slab(0.07, 0.11, 0.03, 0.01).lean(k % 2 ? 24 : -24).at(-0.92 + u * 1.84, 2.6 + 0.12 * sin(u * PI), 0.1), { color: BAND[k % 4], open: 1 });
  }
  c.add(tube([[0, 2.62, 0], [0, 2.3, 0]], 0.03, 5), { color: KIT.ink });
  c.add(vase([[0, 2.35], [0.06, 2.34], [0.2, 2.3], [0.26, 2.16], [0.3, 1.9], [0.38, 1.7], [0.5, 1.58], [0.52, 1.52], [0.44, 1.54], [0.3, 1.72], [0, 1.8]].reverse() as [number, number][], c.n(36, 14), c.n(20, 10)), { color: lch(0.74, 0.16, 78), shine: 0.7 }, 'metal');
  c.add(ball(0.09, c.n(3, 1)).at(0, 1.5, 0), { color: KIT.ink, shine: 0.5 });
  c.box([1, 0.8, 0.9], [0, 1.95, 0], { round: 0.2 });
  c.spots.out = { at: [0, 0, 1.2] };
});
