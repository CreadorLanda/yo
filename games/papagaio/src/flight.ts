// The rules of a flight. No drawing and no clock of its own: the same steps
// give the same flight in a test and on a phone.
import { METRE, WIDE, type Wind } from './wind';

export const STEP = 1 / 120;
/** One point of the drawing for every this many metres. */
export const EVERY = 10;

export type Flight = {
  wind: Wind;
  /** Height in metres, and across in world units. */
  m: number;
  x: number;
  vx: number;
  /** Metres a second. */
  up: number;
  /** Where the finger wants the kite. */
  want: number;
  /** 0 the line is tight, 1 it has fallen loose and the flight is over. */
  loose: number;
  /** 1 in the middle of the wind, 0 out of it. */
  held: number;
  bows: number;
  next: number;
  over: boolean;
  t: number;
  best: number;
  /** Across, every EVERY metres. */
  path: number[];
};

export type Event = { kind: 'bow'; id: number; x: number; m: number } | { kind: 'out' } | { kind: 'back' } | { kind: 'over' };

export const takeOff = (wind: Wind): Flight => ({
  wind,
  m: 0,
  x: WIDE / 2,
  vx: 0,
  up: 0,
  want: WIDE / 2,
  loose: 0,
  held: 1,
  bows: 0,
  next: 0,
  over: false,
  t: 0,
  best: 0,
  path: [WIDE / 2],
});

const EDGE = 26;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The finger moved this much across, in world units. */
export function steer(f: Flight, dx: number) {
  f.want = clamp(f.want + dx, EDGE, WIDE - EDGE);
}

export function step(f: Flight, tell?: (e: Event) => void) {
  if (f.over) return;
  const { wind } = f;
  const before = wind.middle(f.m);
  const off = Math.abs(f.x - before) / wind.half(f.m);
  const inside = off < 1;
  const wasHeld = f.held > 0.02;
  f.held = clamp(1 - (off - 0.55) / 0.5, 0, 1);

  // Out of the wind the line falls loose, faster the higher it is; back in it, it tightens.
  const patience = 1.45 - 0.7 * clamp(f.m / 2600, 0, 1);
  f.loose = clamp(f.loose + (inside ? -STEP / 0.55 : STEP / patience), 0, 1);

  const lift = wind.lift(f.m) * (inside ? 0.86 + 0.24 * f.held : 0.52 - 0.5 * f.loose);
  f.up += (lift - f.up) * (1 - Math.exp(-STEP * 5));
  f.m += f.up * STEP;
  f.t += STEP;

  // The wind takes the kite along its turns, and the finger with it.
  const drift = (wind.middle(f.m) - before) * wind.carry(f.m) * (inside ? 1 : 0.35);
  f.want = clamp(f.want + drift, EDGE, WIDE - EDGE);
  f.x += drift;
  const a = 150 * (f.want - f.x) - 22 * f.vx;
  f.vx += a * STEP;
  f.x = clamp(f.x + f.vx * STEP, EDGE - 8, WIDE - EDGE + 8);

  if (tell && wasHeld !== f.held > 0.02) tell({ kind: f.held > 0.02 ? 'back' : 'out' });

  for (;;) {
    const b = wind.bow(f.next);
    if (f.m * METRE < b.m * METRE - 34) break;
    const dy = (f.m - b.m) * METRE;
    if (Math.hypot(f.x - b.x, dy) < 36) {
      f.bows++;
      f.next++;
      f.loose = Math.max(0, f.loose - 0.25);
      tell?.({ kind: 'bow', id: b.id, x: b.x, m: b.m });
    } else if (dy > 34) f.next++;
    else break;
  }

  if (f.m > f.best) f.best = f.m;
  while (f.path.length * EVERY <= f.best) f.path.push(f.x);
  if (f.loose >= 1) {
    f.over = true;
    tell?.({ kind: 'over' });
  }
}

/** Steps are all of one size, and frames are not. Where the last two steps were, for a picture between them. */
export type Clock = { left: number; was: [m: number, x: number]; now: [m: number, x: number] | null };
export const clock = (f: Flight): Clock => ({ left: 0, was: [f.m, f.x], now: null });

/** Puts the kite back where the last step left it. */
export function land(f: Flight, c: Clock) {
  if (c.now) [f.m, f.x] = c.now;
  c.now = null;
}
/** Goes on for `dt`, and leaves the kite where it is to be seen: between the last two steps. */
export function advance(f: Flight, c: Clock, dt: number, each?: () => void, tell?: (e: Event) => void) {
  land(f, c);
  c.left += dt;
  while (c.left >= STEP && !f.over) {
    c.left -= STEP;
    c.was = [f.m, f.x];
    step(f, tell);
    each?.();
  }
  if (f.over) return;
  const k = c.left / STEP;
  c.now = [f.m, f.x];
  f.m = c.was[0] + (f.m - c.was[0]) * k;
  f.x = c.was[1] + (f.x - c.was[1]) * k;
}
