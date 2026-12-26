/** What stands on the ground of the square, and on the islands above it. */
export function furnish({ put, ground, coast, toPath, drift, hypot }) {
  const turnTo = (x, z, tx, tz) => Math.round((Math.atan2(tx - x, tz - z) * 180) / Math.PI);
  /** Something that hangs between two places at the same height: it is as long as the way from one to the other. */
  const between = (piece, [ax, az], [bx, bz], y, sag, rest = {}) => put(piece, (ax + bx) / 2, (az + bz) / 2, { y, turn: Math.round((-Math.atan2(bz - az, bx - ax) * 180) / Math.PI), with: { long: Math.min(20, Math.round(hypot(bx - ax, bz - az) * 2) / 2), sag }, ...rest });

  // The square, with the baobab that everybody meets under.
  put('tree.baobab', -5.2, -2.6, { turn: 30, size: 0.95 });
  put('bench', -4.6, 1.9, { turn: 20 });
  put('bench', -8.9, -1.2, { turn: 100, color: 'sea' });
  put('drum', -1.9, -5.6, { turn: 10 });
  put('drum', -1.0, -6.3, { turn: 40, size: 0.82, color: 'sun' });
  put('speaker', 0.6, -7.4, { turn: 8 });
  put('stump', -2.6, -6.6, { size: 0.8 });
  put('kiosk', 7.2, 1.6, { turn: -70, color: 'mint' });
  put('table', 3.6, 4.6, { size: 0.86 });
  put('chair', 2.55, 4.5, { turn: 95 });
  put('chair', 4.4, 5.5, { turn: -140, color: 'coral' });
  put('umbrella.sun', 3.6, 4.6, { color: 'coral' });
  put('fountain', 3.4, -4.2, { size: 0.86 });
  for (const [x, z] of [[-7.4, 6.2], [7.2, 7.0], [8.3, -5.6], [-7.6, -7.4]]) put('lamp.street', x, z, { turn: turnTo(x, z, 0, 0) - 90 });

  // Houses around it, each with what belongs to its yard.
  put('house.small', -8.5, 12.5, { turn: 150 });
  put('house.tall', 9.6, 12.6, { turn: 215 });
  put('house.round', -16.5, 5.6, { turn: 100 });
  put('house.small', 16.5, 11.2, { turn: -120, color: 'mint', with: { doors: 'coral' } });
  put('house.tall', -17.5, 17.5, { turn: 140, color: 'sun', size: 0.95 });
  put('house.small', 9.5, 22, { turn: -95, color: 'rose' });
  put('house.round', -8.4, 25.5, { turn: 85, color: 'sea', size: 0.92 });
  put('clothesline', -13.4, 11.4, { turn: 65 });
  put('well', -12.6, -8.6, { turn: 30 });
  put('stall', 12.6, -4.4, { turn: -55, color: 'coral' });
  put('stall', 13.4, 5.6, { turn: -105, color: 'sun' });
  for (const [x, z, p] of [[11.4, -7.4, 'crate'], [14.6, -7.0, 'barrel'], [12.0, -8.3, 'crate'], [15.6, 6.9, 'barrel'], [5.6, 11.6, 'barrel'], [-5.2, 13.8, 'barrel']]) put(p, x, z, { turn: (x * 53) % 90 });
  for (const [x, z, s] of [[-5.6, 14.6, 0.8], [-11.6, 10.4, 0.7], [6.3, 10.2, 0.75], [12.8, 15, 0.9], [-13.8, 3.4, 0.7], [-13.4, 8.2, 0.65], [12.4, 20, 0.8], [-6, 22.8, 0.8]]) put('bush.flower', x, z, { turn: (x * 91) % 360, size: s, color: x > 0 ? 'rose' : 'coral' });
  put('post.wires', -4.6, 18.6, { turn: 0, with: { wires: 14 } });
  put('post.wires', -4.6, 32.6, { turn: 0 });
  put('car.candongueiro', 5.4, 25.4, { turn: 188 });
  put('moto.kupapata', 12.2, 8.6, { turn: 160 });

  // Paper and lights over the square, from lamp to lamp.
  between('bunting', [-7.4, 6.2], [7.2, 7], ground(0, 6.6) + 4.1, 0.9);
  between('string.lights', [-7.6, -7.4], [8.3, -5.6], ground(0, -6.5) + 4.0, 0.9);
  between('string.lights', [7.2, 7], [8.3, -5.6], ground(8, 0) + 4.0, 0.7);
  for (const [x, z, c] of [[-3.6, -0.4, 'coral'], [-7.4, -1.6, 'sun'], [-4.2, -5.6, 'mint']]) put('lantern.paper', x, z, { y: ground(x, z) + 5.5, color: c });

  // The pitch of red earth.
  put('goal', 29, -8.6, { turn: 0 });
  put('goal', 29, 10.6, { turn: 180 });
  put('ball.foot', 28.4, 1.4, { still: false });
  put('bench', 21.2, -2.4, { turn: 90, color: 'sun' });
  put('bench', 21.2, 4.8, { turn: 90, color: 'coral' });
  for (const [x, z] of [[22.4, -9.2], [35.6, -9.2], [22.4, 11.2], [35.6, 11.2]]) put('flag', x, z, { size: 0.72, color: x < 29 ? 'main' : 'sun' });
  put('tires', 37.2, -4, { color: 'sun' });
  put('tires', 37.4, 1.2, { color: 'coral' });
  put('tires', 37.2, 6.2, { color: 'mint' });
  put('hoop', 20.8, 14.6, { turn: 150 });

  // North, down to the bay: a pier, boats, and the beach.
  put('bridge.wood', 2.6, -33.4, { y: 0.62, turn: 0, with: { long: 13 } });
  put('boat.small', 6.4, -37.4, { y: -0.18, turn: 24, color: 'sea' });
  put('boat.dongo', -1.4, -36.2, { y: -0.12, turn: -16 });
  put('boat.dongo', 11.6, -25.4, { turn: 62, tilt: [0, 5] });
  put('umbrella.sun', -5.6, -26.2, { color: 'sun' });
  put('ball.beach', -4.1, -25.4, { still: false, size: 0.9 });
  put('fire.camp', 8.4, -23.6);
  put('log', 6.2, -22.6, { turn: 118, size: 0.8 });
  put('log', 9.6, -21.4, { turn: 12, size: 0.8 });
  put('lantern', 2.0, -26.9);
  put('torch', 1.2, -26.6);
  put('torch', 4.0, -26.8);
  put('car.buggy', 17.8, -23, { turn: -40, color: 'coral' });
  put('tent', 15, -17.4, { turn: 205, color: 'sun' });

  // The cape in the west, with a light that is seen from everywhere.
  put('lighthouse', -28.2, -26, { turn: 40 });
  put('wall.low', -23.4, -22.4, { turn: 130 });
  put('rock.tall', -34.6, -28.6, { turn: 40, size: 0.9 });
  put('rock.arch', -20.6, -35.2, { turn: 60, y: -0.8, size: 1.15 });

  // The lagoon, with what grows in water.
  put('lily.giant', 18.2, 24.2, { y: 0.0, turn: 20 });
  put('lily.giant', 21.4, 26.0, { y: 0.0, turn: 160, size: 0.8 });
  put('lily.giant', 22.0, 23.0, { y: 0.0, turn: 260, size: 0.65 });
  for (const [x, z, s] of [[14.4, 25.2, 1], [15.2, 27.6, 1.1], [24.8, 28.4, 1], [26, 25, 0.9], [18, 30, 1.05]]) put('plant.reed', x, z, { turn: (x * 61) % 360, size: s });
  put('mushroom.big', 27.4, 21.0, { color: 'coral' });
  put('mushroom.big', 29.6, 23.2, { color: 'sun', size: 0.72 });
  put('tree.mango', 22, 17.4, { turn: 70 });
  put('fruit.mango', 20.2, 18.6);
  put('fruit.mango', 23.6, 19.2);
  put('roof.straw', 30.5, 29.5, { turn: 20 });

  // The hill, and the arch where the way up begins.
  put('wall.arch', -24.8, 5.2, { turn: 68, color: 'clay' });
  put('sign', -21.4, 0.4, { turn: 60, with: { text: 'AS ILHAS', arrow: 'left' } });
  put('sign', 3.0, 12.4, { turn: 28, with: { text: 'LARGO' } });
  put('tree.acacia', -35.4, 16.4, { turn: 40 });
  put('plant.agave', -24.6, 12.0, { size: 0.9 });
  put('plant.welwitschia', -26.6, 18.4);

  // The islands that hang in the air. Each step can be jumped by anybody, and falls on something soft.
  const top = ground(-29, 11);
  const [a, b, c, d] = [
    { x: -24, z: -4.5, y: top + 4.2 },
    { x: -11.5, z: -17.5, y: top + 7.2 },
    { x: 9.5, z: -37, y: top + 11.4 },
    { x: 21.6, z: -36.4, y: top + 14 },
  ];
  const coins = (list) => { for (const [x, y, z] of list) put('coin', x, z, { y }); };
  put('pad.round', -29, 6.4, { y: top + 0.9 });
  put('pad.round', -28.6, 2.4, { y: top + 2.0, color: 'coral', does: { move: { by: [0, 0.35, 0], in: 2.4 } } });
  put('pad.round', -26.6, -0.9, { y: top + 3.1, color: 'sun' });
  coins([[-29, top + 1.8, 6.4], [-28.6, top + 3.2, 2.4], [-26.6, top + 4.0, -0.9]]);
  put('island.wide', a.x, a.z, { y: a.y, turn: 20 });
  put('gate.check', a.x + 0.6, a.z + 0.4, { y: a.y, turn: 135, does: { check: { n: 1 } } });
  put('tree.round', a.x - 2.4, a.z - 1.6, { y: a.y, size: 0.62, turn: 40 });
  put('bush.round', a.x + 1.8, a.z + 2.3, { y: a.y, size: 0.6 });
  put('bridge.rope', (a.x + b.x) / 2, (a.z + b.z) / 2, { y: (a.y + b.y) / 2, turn: turnTo(a.x, a.z, b.x, b.z), tilt: [-Math.round((Math.atan2(b.y - a.y, hypot(b.x - a.x, b.z - a.z) - 7.6) * 180) / Math.PI), 0], with: { long: 11 } });
  coins([0.3, 0.45, 0.6, 0.75].map((u) => [a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + 1.0, a.z + (b.z - a.z) * u]));
  put('island.wide', b.x, b.z, { y: b.y, turn: 130 });
  put('house.round', b.x - 1.6, b.z - 0.9, { y: b.y, size: 0.56, turn: 60, color: 'coral' });
  put('tree.palm', b.x + 2.2, b.z + 1.7, { y: b.y, size: 0.6, turn: 200 });
  put('lantern', b.x + 0.6, b.z + 2.0, { y: b.y });
  for (const [k, [dx, dz]] of [[4.6, -4.0], [7.6, -6.9], [10.6, -9.8], [13.4, -12.8], [16.2, -15.8]].entries()) {
    const y = b.y + (k + 1) * 0.72;
    put('pad.cloud', b.x + dx, b.z + dz, { y, turn: k * 40, does: { move: { by: k % 2 ? [0.6, 0, 0.6] : [-0.6, 0, -0.6], in: 3.4 + k * 0.4 } } });
    put('star', b.x + dx, b.z + dz, { y: y + 1.1 });
  }
  put('island.wide', c.x, c.z, { y: c.y, turn: 60, size: 1.1 });
  put('waterfall', c.x - 2.9, c.z - 1.2, { y: c.y - 0.15, turn: -60, size: 0.62 });
  put('tree.round', c.x + 2.6, c.z - 2.2, { y: c.y, size: 0.72, turn: 80, color: 'rose' });
  put('gate.check', c.x, c.z + 0.6, { y: c.y, turn: 90, does: { check: { n: 2 } } });
  put('pad.spring', c.x + 3.3, c.z + 1.2, { y: c.y });
  coins([[c.x + 5.4, c.y + 4.6, c.z + 1.2], [c.x + 7.2, c.y + 5.6, c.z + 1.1], [c.x + 9.0, c.y + 5.4, c.z + 1.0]]);
  put('island.long', d.x - 1.5, d.z + 1, { y: d.y, turn: 90 });
  put('gate.finish', d.x + 0.2, d.z + 1, { y: d.y, turn: 90, size: 0.62 });
  put('cup', d.x + 2.4, d.z + 1, { y: d.y, turn: -90 });
  put('tree.pine', d.x + 1.2, d.z - 1.4, { y: d.y, size: 0.42 });
  put('glider', d.x - 4.4, d.z + 1.2, { y: d.y + 0.2, turn: 200, size: 0.7 });
  // One more that nobody has to climb: it is there to be looked at.
  put('island.small', 40, -14, { y: 12, turn: 40, with: { ground: 'sand' } });
  put('tree.acacia', 40, -14, { y: 12, size: 0.5 });
  put('island.small', -40, -8, { y: 15.5, turn: 160, size: 1.2 });
  put('tree.palm', -40, -8, { y: 15.5, size: 0.6 });
  for (const [x, y, z, col] of [[-6, 21, -46, 'coral'], [24, 17, -50, 'sun']]) put('balloon', x, z, { y, size: 4, color: col, does: { move: { by: [0, 1.4, 0], in: 7 } } });

  // What grows. Nothing on the paths, on the square, on the pitch, or where somebody lives.
  const taken = [[0, 0, 10.5], [-8.5, 12.5, 5], [9.6, 12.6, 5], [-16.5, 5.6, 4.6], [16.5, 11.2, 5], [-17.5, 17.5, 5], [9.5, 22, 5], [-8.4, 25.5, 4.6], [-13.4, 11.4, 3], [-12.6, -8.6, 2.6], [12.6, -4.4, 3], [13.4, 5.6, 3], [5.4, 25.4, 4], [12.2, 8.6, 3], [22, 17.4, 4], [30.5, 29.5, 4.5], [15, -17.4, 3.4], [17.8, -23, 3], [8.4, -23.6, 4.5], [-28.2, -26, 4], [-35.4, 16.4, 4], [20, 25, 7.5], [2.6, -30, 4], [0, 15, 4]];
  const free = (x, z, r) => toPath(x, z) > 1.4 + r && taken.every(([tx, tz, tr]) => hypot(x - tx, z - tz) > tr + r) && !(Math.abs(x - 29) < 8.6 + r && Math.abs(z - 1) < 12 + r);
  let seed = 7;
  const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) % 65536) / 65536;
  const sown = [];
  const sow = (many, r, where, what) => {
    for (let n = 0, tries = 0; n < many && tries < 4000; tries++) {
      const [x, z] = [(luck() - 0.5) * 110, (luck() - 0.5) * 110];
      const c = coast(x, z);
      if (!where(x, z, c) || !free(x, z, r) || sown.some(([sx, sz, sr]) => hypot(x - sx, z - sz) < sr + r)) continue;
      sown.push([x, z, r]);
      const [piece, rest] = what(luck, x, z);
      put(piece, x, z, { turn: Math.floor(luck() * 360), ...rest });
      n++;
    }
  };
  for (const [x, z, s] of [[13.4, -13.4, 1], [17.4, -10.6, 0.85], [-14.6, -17, 1.05], [-18.2, -14, 0.9], [6.6, -17.4, 0.95], [-8.6, -26.4, 0.95], [-11.6, -26.8, 0.8], [14.6, -27.2, 1]]) {
    put('tree.palm', x, z, { turn: (x * 47 + 720) % 360, size: s });
    sown.push([x, z, 2]);
  }
  const size = (l, from, to) => Math.round((from + (to - from) * l()) * 100) / 100;
  sow(9, 2.2, (x, z, c) => c > 2 && c < 7, (l) => ['tree.palm', { size: size(l, 0.8, 1.1) }]);
  sow(5, 3, (x, z, c) => c > 9 && z > -10, (l) => ['tree.mango', { size: size(l, 0.75, 1) }]);
  sow(7, 2.2, (x, z, c) => c > 7, (l) => ['tree.round', { size: size(l, 0.7, 1) }]);
  sow(3, 3, (x, z, c) => c > 6 && drift(x / 8, z / 8, 21) < 0, (l) => ['tree.acacia', { size: size(l, 0.7, 0.95) }]);
  sow(16, 0.9, (x, z, c) => c > 6, (l) => ['bush.round', { size: size(l, 0.6, 1) }]);
  sow(9, 0.9, (x, z, c) => c > 6, (l) => ['bush.flower', { size: size(l, 0.6, 0.95), color: ['rose', 'coral', 'sun', 'main'][Math.floor(l() * 4)] }]);
  sow(8, 1.2, (x, z, c) => c > -3 && c < 3, (l) => [l() < 0.6 ? 'rock.round' : 'rock.flat', { size: size(l, 0.6, 1.2) }]);
  sow(6, 1, (x, z, c) => c > 5 && ground(x, z) > 2.6, (l) => ['rock.round', { size: size(l, 0.5, 0.9) }]);
  sow(14, 0.7, (x, z, c) => c > 5, (l) => ['grass.tall', { size: size(l, 0.6, 1) }]);
  sow(9, 0.5, (x, z, c) => c > 7, (l) => ['flower.tall', { size: size(l, 0.7, 1.05), color: ['sun', 'rose', 'coral'][Math.floor(l() * 3)] }]);
}
