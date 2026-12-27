import { expect, test } from 'bun:test';
import { LOOSE, SOLID, STEP, type Three } from '../src/physics';
import { PACE } from '../src/walk';
import { Yard } from './yard';

const ahead = { z: 1 };
const speedOf = (y: Yard, seconds = 0.2) => {
  const p = y.last(seconds);
  return Math.hypot(p[p.length - 1].x - p[0].x, p[p.length - 1].z - p[0].z) / (p[p.length - 1].t - p[0].t);
};
const highest = (y: Yard) => Math.max(...y.path.map((p) => p.y));
const kinds = (y: Yard) => y.news.map((n) => n.kind);
/** How much they go back and forth in the last seconds, when they should be still or go one way. */
function tremble(y: Yard, seconds: number) {
  const p = y.last(seconds);
  let most = 0;
  for (const k of ['x', 'y', 'z'] as const) for (let i = 2; i < p.length; i++) if ((p[i][k] - p[i - 1][k]) * (p[i - 1][k] - p[i - 2][k]) < 0) most = Math.max(most, Math.min(Math.abs(p[i][k] - p[i - 1][k]), Math.abs(p[i - 1][k] - p[i - 2][k])));
  return most;
}

test('runs at once and stops with weight', async () => {
  const y = await Yard.open();
  y.go(0.3);
  y.go(STEP * 2, ahead);
  // In the picture after the touch they already go.
  expect(y.me.v.z).toBeGreaterThan(1.5);
  y.go(0.13, ahead);
  expect(y.me.v.z).toBeGreaterThan(PACE.run * 0.97);
  y.go(0.5, ahead);
  expect(speedOf(y)).toBeCloseTo(PACE.run, 1);
  expect(y.me.doing).toBe('run');
  const at = y.me.at.z;
  y.go(1);
  expect(y.me.at.z - at).toBeGreaterThan(0.25);
  expect(y.me.at.z - at).toBeLessThan(0.55);
  expect(y.me.doing).toBe('stand');
});

test('half of the stick is a walk', async () => {
  const y = await Yard.open();
  y.go(1.5, { z: 0.5 });
  expect(speedOf(y)).toBeCloseTo(PACE.walk, 1);
  expect(y.me.doing).toBe('walk');
});

test('turns at once, and looks where they go', async () => {
  const y = await Yard.open();
  y.go(1, ahead);
  y.go(0.25, { x: -1 });
  expect(y.me.v.x).toBeLessThan(-6);
  expect(Math.abs(y.me.v.z)).toBeLessThan(0.4);
  expect(Math.abs((((y.me.turn - 270) % 360) + 540) % 360 - 180)).toBeLessThan(8);
});

test('a jump goes as high as the button is held, up to what every world is built for', async () => {
  const jump = async (held: number) => {
    const y = await Yard.open();
    y.go(0.2);
    y.go(1, (t) => ({ jump: t < held }));
    return highest(y);
  };
  expect(await jump(1)).toBeCloseTo(PACE.jump, 1);
  const [tap, short, long] = [await jump(0.02), await jump(0.12), await jump(0.25)];
  expect(tap).toBeGreaterThan(0.5);
  expect(tap).toBeLessThan(0.8);
  expect(short).toBeGreaterThan(tap + 0.2);
  expect(long).toBeGreaterThan(short + 0.2);
});

test('a jump at a run goes four and a half metres', async () => {
  const y = await Yard.open();
  y.go(1, ahead);
  const from = y.me.at.z;
  y.go(0.9, { ...ahead, jump: true });
  const down = y.last(0.9).findIndex((p, i) => i > 5 && p.ground);
  expect(y.last(0.9)[down].z - from).toBeCloseTo(4.5, 0);
  expect(kinds(y)).toEqual(['jump', 'land']);
});

