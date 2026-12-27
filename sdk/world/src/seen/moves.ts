import type { Mood, Move } from '../seen.ts';

/**
 * How a body moves, as poses over time. A pose is a list of angles and places; nothing here knows what came
 * before, and the rig goes from one to the next by itself.
 */
export const CHANNELS = [
  // The hips: where they are from standing straight, and how they are turned.
  'hx', 'hy', 'hz', 'hp', 'ht', 'hr',
  // The back and the head: forward, turned to the left, leaning to the right.
  'sp', 'st', 'sr', 'np', 'nt', 'nr',
  // Each arm: forward and up, out to its side, turned inwards, the elbow, the hand bent to its palm and turned, how closed the
  // fingers, the first finger and the thumb are, how far it stretches, and the shoulder raised.
  'lap', 'lar', 'lat', 'lae', 'lhb', 'lhw', 'lfg', 'lix', 'lth', 'las', 'lsh',
  'rap', 'rar', 'rat', 'rae', 'rhb', 'rhw', 'rfg', 'rix', 'rth', 'ras', 'rsh',
  // Each foot: where it is from under the hips, how far its toes are up, and how far out the knee looks.
  'lfx', 'lfy', 'lfz', 'lfp', 'lkn', 'rfx', 'rfy', 'rfz', 'rfp', 'rkn',
  // The whole body turned over: forward, to its right.
  'over', 'side',
] as const;
export type Channel = (typeof CHANNELS)[number];
export const AT = Object.fromEntries(CHANNELS.map((k, i) => [k, i])) as Record<Channel, number>;
export const MANY = CHANNELS.length;
export type Pose = Float32Array;
type Some = Partial<Record<Channel, number>>;
export const newPose = (): Pose => new Float32Array(MANY);
export const put = (p: Pose, s: Some) => {
  for (const k in s) p[AT[k as Channel]] = s[k as Channel]!;
};
const add = (p: Pose, s: Some) => {
  for (const k in s) p[AT[k as Channel]] += s[k as Channel]!;
};
/** The same for both arms, or both legs: `both(p, { ap: 1 })`. */
type Arm = 'ap' | 'ar' | 'at' | 'ae' | 'hb' | 'hw' | 'fg' | 'ix' | 'th' | 'as' | 'sh';
const both = (p: Pose, s: Partial<Record<Arm | 'fy' | 'fz' | 'fp' | 'kn', number>>) => {
  for (const k in s) p[AT[`l${k}` as Channel]] = p[AT[`r${k}` as Channel]] = s[k as Arm]!;
};

const { sin, cos, PI, max, min, abs, floor, pow } = Math;
const TAU = PI * 2;
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const fract = (v: number) => v - floor(v);
/** Up and down again. */
const hill = (u: number) => sin(clamp(u) * PI);
/** Goes past where it is going, and comes back. */
const spring = (u: number) => (u <= 0 ? 0 : 1 - Math.exp(-6 * u) * cos(u * 9));

/** Half of how far apart the feet are. */
export const APART = 0.088;

/** Standing, and alive: breathing, with the weight on one leg and then on the other. */
export function stand(p: Pose, t: number, seed: number, tired = 0) {
  const quick = 1 + tired * 1.6;
  const b = sin(t * 1.9 * quick + seed * 5);
  const w = smooth(-0.5, 0.5, sin(t * 0.42 + seed * 9)) * 2 - 1;
  const slow = sin(t * 0.7 + seed * 3);
  p.fill(0);
  put(p, {
    hx: 0.02 * w,
    hy: -0.014 + 0.003 * b - 0.006 * abs(w),
    hr: 0.055 * w,
    ht: 0.05 * w,
    hp: -0.03,
    sp: 0.05 + 0.022 * b,
    sr: -0.075 * w,
    st: -0.04 * w,
    np: -0.03 - 0.012 * b,
    nr: 0.03 * w + 0.02 * slow,
    lap: 0.06 + 0.03 * slow,
    rap: 0.04 - 0.03 * slow,
    lar: 0.17 + 0.014 * b + 0.03 * max(0, w),
    rar: 0.17 + 0.014 * b + 0.03 * max(0, -w),
    lae: 0.34,
    rae: 0.3,
    lat: 0.18,
    rat: 0.18,
    lsh: 0.006 * b,
    rsh: 0.006 * b,
    lfx: APART,
    rfx: -APART,
    lfz: 0.012,
    rfz: -0.012,
    lkn: 0.24,
    rkn: 0.24,
  });
  both(p, { fg: 0.42, ix: 0.3, th: 0.2, hb: 0.08 });
  if (tired > 0.02) {
    // Hands on the knees, and the whole back breathes.
    const k = smooth(0.15, 0.8, tired);
    const q = newPose();
    q.set(p);
    put(q, { hy: -0.075, hp: 0.5, sp: 0.42 + 0.09 * b, np: -0.52 + 0.05 * b, hx: 0, hr: 0, sr: 0 });
    both(q, { ap: 0.62, ar: 0.06, ae: 0.32, at: 0.1, fg: 0.7, ix: 0.7, hb: 0.3, sh: 0.012 * b });
    mix(p, q, k);
  }
}
export const mix = (p: Pose, q: Pose, k: number, only?: readonly number[]) => {
  if (only) for (const i of only) p[i] += (q[i] - p[i]) * k;
  else for (let i = 0; i < MANY; i++) p[i] += (q[i] - p[i]) * k;
};

