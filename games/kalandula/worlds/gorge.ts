/**
 * Makes `gorge.world.json`: the cliffs around the river, the falls at their head, and what grows there.
 *
 *   bun worlds/gorge.ts
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { drift, heightOf, surface } from '../../../sdk/world/src/land.ts';
import { writeWorld, type Thing, type WorldFile } from '../../../sdk/world/src/format.ts';
import { AROUND, LEDGE, STRETCHES, TOP, ledge } from '../src/ledges.ts';
import { place } from '../src/way.ts';

const SIDE = 144;
const CELLS = 160;
const N = CELLS + 1;
const { hypot, sin, cos, atan2, abs, min, max, PI } = Math;
const smooth = (a: number, b: number, v: number) => {
  const t = min(1, max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const LEDGES = Array.from({ length: STRETCHES + 1 }, (_, k) => ledge(k));
/** Degrees from the falls, to the east. */
const wayOf = (x: number, z: number) => (atan2(x, -z) * 180) / PI;

const heightAt = (x: number, z: number) => {
  const [r, a] = [hypot(x, z), wayOf(x, z)];
  const falls = smooth(58, 46, abs(a));
  const wall = lerp(46.5, 48, falls) + (2.4 - falls) * drift(x / 15, z / 15, 3) + (1 - falls) * drift(x / 6, z / 6, 5);
  const floor = -3.5 + 0.8 * drift(x / 9, z / 9, 1);
  // The rock goes up in three great steps, with green on each. Behind the falls it goes up in one.
  const u = (r - wall) / lerp(11, 3.5, falls);
  const steps = [0, 1, 2].reduce((n, k) => n + smooth(k / 3, k / 3 + 0.15, u), 0) / 3;
  let h = lerp(floor, TOP + 0.5 * drift(x / 15, z / 15, 7) + smooth(58, 72, r) * 1.6, lerp(steps, smooth(0, 1, u), falls));
  // Over the lip the river has its bed.
  h -= falls * smooth(49, 51, r) * 1.7;
  // The ledges come out of the wall.
  for (const [lx, ly, lz] of LEDGES) {
    const far = hypot(x - lx, z - lz);
    const out = (x * lx + z * lz) / AROUND;
    // The last one goes over into the plain: nobody falls down behind the bell.
    const side = abs(x * lz - z * lx) / AROUND - (ly > TOP - 1 ? 3.5 : 0);
    const on = max(1 - smooth(LEDGE + 0.5, LEDGE + 2.2, far), (1 - smooth(LEDGE + 0.4, LEDGE + 2.4, side)) * smooth(AROUND - 1, AROUND + 1, out) * (1 - smooth(wall + 1.5, wall + 4, r)));
    if (on > 0) h = h < ly ? lerp(h, ly, on) : lerp(h, ly, on * (r < wall + 1.5 ? 1 : 0.6));
  }
  return h;
};
const [grass, dry, sand, red, earth, stone, trodden, snow, mud, moss, flowers] = Array.from({ length: 11 }, (_, i) => i);
void [dry, sand, red, snow];
const kindAt = (x: number, z: number, h: number) => {
  const r = hypot(x, z);
  if (LEDGES.some(([lx, , lz]) => hypot(x - lx, z - lz) < LEDGE - 0.6)) return trodden;
  if (h < 0.4) return r < 44 ? mud : earth;
  const n = drift(x / 7, z / 7, 21);
  if (abs(wayOf(x, z)) < 52 && r < 60) return n > 0 ? moss : stone;
  return n > 0.36 ? flowers : n < -0.4 ? moss : grass;
};

const xz = (i: number, j: number) => [(i / CELLS - 0.5) * SIDE, (j / CELLS - 0.5) * SIDE] as const;
let rough = Float32Array.from({ length: N * N }, (_, k) => heightAt(...xz(k % N, Math.floor(k / N))));
// Years of rain: every point goes a little to where its neighbours are, but on the ledges, which stay flat.
for (let pass = 0; pass < 3; pass++)
  rough = rough.map((h, k) => {
    const [i, j] = [k % N, Math.floor(k / N)];
    const [x, z] = xz(i, j);
    if (!i || !j || i === N - 1 || j === N - 1 || LEDGES.some(([lx, , lz]) => hypot(x - lx, z - lz) < LEDGE + 0.7)) return h;
    return (h * 2 + rough[k - 1] + rough[k + 1] + rough[k - N] + rough[k + N]) / 6;
  });
const heights = rough.map((h) => Math.round(h * 100) / 100);
const paint = Uint8Array.from(heights, (h, k) => kindAt(...xz(k % N, Math.floor(k / N)), h));
const land: WorldFile['land'] = { side: SIDE, cells: CELLS, heights, paint, water: -1, beyond: 'nothing' };
const top = surface(land);
const ground = (x: number, z: number) => heightOf(top, x, z);