test('a little late after an edge, and a little early before the ground, it is still a jump', async () => {
  const late = async (after: number) => {
    const y = await Yard.open(null);
    y.box([0, -0.5, 0], [2, 0.5, 2]);
    y.go(0.1);
    while (y.me.ground) y.go(STEP, ahead);
    y.go(after, ahead);
    y.go(0.2, { ...ahead, jump: true });
    return kinds(y).includes('jump');
  };
  expect(await late(0.06)).toBe(true);
  expect(await late(0.2)).toBe(false);
  const early = async (before: number) => {
    const y = await Yard.open();
    y.go(0.1);
    y.go(0.1, { jump: true });
    let left = 40;
    // Presses again on the way down, that long before the ground.
    while (left-- && !(y.me.v.y < 0 && y.me.at.y < -y.me.v.y * before)) y.go(STEP);
    y.go(0.5, { jump: true });
    return kinds(y).filter((k) => k === 'jump').length;
  };
  expect(await early(0.06)).toBe(2);
});

test('up to a step is walked over, and more than that is a wall', async () => {
  for (const [high, over] of [
    [0.1, true],
    [0.34, true],
    [0.45, false],
    [1.2, false],
  ] as const) {
    const y = await Yard.open();
    y.box([0, high / 2, 6], [3, high / 2, 4]);
    y.go(0.2);
    y.go(0.8, ahead);
    expect(y.me.at.y > high - 0.02).toBe(over);
    expect(y.path.every((p) => p.ground)).toBe(true);
    if (!over) expect(y.me.at.z).toBeLessThan(2);
  }
});

test('stairs are gone up and down without a jump, and the eye does not see the edges of them', async () => {
  const y = await Yard.open();
  for (let i = 0; i < 12; i++) y.box([0, 0.1 + i * 0.2, 3 + i * 0.4], [2, 0.1, 0.25]);
  y.box([0, 2.3, 12], [2, 0.1, 4.6]);
  y.go(0.2);
  y.go(1.8, ahead);
  expect(y.me.at.y).toBeCloseTo(2.4, 1);
  y.go(2, { z: -1 });
  expect(y.me.at.y).toBeCloseTo(0, 2);
  expect(y.path.every((p) => p.ground)).toBe(true);
  const jolt = Math.max(...y.path.slice(1).map((p, i) => Math.abs(p.seen - y.path[i].seen)));
  expect(jolt).toBeLessThan(0.12);
});

test('up a slope that is ground and not up one that is a wall, on any side of the world', async () => {
  for (const turn of [0, 77, 180, 300]) {
    const way = { x: Math.sin((turn * Math.PI) / 180), z: Math.cos((turn * Math.PI) / 180) };
    const slope = async (steep: number) => {
      const y = await Yard.open();
      y.box([way.x * 8, 0, way.z * 8], [3, 0.2, 7], { turn, tilt: [-steep, 0] });
      y.go(0.2);
      y.go(1.8, way);
      return y;
    };
    const [up, wall] = [await slope(46), await slope(51)];
    expect(up.me.at.y).toBeGreaterThan(2);
    expect(up.path.every((p) => p.ground)).toBe(true);
    expect(wall.me.at.y).toBeLessThan(0.1);
    expect(tremble(wall, 0.5)).toBeLessThan(0.001);
  }
});

test('down a hill at a run the feet stay on it, and off a ramp they fly', async () => {
  const y = await Yard.open();
  y.box([0, 0, 8], [3, 0.2, 7], { tilt: [-40, 0] });
  y.me.put({ x: 0, y: 5, z: 12.5 });
  y.go(0.5);
  const from = y.path.length;
  y.go(1.4, { z: -1 });
  expect(y.me.at.y).toBeLessThan(1);
  expect(y.path.slice(from).every((p) => p.ground)).toBe(true);

  const ramp = await Yard.open();
  ramp.box([0, 0, 4], [2, 0.1, 3], { tilt: [-25, 0] });
  ramp.go(0.2);
  ramp.go(1.6, ahead);
  const edge = Math.max(...ramp.path.filter((p) => p.ground).map((p) => p.y));
  expect(highest(ramp)).toBeGreaterThan(edge + 0.1);
});

