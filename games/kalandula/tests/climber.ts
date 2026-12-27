import type { Phone, Test } from '@zwosocial/world/testing';
import type { Thing } from '@zwosocial/world';
import { foot, head, type V3 } from './places';

/**
 * Somebody with good eyes and ordinary hands, who goes up a way that is given: a list of things, one after the other. They look
 * where the next one is going to be, and jump when they would come down on it. What cannot be done with that cannot be done.
 */
const { hypot, abs, max } = Math;
/** Metres a second, up and down, as the kit has them. */
const [UP, RISE, FALL, RUN] = [8, 20, 30, 6.2];
/** How long a full jump is in the air until it comes down so much higher, or -1. */
const flight = (dy: number) => (dy > 1.55 ? -1 : UP / RISE + Math.sqrt((2 * (1.6 - dy)) / FALL));

export type Climb = { seconds: number; falls: number; hangs: number; swept?: boolean };
export type Way = {
  phone: Phone;
  wait: Test['wait'];
  /** From where they begin, and what they go over: the last one is where they want to be. */
  start: V3;
  steps: readonly Thing[];
  end: V3;
  /** What swings over the way, and the clock that it goes by. */
  hammers?: readonly Thing[];
  time?: () => number;
  /** In the game itself the river brings them back, and whoever calls sees to where. */
  river?: boolean;
};

const FRAME = 1 / 30;