/** Flat through the air with the arms ahead, and on the belly when they come down. */
export function dive(p: Pose, t: number, down: boolean) {
  const w = sin(t * 17);
  p.fill(0);
  put(p, { over: 1.42, hy: down ? -0.42 : -0.12, np: -0.55, sp: down ? -0.16 : -0.08, lfx: 0.1, rfx: -0.1, lfy: 0.05, rfy: 0.05, lfz: -0.05, rfz: -0.05, lkn: 0.2, rkn: 0.2 });
  both(p, { ap: 2.85, ar: 0.22, ae: 0.12, at: 0.1, fg: 0.05, ix: 0.05, fp: -0.9 });
  p[AT.lfz] += 0.05 * w;
  p[AT.rfz] -= 0.05 * w;
}

/**
 * Head over heels, with everything loose. `roll`: how far around; `low`: how much lower the hips are, which
 * is less while they go over their head; `wild`: how fast it goes.
 */
export function tumble(p: Pose, t: number, seed: number, roll: number, low: number, wild: number) {
  const a = sin(t * 9 + seed);
  const b = sin(t * 11.3 + seed * 2);
  p.fill(0);
  put(p, {
    over: roll,
    hy: low,
    side: 0.22 * a * wild,
    hp: 0.1,
    sp: 0.12 + 0.3 * wild,
    np: -0.1 + 0.4 * b * wild,
    nr: 0.35 * a * wild,
    lap: 0.9 + 1.1 * a * wild,
    rap: 0.9 + 1.1 * b * wild,
    lar: 0.75 + 0.35 * b * wild,
    rar: 0.75 + 0.35 * a * wild,
    lae: 0.35 + 0.35 * wild,
    rae: 0.35 + 0.35 * wild,
    lfx: 0.13,
    rfx: -0.13,
    lfy: 0.06 + 0.16 * wild * (0.5 + 0.5 * a),
    rfy: 0.06 + 0.16 * wild * (0.5 - 0.5 * a),
    lfz: 0.12 * wild * b,
    rfz: -0.12 * wild * a,
    lkn: 0.4,
    rkn: 0.4,
  });
  both(p, { fg: 0.2, ix: 0.2, fp: -0.5 });
}

/** Small things that somebody does who has nothing to do. `u` goes from 0 to 1. */
export const IDLES = ['stretch', 'scratch', 'tap', 'hop', 'look'] as const;
export const IDLE_TIME = [2.6, 2.0, 2.4, 1.0, 2.8];
export function idle(p: Pose, which: number, u: number, t: number) {
  const k = smooth(0, 0.22, u) * (1 - smooth(0.78, 1, u));
  const q = newPose();
  q.set(p);
  if (which === 0) {
    const s = smooth(0.15, 0.5, u) * (1 - smooth(0.7, 0.9, u));
    put(q, { hy: 0.004 * s, sp: -0.2 * s, np: -0.35 * s, sr: 0.12 * sin(u * 9) * s });
    both(q, { ap: 2.95, ar: 0.1, ae: 0.5 - 0.4 * s, at: 0.4, fg: 0.1, as: 0.16 * s, fp: -0.3 * s, sh: 0.02 * s });
  } else if (which === 1) {
    put(q, { rap: 2.35, rar: 0.62, rae: 2.15 + 0.12 * sin(t * 19), rat: 0.5, rfg: 0.75 + 0.3 * sin(t * 19), nr: -0.16, np: 0.1, sr: -0.05 });
  } else if (which === 2) {
    put(q, { rfp: 0.42 * max(0, sin(t * 9)), hx: 0.03, hr: 0.08, sr: -0.1 });
    both(q, { ap: -0.24, ar: 0.62, ae: 1.52, at: -0.85, hb: 0.5, fg: 0.9 });
  } else if (which === 3) {
    const h = fract(u * 2);
    put(q, { hy: -0.05 * (1 - hill(h)) + 0.05 * hill(h) });
    both(q, { fy: 0.07 * hill(h), fp: -0.5 * hill(h), ar: 0.45, ap: 0.3, ae: 0.8 });
  } else {
    put(q, { nt: 0.85 * sin(u * TAU), st: 0.2 * sin(u * TAU), np: -0.05 });
    if (u > 0.5) put(q, { rap: 1.9, rar: 0.35, rae: 1.95, rat: 0.75, rfg: 0.1, rhb: 0.3, rhw: 0.9 });
  }
  mix(p, q, k);
}