test('slides down what is too steep, whatever they want', async () => {
  const y = await Yard.open();
  y.box([0, 0, 8], [3, 0.2, 7], { tilt: [-58, 0] });
  y.me.put({ x: 0, y: 4.4, z: 10.4 });
  y.go(1.5, ahead);
  expect(y.me.at.y).toBeLessThan(0.05);
  expect(y.me.at.z).toBeLessThan(8);
});

test('along a wall they slide, in a corner they stand, and neither trembles', async () => {
  const y = await Yard.open();
  y.box([0, 1, 3], [6, 1, 0.2]);
  y.go(0.8, { x: 0.5, z: 0.85 });
  expect(speedOf(y, 0.3)).toBeGreaterThan(2);
  expect(tremble(y, 0.3)).toBeLessThan(0.0005);
  for (const turn of [20, 45, 70, 90]) {
    const corner = await Yard.open();
    corner.box([0, 1, 3], [4, 1, 0.2], { turn });
    corner.box([0, 1, 3], [4, 1, 0.2], { turn: -turn });
    corner.go(0.2);
    corner.go(1.5, { x: 0.1, z: 1 });
    expect(tremble(corner, 0.8)).toBeLessThan(0.001);
    // And they come out of it when they want to.
    const at = corner.me.at.z;
    corner.go(0.4, { z: -1 });
    expect(corner.me.at.z).toBeLessThan(at - 1.2);
  }
});

test('never through a wall, however thin it is and however they are thrown at it', async () => {
  for (const push of [10, 30, 80]) {
    const y = await Yard.open();
    y.box([0, 3, 4], [8, 3, 0.02]);
    y.go(0.2);
    y.me.push({ x: 0, y: 4, z: push });
    y.go(1, ahead);
    expect(y.me.at.z).toBeLessThan(4);
  }
});

test('an edge that is almost reached is reached', async () => {
  const y = await Yard.open();
  // Higher than a jump, but not by a step.
  y.box([0, 0.9, 6], [3, 0.9, 3]);
  y.go(0.2);
  y.go(0.3, ahead);
  y.go(0.8, { ...ahead, jump: true });
  expect(y.me.at.y).toBeCloseTo(1.8, 1);
  expect(y.me.at.z).toBeGreaterThan(3);
});

test('on a raft they go with it, and come down on it after a jump', async () => {
  const y = await Yard.open();
  y.mover((t) => ({ at: { x: t * 2, y: 0.8 + Math.sin(t) * 0.4, z: 0 } }), [2, 0.2, 2]);
  y.me.put({ x: 0.5, y: 1.05, z: 0.3 });
  y.go(0.4);
  const on = y.me.at.x - y.t * 2;
  y.go(2);
  expect(y.me.at.x - y.t * 2).toBeCloseTo(on, 2);
  expect(y.last(2).every((p) => p.ground)).toBe(true);
  expect(y.me.at.y).toBeCloseTo(0.8 + Math.sin(y.t) * 0.4 + 0.2, 2);
  y.go(1, (t) => ({ jump: t < 0.3 }));
  expect(kinds(y)).toContain('jump');
  expect(Math.abs(y.me.at.x - y.t * 2 - on)).toBeLessThan(0.1);
  expect(y.me.ground).not.toBeNull();
});

test('on something that turns they turn', async () => {
  const y = await Yard.open();
  y.mover((t) => ({ at: { x: 0, y: 0.8, z: 0 }, turn: t * 45 }), [3, 0.2, 3]);
  y.me.put({ x: 2, y: 1, z: 0 }, 0);
  y.go(2);
  expect(Math.hypot(y.me.at.x, y.me.at.z)).toBeCloseTo(2, 1);
  expect(y.me.turn).toBeCloseTo(90, -0.5);
});

