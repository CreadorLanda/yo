import { expect, test } from 'bun:test';
import { surface, heightOf } from '../src/land';
import type { Land } from '../src/format';
import { GHOST, LAND, LOOSE, MOVING, Physics, SOLID, STILL, turned, spin, times, type Going } from '../src/physics';

const still = { x: 0, y: 0, z: 0 };
const Q = { x: 0, y: 0, z: 0, w: 1 };
const going = (): Going => ({ ...still, q: { ...Q }, v: { ...still }, w: { ...still }, rests: false });
const floor = (p: Physics, y = 0) => {
  const b = p.body('still', { x: 0, y: y - 0.5, z: 0 });
  p.part(b, STILL, { kind: 'box', half: [50, 0.5, 50] });
  return b;
};

test('the ground that is walked on is the ground that is drawn, to the millimetre', async () => {
  const cells = 24;
  const n = (cells + 1) ** 2;
  const land: Land = { side: 60, cells, heights: Float32Array.from({ length: n }, (_, i) => Math.sin(i * 1.7) * 2 + Math.cos(i / 5)), paint: new Uint8Array(n), water: null, beyond: 'hills' };
  const s = surface(land);
  const p = await Physics.open();
  p.land(s.side, s.cells, s.heights);
  p.step();
  let seed = 5;
  const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  for (let i = 0; i < 3000; i++) {
    const [x, z] = [(luck() - 0.5) * s.side * 0.99, (luck() - 0.5) * s.side * 0.99];
    const hit = p.ray({ x, y: 40, z }, { x: 0, y: -1, z: 0 }, 100, LAND)!;
    expect(Math.abs(hit.y - heightOf(s, x, z))).toBeLessThan(0.002);
    expect(hit.ny).toBeGreaterThan(0);
  }
});

test('every shape stands where the piece says it does', async () => {
  const p = await Physics.open();
  const top = (solid: Parameters<Physics['part']>[2], size?: [number, number, number]) => {
    const b = p.body('still', { x: 5, y: 1, z: 5 }, turned(90));
    expect(p.part(b, STILL, solid, size)).toBe(true);
    p.step();
    const hit = p.ray({ x: 5, y: 50, z: 5 }, { x: 0, y: -1, z: 0 }, 100, SOLID);
    p.drop(b);
    return hit && Math.round(hit.y * 1000) / 1000;
  };
  expect(top({ kind: 'box', half: [1, 0.5, 1], at: [0, 0.5, 0], round: 0.1 })).toBe(2);
  expect(top({ kind: 'box', half: [1, 0.5, 1], at: [0, 0.5, 0] }, [1, 3, 1])).toBe(4);
  expect(top({ kind: 'ball', r: 0.7, at: [0, 0.7, 0] })).toBe(2.4);
  // A post and a cone stand on their place.
  expect(top({ kind: 'post', r: 0.5, high: 3 })).toBe(4);
  expect(top({ kind: 'cone', r: 1, high: 2 })! > 2.8).toBe(true);
  expect(top({ kind: 'hull', points: new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1, 0, 2, 0]) })).toBe(3);
  expect(top({ kind: 'mesh', points: new Float32Array([-1, 1, -1, 1, 1, -1, 0, 1, 1]), corners: new Uint32Array([0, 2, 1]) })).toBe(2);
  // Points in a line are no shape, and nobody falls over them.
  const b = p.body('still', still);
  expect(p.part(b, STILL, { kind: 'hull', points: new Float32Array([0, 0, 0, 0, 0, 0]) })).toBe(false);
});

test('a ball falls, bounces less and less, and rests on the floor', async () => {
  const p = await Physics.open();
  floor(p);
  const ball = p.body('loose', { x: 0, y: 3, z: 0 }, undefined, { slow: 0.1, turns: 0.6 });
  p.part(ball, LOOSE, { kind: 'ball', r: 0.3 }, [1, 1, 1], { bounce: 0.6, heavy: 5 });
  const how = going();
  let highest = 0;
  let fell = false;
  for (let i = 0; i < 900; i++) {
    p.step();
    p.read(ball, how);
    if (how.y < 0.35) fell = true;
    else if (fell) highest = Math.max(highest, how.y);
  }
  expect(highest).toBeGreaterThan(0.8);
  expect(highest).toBeLessThan(2.2);
  expect(how.y).toBeCloseTo(0.3, 1);
  expect(how.rests).toBe(true);
  expect(p.awake).toBe(0);
});

test('a platform takes along what is on it, and what is not there is not met', async () => {
  const p = await Physics.open();
  const lift = p.body('moved', { x: 0, y: 0, z: 0 });
  p.part(lift, MOVING, { kind: 'box', half: [2, 0.2, 2], round: 0.05 });
  const crate = p.body('loose', { x: 0, y: 0.8, z: 0 });
  p.part(crate, LOOSE, { kind: 'box', half: [0.4, 0.4, 0.4], round: 0.05 }, [1, 1, 1], { hold: 0.8, heavy: 0.5 });
  const how = going();
  for (let i = 1; i <= 180; i++) {
    p.go(lift, { x: i / 60, y: i / 120, z: 0 }, Q);
    p.step();
  }
  p.read(crate, how);
  expect(how.x).toBeGreaterThan(2.7);
  expect(how.y).toBeCloseTo(1.5 + 0.6, 1);
  p.there(lift, false);
  p.step();
  expect(p.ray({ x: 3, y: 1.8, z: 1.5 }, { x: 0, y: -1, z: 0 }, 5, MOVING)).toBeNull();
  p.there(lift, true);
  p.step();
  expect(p.ray({ x: 3, y: 1.8, z: 1.5 }, { x: 0, y: -1, z: 0 }, 5, MOVING)).not.toBeNull();
});

