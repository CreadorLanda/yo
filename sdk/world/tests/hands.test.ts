import { expect, test } from 'bun:test';
import { Yard } from './yard';

/** A ledge that a jump does not reach, so many metres over the floor. It begins at z = 3. */
async function ledge(hands = true, top = 2.6) {
  const y = await Yard.open();
  y.box([0, top - 1.5, 5], [4, 1.5, 2]);
  y.me.hands = hands;
  y.go(0.2);
  return y;
}
const kinds = (y: Yard) => y.news.map((n) => n.kind);
/** Runs at it and jumps. */
const jumps = (t: number) => ({ z: 1, jump: t > 0.2 && t < 0.55 });

test('whoever just misses an edge hangs from it, and gets up alone', async () => {
  const y = await ledge();
  y.go(2.2, (t) => (kinds(y).includes('up') ? {} : jumps(t)));
  expect(kinds(y)).toContain('hang');
  expect(y.news.find((n) => n.kind === 'up')).toEqual({ kind: 'up', helped: false });
  expect(y.me.at.y).toBeCloseTo(2.6, 1);
  expect(y.path.some((p) => p.doing === 'hang')).toBe(true);
  // They are drawn on their way up, and never jump there.
  for (let i = 1; i < y.path.length; i++) expect(Math.abs(y.path[i].seen - y.path[i - 1].seen)).toBeLessThan(0.35);
});

test('with a hand from above they are up at once', async () => {
  const time = async (help: boolean) => {
    const y = await ledge();
    y.go(0.2, { z: 1 });
    for (let k = 0; k < 240 && !kinds(y).includes('up'); k++) {
      y.go(1 / 60, { z: 1, jump: k < 20 });
      if (help) y.me.lifted();
    }
    expect(y.news.find((n) => n.kind === 'up')).toEqual({ kind: 'up', helped: help });
    return y.t;
  };
  expect(await time(true)).toBeLessThan((await time(false)) - 0.5);
});

test('who turns away lets go, and in a world that did not ask for it nobody hangs', async () => {
  const y = await ledge();
  let hung = false;
  y.go(2.4, (t) => ((hung ||= y.me.hangs) ? { z: -1 } : jumps(t)));
  expect(hung).toBe(true);
  expect(y.me.at.y).toBeLessThan(0.1);
  const other = await ledge(false);
  other.go(2, jumps);
  expect(kinds(other)).not.toContain('hang');
  expect(other.me.at.y).toBeLessThan(0.1);
});

test('nobody hangs from what is too high, or where there is no room to get up', async () => {
  const high = await ledge(true, 4.2);
  high.go(2, jumps);
  expect(kinds(high)).not.toContain('hang');
  const roof = await ledge();
  roof.box([0, 3.6, 5], [4, 0.3, 2.4]);
  roof.go(2, jumps);
  expect(kinds(roof)).not.toContain('hang');
});

test('an edge that goes takes along whoever hangs from it', async () => {
  const y = await Yard.open();
  y.mover((t) => ({ at: { x: Math.sin(t) * 1.5, y: 1.1, z: 5 } }), [3, 1.5, 2]);
  y.me.hands = true;
  y.go(0.1);
  y.go(1.1, (t) => (y.me.hangs ? {} : jumps(t)));
  expect(y.me.hangs).toBe(true);
  const from = y.me.at.x;
  y.go(1);
  expect(y.me.hangs).toBe(true);
  expect(Math.abs(y.me.at.x - from)).toBeGreaterThan(0.1);
});

test('nobody catches what flies by', async () => {
  const y = await Yard.open();
  y.mover((t) => ({ at: { x: Math.sin(t * 3) * 3, y: 1.1, z: 5 } }), [3, 1.5, 2]);
  y.me.hands = true;
  y.go(0.1);
  // How fast it goes when they take hold of it.
  let fast = 0;
  y.go(3, (t) => {
    if (!y.me.hangs) fast = Math.abs(Math.cos(y.t * 3) * 9);
    else expect(fast).toBeLessThan(4);
    return { z: 1, jump: t % 0.9 < 0.4 };
  });
});

test('carried through the air, one goes over what is in the way and comes down on the place', async () => {
  const y = await Yard.open();
  y.box([0, 2, 5], [6, 2, 0.5]);
  y.me.carry({ x: 1, y: 0, z: 10 }, 1.2, 6);
  y.go(0.6);
  expect(y.me.at.y).toBeGreaterThan(4);
  expect(y.me.flies).toBe(true);
  y.go(0.8);
  expect(y.me.flies).toBe(false);
  expect(Math.hypot(y.me.at.x - 1, y.me.at.y, y.me.at.z - 10)).toBeLessThan(0.1);
  for (let i = 1; i < y.path.length; i++) expect(Math.hypot(y.path[i].x - y.path[i - 1].x, y.path[i].y - y.path[i - 1].y, y.path[i].z - y.path[i - 1].z)).toBeLessThan(0.7);
});

test('the river takes whoever hangs, and a push to the side gets them up as well', async () => {
  const y = await ledge();
  y.go(1.1, (t) => (y.me.hangs ? {} : jumps(t)));
  expect(y.me.hangs).toBe(true);
  y.water = y.me.at.y + 3;
  y.go(0.4);
  expect(y.me.hangs).toBe(false);
  expect(y.me.doing).toBe('swim');
  const other = await ledge();
  other.go(1.1, (t) => (other.me.hangs ? {} : jumps(t)));
  other.go(1.6, () => (kinds(other).includes('up') ? {} : { x: 1 }));
  expect(kinds(other)).toContain('up');
});