const things: Thing[] = [];
const cm = (v: number) => Math.round(v * 100) / 100;
type More = Omit<Partial<Thing>, 'id' | 'piece' | 'at'> & { y?: number; over?: number };
const put = (piece: string, x: number, z: number, { y, over = 0, ...rest }: More = {}) => void things.push({ id: things.length.toString(36).padStart(2, '0'), piece, at: [cm(x), cm(y ?? ground(x, z) + over), cm(z)], ...rest });
/** By its place around the river: degrees from the falls to the east, and metres from the middle. */
const at = (a: number, r: number): [number, number] => [sin((a * PI) / 180) * r, -cos((a * PI) / 180) * r];

// The falls: three that are nearly one, as there.
put('falls', ...at(0, 47.6), { y: TOP - 0.55, with: { wide: 66, high: 52, bend: 80, river: 24 } });
put('falls', ...at(118, 47), { y: TOP - 1, turn: -118, with: { wide: 5, high: 50, bend: 0, river: 4 } });
put('falls', ...at(-163, 47), { y: TOP - 1, turn: 163, with: { wide: 4, high: 50, bend: 0, river: 3 } });
put('rainbow', ...at(24, 30), { y: TOP - 16, turn: -24, with: { wide: 44 } });

// A torch on each ledge, on the side of the wall.
LEDGES.forEach(([x, y, z], k) => {
  const a = wayOf(x, z);
  put('torch', ...at(a - 2.6, AROUND + 1.7), { y, name: `torch${k}` });
  put('torch', ...at(a + 2.6, AROUND + 1.7), { y });
  put(k % 2 ? 'plant.agave' : 'bush.flower', ...at(a, AROUND + 3), { over: -0.05, size: 0.7, turn: k * 70, color: k % 2 ? undefined : 'coral' });
});

// What grows: on the plain above, and on the steps of the wall.
let seed = 11;
const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) % 65536) / 65536;
const grow = (many: number, from: number, to: number, pick: () => [string, More], least = 12) => {
  for (let n = 0, tries = 0; n < many && tries < 900; tries++) {
    const [a, r] = [luck() * 360 - 180, lerp(from, to, luck())];
    const [x, z] = at(a, r);
    if (abs(a) < 57 || abs(x) > 70 || abs(z) > 70) continue;
    const slope = max(abs(ground(x + 0.7, z) - ground(x - 0.7, z)), abs(ground(x, z + 0.7) - ground(x, z - 0.7)));
    if (slope > 1.1 || ground(x, z) < 3 || things.some((t) => hypot(t.at[0] - x, t.at[2] - z) < least / 4) || LEDGES.some(([lx, , lz]) => hypot(x - lx, z - lz) < 5.4)) continue;
    const [piece, more] = pick();
    put(piece, x, z, { turn: Math.floor(luck() * 360), over: -0.08, ...more });
    n++;
  }
};
const size = (a: number, b: number) => Math.round(lerp(a, b, luck()) * 100) / 100;
grow(11, 57, 69, () => ['tree.palm', { size: size(0.9, 1.25) }], 16);
grow(9, 57, 69, () => ['tree.round', { size: size(0.9, 1.3) }], 18);
grow(5, 58, 69, () => ['tree.acacia', { size: size(0.9, 1.2) }], 20);
grow(16, 47, 56, () => ['bush.round', { size: size(0.8, 1.5) }]);
grow(8, 47, 57, () => ['tree.round', { size: size(0.45, 0.7) }]);
grow(8, 47, 57, () => ['tree.palm', { size: size(0.5, 0.7) }]);
grow(10, 47, 57, () => ['bush.flower', { size: size(0.8, 1.2), color: ['rose', 'coral', 'sun'][Math.floor(luck() * 3)] }]);
for (const [a, r, s, t] of [[-88, 37, 1.9, 20], [-60, 30, 1.4, 70], [172, 33, 2, 10], [100, 35, 1.7, 45], [62, 33, 2.1, 80], [-128, 30, 1.3, 30]]) put('rock.tall', ...at(a, r), { size: s, turn: t, over: -0.6 });
for (const [a, r, s] of [[-40, 30, 2.4], [38, 32, 2.8], [-14, 34, 2.2], [150, 26, 1.8]]) put('rock.round', ...at(a, r), { size: s, turn: a, over: -0.5 });

const [sx, sy, sz] = LEDGES[0];
const world: WorldFile = {
  name: 'Kalandula',
  land,
  sky: { look: 'theme', clouds: 0.5, haze: 0.34, wind: 0.4 },
  starts: Array.from({ length: 8 }, (_, k) => ({ at: [cm(sx + sin(k * 0.785) * 1.35), sy, cm(sz + cos(k * 0.785) * 1.35)], turn: Math.round(place(0).turn) })),
  things,
};
writeFileSync(path.join(import.meta.dirname, 'gorge.world.json'), writeWorld(world));
console.log(`${things.length} things`);
