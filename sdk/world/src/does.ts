import type { Does, Doings } from './format.ts';
import { spin, times, type Pose, type Three, type Turn } from './physics/index.ts';
import type { V3 } from './piece.ts';

/**
 * What things do by themselves, worked out from the clock of the room and from nothing else: the same moment gives the same
 * place on every phone, and nobody has to be told where a platform is.
 */

const { PI, abs, cos, hypot, max, min, sin } = Math;
const clamp1 = (v: number) => min(1, max(0, v));
/** What is left over after whole turns, also before the beginning of time. */
const over = (v: number, by: number) => ((v % by) + by) % by;

/** From 0 to 1, in the way that it was asked for. */
export function eased(p: number, how: 'soft' | 'even' | 'snap' = 'soft'): number {
  const t = clamp1(p);
  return how === 'even' ? t : how === 'snap' ? 1 - (1 - t) ** 4 : (1 - cos(PI * t)) / 2;
}

/** How much of its way a thing has gone. `lap` counts the times that it was put back at the beginning. */
export function gone(m: NonNullable<Does['move']>, t: number): { much: number; lap: number } {
  const [on, wait] = [m.in, m.wait ?? 0];
  const now = t - (m.late ?? 0);
  if (m.way === 'once') return { much: eased(now / on, m.ease), lap: 0 };
  if (m.way === 'loop') {
    const all = on + wait;
    return { much: eased(over(now, all) / on, m.ease), lap: Math.floor(now / all) };
  }
  const p = over(now, 2 * (on + wait));
  return { much: p < on + wait ? eased(p / on, m.ease) : 1 - eased((p - on - wait) / on, m.ease), lap: 0 };
}

const AXIS = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] } as const;
export const around = (axis: 'x' | 'y' | 'z', degrees: number): Turn => {
  const [half, [x, y, z]] = [(degrees * PI) / 360, AXIS[axis]];
  return { x: x * sin(half), y: y * sin(half), z: z * sin(half), w: cos(half) };
};
/** Only the part of a turn that is around `y`: what is said in a thing's own directions does not lean with it. */
export function upright(q: Turn): Turn {
  const long = hypot(q.y, q.w) || 1;
  return { x: 0, y: q.y / long, z: 0, w: q.w / long };
}
const own = (q: Turn, by: V3): Three => spin(upright(q), { x: by[0], y: by[1], z: by[2] });

/** Whether it changes place by itself. */
export const goes = (does: Doings) => !!(does.move || does.spin || does.swing || does.opens);

/**
 * Where a thing is at a moment. `hinge` is the point that it turns around, in its own measures and already as big as it is;
 * `open` is how far its door has gone, 0 to 1.
 */
export function placed(at: Pose, does: Doings, t: number, open = 0, hinge?: Three): Pose & { lap: number } {
  let { x, y, z, q } = at;
  let lap = 0;
  const go = (by: V3, much: number) => {
    if (!much) return;
    const way = own(at.q, by);
    x += way.x * much;
    y += way.y * much;
    z += way.z * much;
  };
  if (does.move) {
    const it = gone(does.move, t);
    lap = it.lap;
    go(does.move.by, it.much);
  }
  if (does.opens) go(does.opens.by, open);
  let by: Turn | undefined;
  if (does.spin) by = around(does.spin.around ?? 'y', (360 * (t - (does.spin.late ?? 0))) / does.spin.in);
  if (does.swing) {
    const s = does.swing;
    const swings = around(s.around ?? 'z', s.angle * sin((2 * PI * (t - (s.late ?? 0))) / s.in));
    by = by ? times(by, swings) : swings;
  }
  if (by) {
    if (hinge) {
      // The hinge stays where it was, and the rest goes around it.
      const [was, is] = [spin(q, hinge), spin(times(q, by), hinge)];
      x += was.x - is.x;
      y += was.y - is.y;
      z += was.z - is.z;
    }
    q = times(q, by);
  }
  return { x, y, z, q, lap };
}

/** There, and then not: `there` is whether it can be touched, and `seen` how much of it is seen. It warns before it goes. */
export function blinks(b: NonNullable<Does['blink']>, t: number): { there: boolean; seen: number } {
  const p = over(t - (b.late ?? 0), b.on + b.off);
  if (p >= b.on) return { there: false, seen: clamp1((p - b.on - b.off + 0.35) / 0.35) * 0.3 };
  const left = b.on - p;
  const warn = min(0.6, b.on * 0.4);
  const seen = left < warn ? 0.55 + 0.35 * cos((left / warn) * PI * 6) : min(1, 0.4 + p / 0.2);
  return { there: true, seen };
}

/** Somebody stepped on it at `from`: it shakes, falls, is gone, and comes back. `drop` is in metres. */
export function crumbles(c: NonNullable<Does['crumble']>, from: number | undefined, t: number): { there: boolean; seen: number; shakes: number; drop: number } {
  const whole = { there: true, seen: 1, shakes: 0, drop: 0 };
  if (from === undefined || t < from) return whole;
  const p = t - from;
  if (p < c.after) return { ...whole, shakes: 0.35 + (0.65 * p) / c.after };
  const falls = p - c.after;
  if (falls >= c.back) return { ...whole, seen: min(1, 0.2 + (falls - c.back) / 0.25) };
  return { there: false, seen: clamp1(1 - falls / 0.7), shakes: 0, drop: 11 * falls * falls };
}

/** How long a door takes: as long as its way is, within reason. */
export const opensIn = (by: V3) => min(1.4, max(0.35, hypot(...by) / 4.5));
/** How far a door has gone. `was` is where it was when it was last told, so that one that turns back does not jump. */
export function opened(by: V3, said: { to: 0 | 1; at: number; was: number } | undefined, t: number): number {
  if (!said) return 0;
  const { to, at, was } = said;
  return was + (to - was) * eased((t - at) / (opensIn(by) * max(0.2, abs(to - was))));
}

/** What a piece does and what was written for this thing: the thing has the last word, one doing at a time. */
export function together(piece: Record<string, unknown> | undefined, thing: Doings | undefined): Doings {
  const out: Record<string, unknown> = { ...piece };
  for (const [k, v] of Object.entries(thing ?? {})) out[k] = v && typeof v === 'object' && out[k] && typeof out[k] === 'object' ? { ...(out[k] as object), ...v } : v;
  for (const k of Object.keys(out)) if (out[k] === false) delete out[k];
  return out as Doings;
}