/** Goes all the way, again from the start of it after each fall. Fails if it takes too long. */
export async function climbs({ phone, wait, start, steps, end, hammers = [], time = () => 0, river = false }: Way, most = 60, tries = 4): Promise<Climb> {
  const { me } = phone;
  let [seconds, falls, hangs, hung] = [0, 0, 0, false];
  const tick = async () => {
    await wait(FRAME);
    seconds += FRAME;
    const now = me.state === 'hang';
    if (now && !hung) hangs++;
    hung = now;
    if (seconds > most) throw new Error(`still on the way after ${most} s, with ${falls} falls, at ${me.at.map((v) => v.toFixed(1))}`);
  };
  const on = (i: number) => (i >= steps.length ? { at: end, r: 2.1 } : foot(steps[i], 'on', me.at));
  const off_ = (i: number, to: V3) => (i < 0 ? { at: start, r: 2 } : foot(steps[i], 'off', me.at, to));
  const stands = () => ['stand', 'walk', 'run'].includes(me.state);
  const fell = new Map<string, number>();
  let low = start[1];
  let heading = 0;
  for (let i = 0; i <= steps.length; ) {
    const [to, from] = [steps[i], steps[i - 1]];
    const speed = trackOf(() => on(i).at);
    let there = false;
    let jumped = false;
    for (let k = 0; !there; k++) {
      const target = on(i);
      const goal = target.at;
      const v = speed();
      const at = me.at;
      const here = off_(i - 1, goal);
      // They fell: from the beginning of it.
      if (at[1] < low - 6 || me.state === 'swim') {
        falls++;
        if (river) return { seconds, falls, hangs, swept: true };
        const hop = `${from?.id ?? 'the ledge'} and ${to?.id ?? 'the next ledge'}`;
        fell.set(hop, (fell.get(hop) ?? 0) + 1);
        if (fell.get(hop)! >= tries) throw new Error(`falls again and again between ${hop}`);
        me.put(start, 0);
        await wait(0.4);
        seconds += 1.5;
        i = 0;
        low = start[1];
        there = true;
        break;
      }
      const it = to ? to.piece : '';
      const flat = hypot(goal[0] - at[0], goal[2] - at[2]);
      const dy = goal[1] - at[1];
      const t = flight(dy);
      // Where it will be when they come down.
      const then: V3 = t > 0 ? [goal[0] + v[0] * t, goal[1] + v[1] * t, goal[2] + v[2] * t] : goal;
      const far = hypot(then[0] - at[0], then[2] - at[2]);
      const reach = t > 0 ? RUN * t * 0.93 : 0;
      const aim = it === 'rope.climb' || (it === 'gust' && to) ? goal : then;
      const rope = it === 'rope.climb' || (from?.piece === 'rope.climb' && me.state === 'climb');
      if (me.state === 'climb' && !rope) phone.go(goal, 'run', 0.15);
      // On the rim of it already: one step, and no waiting for what swings behind them.
      else if (to && stands() && abs(dy) < 0.3 && flat < target.r + 0.8 && !/swing|wheel|lily|leaf/.test(it)) phone.go(goal, 'walk', 0.1);
      else if (rope) {
        // A rope is held on to by going at it, and one goes up by going on.
        if (me.state !== 'climb') heading = (Math.atan2(goal[0] - at[0], goal[2] - at[2]) * 180) / Math.PI;
        phone.push(heading);
        if (me.state !== 'climb' && stands() && flat < 2.6 && !jumped) {
          phone.jump(0.3);
          jumped = true;
        }
        if (me.state === 'climb' && it === 'rope.climb') {
          i++;
          there = true;
        }
        if (stands() && jumped && k > 40) jumped = false;
      } else if (from?.piece === 'gust' && !stands()) {
        // In the air that goes up: until they are over where they want to go.
        if (at[1] > goal[1] + 0.35) phone.go(aim, 'run', 0.2);
        else phone.go([here.at[0], at[1], here.at[2]], 'walk', 0.1);
      } else if (!stands() && from && /mushroom|spring/.test(from.piece) && me.state === 'jump' && at[1] < goal[1] - 0.2) {
        // Up first, and over it only when they are high enough.
        const side = hypot(goal[0] - at[0], goal[2] - at[2]);
        phone.go(goal, side > target.r + 1.4 ? 'run' : 'walk', 0.2);
      } else if (stands() || me.state === 'hang') {
        const off = hypot(at[0] - here.at[0], at[2] - here.at[2]);
        const edge = here.r;
        // What goes is waited for, and on what carries them they stay until the next one is near enough.
        const rides = !!from && /swing|wheel/.test(from.piece);
        const waits = abs(v[0]) + abs(v[2]) > 0.4 || /swing|wheel/.test(it) || rides;
        // Where a log swings through the gap, one waits a step away from the edge.
        const log = hammers.some((h) => hypot(h.at[0] - (at[0] + goal[0]) / 2, h.at[2] - (at[2] + goal[2]) / 2) < 1.2);
        // A thing that goes is waited for near the edge. One that stands still is jumped to on the run.
        const lands = (far < reach + target.r * 0.55 || (k > 60 && far < 5 && !log)) && (far > 0.6 || dy > 0.5) && t > 0;
        const ready = from?.piece !== 'log' ? off > edge * 0.45 || from === undefined || lands : off < edge * 1.4;
        // Nobody jumps while a log comes through the gap: all of the way over it has to be free.
        const safe = hammers.every((h) =>
          [0.1, 0.3, 0.5, 0.7, 0.9, 1.1].every((s) => {
            const [x, y, z] = head(h, time() + s);
            const u = Math.min(1, s / 0.8);
            return hypot(x - at[0] - (goal[0] - at[0]) * u, z - at[2] - (goal[2] - at[2]) * u) > 1.55 || abs(y - at[1] - 1 - dy * u) > 2.2;
          }),
        );
        const springs = /mushroom|spring|gust/.test(it) ? dy < 1.4 : true;
        if (lands && ready && springs && safe && (!waits || far < reach) && !me_is(me.state)) {
          phone.go(aim, 'run', 0.15);
          if (off > edge * 0.35 || far < reach * 0.8 || k > 25) phone.jump(0.35);
        } else {
          const way = hypot(goal[0] - here.at[0], goal[2] - here.at[2]) || 1;
          // On a log one goes to its far end first, and jumps from there.
          const lean = rides || from?.piece === 'log' ? 0.3 : log ? -0.1 : 0.62;
          const [ex, ez] = [here.at[0] + ((goal[0] - here.at[0]) / way) * edge * lean, here.at[2] + ((goal[2] - here.at[2]) / way) * edge * lean];
          if (me.state === 'hang' || (!waits && safe && !log && from?.piece !== 'log')) phone.go(goal, 'run', 0.15);
          else phone.go([ex, at[1], ez], from?.piece === 'log' ? 'run' : 'walk', 0.12);
        }
      } else phone.go(aim, 'run', 0.12);
      await tick();
      const p = me.at;
      const now = on(i).at;
      const inside = hypot(p[0] - now[0], p[2] - now[2]) < target.r * 1.15;
      const threw = to && /mushroom|spring/.test(it) && me.state === 'jump' && p[1] > now[1] + 0.3 && inside;
      if (threw || (it === 'gust' && inside && p[1] > to.at[1] + 1) || (stands() && inside && abs(p[1] - now[1]) < 0.75)) {
        there = true;
        low = max(start[1], now[1]);
        i++;
      }
    }
  }
  return { seconds, falls, hangs };
}
const me_is = (state: string) => state === 'hang';
/** How fast something goes, from where it was in the picture before. */
function trackOf(where: () => V3) {
  let was = where();
  return (): V3 => {
    const is = where();
    const v = is.map((n, k) => (n - was[k]) / FRAME) as V3;
    was = is;
    return v.map((n) => (abs(n) > 12 ? 0 : n)) as V3;
  };
}