/** So many whole strides in a second, for so many metres. */
export const cadence = (v: number) => (v < 1.5 ? lerp(1.0, 1.7, clamp(v / 1.5)) : v < 2.6 ? lerp(1.7, 2.15, (v - 1.5) / 1.1) : lerp(2.15, 2.62, clamp((v - 2.6) / 3.6)) + max(0, v - 6.2) * 0.12);
/** How far a foot goes back while it is on the ground. */
export const stance = (v: number) => min(0.56, (0.7 * v) / cadence(v));

/** Walking and running are one thing. `ph` is one stride for each 1, and the left foot comes down at 0. The feet are where the rig puts them. */
export function gait(p: Pose, ph: number, v: number) {
  const a = smooth(1.4, 6, v);
  const go = smooth(0, 1.4, v);
  const th = ph * TAU;
  const duty = (stance(v) * cadence(v)) / max(v, 0.01);
  // Lowest in the middle of each step, highest between two.
  const bob = -cos((ph - duty / 2) * TAU * 2);
  const s = cos(th - 0.35);
  p.fill(0);
  put(p, {
    hy: lerp(-0.018, -0.05, a) + bob * lerp(0.012, 0.034, a) * go,
    hx: 0.016 * sin(th) * (1 - 0.6 * a) * go,
    hp: lerp(0.0, 0.13, a),
    ht: -0.2 * s * go,
    hr: 0.07 * sin(th) * go,
    sp: lerp(0.05, 0.15, a),
    st: (0.2 + 0.2) * s * go * lerp(0.8, 1.15, a),
    sr: -0.075 * sin(th) * go,
    np: lerp(-0.04, -0.16, a) - bob * 0.03,
    nr: 0.045 * sin(th) * (1 - a) * go,
    lar: lerp(0.18, 0.24, a),
    rar: lerp(0.18, 0.24, a),
    lat: lerp(0.2, 0.42, a),
    rat: lerp(0.2, 0.42, a),
    lap: lerp(0.04, 0.0, a) - s * lerp(0.5, 0.98, a) * go,
    rap: lerp(0.04, 0.0, a) + s * lerp(0.5, 0.98, a) * go,
    lae: lerp(0.42, 1.48, a) - s * lerp(0.16, 0.3, a),
    rae: lerp(0.42, 1.48, a) + s * lerp(0.16, 0.3, a),
    lfx: lerp(0.07, 0.05, a),
    rfx: -lerp(0.07, 0.05, a),
    lkn: 0.08,
    rkn: 0.08,
  });
  both(p, { fg: lerp(0.45, 1.15, a), ix: lerp(0.35, 1.05, a), th: lerp(0.2, 0.7, a), hb: 0.08, sh: 0.008 * a });
}

/** Off the ground: up with everything stretched, over the top with the knees drawn in, and down reaching for the ground. */
export function air(p: Pose, rise: number, t: number, seed: number, ran: number) {
  const up = smooth(0.6, 5, rise);
  const down = smooth(-1, -5.5, rise);
  const far = smooth(-7.5, -11, rise);
  const top = 1 - max(up, down);
  const w = sin(t * 13 + seed);
  p.fill(0);
  put(p, {
    hp: lerp(0.06, 0.2, down) + 0.08 * ran - 0.1 * up,
    sp: 0.02 + 0.2 * top - 0.12 * up,
    np: -0.12 * up + 0.24 * down - 0.05,
    // One leg goes first, and the other one follows.
    lfx: 0.082,
    rfx: -0.082,
    lfy: 0.1 + 0.2 * top + 0.05 * down - 0.09 * up,
    rfy: 0.1 + 0.11 * top + 0.03 * down - 0.1 * up,
    lfz: lerp(0.1, 0.18, ran) * (1 - up * 1.4) + 0.05 * down,
    rfz: lerp(-0.08, -0.2, ran) * (1 - 0.3 * down) - 0.05 * up,
    lfp: lerp(-0.35, 0.12, down) - 0.45 * up,
    rfp: lerp(-0.6, 0.05, down) - 0.35 * up,
    lkn: 0.2,
    rkn: 0.2,
    lap: lerp(0.95, 1.5, up) + 0.2 * down + 0.12 * w * far,
    rap: lerp(0.45, 2.35, up) + 0.45 * down - 0.12 * w * far,
    lar: lerp(0.95, 0.55, up) + 0.6 * down,
    rar: lerp(1.05, 0.4, up) + 0.6 * down,
    lae: lerp(0.65, 0.28, up),
    rae: lerp(0.75, 0.22, up),
    lat: 0.2,
    rat: 0.2,
  });
  both(p, { fg: lerp(0.45, 0.12, max(up, down)), ix: 0.15, th: 0.05, hb: -0.2 * down });
  if (far > 0) {
    // It goes on for too long: the arms turn like mills.
    const m = t * 11;
    add(p, { lap: (1.2 * sin(m) - 0.2) * far, rap: (1.2 * sin(m + 2.2) - 0.2) * far, lfz: 0.12 * sin(m * 0.8) * far, rfz: -0.12 * sin(m * 0.8) * far, lfy: 0.05 * cos(m * 0.8) * far, rfy: -0.05 * cos(m * 0.8) * far });
  }
}