test('whoever runs off a raft takes its speed with them', async () => {
  const y = await Yard.open(-6);
  y.mover((t) => ({ at: { x: t * 4, y: 0, z: 0 } }), [1, 0.2, 1]);
  y.me.put({ x: 0, y: 0.2, z: 0 });
  y.go(0.3);
  y.go(0.5, { ...ahead, jump: true });
  expect(y.me.ground).toBeNull();
  expect(y.me.v.x).toBeGreaterThan(3.4);
});

test('a bar that turns throws them, and a slow door only moves them', async () => {
  const bar = await Yard.open();
  bar.mover((t) => ({ at: { x: 0, y: 0.9, z: 0 }, turn: t * 150 }), [4, 0.12, 0.15]);
  bar.me.put({ x: 3, y: 0, z: 1 });
  bar.go(1.5);
  expect(kinds(bar)).toContain('knock');
  expect(highest(bar)).toBeGreaterThan(0.6);

  const door = await Yard.open();
  door.mover((t) => ({ at: { x: 0, y: 1, z: -2 + t } }), [2, 1, 0.2]);
  door.go(3);
  expect(kinds(door)).not.toContain('knock');
  expect(door.me.at.z).toBeCloseTo(1 + 0.5, 1);
  expect(door.path.every((p) => p.ground)).toBe(true);
});

test('between a wall and a door that comes, somebody is told', async () => {
  const y = await Yard.open();
  y.box([0, 1, 1.2], [3, 1, 0.3]);
  y.mover((t) => ({ at: { x: 0, y: 1, z: -3 + Math.min(t, 3) * 1.2 } }), [2, 1, 0.2]);
  y.go(4);
  expect(kinds(y)).toContain('tight');
});