test('a ghost can be asked about, and stops nothing', async () => {
  const p = await Physics.open();
  floor(p);
  const ring = p.body('still', { x: 0, y: 1, z: 0 });
  p.part(ring, GHOST, { kind: 'ball', r: 1 });
  const ball = p.body('loose', { x: 0, y: 6, z: 0 });
  p.part(ball, LOOSE, { kind: 'ball', r: 0.2 });
  for (let i = 0; i < 240; i++) p.step();
  expect(p.read(ball, going()).y).toBeCloseTo(0.2, 1);
  expect(p.near({ x: 0, y: 1, z: 0 }, 0.3, 0.3, 0, GHOST).map((m) => m.body)).toEqual([ring]);
  expect(p.near({ x: 0, y: 1, z: 0 }, 0.3, 0.3, 0, SOLID)).toEqual([]);
});

test('what is near says how far it is and which way it faces, also from inside', async () => {
  const p = await Physics.open();
  const wall = p.body('still', { x: 2, y: 1, z: 0 });
  p.part(wall, STILL, { kind: 'box', half: [0.5, 1, 3], round: 0.05 });
  p.step();
  const [out] = p.near({ x: 1.1, y: 1, z: 0 }, 0.3, 0.3, 0.2, SOLID);
  expect(out.far).toBeCloseTo(0.1, 2);
  expect(out.nx).toBeCloseTo(-1, 2);
  const [inside] = p.near({ x: 1.35, y: 1, z: 0 }, 0.3, 0.3, 0.2, SOLID);
  expect(inside.far).toBeCloseTo(-0.15, 2);
  expect(inside.nx).toBeCloseTo(-1, 2);
  const hit = p.cast({ x: 0, y: 1, z: 0 }, { x: 4, y: 0, z: 0 }, 0.3, 0.3, SOLID)!;
  expect(hit.far * 4).toBeCloseTo(1.2, 2);
  expect(hit.body).toBe(wall);
  expect(p.cast({ x: 0, y: 1, z: 0 }, { x: 4, y: 0, z: 0 }, 0.3, 0.3, SOLID, wall)).toBeNull();
});

test('bodies that come and go leave nothing behind', async () => {
  const p = await Physics.open();
  floor(p);
  for (let round = 0; round < 30; round++) {
    const all = Array.from({ length: 40 }, (_, i) => {
      const b = p.body('loose', { x: i % 6, y: 1 + i / 6, z: round % 3 });
      p.part(b, LOOSE, { kind: 'box', half: [0.3, 0.3, 0.3], round: 0.05 });
      return b;
    });
    for (let i = 0; i < 5; i++) p.step();
    for (const b of all) p.drop(b);
  }
  p.step();
  expect(p.awake).toBe(0);
  expect(p.near({ x: 2, y: 2, z: 1 }, 5, 0, 0, LOOSE)).toEqual([]);
});

test('two worlds know nothing of each other', async () => {
  const [a, b] = await Promise.all([Physics.open(), Physics.open()]);
  floor(a);
  a.step();
  b.step();
  expect(a.ray({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 10, SOLID)).not.toBeNull();
  expect(b.ray({ x: 0, y: 5, z: 0 }, { x: 0, y: -1, z: 0 }, 10, SOLID)).toBeNull();
});

test('turning is as in the file: tilt first, and then around y', () => {
  const near = (a: object, b: object) => expect(Object.values(a).every((v, i) => Math.abs(v - Object.values(b)[i]) < 1e-9)).toBe(true);
  // 0 looks to +z, and 90 to +x.
  near(spin(turned(90), { x: 0, y: 0, z: 1 }), { x: 1, y: 0, z: 0 });
  near(spin(turned(0, [90, 0]), { x: 0, y: 1, z: 0 }), { x: 0, y: 0, z: 1 });
  near(spin(turned(90, [90, 0]), { x: 0, y: 1, z: 0 }), { x: 1, y: 0, z: 0 });
  near(times(turned(30), turned(60)), turned(90));
});

test('what falls on a line between two cells of the ground finds it too', async () => {
  for (const [side, cells] of [[120, 96], [160, 128], [60, 16], [100, 33]]) {
    const p = await Physics.open();
    p.land(side, cells, new Float32Array((cells + 1) ** 2).map((_, i) => Math.sin(i * 0.7)));
    p.step();
    const long = side / cells;
    for (let i = 1; i < cells; i++)
      for (let j = 1; j < cells; j++)
        for (const [a, b] of [[0, 0], [0.4, 0], [0, 0.4], [0.5, 0.5], [0.3, 0.8]]) {
          const at = { x: (i + a) * long - side / 2, y: 5, z: (j + b) * long - side / 2 };
          if (!p.ray(at, { x: 0, y: -1, z: 0 }, 10, LAND)) throw new Error(`No ground at ${at.x}, ${at.z} of ${side} m in ${cells}.`);
          if (!p.cast(at, { x: 0, y: -10, z: 0 }, 0.12, 0, LAND)) throw new Error(`A foot finds no ground at ${at.x}, ${at.z} of ${side} m in ${cells}.`);
        }
  }
});