/** On the water: upright and treading while nobody goes anywhere, and flat with long strokes when they do. */
export function swim(p: Pose, t: number, v: number) {
  const k = smooth(0.25, 1.6, v);
  const ph = t * lerp(0.75, 1.05, k);
  const c = ph * TAU;
  p.fill(0);
  const pull = (o: number) => {
    const q = fract(ph + o);
    // Reaches out, pulls down through the water, and comes back over it.
    return q < 0.55 ? lerp(2.95, 0.15, smooth(0, 0.55, q)) : lerp(0.15, 2.95 - TAU, smooth(0.55, 1, q));
  };
  const [l, r] = [pull(0), pull(0.5)];
  put(p, {
    over: 1.22 * k,
    // The water is 1.12 m over the place where they are: the chin is over it, and the back just under it.
    hy: lerp(0.03 + 0.03 * sin(c), 0.3 + 0.025 * sin(c * 2), k),
    st: 0.42 * sin(c) * k,
    side: 0.26 * sin(c) * k,
    sp: lerp(0.08, -0.12, k),
    np: lerp(-0.05, -0.85, k),
    lap: lerp(0.95 + 0.25 * sin(c * 2), l, k),
    rap: lerp(0.95 - 0.25 * sin(c * 2), r, k),
    lar: lerp(0.75 + 0.3 * cos(c * 2), 0.16, k),
    rar: lerp(0.75 + 0.3 * cos(c * 2), 0.16, k),
    lae: lerp(0.55, 0.3 + 0.7 * max(0, sin(c)), k),
    rae: lerp(0.55, 0.3 + 0.7 * max(0, -sin(c)), k),
    lfx: 0.09,
    rfx: -0.09,
    lfy: lerp(0.1 + 0.07 * sin(c * 2), 0.02, k),
    rfy: lerp(0.1 - 0.07 * sin(c * 2), 0.02, k),
    lfz: lerp(0.1 * cos(c * 2), 0.11 * sin(c * 5), k),
    rfz: lerp(-0.1 * cos(c * 2), -0.11 * sin(c * 5), k),
    lfp: -0.8,
    rfp: -0.8,
    lkn: 0.35,
    rkn: 0.35,
  });
  both(p, { fg: 0.12, ix: 0.12, th: 0.35 });
}

/** Up something, hand over hand. `ph` goes with how high they are, and not with time. */
export function climb(p: Pose, ph: number) {
  const s = sin(ph * TAU);
  const [l, r] = [0.5 + 0.5 * s, 0.5 - 0.5 * s];
  p.fill(0);
  put(p, {
    hz: 0.02,
    hy: -0.05,
    hr: 0.09 * s,
    hx: 0.02 * s,
    sr: -0.13 * s,
    sp: 0.04,
    np: -0.3,
    lap: lerp(1.45, 2.65, l),
    rap: lerp(1.45, 2.65, r),
    lae: lerp(1.35, 0.42, l),
    rae: lerp(1.35, 0.42, r),
    lfx: 0.1,
    rfx: -0.1,
    lfy: lerp(0.04, 0.26, r),
    rfy: lerp(0.04, 0.26, l),
    lfz: 0.17,
    rfz: 0.17,
    lfp: 0.1,
    rfp: 0.1,
    lkn: 0.5,
    rkn: 0.5,
  });
  both(p, { ar: 0.14, at: 0.12, fg: 1.35, ix: 1.35, th: 0.9 });
}

/** By the hands, from an edge: the arms are long, the legs look for something and find nothing. */
export function hang(p: Pose, t: number, seed: number) {
  const s = sin(t * 3.1 + seed);
  const k = sin(t * 4.7 + seed * 2);
  p.fill(0);
  put(p, {
    hz: 0.05,
    hr: 0.07 * s,
    sr: -0.05 * s,
    sp: -0.06,
    np: -0.42,
    lap: 2.86,
    rap: 2.86,
    lae: 0.16 + 0.05 * k,
    rae: 0.16 - 0.05 * k,
    lfx: 0.07,
    rfx: -0.07,
    lfy: 0.05 + 0.07 * max(0, k),
    rfy: 0.05 + 0.07 * max(0, -k),
    lfz: 0.03 + 0.12 * k,
    rfz: 0.03 - 0.12 * k,
    lfp: -0.5,
    rfp: -0.5,
    lkn: 0.4,
    rkn: 0.4,
  });
  both(p, { ar: 0.1, at: 0.06, fg: 1.3, ix: 1.3, th: 0.9 });
}

