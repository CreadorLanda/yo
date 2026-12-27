import type { Three, Turn } from './physics/index.ts';
import type { Doing } from './seen.ts';

/**
 * How somebody on another phone moves, played back a moment later. Each moment says when it was, on the clock of the room, and
 * how fast they were going, so what is drawn is the curve that they went along and not lines between points, however late or
 * uneven the news of it comes.
 */

export const DOINGS: readonly Doing[] = ['stand', 'walk', 'run', 'jump', 'fall', 'swim', 'climb', 'sit', 'ride', 'out', 'hang', 'dive', 'tumble'];

export type Moment = Three & {
  /** Seconds, on the clock of the room. */
  t: number;
  turn: number;
  vx: number;
  vy: number;
  vz: number;
  doing: Doing;
  /** What they stand on, if it moves: then the place and the speed are said from it. The number of the thing, or -1. */
  on: number;
  /** Goes up each time that they are put somewhere else: nobody is to be seen flying there. */
  put: number;
  /** How high the ground under them is, below them. */
  floor: number;
};

const int = (v: number, much: number) => Math.round(v * much);
/** Numbers without a point: short to say, and exact to half a centimetre. */
export const pack = (m: Moment): number[] => [int(m.t, 1000), int(m.x, 200), int(m.y, 200), int(m.z, 200), int((((m.turn % 360) + 360) % 360), 1), int(m.vx, 20), int(m.vy, 20), int(m.vz, 20), DOINGS.indexOf(m.doing), m.on, m.put % 8, int(Math.min(30, m.floor), 20)];
/** What somebody else's phone said, if it can be. */
export function unpack(v: unknown): Moment | null {
  if (!Array.isArray(v) || v.length < 12 || !v.every((n) => typeof n === 'number' && isFinite(n))) return null;
  const [t, x, y, z, turn, vx, vy, vz, doing, on, put, floor] = v as number[];
  if (Math.abs(x) > 1e6 || Math.abs(y) > 1e6 || Math.abs(z) > 1e6 || Math.abs(vx) > 4000 || Math.abs(vy) > 4000 || Math.abs(vz) > 4000 || !DOINGS[doing] || !Number.isInteger(on) || on < -1) return null;
  return { t: t / 1000, x: x / 200, y: y / 200, z: z / 200, turn: ((turn % 360) + 360) % 360, vx: vx / 20, vy: vy / 20, vz: vz / 20, doing: DOINGS[doing], on, put, floor: Math.max(0, floor / 20) };
}

/** Where a thing that moves is now: for whoever stands on it. */
export type Carrier = (on: number) => { x: number; y: number; z: number; q: Turn } | null;
const KEPT = 24;
/** Nobody is drawn further ahead than this of what is known of them. */
const AHEAD = 0.22;

