import { expect, test } from 'bun:test';
import { Vector3 } from 'three';
import { STEP } from '../src/physics';
import { SIZE } from '../src/seen/body';
import type { Cast, Now } from '../src/seen';
import { Rig } from '../src/seen/rig';
import { DOINGS, pack, unpack } from '../src/track';
import { PACE } from '../src/walk';
import { Yard } from './yard';

const ahead = { z: 1 };
const open = async () => {
  const y = await Yard.open();
  y.me.tumbles = true;
  y.go(0.3);
  return y;
};

test('a dive goes further than a jump, flat, and they get up again by themselves', async () => {
  const y = await open();
  y.go(1, ahead);
  const from = y.me.at.z;
  y.me.dive();
  y.go(STEP * 2, ahead);
  expect(y.me.doing).toBe('dive');
  expect(y.me.helpless).toBe(true);
  // Until they come down, whatever the thumb asks, they go on.
  y.go(0.3, { x: 1 });
  expect(Math.abs(y.me.v.x)).toBeLessThan(0.8);
  y.go(1.3, ahead);
  expect(y.me.at.z - from).toBeGreaterThan(5);
  expect(y.me.doing).toBe('run');
  expect(y.me.helpless).toBe(false);
});

test('off their feet they roll until they have stopped, and not for ever', async () => {
  const y = await open();
  y.go(1, ahead);
  y.me.push({ x: 0, y: 4, z: 5 });
  y.me.tumble(0.7);
  y.go(0.2, ahead);
  expect(y.me.doing).toBe('tumble');
  const seen = new Set<string>();
  for (let t = 0; t < 4; t += 0.1) {
    y.go(0.1);
    seen.add(y.me.doing);
  }
  expect(seen).toContain('tumble');
  expect(y.me.doing).toBe('stand');
});

test('where a world does not ask for it nobody dives, and nobody is thrown over', async () => {
  const y = await Yard.open();
  y.go(0.3);
  y.me.dive();
  y.me.tumble(1);
  y.go(0.1);
  expect(y.me.doing).toBe('stand');
  expect(y.me.helpless).toBe(false);
});

test('nobody dives twice in the air, and put somewhere else they stand', async () => {
  const y = await open();
  y.me.dive();
  y.go(0.1);
  const fast = y.me.v.z;
  y.me.dive();
  expect(y.me.v.z).toBeCloseTo(fast, 5);
  y.me.tumble(1);
  y.me.put({ x: 0, y: 0, z: 0 });
  y.go(0.1);
  expect(y.me.doing).toBe('stand');
  expect(PACE.run).toBe(6.2);
});

test('the others are told of it', () => {
  for (const doing of ['dive', 'tumble'] as const) {
    const it = { t: 1, x: 1, y: 2, z: 3, turn: 10, vx: 0, vy: 0, vz: 1, doing, on: -1, put: 0, floor: 0 };
    expect(unpack(pack(it))!.doing).toBe(doing);
  }
  // Numbers that were there keep their place: they travel.
  expect(DOINGS.slice(0, 11)).toEqual(['stand', 'walk', 'run', 'jump', 'fall', 'swim', 'climb', 'sit', 'ride', 'out', 'hang']);
});

const small: Pick<Cast, 'bones' | 'pose' | 'stride'> = {
  bones: { ...SIZE, root: 0.42, spine: 0.49, chest: 0.62, neck: 0.785, head: 1.065, shoulderX: 0.165, shoulderY: 0.705, upper: 0.185, fore: 0.14, hipX: 0.105, hipY: 0.345, thigh: 0.134, shin: 0.13, ankle: 0.085, toeZ: 0.13 },
  pose: { lar: 0.42, rar: 0.42 },
  stride: 0.7,
};
test('somebody with short legs walks, runs, dives and rolls with every bone where a bone can be', () => {
  const rig = new Rig(0.4, undefined, small);
  const now: Now = { at: new Vector3(), turn: 0, doing: 'stand', speed: 0, rise: 0, floor: 0 };
  let lowest = Infinity;
  for (const [doing, speed] of [['stand', 0], ['walk', 2.6], ['run', 6.2], ['dive', 7], ['tumble', 5], ['tumble', 0], ['stand', 0]] as const)
    for (let t = 0; t < 1.2; t += 1 / 60) {
      Object.assign(now, { doing, speed });
      now.at.z += speed / 60;
      rig.update(1 / 60, now);
      expect(rig.out.every(Number.isFinite)).toBe(true);
      // The head is never far from the body, and hardly ever in the ground.
      expect(rig.headNow[1]).toBeLessThan(1.9);
      expect(Math.hypot(rig.headNow[0] - now.at.x, rig.headNow[2] - now.at.z)).toBeLessThan(1.3);
      lowest = Math.min(lowest, rig.headNow[1]);
      for (const i of [0, 1]) expect(rig.feetAt(i)[1]).toBeGreaterThan(-0.3);
    }
  expect(lowest).toBeGreaterThan(-0.25);
  // And at the end they stand again, on both feet.
  expect(rig.headNow[1]).toBeGreaterThan(0.9);
});
