import { FPS, type ThrowResult } from './physics';

/**
 * A throw as it is shown: it rolls in real time, slows down as the ball meets
 * the pins, and then it is said what fell. The ones worth it are seen again,
 * slowly and from close by.
 *
 * Pure, in seconds since the ball was let go, and run on the UI thread.
 */

/** Speed of the pins just after the ball gets there, and for how long. */
const SLOW = 0.3;
const SLOW_FOR = 1.15;
/** Back to real time over this long. */
const EASE = 0.25;
/** It slows down this long before they touch. */
const LEAD = 0.05;
/** The least the pins are looked at before it is said what fell. */
const LOOK = 1.9;
/** Of the lane after a ball that met nothing. */
const LOOK_AT_NOTHING = 0.25;
/**
 * The replay: how long before they touch it begins, its speed, and for how long.
 * After the blow it gathers speed, by as much as it takes to see the last pin fall.
 */
const REPLAY_LEAD = 0.16;
const REPLAY_SPEED = 0.3;
const REPLAY_SLOW = 1.5;
const REPLAY_FOR = 3.2;
const TITLE_FOR = 1.1;

export interface Script {
  /** When the ball meets the pins, in the throw's own time. Infinity when it does not, or not yet known. */
  hit: number;
  /** When it falls in the gutter instead. Infinity when it does not, or not yet known. */
  gutter: number;
  /** When it is said what fell, and when it is all over. */
  showAt: number;
  total: number;
  replay: boolean;
  /** What the replay gathers speed by. */
  haste: number;
}

/** While the throw is still being worked out. */
export const ROLLING: Script = { hit: Infinity, gutter: Infinity, showAt: Infinity, total: Infinity, replay: false, haste: 0 };

const SLOWED = SLOW_FOR * SLOW;
const EASED = (EASE * (SLOW + 1)) / 2;

/** The moment of the throw that is shown `t` seconds after letting go. */
export function simAt(t: number, hit: number): number {
  'worklet';
  const start = hit - LEAD;
  const u = t - start;
  if (!(u > 0)) return t;
  if (u < SLOW_FOR) return start + u * SLOW;
  if (u < SLOW_FOR + EASE) {
    const e = u - SLOW_FOR;
    return start + SLOWED + e * SLOW + ((1 - SLOW) * e * e) / (2 * EASE);
  }
  return start + SLOWED + EASED + (u - SLOW_FOR - EASE);
}

/** When a moment of the throw is shown: `simAt` the other way round. */
export function filmAt(sim: number, hit: number): number {
  const start = hit - LEAD;
  const s = sim - start;
  if (!(s > 0)) return sim;
  if (s < SLOWED) return start + s / SLOW;
  if (s < SLOWED + EASED) {
    const a = (1 - SLOW) / (2 * EASE);
    return start + SLOW_FOR + (Math.sqrt(SLOW * SLOW + 4 * a * (s - SLOWED)) - SLOW) / (2 * a);
  }
  return start + SLOW_FOR + EASE + (s - SLOWED - EASED);
}

/** How a throw that has been worked out will be shown. */
export function directThrow({ hitTime, fallTime, gutterTime, count }: Pick<ThrowResult, 'hitTime' | 'fallTime' | 'gutterTime' | 'count'>, replay: boolean): Script {
  const hit = hitTime > 0 ? hitTime : Infinity;
  const showAt = hitTime > 0 ? Math.max(hitTime + LOOK, filmAt(fallTime, hit) + 0.35) : count / FPS + LOOK_AT_NOTHING;
  const again = replay && hitTime > 0;
  const rest = fallTime + 0.2 - (hitTime - REPLAY_LEAD) - REPLAY_FOR * REPLAY_SPEED;
  const haste = again ? Math.max(0, rest) / (REPLAY_FOR - REPLAY_SLOW) ** 2 : 0;
  return { hit, gutter: gutterTime > 0 ? gutterTime : Infinity, showAt, total: showAt + (again ? REPLAY_FOR : TITLE_FOR), replay: again, haste };
}

export interface Cue {
  /** The moment of the throw on the lane. */
  sim: number;
  /** How fast what is seen goes by, for its motion blur. */
  rate: number;
  /** Seconds since it was said what fell; -1 before. */
  after: number;
  /** The moment of the throw that is seen again; -1 when none is. */
  replay: number;
  /** Metres the camera is knocked off by the blow. */
  shake: number;
}

export function cueAt(t: number, script: Script): Cue {
  'worklet';
  const { hit, showAt } = script;
  const u = t - hit;
  const slow = u + LEAD;
  const after = t >= showAt ? t - showAt : -1;
  if (script.replay && after >= 0) {
    const more = Math.max(0, after - REPLAY_SLOW);
    return {
      sim: simAt(t, hit),
      rate: REPLAY_SPEED + 2 * script.haste * more,
      after,
      replay: hit - REPLAY_LEAD + after * REPLAY_SPEED + script.haste * more * more,
      shake: 0,
    };
  }
  return {
    sim: simAt(t, hit),
    rate: !(slow > 0) || slow > SLOW_FOR + EASE ? 1 : slow < SLOW_FOR ? SLOW : SLOW + ((1 - SLOW) * (slow - SLOW_FOR)) / EASE,
    after,
    replay: -1,
    shake: u > 0 ? Math.exp(-u * 9) * Math.sin(u * 60) * 0.0045 : 0,
  };
}
