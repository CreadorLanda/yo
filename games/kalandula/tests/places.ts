import type { Does, Thing } from '@zwosocial/world';

export type V3 = [number, number, number];
/** What a test may know of a thing that a game does not: what it does, and how large it is. */
type Inside = Thing & { what: Does; size: V3; is: { x: number; y: number; z: number; q: { x: number; y: number; z: number; w: number } } };
export type Foot = { at: V3; r: number };

/** Where one stands on each piece, in its own measures, and how far from there. A bridge has two ends: one to get on, one to get off. */
const TOPS: Record<string, [y: number, r: number]> = {
  'island.small': [0.02, 1.55],
  'pad.leaf': [0.4, 1.15],
  'pad.spring': [0.84, 0.85],
  'mushroom.big': [2.38, 1.15],
  'lily.giant': [0.12, 1.2],
  'rock.flat': [0.58, 0.95],
  'log.roll': [0.74, 0.55],
  log: [0.72, 0.6],
  'rope.climb': [0, 0.5],
  gust: [0, 1.2],
};
const turn = (t: Inside, [x, y, z]: V3): V3 => {
  const { q } = t.is;
  const [a, b, c] = [2 * (q.y * z - q.z * y), 2 * (q.z * x - q.x * z), 2 * (q.x * y - q.y * x)];
  return [t.is.x + x + q.w * a + q.y * c - q.z * b, t.is.y + y + q.w * b + q.z * a - q.x * c, t.is.z + z + q.w * c + q.x * b - q.y * a];
};

/** Where the head of a hammer is at a moment: what is under it then is no place to be. */
export function head(thing: Thing, time: number): V3 {
  const t = thing as Inside;
  const s = t.what.swing!;
  const a = ((s.angle * Math.PI) / 180) * Math.sin((2 * Math.PI * (time - (s.late ?? 0))) / s.in);
  const [x, y] = [Math.sin(a) * 3.9, -Math.cos(a) * 3.9];
  const b = (t.turn * Math.PI) / 180;
  return [t.is.x + x * Math.cos(b), t.is.y + y, t.is.z - x * Math.sin(b)];
}

/** The place of a thing where somebody gets on it, or off it, now. `near`: where they are, and `to`: where they go next. */
export function foot(thing: Thing, side: 'on' | 'off', near: V3, to: V3 = near): Foot {
  const t = thing as Inside;
  const [sx, sy, sz] = t.size;
  const flat = (p: V3) => Math.hypot(p[0] - near[0], p[2] - near[2]);
  if (t.piece === 'bridge.rope') {
    const ends = [-3.5, 3.5].map((z) => turn(t, [0, 0.02, z])).sort((a, b) => a[1] - b[1]);
    return { at: side === 'on' ? ends[0] : ends[1], r: 0.6 };
  }
  if (t.piece === 'log') {
    const from = side === 'on' ? near : to;
    const far = (p: V3) => Math.hypot(p[0] - from[0], p[2] - from[2]);
    return { at: [-1.45, 1.45].map((x) => turn(t, [x * sx, 0.72 * sy, 0])).sort((a, b) => far(a) - far(b))[0], r: 0.5 };
  }
  if (t.piece === 'swing') return { at: turn(t, [0, -4.5, 0]), r: 0.8 };
  if (t.piece === 'wheel.big') {
    // The blade that is best to be on: low and coming up for getting on, and the one that they are on for getting off.
    const all = Array.from({ length: 6 }, (_, k) => turn(t, [Math.cos((k / 6) * 6.2832) * 3.05, Math.sin((k / 6) * 6.2832) * 3.05, 0]));
    if (side === 'off') return { at: all.sort((a, b) => Math.hypot(flat(a), a[1] - near[1]) - Math.hypot(flat(b), b[1] - near[1]))[0].map((v, i) => v + (i === 1 ? 0.1 : 0)) as V3, r: 0.6 };
    const [x, , z] = [t.is.x, 0, t.is.z];
    const side_ = (p: V3) => (p[0] - x) * (near[0] - x) + (p[2] - z) * (near[2] - z);
    const low = all.filter((p) => side_(p) > 0).sort((a, b) => Math.abs(a[1] - near[1] - 0.2) - Math.abs(b[1] - near[1] - 0.2))[0] ?? all[0];
    return { at: [low[0], low[1] + 0.1, low[2]], r: 0.55 };
  }
  const [y, r] = TOPS[t.piece] ?? [t.size[1], 1];
  return { at: [t.is.x, t.is.y + y * sy, t.is.z], r: r * Math.min(sx, sz) };
}