/** On something: the hips are where they are said to be, and the feet hang from there. */
export function sit(p: Pose, t: number, seed: number, floor: number) {
  const k = sin(t * 1.5 + seed);
  p.fill(0);
  // Where the feet are if the ground is near enough, and how they swing when it is not.
  const y = max(floor, -0.36);
  const hang = smooth(-0.3, -0.42, floor);
  put(p, {
    hp: -0.06,
    sp: 0.12 + 0.02 * k,
    np: -0.05,
    sr: 0.03 * sin(t * 0.6 + seed),
    lap: 0.62,
    rap: 0.62,
    lar: 0.1,
    rar: 0.1,
    lae: 0.55,
    rae: 0.55,
    lat: 0.25,
    rat: 0.25,
    lfx: 0.1,
    rfx: -0.1,
    lfy: y + 0.03 * hang * max(0, k),
    rfy: y + 0.03 * hang * max(0, -k),
    lfz: 0.32 + 0.09 * k * hang,
    rfz: 0.32 - 0.09 * k * hang,
    lfp: -0.15 * hang + 0.1 * k * hang,
    rfp: -0.15 * hang - 0.1 * k * hang,
    lkn: 0.12,
    rkn: 0.12,
  });
  both(p, { fg: 0.5, ix: 0.4, th: 0.3, hb: 0.25, hw: 0.9 });
}
/** Sitting with both hands on what steers. */
export function ride(p: Pose, t: number, seed: number, floor: number, turn: number) {
  sit(p, t, seed, floor);
  put(p, { sp: 0.16, sr: -0.16 * turn, lap: 1.12 + 0.3 * turn, rap: 1.12 - 0.3 * turn, lae: 0.62, rae: 0.62, nt: 0.35 * turn });
  both(p, { ar: 0.12, at: 0.12, fg: 1.3, ix: 1.25, th: 0.8, hw: 0.2, hb: 0 });
}
/** Out of the round: they float with their legs crossed, and look on. */
export function out(p: Pose, t: number, seed: number) {
  const b = sin(t * 1.6 + seed * 4);
  p.fill(0);
  put(p, { hy: 0.1 + 0.05 * b, sp: 0.16, np: -0.08, lfx: -0.1, rfx: 0.1, lfy: 0.36 + 0.05 * b, rfy: 0.33 + 0.05 * b, lfz: 0.2, rfz: 0.24, lfp: -0.3, rfp: -0.3, lkn: 0.95, rkn: 0.95 });
  both(p, { ap: 0.55, ar: 0.35, ae: 0.95, at: 0.1, fg: 0.3, hw: 0.9 });
}

/** With something in the hands, whatever the legs do. */
export function hold(p: Pose, how: 'front' | 'high', k: number) {
  const q = newPose();
  q.set(p);
  if (how === 'front') {
    put(q, { sp: p[AT.sp] - 0.06 });
    both(q, { ap: 1.02, ar: 0.02, ae: 0.62, at: -0.22, fg: 0.5, ix: 0.45, th: -0.1, hb: 0.12, hw: -0.3 });
  } else {
    put(q, { np: p[AT.np] - 0.08 });
    both(q, { ap: 2.92, ar: 0.05, ae: 0.36, at: -0.1, fg: 0.35, ix: 0.3, th: -0.1, hb: -0.75, as: 0.22, sh: 0.028 });
  }
  mix(p, q, k);
}

// ---- what somebody does because they want to

export type Said = {
  /** Seconds, or 0 for as long as nobody stops it. */
  lasts: number;
  mood: Mood;
  /** It is done with the arms, and the legs may go on running. */
  arms: boolean;
  act(p: Pose, t: number, u: number, seed: number): void;
  /** What the mouth does, 0 to 1. */
  mouth?(t: number): number;
};