/** One value of a curve through two points with a speed at each. */
function curve(p: number, vp: number, q: number, vq: number, u: number, dt: number) {
  const [u2, u3] = [u * u, u * u * u];
  return (2 * u3 - 3 * u2 + 1) * p + (u3 - 2 * u2 + u) * dt * vp + (3 * u2 - 2 * u3) * q + (u3 - u2) * dt * vq;
}
const turnOf = (a: number, b: number, u: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * u;

/** How somebody goes at a moment between two that are known. */
export function between(a: Moment, b: Moment, t: number): Moment {
  const dt = b.t - a.t;
  const u = (t - a.t) / dt;
  return {
    t,
    x: curve(a.x, a.vx, b.x, b.vx, u, dt),
    y: curve(a.y, a.vy, b.y, b.vy, u, dt),
    z: curve(a.z, a.vz, b.z, b.vz, u, dt),
    turn: turnOf(a.turn, b.turn, u),
    vx: a.vx + (b.vx - a.vx) * u,
    vy: a.vy + (b.vy - a.vy) * u,
    vz: a.vz + (b.vz - a.vz) * u,
    doing: u < 0.5 ? a.doing : b.doing,
    on: b.on,
    put: b.put,
    floor: a.floor + (b.floor - a.floor) * u,
  };
}

export class Track {
  private readonly all: Moment[] = [];
  /** How late news comes, how far apart, and how long after it everything is drawn. In seconds. */
  private late = 0.04;
  private gap = 0.05;
  behind = 0.12;
  private drawn = -1;

  push(m: Moment, now: number) {
    const last = this.all[this.all.length - 1];
    // Out of order, or the same again.
    if (last && m.t <= last.t) {
      if (m.t < last.t - 5) this.all.length = 0;
      else return;
    }
    const late = Math.min(1, Math.max(0, now - m.t));
    this.late = Math.max(late, this.late + (late - this.late) * 0.04);
    if (last) {
      const gap = m.t - last.t;
      if (gap < 0.25) this.gap += (gap - this.gap) * 0.1;
      else if (gap > 0.3 && last.put === m.put) {
        // They stood still, and nothing was said of it. They began to go a moment ago, and not all this time.
        this.all.push({ ...last, t: m.t - this.gap, vx: 0, vy: 0, vz: 0 });
      }
    }
    this.all.push(m);
    if (this.all.length > KEPT) this.all.splice(0, this.all.length - KEPT);
  }
  get last(): Moment | undefined {
    return this.all[this.all.length - 1];
  }

  /** How they are to be drawn now, in the measures of the world. */
  read(now: number, carrier: Carrier): Moment | null {
    const { all } = this;
    if (!all.length) return null;
    // A network that got worse asks for more time. It is taken little by little, where nobody sees it.
    const wants = Math.min(0.6, this.late + this.gap + 0.015);
    const most = this.drawn < 0 ? 1 : Math.max(0, now - this.drawn) * 0.08;
    this.behind += Math.min(most, Math.max(-most, wants - this.behind));
    this.drawn = now;
    const t = now - this.behind;
    let i = all.length - 1;
    while (i > 0 && all[i].t > t) i--;
    const [a, b] = [there(all[i], carrier), all[i + 1] && there(all[i + 1], carrier)];
    if (b && a.put === b.put && t > a.t) {
      return between(a, b, t);
    }
    // Nothing newer is known: a little further the way they were going, and then they wait.
    const more = Math.min(AHEAD, Math.max(0, t - a.t));
    if (!more) return a;
    const flies = a.doing === 'jump' || a.doing === 'fall';
    const eases = more * (1 - more / AHEAD / 2);
    const y = a.y + a.vy * eases - (flies ? 13 * more * more : 0);
    return { ...a, t, x: a.x + a.vx * eases, y: flies ? Math.max(y, a.y - a.floor) : y, z: a.z + a.vz * eases };
  }
}

/** A moment that was said from something that moves, in the measures of the world. */
function there(m: Moment, carrier: Carrier): Moment {
  const from = m.on < 0 ? null : carrier(m.on);
  if (!from) return m;
  const { q } = from;
  const turn = (Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x)) * 180) / Math.PI;
  const go = (x: number, y: number, z: number) => {
    const [tx, ty, tz] = [2 * (q.y * z - q.z * y), 2 * (q.z * x - q.x * z), 2 * (q.x * y - q.y * x)];
    return [x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx];
  };
  const [at, v] = [go(m.x, m.y, m.z), go(m.vx, m.vy, m.vz)];
  return { ...m, x: from.x + at[0], y: from.y + at[1], z: from.z + at[2], vx: v[0], vy: v[1], vz: v[2], turn: m.turn + turn };
}
/** The other way: a place of the world, said from something that moves. */
export function from(at: Three, v: Three, turn: number, c: Three & { q: Turn }) {
  const q = { x: -c.q.x, y: -c.q.y, z: -c.q.z, w: c.q.w };
  const go = (p: Three) => {
    const [tx, ty, tz] = [2 * (q.y * p.z - q.z * p.y), 2 * (q.z * p.x - q.x * p.z), 2 * (q.x * p.y - q.y * p.x)];
    return { x: p.x + q.w * tx + q.y * tz - q.z * ty, y: p.y + q.w * ty + q.z * tx - q.x * tz, z: p.z + q.w * tz + q.x * ty - q.y * tx };
  };
  const by = (Math.atan2(2 * (c.q.w * c.q.y + c.q.x * c.q.z), 1 - 2 * (c.q.y * c.q.y + c.q.x * c.q.x)) * 180) / Math.PI;
  return { at: go({ x: at.x - c.x, y: at.y - c.y, z: at.z - c.z }), v: go(v), turn: turn - by };
}
