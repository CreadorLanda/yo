import type { Item } from '../item.ts';
import type { Game } from '../game.ts';
import { LAND, LOOSE, SOLID } from '../physics/index.ts';
import type { V3 } from '../piece.ts';

/**
 * Goes over some things of a world, one after the other, as somebody would who has done it before: runs, jumps where the
 * ground ends, waits for what is on its way, and goes on from where they are put back when they fall.
 */
export type Through = { arrived: boolean; falls: number; seconds: number; /** How many of them they got to. */ got: number };
type Legs = { game: Game; at: V3; go(to: V3, how: 'walk' | 'run', near: number): void; push(degrees: number, much: number): void; stop(): void; jump(held?: number): void };

/** A running jump goes further than this, and nobody waits for more. */
const LEAP = 3.6;
const HIGH = 1.5;
const EYES = 1 / 30;

/** The nearest place on top of a thing, so much in from its edge, and how far it is. */
function nearest(it: Item, from: V3, edge = 0.45): { at: V3; far: number } {
  const [sx, , sz] = it.game.pieces[it.piece].size;
  const a = (it.turn * Math.PI) / 180;
  const [dx, dz] = [from[0] - it.at[0], from[2] - it.at[2]];
  const [x, z] = [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)];
  const hold = (v: number, half: number) => Math.max(-half, Math.min(half, v));
  const [u, w] = [hold(x, Math.max(0.1, (sx * it.size[0]) / 2 - edge)), hold(z, Math.max(0.1, (sz * it.size[2]) / 2 - edge))];
  const at: V3 = [it.at[0] + u * Math.cos(a) + w * Math.sin(a), it.at[1], it.at[2] - u * Math.sin(a) + w * Math.cos(a)];
  return { at, far: Math.hypot(at[0] - from[0], at[2] - from[2]) };
}

export async function through(p: Legs, which: string, wait: (seconds: number) => Promise<void>, most: number): Promise<Through> {
  const { game } = p;
  const way = game.all(which) as Item[];
  if (!way.length) throw new Error(`There is nothing here with the name or the tag "${which}".`);
  const began = game.time;
  const { walker } = game.me as unknown as { walker: { ground: { body: number } | null; v: { y: number } } };
  let [n, falls, was] = [0, 0, [...p.at] as V3];
  const end = (arrived: boolean): Through => ({ arrived, falls, seconds: Math.round((game.time - began) * 10) / 10, got: n });
  while (game.time - began < most) {
    const { at } = p;
    // Nobody runs this far between two looks: they were put back.
    if (Math.hypot(at[0] - was[0], at[2] - was[2]) > 1.5) falls++;
    was = [...at];
    // Right after a bounce their feet are still on what threw them.
    const ground = walker.v.y > 2 ? null : walker.ground;
    const on = way.findIndex((it) => it.body >= 0 && it.body === ground?.body);
    if (on === way.length - 1) return end(true);
    if (on >= 0) n = on + 1;
    else if (ground) {
      // On something else, or put back: on from what is nearest.
      const near = way.map((it, i) => ({ i, far: nearest(it, at).far + Math.abs(it.at[1] - at[1]) })).sort((a, b) => a.far - b.far)[0];
      const over = nearest(way[near.i], at).far < 0.3 && at[1] > way[near.i].at[1];
      if (near.i > n || near.i < n - 1 || over) n = Math.min(way.length - 1, near.i + (over ? 1 : 0));
    }
    else if (walker.v.y > 4) {
      // What throws them was never stood on, and it may be on the way before its turn came.
      const threw = way.findIndex((it, i) => i >= n && it.what.bounce && nearest(it, at).far < 0.6);
      if (threw >= 0) n = Math.min(way.length - 1, threw + 1);
    }
    const to = way[n];
    const last = nearest(to, at);
    const middle = to.at;
    // Straight ahead where it is wide, and to its middle once there.
    const goal: V3 = last.far > 0.3 ? [(last.at[0] * 2 + middle[0]) / 3, middle[1], (last.at[2] * 2 + middle[2]) / 3] : [...middle];
    const [dx, dz] = [goal[0] - at[0], goal[2] - at[2]];
    const far = Math.hypot(dx, dz) || 1;
    const [x, z] = [at[0] + (dx / far) * 0.75, at[2] + (dz / far) * 0.75];
    const ends = !game.physics.ray({ x, y: at[1] + 0.6, z }, { x: 0, y: -1, z: 0 }, 1.5, LAND | (SOLID & ~LOOSE));
    const up = to.at[1] - at[1];
    if (ground && up > 0.4 && up < HIGH && nearest(to, at, 0.1).far < 1.4) {
      // It is over there and higher, with ground all the way: up on it before one is under it.
      p.go(goal, 'run', 0.2);
      p.jump(0.45);
    } else if (ground && ends) {
      const reach = nearest(to, at, 0.1).far < LEAP + Math.max(0, at[1] - to.at[1]) * 0.4 && to.at[1] - at[1] < HIGH;
      if (reach) {
        p.go(goal, 'run', 0.2);
        p.jump(0.45);
      } else p.stop();
    } else p.go(goal, 'run', 0.2);
    await wait(EYES);
  }
  return end(false);
}
