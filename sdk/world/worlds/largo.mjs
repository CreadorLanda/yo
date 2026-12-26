/**
 * Makes `largo.world.json`, the place that a new project opens with: a small square by the sea.
 *
 *   bun worlds/largo.mjs
 *
 * It is written with the same few things that a person has in the editor: a ground, kinds of ground, and pieces.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { drift, heightOf, surface } from '../src/land.ts';
import { furnish } from './largo.things.mjs';

const SIDE = 144;
const CELLS = 144;
const N = CELLS + 1;
const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;
const hypot = Math.hypot;

/** Where the coast is: a round that no one drew with a compass, with a bay in the north. */
const coast = (x, z) => {
  const a = Math.atan2(x, -z);
  const r = 47 + 5 * Math.sin(a * 2 + 0.6) + 3.4 * Math.sin(a * 3 + 2) + 2 * Math.sin(a * 5) + 3 * drift(x / 11, z / 11, 4);
  const bay = 24 * Math.exp(-(((a - 0.06) / 0.5) ** 2));
  return r - bay - hypot(x, z);
};
const PATHS = [
  [[0, 9], [1, 17], [-2, 26], [-1, 35]],
  [[-9, -1], [-16, -3], [-22, 2], [-27, 7], [-29, 13]],
  [[9, 1], [16, 3], [23, 8]],
  [[0, -9], [-1, -15], [1, -22], [2, -27]],
  [[-29, 13], [-33, 4], [-34, -6], [-31, -15], [-27, -22]],
];
const toLine = (x, z, line) => {
  let best = 1e9;
  for (let i = 0; i + 1 < line.length; i++) {
    const [[ax, az], [bx, bz]] = [line[i], line[i + 1]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best;
};
const toPath = (x, z) => Math.min(...PATHS.map((l) => toLine(x, z, l)));

const heightAt = (x, z) => {
  const c = coast(x, z);
  let h = lerp(-5, 0.55, smooth(-13, 1.5, c)) + 1.5 * smooth(1.5, 11, c);
  h += 0.35 * drift(x / 9, z / 9, 1) * smooth(6, 16, c) + 0.12 * drift(x / 3.4, z / 3.4, 2) * smooth(6, 14, c);
  // The hill in the west, with a terrace on it, and the cape of the lighthouse.
  const hill = hypot((x + 29) / 1.05, (z - 11) / 1.2);
  h += 7.2 * (1 - smooth(3.5, 19, hill)) * smooth(0, 9, c);
  const cape = hypot(x + 27, z + 25);
  h = Math.max(h, lerp(h, 4.4, (1 - smooth(4.5, 11, cape)) * smooth(-7, 1, c + 3)));
  // A lagoon in the south-east.
  h -= 3.1 * (1 - smooth(2.5, 8.5, hypot(x - 20, (z - 25) * 1.2)));
  // The square is flat, and so is the pitch.
  h = lerp(h, 2.05, 1 - smooth(9.5, 14.5, hypot(x, z)));
  h = lerp(h, 2.0, 1 - smooth(0, 5, Math.max(Math.abs(x - 29) - 6.5, Math.abs(z - 1) - 10)));
  return h;
};
const [grass, dry, sand, red, , stone, trodden, , , moss, flowers, tiles] = Array.from({ length: 12 }, (_, i) => i);
const kindAt = (x, z, h) => {
  const c = coast(x, z);
  const way = toPath(x, z);
  if (hypot(x, z) < 9.2) return tiles;
  if (Math.abs(x - 29) < 6.8 && Math.abs(z - 1) < 10.4) return red;
  if (h < 1.05 || c < 3.2) return sand;
  if (way < 1.55) return trodden;
  const n = drift(x / 8, z / 8, 21);
  if (hypot(x + 27, z + 25) < 9) return n > -0.2 ? dry : stone;
  if (hypot(x - 20, (z - 25) * 1.2) < 11) return n > 0 ? moss : grass;
  if (n > 0.42) return flowers;
  if (n < -0.46) return dry;
  return grass;
};

const heights = new Float32Array(N * N);
const paint = new Uint8Array(N * N);
for (let j = 0; j < N; j++)
  for (let i = 0; i < N; i++) {
    const [x, z] = [(i / CELLS - 0.5) * SIDE, (j / CELLS - 0.5) * SIDE];
    heights[j * N + i] = Math.round(heightAt(x, z) * 100) / 100;
    paint[j * N + i] = kindAt(x, z, heights[j * N + i]);
  }
const land = { side: SIDE, cells: CELLS, heights, paint, water: 0, beyond: 'sea' };
const top = surface(land);
const ground = (x, z) => heightOf(top, x, z);

const things = [];
const round = (v) => Math.round(v * 100) / 100;
let count = 0;
/** A piece on the ground, or so high over it. */
const put = (piece, x, z, { y, over = 0, ...rest } = {}) => {
  const id = (++count).toString(36).padStart(3, '0');
  things.push({ id, piece, at: [round(x), round(y ?? ground(x, z) + over), round(z)], ...rest });
  return things[things.length - 1];
};
furnish({ put, ground, coast, toPath, drift, hypot, smooth, lerp });

const world = {
  format: 'zwo.world',
  version: 1,
  name: 'Largo',
  land: {
    side: SIDE,
    cells: CELLS,
    heights: Buffer.from(Int16Array.from(heights, (h) => Math.round(h * 100)).buffer).toString('base64'),
    paint: Buffer.from(paint).toString('base64'),
    water: 0,
    beyond: 'sea',
  },
  sky: { look: 'theme', clouds: 0.45, haze: 0.28, wind: 0.35 },
  starts: [
    { at: [0, round(ground(0, 13.5)), 13.5], turn: 180 },
    { at: [1.6, round(ground(1.6, 14.2)), 14.2], turn: 180 },
    { at: [-1.6, round(ground(-1.6, 14.2)), 14.2], turn: 180 },
    { at: [0.3, round(ground(0.3, 15.8)), 15.8], turn: 180 },
  ],
};
// One line for each thing, so that a person can read it and a change is one line.
const head = JSON.stringify(world, null, 2).replace(/\n}$/, '');
writeFileSync(path.join(import.meta.dirname, 'largo.world.json'), `${head},\n  "things": [\n${things.map((t) => `    ${JSON.stringify(t)}`).join(',\n')}\n  ]\n}\n`);
console.log(`${things.length} things`);
