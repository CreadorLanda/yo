import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Vector3 } from 'three';
import { readWorld, type Land } from '../src/format';
import { heightOf, surface } from '../src/land';
import { PIECES } from '../src/pieces/index';
import { Rig } from '../src/seen/rig';
import type { Doing, Now } from '../src/seen';

const now = (doing: Doing, more: Partial<Now> = {}): Now => ({ at: new Vector3(), turn: 0, doing, speed: 0, rise: 0, ...more });

test('a body stays whole at any number of pictures a second, whatever it does', () => {
  for (const fps of [10, 20, 30, 60, 144])
    for (const doing of ['stand', 'walk', 'run', 'jump', 'fall', 'swim', 'climb', 'sit', 'ride', 'out'] as Doing[]) {
      const rig = new Rig(0.4);
      const it = now(doing, { speed: doing === 'run' ? 6.2 : doing === 'walk' ? 2.6 : 0 });
      for (let k = 0; k < fps * 3; k++) {
        it.at.z += it.speed / fps;
        // And every second it is somewhere else, looking the other way.
        if (k % fps === fps - 1) {
          it.at.x += 40;
          it.turn += 170;
        }
        rig.update(1 / fps, it);
        const top = Math.hypot(rig.top[0] - it.at.x, rig.top[1] - it.at.y, rig.top[2] - it.at.z);
        if (!(top < 3)) throw new Error(`${doing} at ${fps}: the head is ${top} m away after ${k} pictures`);
      }
      expect(Array.from(rig.out).every(Number.isFinite)).toBe(true);
    }
});

test('a foot that is on the ground does not slide', () => {
  for (const [doing, speed] of [
    ['walk', 2.6],
    ['run', 6.2],
  ] as const) {
    const rig = new Rig(0.4);
    const it = now(doing, { speed });
    let [slid, held] = [0, 0];
    const last: ([number, number, number] | null)[] = [null, null];
    for (let k = 0; k < 60 * 4; k++) {
      it.at.z += speed / 60;
      rig.update(1 / 60, it);
      for (const i of [0, 1]) {
        const f = [...rig.feetAt(i)] as [number, number, number];
        const was = last[i];
        if (k > 60 && was && f[1] < 0.004 && was[1] < 0.004) {
          held++;
          slid = Math.max(slid, Math.hypot(f[0] - was[0], f[2] - was[2]));
        }
        last[i] = f;
      }
    }
    expect(held).toBeGreaterThan(20);
    expect(slid).toBeLessThan((speed / 60) * 0.5);
  }
});

const bumpy = (cells: number, side = 40): Land => ({
  side,
  cells,
  heights: Float32Array.from({ length: (cells + 1) ** 2 }, (_, i) => Math.sin(i * 1.7) * 2 + Math.cos((i / (cells + 1)) * 0.9)),
  paint: new Uint8Array((cells + 1) ** 2),
  water: 0,
  beyond: 'sea',
});
test('the ground goes through every height of the file, and never beyond the highest and the lowest', () => {
  for (const cells of [8, 20, 40]) {
    const land = bumpy(cells);
    const s = surface(land);
    const [lo, hi] = [Math.min(...land.heights), Math.max(...land.heights)];
    for (let j = 0; j <= cells; j++)
      for (let i = 0; i <= cells; i++) {
        const [x, z] = [(i / cells - 0.5) * land.side, (j / cells - 0.5) * land.side];
        expect(heightOf(s, x, z)).toBeCloseTo(land.heights[j * (cells + 1) + i], 2);
      }
    for (let k = 0; k < 500; k++) {
      const h = heightOf(s, Math.sin(k * 7) * 19.9, Math.cos(k * 3) * 19.9);
      expect(h).toBeGreaterThanOrEqual(lo - 0.01);
      expect(h).toBeLessThanOrEqual(hi + 0.01);
    }
  }
});

const file = readFileSync(path.join(import.meta.dirname, '../worlds/largo.world.json'), 'utf8');
test('the Largo is a world without a fault, and everybody appears on its ground', () => {
  const { world, findings } = readWorld(file, PIECES);
  expect(findings.map((f) => `${f.rule} ${f.path} ${f.message.en}`)).toEqual([]);
  expect(world.things.length).toBeGreaterThan(150);
  const s = surface(world.land!);
  for (const { at } of world.starts) expect(Math.abs(heightOf(s, at[0], at[2]) - at[1])).toBeLessThan(0.1);
  // Boats are where there is water under them, and the other things are not under the ground.
  for (const t of world.things) {
    const h = heightOf(s, t.at[0], t.at[2]);
    if (t.piece === 'boat.small') expect(h).toBeLessThan(-0.7);
    if (!['boat', 'lily', 'rock', 'bridge'].includes(t.piece.split('.')[0])) expect(t.at[1], `${t.id} ${t.piece}`).toBeGreaterThan(h - 0.3);
  }
});

test('the way up to the islands can be jumped from one step to the next', () => {
  const { world } = readWorld(file, PIECES);
  // What one stands on, in the order in which it is written, from the hill to the cup.
  const steps = world.things.filter((t) => /^(pad\.(round|cloud)|island\.(wide|long))$/.test(t.piece));
  const wide = (t: (typeof steps)[number]) => (Math.min(PIECES[t.piece].size[0], PIECES[t.piece].size[2]) / 2) * (typeof t.size === 'number' ? t.size : 1) * 0.86;
  let hops = 0;
  for (let i = 0; i + 1 < steps.length; i++) {
    const [a, b] = [steps[i], steps[i + 1]];
    // Between the first two islands there is a bridge, and the last one is reached from the spring.
    if (a.piece.startsWith('island') && b.piece.startsWith('island')) continue;
    const gap = Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) - wide(a) - wide(b);
    hops++;
    expect(b.at[1] - a.at[1], `${a.id} to ${b.id}, up`).toBeLessThan(1.45);
    expect(gap, `${a.id} to ${b.id}, across`).toBeLessThan(3.6);
  }
  expect(hops).toBeGreaterThan(7);
});