test('a crate goes where it is pushed, a heavy one slowly, and none through a wall', async () => {
  const push = async (kilos: number, wall = false) => {
    const y = await Yard.open();
    if (wall) y.box([0, 1, 5], [3, 1, 0.3]);
    const crate = y.loose([0, 0.5, 2], { kind: 'box', half: [0.5, 0.5, 0.5] }, kilos);
    y.go(0.3);
    y.go(2, ahead);
    const it = y.p.read(crate, { x: 0, y: 0, z: 0, q: { x: 0, y: 0, z: 0, w: 1 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, rests: false });
    return { far: it.z - 2, me: y.me.at.z, y };
  };
  const [light, heavy, rock] = [await push(15), await push(90), await push(400)];
  expect(light.far).toBeGreaterThan(5);
  expect(heavy.far).toBeGreaterThan(1);
  expect(heavy.far).toBeLessThan(light.far * 0.7);
  expect(rock.far).toBeLessThan(0.05);
  const stopped = await push(15, true);
  expect(stopped.far + 2).toBeLessThan(4.25);
  expect(stopped.me).toBeLessThan(3.5);
  expect(tremble(stopped.y, 0.5)).toBeLessThan(0.004);
});

test('a ball is kicked by running into it', async () => {
  const y = await Yard.open();
  const ball = y.loose([0, 0.25, 3], { kind: 'ball', r: 0.25 }, 0.5);
  y.go(0.3);
  y.go(0.6, ahead);
  y.go(0.8);
  const it = y.p.read(ball, { x: 0, y: 0, z: 0, q: { x: 0, y: 0, z: 0, w: 1 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, rests: false });
  expect(it.z).toBeGreaterThan(6);
  expect(kinds(y)).toContain('push');
});

test('in deep water they float with their head out, and jump out of it onto a pier', async () => {
  const y = await Yard.open(-4);
  y.water = 0;
  y.box([0, -0.5, 6], [2, 1, 2]);
  y.me.put({ x: 0, y: 3, z: 0 });
  y.go(2.5);
  expect(kinds(y)).toContain('splash');
  expect(y.me.doing).toBe('swim');
  expect(y.me.at.y).toBeCloseTo(-1.1, 1);
  y.go(0.8, ahead);
  expect(speedOf(y)).toBeCloseTo(PACE.swim, 0);
  y.go(1.2, ahead);
  y.go(0.8, { ...ahead, jump: true });
  expect(y.me.at.y).toBeCloseTo(0.5, 1);
  expect(y.me.ground).not.toBeNull();
});

test('up a ladder and onto what it leads to, down again, and off it with a jump', async () => {
  const y = await Yard.open();
  y.shape([0, 0, 2], { kind: 'box', half: [0.4, 2, 0.05], at: [0, 2, 0] }, { feel: { climbs: true } });
  y.box([0, 3.9, 4.6], [3, 0.1, 2.5]);
  y.go(0.2);
  y.go(1.2, ahead);
  expect(y.me.doing).toBe('climb');
  const at = y.me.at.y;
  y.go(0.5);
  expect(y.me.at.y).toBeCloseTo(at, 2);
  y.go(0.4, { z: -1 });
  expect(y.me.at.y).toBeLessThan(at - 0.5);
  y.go(1.5, ahead);
  expect(y.me.at.y).toBeCloseTo(4, 1);
  expect(y.me.at.z).toBeGreaterThan(2.4);
  const jumps = await Yard.open();
  jumps.shape([0, 0, 2], { kind: 'post', r: 0.05, high: 5 }, { feel: { climbs: true } });
  jumps.go(1.4, ahead);
  jumps.go(0.7, { jump: true });
  expect(jumps.me.at.z).toBeLessThan(0);
});

test('a trampoline throws as high as it says, without a finger on the button', async () => {
  const y = await Yard.open();
  y.box([0, 0.1, 0], [1, 0.1, 1], { feel: { bounce: 6 } });
  y.me.put({ x: 0, y: 0.5, z: 0 });
  y.go(1.2);
  expect(highest(y)).toBeCloseTo(6.2, 0);
  expect(kinds(y)).toContain('bounce');
  // Too high to be stepped on, and run into: it throws too.
  const high = await Yard.open();
  high.box([0, 0.4, 3], [0.9, 0.4, 0.9], { feel: { bounce: 6 } });
  high.go(0.2);
  high.go(1, ahead);
  expect(highest(high)).toBeGreaterThan(5);
});

test('ice, belts and wind', async () => {
  const ice = await Yard.open(null);
  ice.box([0, -0.5, 0], [80, 0.5, 80], { feel: { slip: 0.9 } });
  ice.go(2, ahead);
  const at = ice.me.at.z;
  ice.go(1);
  expect(ice.me.at.z - at).toBeGreaterThan(1.5);

  const belt = await Yard.open(null);
  belt.box([0, -0.5, 0], [80, 0.5, 80], { feel: { belt: { x: 3, y: 0, z: 0 } } });
  belt.go(1.2);
  expect(belt.me.at.x).toBeCloseTo(3.3, 0);
  expect(belt.me.doing).toBe('stand');

  const wind = await Yard.open();
  wind.wind = (p: Three) => (Math.abs(p.x) < 2 && p.y < 6 ? { x: 0, y: 7, z: 0 } : null);
  wind.go(2);
  expect(wind.me.at.y).toBeGreaterThan(4);
});

test('bigger and smaller people', async () => {
  for (const size of [0.5, 2]) {
    const y = await Yard.open();
    y.me.size = size;
    y.box([0, 1 + 1.7, 3], [4, 1, 1]);
    y.go(0.2);
    y.go(1.4, ahead);
    // The small one goes under it, and the big one does not fit.
    expect(y.me.at.z > 3).toBe(size < 1);
  }
});

test('put into a wall, they come out on top of it', async () => {
  const y = await Yard.open();
  y.box([0, 1.5, 0], [2, 1.5, 2]);
  y.me.put({ x: 0, y: 1, z: 0 });
  y.go(0.5);
  expect(y.me.at.y).toBeCloseTo(3, 1);
});

test('at random through heaps of shapes nobody gets stuck, goes through a thing, or trembles when they want nothing', async () => {
  let seed = 1;
  const luck = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32);
  const r = (a: number, b: number) => a + (b - a) * luck();
  let [hangs, inside, steps, trembles] = [0, 0, 0, 0];
  for (let world = 0; world < 14; world++) {
    const moving = world % 2 === 1;
    const y = await Yard.open();
    for (let i = 0; i < 70; i++) {
      const at: [number, number, number] = [r(-9, 9), r(-0.3, 3), r(-9, 9)];
      const kind = luck();
      const tilt: [number, number] = luck() < 0.5 ? [0, 0] : [r(-70, 70), r(-70, 70)];
      if (kind < 0.6) y.box(at, [r(0.1, 2), r(0.05, 1), r(0.1, 2)], { turn: r(0, 360), tilt });
      else if (kind < 0.8) y.shape(at, { kind: 'post', r: r(0.1, 1), high: r(0.2, 3) }, { tilt });
      else if (kind < 0.9) y.shape(at, { kind: 'ball', r: r(0.2, 1.2) });
      else y.shape(at, { kind: 'cone', r: r(0.3, 1.2), high: r(0.4, 2) });
    }
    for (const [x, z, hx, hz] of [[10, 0, 0.5, 11], [-10, 0, 0.5, 11], [0, 10, 11, 0.5], [0, -10, 11, 0.5]]) y.box([x, 5, z], [hx, 6, hz]);
    if (moving)
      for (let i = 0; i < 5; i++) {
        const [cx, cy, cz, by, turn, quick] = [r(-8, 8), r(0.2, 2), r(-8, 8), r(1, 4), r(-120, 120), r(0.5, 2)];
        y.mover((t) => ({ at: { x: cx + Math.sin(t * quick) * by, y: cy + Math.cos(t * quick) * 0.8, z: cz }, turn: t * turn }), [r(0.4, 2), 0.2, r(0.1, 1)]);
      }
    y.me.put({ x: r(-8, 8), y: 4, z: r(-8, 8) });
    let [left, still] = [0, 0];
    let wish = { x: 0, z: 0, jump: false };
    let was = { ...y.me.at };
    for (let i = 0; i < 60 * 25; i++) {
      if (left-- <= 0) {
        left = r(5, 90);
        const [way, much] = [r(0, 6.3), luck() < 0.15 ? 0 : luck() < 0.3 ? 0.5 : 1];
        wish = { x: Math.sin(way) * much, z: Math.cos(way) * much, jump: luck() < 0.35 };
      }
      const { me } = y;
      y.go(STEP, wish);
      steps++;
      const { at } = me;
      expect(isFinite(at.x + at.y + at.z + me.v.x + me.v.y + me.v.z)).toBe(true);
      expect(at.y).toBeGreaterThan(-0.05);
      const in_ = y.p.near({ x: at.x, y: at.y + 0.975, z: at.z }, 0.3, 0.325, 0, SOLID & ~LOOSE, me.body);
      if (in_.some((m) => m.far < -0.05 && !y.movers.has(m.body)) && !moving) inside++;
      const moved = Math.hypot(at.x - was.x, at.y - was.y, at.z - was.z);
      was = { ...at };
      still = !me.ground && me.doing !== 'climb' && moved < 0.004 ? still + 1 : 0;
      if (still === 30) hangs++;
    }
    if (!moving) {
      y.go(1.5);
      if (y.me.ground && tremble(y, 0.5) > 0.002) trembles++;
    }
  }
  expect({ hangs, inside: inside / steps < 0.0005, trembles }).toEqual({ hangs: 0, inside: true, trembles: 0 });
}, 60000);