export const MOVES: Record<Move, Said> = {
  wave: {
    lasts: 2.3,
    mood: 'happy',
    arms: true,
    act(p, t) {
      const w = sin(t * 11);
      put(p, { rap: 2.72, rar: 0.5 + 0.14 * w, rae: 0.55 - 0.42 * w, rat: -0.1, rfg: 0.02, rix: 0.02, rth: -0.25, rhb: -0.2 * w, ras: 0.06, rsh: 0.02, hr: -0.05, sr: 0.12 + 0.03 * w, nr: 0.12, hx: 0.018 });
    },
  },
  cheer: {
    lasts: 2.6,
    mood: 'shout',
    arms: false,
    act(p, t) {
      const h = fract(t * 1.95);
      const up = pow(hill(h), 0.8);
      const w = sin(t * 15);
      put(p, { hy: -0.085 * (1 - up) + 0.14 * up, sp: -0.06 - 0.06 * up, np: -0.24, hr: 0.05 * sin(t * 6), sr: 0.06 * sin(t * 6) });
      put(p, { lap: 2.75 + 0.18 * w, rap: 2.75 - 0.18 * w, lfy: 0.17 * up, rfy: 0.17 * up, lfz: -0.02 - 0.05 * up, rfz: -0.02 - 0.09 * up, lfp: -0.65 * up, rfp: -0.65 * up, lfx: APART + 0.012, rfx: -APART - 0.012 });
      both(p, { ar: 0.52, ae: 0.42 - 0.3 * up, at: 0.1, fg: 1.35, ix: 1.35, th: 0.9, as: 0.14 * up, sh: 0.025 });
    },
    mouth: (t) => 0.75 + 0.25 * sin(t * 13),
  },
  dance: {
    lasts: 0,
    mood: 'happy',
    arms: false,
    /** Kuduro, afro house, semba: each lasts eight beats, and everybody begins with another one. */
    act(p, t, _u, seed) {
      const beat = t * 2.12;
      const which = (floor(beat / 8) + floor(seed * 7)) % 4;
      const q = fract(beat);
      const n = floor(beat);
      const s = n % 2 ? 1 : -1;
      const hit = pow(hill(q), 0.7);
      const snap = smooth(0, 0.32, q) * (1 - smooth(0.68, 1, q));
      p.fill(0);
      both(p, { fg: 0.6, ix: 0.5, th: 0.3, kn: 0.4 });
      if (which === 0) {
        // Low, with one leg thrown out and then the other.
        const out = { x: 0.2, z: 0.1 };
        put(p, { hy: -0.115 + 0.05 * hit, hx: -0.045 * s * snap, hp: 0.2, sp: 0.18, st: -0.42 * s * snap, sr: 0.16 * s * snap, hr: -0.1 * s * snap, np: -0.2 + 0.1 * hit, nt: 0.3 * s * snap });
        put(p, s > 0 ? { lfx: lerp(0.1, out.x, snap), lfz: lerp(0.02, out.z, snap), lfy: 0.05 * snap, lfp: 0.35 * snap, rfx: -0.12 } : { rfx: -lerp(0.1, out.x, snap), rfz: lerp(0.02, out.z, snap), rfy: 0.05 * snap, rfp: 0.35 * snap, lfx: 0.12 });
        put(p, { lap: 0.85 + 0.75 * s * snap, rap: 0.85 - 0.75 * s * snap, lar: 0.55 + 0.3 * hit, rar: 0.55 + 0.3 * hit, lae: 1.35 - 0.6 * snap, rae: 1.35 - 0.6 * snap });
      } else if (which === 1) {
        // The knees go in and out, and the arms draw rounds in front.
        const c = beat * PI;
        put(p, { hy: -0.075 - 0.03 * cos(beat * TAU), ht: 0.26 * sin(c), st: -0.3 * sin(c), hx: 0.04 * sin(c), sp: 0.1, np: -0.05 - 0.09 * cos(beat * TAU), nr: 0.1 * sin(c), lfx: 0.125, rfx: -0.125 });
        put(p, { lkn: 0.35 + 0.55 * max(0, sin(c)), rkn: 0.35 + 0.55 * max(0, -sin(c)), lfp: -0.35 * max(0, sin(c)), rfp: -0.35 * max(0, -sin(c)) });
        put(p, { lap: 1.15 + 0.4 * sin(beat * TAU), rap: 1.15 + 0.4 * sin(beat * TAU + PI), lar: 0.42, rar: 0.42, lae: 1.5 + 0.35 * cos(beat * TAU), rae: 1.5 + 0.35 * cos(beat * TAU + PI), lat: 0.5, rat: 0.5, lfg: 1.3, rfg: 1.3, lix: 1.3, rix: 1.3 });
      } else if (which === 2) {
        // One hand up, a step to each side.
        const g = sin((beat * PI) / 2);
        put(p, { hx: 0.07 * g, hy: -0.045 + 0.035 * hit, hr: 0.12 * g, sr: -0.16 * g, st: 0.12 * g, np: -0.12, nr: -0.08 * g, lfx: 0.12, rfx: -0.12, lfy: 0.045 * hit * (g < 0 ? 1 : 0), rfy: 0.045 * hit * (g > 0 ? 1 : 0), lfp: g < 0 ? -0.4 * hit : 0, rfp: g > 0 ? -0.4 * hit : 0 });
        put(p, { rap: 2.7 + 0.2 * hit, rar: 0.42, rae: 0.55 - 0.3 * hit, rfg: 0.05, rix: 0.02, lap: 0.45, lar: 0.62, lae: 1.35, lat: -0.6, lhb: 0.4, lfg: 0.8 });
      } else {
        // Shoulders, one and the other, and a turn of the head on the fourth.
        put(p, { hy: -0.055 + 0.028 * hit, hx: 0.025 * s, hr: 0.07 * s * snap, sp: 0.12 + 0.12 * hit, st: 0.34 * s * snap, np: -0.12 - 0.12 * hit, nt: n % 4 === 3 ? 0.55 * snap : -0.1 * s, lfx: 0.115, rfx: -0.115, lsh: 0.045 * max(0, s) * snap, rsh: 0.045 * max(0, -s) * snap, lfp: 0.3 * hit * (s > 0 ? 1 : 0), rfp: 0.3 * hit * (s < 0 ? 1 : 0) });
        put(p, { lap: 0.5 + 0.35 * s * snap, rap: 0.5 - 0.35 * s * snap, lar: 0.6, rar: 0.6, lae: 1.5, rae: 1.5, lat: 0.1, rat: 0.1, lfg: 1.2, rfg: 1.2, lix: 1.2, rix: 1.2 });
      }
    },
    mouth: (t) => 0.25 + 0.2 * sin(t * 6.6),
  },
  clap: {
    lasts: 2.2,
    mood: 'happy',
    arms: true,
    act(p, t) {
      const c = abs(sin(t * 10.5));
      put(p, { sp: 0.05, np: -0.1, nr: 0.06 * sin(t * 5) });
      both(p, { ap: 1.12, ar: lerp(-0.1, 0.24, c), ae: 1.05, at: lerp(0.72, 0.32, c), fg: 0.08, ix: 0.06, th: 0.1, hb: -0.08, hw: -0.15, sh: 0.012 });
    },
  },
  point: {
    lasts: 1.8,
    mood: 'calm',
    arms: true,
    act(p, _t, u) {
      const e = spring(u * 3.4);
      put(p, { rap: 1.5 * e, rar: 0.04, rae: 0.7 * (1 - e) + 0.03, rat: 0, rfg: 1.45, rix: 0, rth: 0.75, rhw: 1.1, ras: 0.12 * e, st: 0.22 * e, sp: 0.02, lap: -0.12 });
    },
  },
  laugh: {
    lasts: 2.6,
    mood: 'happy',
    arms: true,
    act(p, t, u) {
      const h = abs(sin(t * 12));
      const back = smooth(0.35, 0.6, u);
      put(p, { hy: -0.035 - 0.012 * h, hp: lerp(0.26, -0.06, back), sp: lerp(0.36, -0.2, back) + 0.05 * h, np: lerp(0.12, -0.42, back) + 0.05 * h, nr: 0.08 * sin(t * 4) });
      both(p, { ap: 0.62, ar: 0.1, ae: 1.65, at: 0.75, fg: 0.6, ix: 0.5, hb: 0.3, sh: 0.02 * h });
    },
    mouth: (t) => 0.6 + 0.4 * abs(sin(t * 12)),
  },
  cry: {
    lasts: 3.4,
    mood: 'sad',
    arms: true,
    act(p, t) {
      const s = pow(max(0, sin(t * 5.2)), 3);
      put(p, { hy: -0.03, sp: 0.32 + 0.05 * s, np: 0.34 - 0.09 * s, nr: 0.05 * sin(t * 1.4) });
      both(p, { ap: 1.78, ar: 0.16, ae: 2.18, at: 0.42, fg: 0.75, ix: 0.75, th: 0.4, hb: 0.25, hw: 0.8, sh: 0.02 + 0.025 * s });
    },
  },
  bow: {
    lasts: 1.9,
    mood: 'calm',
    arms: false,
    act(p, _t, u) {
      const e = smooth(0, 0.3, u) * (1 - smooth(0.62, 0.95, u));
      put(p, { hy: -0.03 * e, hz: -0.05 * e, hp: 0.62 * e, sp: 0.5 * e, np: 0.18 * e, rfz: -0.13 * e - 0.012, lfz: 0.05 * e, rfp: -0.35 * e, lap: lerp(0.06, -0.55, e), lar: lerp(0.17, 0.75, e), lae: 0.3, rap: lerp(0.05, 0.75, e), rar: 0.12, rae: lerp(0.3, 1.85, e), rat: lerp(0.18, 0.95, e), rfg: 0.1, lfg: 0.1, lix: 0.1, rix: 0.1 });
    },
  },
  sleep: {
    lasts: 0,
    mood: 'calm',
    arms: false,
    /** On the ground with the arms round the knees, and the head goes down slowly. */
    act(p, t) {
      const b = sin(t * 1.15);
      const nod = smooth(0, 1, fract(t * 0.11)) * 0.16;
      p.fill(0);
      put(p, { hy: -0.475, hp: -0.12, sp: 0.4 + 0.045 * b, np: 0.42 + nod, nr: 0.16, lfx: 0.085, rfx: -0.085, lfz: 0.25, rfz: 0.27, lkn: 0.18, rkn: 0.18 });
      both(p, { ap: 1.18, ar: 0.14, ae: 1.0, at: 0.62, fg: 0.8, ix: 0.8, hb: 0.3, sh: 0.012 * b });
    },
  },
  throw: {
    lasts: 0.85,
    mood: 'calm',
    arms: true,
    act(p, _t, u) {
      const back = smooth(0, 0.3, u) * (1 - smooth(0.32, 0.46, u));
      const go = smooth(0.32, 0.48, u);
      const after = 1 - smooth(0.62, 1, u);
      put(p, {
        st: -0.62 * back + 0.62 * go * after,
        ht: -0.2 * back + 0.2 * go * after,
        sp: -0.12 * back + 0.3 * go * after,
        rap: lerp(lerp(0.3, 2.5, back), lerp(0.3, 1.0, after), go),
        rar: lerp(0.75, 0.05, go),
        rae: lerp(lerp(0.4, 1.75, back), 0.12 + 0.3 * (1 - after), go),
        rfg: lerp(1.1, 0.05, go),
        rix: lerp(1.0, 0.0, go),
        ras: 0.16 * go * after,
        lap: 0.95 * back,
        lar: 0.45,
        np: -0.08,
      });
    },
  },
  kick: {
    lasts: 0.72,
    mood: 'calm',
    arms: false,
    act(p, _t, u) {
      const back = smooth(0, 0.24, u) * (1 - smooth(0.26, 0.42, u));
      const go = smooth(0.26, 0.42, u);
      const after = 1 - smooth(0.6, 0.98, u);
      const g = go * after;
      put(p, {
        hy: -0.03 - 0.02 * back,
        hp: 0.1 * back - 0.22 * g,
        ht: -0.22 * back + 0.3 * g,
        st: 0.3 * back - 0.42 * g,
        sp: 0.12 * back - 0.05 * g,
        np: 0.14,
        rfx: -0.07 + 0.03 * g,
        rfz: -0.27 * back + 0.4 * g,
        rfy: 0.17 * back + 0.27 * g,
        rfp: -0.95 * back - 0.35 * g,
        rkn: 0.1,
        lfz: 0.02,
        lap: 0.75 * back - 0.62 * g,
        lar: 0.55,
        rap: -0.62 * back + 0.62 * g,
        rar: 0.5,
        lae: 0.45,
        rae: 0.45,
      });
    },
  },
  push: {
    lasts: 0.7,
    mood: 'calm',
    arms: true,
    act(p, _t, u) {
      const go = smooth(0.12, 0.34, u) * (1 - smooth(0.6, 1, u));
      const pre = smooth(0, 0.12, u) * (1 - smooth(0.12, 0.3, u));
      put(p, { hz: 0.05 * go, sp: 0.24 * go - 0.08 * pre, np: -0.18 * go });
      both(p, { ap: lerp(0.8, 1.42, go), ar: 0.05, ae: lerp(1.85, 0.12, go), at: 0.1, hb: -1.05, hw: 1.35, fg: 0.02, ix: 0.02, as: 0.12 * go });
    },
  },
};

