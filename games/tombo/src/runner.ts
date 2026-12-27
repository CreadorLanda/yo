import type { Bot, Person, World } from '@zwosocial/world';
import { ARENA, arms, sheetAt, WAY } from './bairro';

/**
 * Those who play by themselves. Each has a skill of their own, 0 to 1: how fast, how well they wait, how near the edge they jump,
 * and how far they look around in the final. They are not told where anybody will be, and they fall as people do.
 */
export type Doing = 'race' | 'final' | 'nothing';
type Stick = { x: number; z: number; jump?: boolean };

export function plays(bot: Bot, world: World, skill: number, luck: () => number, what: () => Doing) {
  const race = racer(bot, world, skill, luck);
  const last = survivor(bot, world, skill, luck);
  bot.steer((dt) => {
    const now = what();
    if (now === 'race') return race(dt);
    race.again();
    return now === 'final' ? last(dt) : { x: 0, z: 0 };
  });
}

function racer(bot: Bot, world: World, skill: number, luck: () => number) {
  let k = 0,
    off = 0,
    held = 0,
    still = 0,
    brave = false,
    best = Infinity,
    stuck = 0,
    side = luck() < 0.5 ? 1 : -1,
    angry = 3 + luck() * 8;
  const fresh = () => {
    off = (luck() - 0.5) * 2;
    brave = luck() < 0.34 - skill * 0.32;
    best = Infinity;
    stuck = 0;
  };
  fresh();
  const drive = (dt: number): Stick => {
    const [x, , z] = bot.at,
      t = world.time;
    // Back at the last place, or thrown on ahead: the way goes on from there.
    while (k > 0 && WAY[k - 1].at[2] > z + 1.5) k--, WAY[k].both && luck() < 0.1 && (side = -side);
    while (k < WAY.length - 1 && WAY[k].at[2] < z - 0.6 && !WAY[k].jump) k++, fresh();
    const goal = (n: number) => (WAY[n].x ? WAY[n].x!(t) : WAY[n].at[0] * (WAY[n].both ? side : 1)) + off * (WAY[n].wide ?? 0.4);
    const step = WAY[k],
      far = Math.hypot(goal(k) - x, step.at[2] - z);
    held = Math.max(0, held - dt);
    if (far < best - 0.05) [best, stuck] = [far, 0];
    else stuck += dt;
    // On something that moves one gets to its edge, and waits there.
    if (far < (step.jump ? 0.42 : 0.6) || (step.jump && z > step.at[2])) {
      if (step.clear && !brave && still < 5 && !step.clear(t, x)) {
        still += dt;
        stuck = 0;
        return step.x ? { x: Math.max(-1, Math.min(1, (goal(k) - x) * 1.5)), z: Math.max(-0.4, Math.min(0.4, step.at[2] - z)) } : { x: 0, z: 0 };
      }
      still = 0;
      if (step.jump) held = 0.42;
      if (k < WAY.length - 1) k++;
      fresh();
    }
    // Over an arm that comes round, if they see it in time.
    if (bot.state !== 'jump' && bot.state !== 'fall' && !brave && arms(t + 0.17 + (1 - skill) * 0.06, bot.at)) held = Math.max(held, 0.3);
    if (stuck > 1.6) [held, stuck, off] = [0.35, 0, (luck() - 0.5) * 2];
    // Somebody is right ahead, and one is in a mood for it.
    angry -= dt;
    if (angry < 0 && !step.jump && !step.clear) {
      angry = 5 + luck() * 9;
      if (ahead(bot, world)) bot.dive();
    }
    const [dx, dz] = [goal(k) - x, WAY[k].at[2] - z],
      long = Math.hypot(dx, dz) || 1,
      fast = 0.88 + skill * 0.12;
    return { x: (dx / long) * fast, z: (dz / long) * fast, jump: held > 0 };
  };
  return Object.assign(drive, {
    again() {
      k = 0;
      held = still = 0;
    },
  });
}

/** Whether somebody is where a dive would go. */
function ahead(bot: Bot, world: World): Person | null {
  const [x, y, z] = bot.at,
    a = (bot.turn * Math.PI) / 180;
  for (const who of world.people) {
    if (who.isOut || Math.abs(who.at[1] - y) > 1) continue;
    const [dx, dz] = [who.at[0] - x, who.at[2] - z],
      far = Math.hypot(dx, dz);
    if (far > 1 && far < 3.2 && (dx * Math.sin(a) + dz * Math.cos(a)) / far > 0.92) return who;
  }
  return null;
}

const MIDDLE = (ARENA.side - 1) / 2;
/** In the final: always on to a sheet that is whole, with others beside it, and over a hole if there is no other way. */
function survivor(bot: Bot, world: World, skill: number, luck: () => number) {
  let to: [number, number] | null = null,
    think = 0,
    held = 0,
    angry = 2 + luck() * 6;
  const place = (v: number, from: number) => Math.round((v - from) / ARENA.each + MIDDLE);
  const whole = (f: number, i: number, j: number) => !!world.find(sheetAt(f, i, j))?.there;
  return (dt: number): Stick => {
    const [x, y, z] = bot.at,
      f = Math.max(0, Math.min(ARENA.floors - 1, Math.round((ARENA.at[1] - y) / ARENA.down))),
      i = place(x, ARENA.at[0]),
      j = place(z, ARENA.at[2]);
    held = Math.max(0, held - dt);
    think -= dt;
    if (think <= 0 || !to) {
      think = 0.16 + (1 - skill) * 0.2;
      let top = -Infinity;
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          const far = Math.hypot(a, b);
          if (!far || far > 2.3 || !whole(f, i + a, j + b)) continue;
          let near = 0;
          for (const [c, d] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) near += +whole(f, i + a + c, j + b + d);
          const score = near * (0.3 + skill * 0.4) - far * 1.1 - (far > 1.5 ? 1.2 : 0) + luck() * (2.4 - skill * 1.6) + (to && to[0] === i + a && to[1] === j + b ? 0.9 : 0);
          if (score > top) [top, to] = [score, [i + a, j + b]];
        }
    }
    if (!to) return { x: 0, z: 0 };
    const [dx, dz] = [(to[0] - MIDDLE) * ARENA.each + ARENA.at[0] - x, (to[1] - MIDDLE) * ARENA.each + ARENA.at[2] - z],
      long = Math.hypot(dx, dz) || 1;
    // What is a metre ahead is not there: over it.
    if (long > 1 && !whole(f, place(x + (dx / long) * 1.1, ARENA.at[0]), place(z + (dz / long) * 1.1, ARENA.at[2]))) held = Math.max(held, 0.36);
    if (long < 0.5) think = 0;
    angry -= dt;
    if (angry < 0) {
      angry = 4 + luck() * 7;
      if (luck() < 0.3 + skill * 0.4 && ahead(bot, world)) bot.dive();
    }
    return { x: dx / long, z: dz / long, jump: held > 0 };
  };
}
