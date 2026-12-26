import { expect, test } from 'bun:test';
import { Eyes, type Subject } from '../src/camera';
import { LAND, STILL, Physics } from '../src/physics';
import type { V3 } from '../src/piece';

const somebody = (more: Partial<Subject> = {}): Subject => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, turn: 0, size: 1, stands: true, ...more });
async function set(things: { at: V3; half: V3 }[] = []) {
  const p = await Physics.open();
  const floor = p.body('still', { x: 0, y: -0.5, z: 0 });
  p.part(floor, LAND, { kind: 'box', half: [100, 0.5, 100] });
  for (const { at, half } of things) p.part(p.body('still', { x: at[0], y: at[1], z: at[2] }), STILL, { kind: 'box', half });
  p.step();
  return new Eyes(p, (w) => (Array.isArray(w) ? (w as V3) : [0, 0, 0]), false);
}
const go = (e: Eyes, seconds: number, who: (t: number) => Subject, each?: (s: Subject) => void) => {
  for (let i = 0; i < seconds * 60; i++) {
    const s = who(i / 60);
    e.update(1 / 60, s, 0.46);
    each?.(s);
  }
};
const far = (e: Eyes, s: { x: number; y: number; z: number }) => Math.hypot(e.at.x - s.x, e.at.y - s.y - 1.4, e.at.z - s.z);

test('it stands behind, looks at the person, and stays with them while they run', async () => {
  const e = await set();
  go(e, 1, () => somebody());
  expect(e.at.z).toBeLessThan(-4.5);
  expect(e.at.y).toBeGreaterThan(1.8);
  let most = 0;
  go(e, 3, (t) => somebody({ z: t * 6.2, vz: 6.2 }), (s) => (most = Math.max(most, far(e, s))));
  expect(most).toBeLessThan(7);
  // It looks a little ahead of whoever runs.
  expect(e.to.z).toBeGreaterThan(3 * 6.2);
});

test('a jump is seen going up, and does not take the camera with it', async () => {
  const e = await set();
  go(e, 1, () => somebody());
  const before = e.at.y;
  let high = 0;
  go(e, 0.72, (t) => somebody({ y: 8 * t - 11 * t * t, vy: 1, stands: false }), () => (high = Math.max(high, e.at.y)));
  expect(high - before).toBeLessThan(0.15);
});

test('never on the other side of a wall', async () => {
  const e = await set([{ at: [0, 2, -3], half: [10, 2, 0.1] }]);
  go(e, 1.5, () => somebody());
  expect(e.at.z).toBeGreaterThan(-3);
  // Not even while the thumb turns it all around.
  go(e, 4, (t) => {
    e.turn(3, Math.sin(t * 3));
    return somebody({ z: -1.5 });
  }, () => expect(e.at.z > -2.95).toBe(true));
});

test('around what is between them, by itself', async () => {
  const e = await set([{ at: [0.3, 2, -2.5], half: [0.5, 2, 0.5] }]);
  go(e, 0.05, () => somebody());
  const yaw = e.yaw;
  go(e, 3, () => somebody());
  expect(Math.abs(e.yaw - yaw)).toBeGreaterThan(8);
  expect(far(e, { x: 0, y: 0, z: 0 })).toBeGreaterThan(4.5);
});

test('the thumb has it at once, and it goes back behind the person only when they run and nobody touches it', async () => {
  const e = await set();
  go(e, 1, () => somebody());
  e.turn(90, 0);
  const at = e.yaw;
  go(e, 4, () => somebody());
  expect(e.yaw).toBe(at);
  e.turn(0, 0);
  go(e, 1, (t) => somebody({ z: t * 6, vz: 6 }));
  expect(Math.abs(e.yaw - at)).toBeLessThan(2);
  go(e, 6, (t) => somebody({ z: 6 + t * 6, vz: 6 }));
  expect(Math.abs(e.yaw)).toBeLessThan(20);
});

test('from the side, from above, out of the eyes, from one place', async () => {
  const e = await set();
  e.side({ far: 10, from: 180 });
  go(e, 1, () => somebody({ x: 4 }));
  expect(e.at.z).toBeCloseTo(-10, 0);
  expect(((e.ahead % 360) + 360) % 360).toBe(0);
  e.above({ far: 20 });
  go(e, 1, () => somebody());
  expect(e.at.y).toBeGreaterThan(17);
  e.first();
  go(e, 1, () => somebody());
  expect(e.at.y).toBeCloseTo(1.42, 1);
  e.still([5, 6, 7], [0, 1, 0]);
  go(e, 0.1, () => somebody());
  expect([e.at.x, e.at.y, e.at.z]).toEqual([5, 6, 7]);
});

test('through places, and back to what it was', async () => {
  const e = await set();
  let done = false;
  void e.path([[0, 5, -10], [5, 5, 0], [0, 5, 10]], { in: 2, to: [0, 0, 0] }).then(() => (done = true));
  const seen: V3[] = [];
  go(e, 1.99, () => somebody(), () => seen.push([e.at.x, e.at.y, e.at.z]));
  expect(seen[0][2]).toBeCloseTo(-10, 0);
  expect(Math.max(...seen.map((p) => p[0]))).toBeGreaterThan(4.8);
  const steps = seen.slice(1).map((p, i) => Math.hypot(p[0] - seen[i][0], p[2] - seen[i][2]));
  expect(Math.max(...steps)).toBeLessThan(0.35);
  go(e, 0.1, () => somebody());
  await Promise.resolve();
  expect(done).toBe(true);
  expect(e.mode).toBe('follow');
});

test('a tall phone sees as much to the sides as it needs, and a wide one is not a keyhole', async () => {
  const e = await set();
  const across = (wide: number) => {
    for (let i = 0; i < 240; i++) e.update(1 / 60, somebody(), wide);
    return (2 * Math.atan(Math.tan((e.fov * Math.PI) / 360) * wide) * 180) / Math.PI;
  };
  expect(across(0.46)).toBeGreaterThan(33);
  expect(across(2.1)).toBeGreaterThan(80);
});