/** What a face does in each mood. The eyes: how open, how much the cheeks push them up. The brows: up, inner end up, round. The mouth: open, wide, up at its ends. */
export type Face = { open: number; squint: number; brow: number; tilt: number; round: number; mouth: number; wide: number; curve: number; teeth: number; tongue: number; blush: number };
export const MOODS: Record<Mood, Face> = {
  calm: { open: 0.93, squint: 0, brow: 0, tilt: 0, round: 0, mouth: 0, wide: 0.035, curve: 0.62, teeth: 0, tongue: 0, blush: 0 },
  happy: { open: 0.96, squint: 0.42, brow: 0.45, tilt: 0.05, round: 0.3, mouth: 0.5, wide: 0.043, curve: 1, teeth: 1, tongue: 0.7, blush: 0.5 },
  shout: { open: 1.04, squint: 0.12, brow: 0.9, tilt: 0, round: 0.4, mouth: 1, wide: 0.046, curve: 0.75, teeth: 1, tongue: 1, blush: 0.35 },
  sad: { open: 0.76, squint: 0.05, brow: 0.3, tilt: 1, round: -0.3, mouth: 0.05, wide: 0.027, curve: -1, teeth: 0, tongue: 0, blush: 0.1 },
  wow: { open: 1.16, squint: 0, brow: 1.15, tilt: 0.1, round: 0.6, mouth: 0.62, wide: 0.022, curve: 0.05, teeth: 0, tongue: 0.45, blush: 0.15 },
};
