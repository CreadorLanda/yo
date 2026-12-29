// How a body moves. A pose is 25 angles; every movement here is written as a pose
// over time, and the body goes to it by itself, so that one runs into the next.
import { clamp, lerp, smooth } from './shape';

export const J = {
  hy: 0,
  hp: 1,
  hr: 2,
  ht: 3,
  sp: 4,
  sy: 5,
  sr: 6,
  np: 7,
  ny: 8,
  lap: 9,
  lar: 10,
  lae: 11,
  lat: 12,
  rap: 13,
  rar: 14,
  rae: 15,
  rat: 16,
  llp: 17,
  llr: 18,
  llk: 19,
  lla: 20,
  rlp: 21,
  rlr: 22,
  rlk: 23,
  rla: 24,
} as const;
export type Joint = keyof typeof J;
export type Pose = Float32Array;
export const newPose = (): Pose => new Float32Array(25);
type Set = Partial<Record<Joint, number>>;
export const set = (p: Pose, s: Set) => {
  for (const k in s) p[J[k as Joint]] = s[k as Joint]!;
};
export const add = (p: Pose, s: Set) => {
  for (const k in s) p[J[k as Joint]] += s[k as Joint]!;
};

const { sin, cos, max, abs, PI } = Math;

/** Standing, alive: the weight goes from one leg to the other. */
export function stand(p: Pose, t: number, seed: number) {
  const b = sin(t * 2.1 + seed),
    w = sin(t * 0.6 + seed * 2.3);
  p.fill(0);
  set(p, {
    hy: -0.012 + 0.006 * b,
    hr: 0.035 * w,
    sp: 0.03 + 0.02 * b,
    sr: -0.05 * w,
    ny: 0.12 * sin(t * 0.43 + seed),
    np: 0.02,
    lap: 0.1 + 0.03 * b,
    rap: 0.06 - 0.03 * b,
    lar: 0.16,
    rar: 0.18,
    lae: 0.35,
    rae: 0.3,
    llp: 0.05,
    rlp: 0.02,
    llk: 0.07 + 0.05 * max(0, w),
    rlk: 0.07 + 0.05 * max(0, -w),
    llr: 0.07 - 0.03 * w,
    rlr: 0.07 + 0.03 * w,
    lla: -0.02,
    rla: -0.02,
  });
}

/** On the toes, ready to go either way. */
export function ready(p: Pose, t: number, seed: number, low = 1) {
  const b = sin(t * 7.2 + seed),
    h = 0.5 + 0.5 * b;
  p.fill(0);
  set(p, {
    hy: -0.11 * low - 0.03 * h,
    hp: 0.32 * low,
    sp: 0.16,
    np: -0.34 * low,
    sr: 0.05 * sin(t * 3.6 + seed),
    lap: 0.42,
    rap: 0.42,
    lar: 0.62 + 0.06 * b,
    rar: 0.62 + 0.06 * b,
    lae: 0.95,
    rae: 0.95,
    llp: 0.72 * low + 0.06 * h,
    rlp: 0.72 * low + 0.06 * h,
    llk: 0.86 * low + 0.12 * h,
    rlk: 0.86 * low + 0.12 * h,
    llr: 0.24,
    rlr: 0.24,
    lla: 0.18,
    rla: 0.18,
  });
}

/** One stride is one turn of `ph`. `a` goes from a walk (0) to a sprint (1). */
export function run(p: Pose, ph: number, a: number) {
  const th = ph * PI * 2;
  p.fill(0);
  const leg = (q: number): [number, number, number] => [
    0.12 + 0.2 * a + sin(q) * (0.42 + 0.5 * a),
    0.14 + 0.12 * a + (0.75 + 0.95 * a) * max(0, cos(q + 0.42)) ** 1.35 + 0.16 * max(0, -cos(q)),
    -0.06 - (0.24 + 0.3 * a) * max(0, -sin(q + 0.35)) + 0.22 * max(0, sin(q)),
  ];
  const [lp, lk, la] = leg(th),
    [rp, rk, ra] = leg(th + PI),
    sw = 0.42 + 0.62 * a;
  set(p, {
    hy: -0.03 - 0.045 * a + (0.018 + 0.034 * a) * abs(cos(th)),
    hp: 0.05 + 0.2 * a,
    ht: -0.16 * sin(th) * (0.5 + 0.5 * a),
    hr: 0.05 * cos(th),
    sp: 0.05 + 0.05 * a,
    sy: 0.34 * sin(th) * (0.4 + 0.6 * a),
    np: -0.06 - 0.14 * a,
    ny: -0.14 * sin(th) * a,
    lap: 0.05 - sin(th) * sw,
    rap: 0.05 + sin(th) * sw,
    lar: 0.16 + 0.1 * a,
    rar: 0.16 + 0.1 * a,
    lae: 0.5 + 1.0 * a - 0.2 * sin(th),
    rae: 0.5 + 1.0 * a + 0.2 * sin(th),
    llp: lp,
    llk: lk,
    lla: la,
    rlp: rp,
    rlk: rk,
    rla: ra,
    llr: 0.03,
    rlr: 0.03,
  });
}

/** Values at moments, joined smoothly. */
function keys(p: Pose, t: number, ks: [number, Set][]) {
  let i = 0;
  while (i < ks.length - 2 && t > ks[i + 1][0]) i++;
  const [a, A] = ks[i],
    [b, B] = ks[i + 1],
    u = smooth(a, b, t);
  for (const k in { ...A, ...B }) {
    const j = k as Joint;
    p[J[j]] = lerp(A[j] ?? 0, B[j] ?? 0, u);
  }
}
/** Striking the ball with the right foot. The foot meets it at t = 0. */
export const KICK = { from: -0.36, to: 0.62 };
export function kick(p: Pose, t: number, power: number) {
  p.fill(0);
  const w = 0.75 + 0.35 * power;
  keys(p, clamp(t, KICK.from, KICK.to), [
    [-0.36, { hy: -0.02, hp: 0.1, llp: 0.1, llk: 0.2, rlp: 0.05, rlk: 0.2, lar: 0.3, rar: 0.3, lae: 0.5, rae: 0.5, llr: 0.05, rlr: 0.05 }],
    [
      -0.2,
      {
        hy: -0.05,
        hp: 0.02,
        ht: 0.25,
        sy: -0.2,
        llp: 0.75,
        llk: 0.55,
        lla: 0.15,
        rlp: -0.55,
        rlk: 0.9,
        rla: -0.3,
        lap: 1.0,
        lar: 0.8,
        lae: 0.5,
        rap: -0.6,
        rar: 0.45,
        rae: 0.7,
        np: 0.2,
        rlr: 0.1,
      },
    ],
    [
      -0.09,
      {
        hy: -0.09,
        hp: -0.06,
        ht: 0.42 * w,
        sy: -0.42 * w,
        sr: 0.1,
        llp: 0.22,
        llk: 0.42,
        lla: 0.2,
        rlp: -0.98 * w,
        rlk: 1.6 * w,
        rla: -0.45,
        lap: 1.35 * w,
        lar: 0.95,
        lae: 0.35,
        rap: -0.95,
        rar: 0.6,
        rae: 0.55,
        np: 0.34,
        rlr: 0.24,
        llr: -0.03,
      },
    ],
    [
      0,
      {
        hy: -0.07,
        hp: -0.12,
        ht: -0.12,
        sy: 0.05,
        sr: 0.12,
        llp: -0.02,
        llk: 0.32,
        lla: 0.28,
        rlp: 0.42,
        rlk: 0.34,
        rla: -0.55,
        lap: 0.3,
        lar: 1.15,
        lae: 0.4,
        rap: -0.35,
        rar: 0.7,
        rae: 0.6,
        np: 0.42,
        rlr: 0.16,
      },
    ],
    [
      0.13,
      {
        hy: 0.03,
        hp: -0.2,
        ht: -0.5 * w,
        sy: 0.42 * w,
        sr: 0.05,
        llp: -0.22,
        llk: 0.12,
        lla: -0.3,
        rlp: 1.5 * w,
        rlk: 0.34,
        rla: -0.4,
        lap: -0.75,
        lar: 0.95,
        lae: 0.5,
        rap: 0.75,
        rar: 0.7,
        rae: 0.6,
        np: 0.1,
        rlr: -0.12,
      },
    ],
    [
      0.34,
      {
        hy: -0.03,
        hp: 0.05,
        ht: -0.3,
        sy: 0.25,
        llp: -0.1,
        llk: 0.25,
        rlp: 0.75,
        rlk: 0.75,
        rla: 0,
        lap: -0.25,
        lar: 0.6,
        lae: 0.6,
        rap: 0.35,
        rar: 0.5,
        rae: 0.6,
        np: -0.05,
      },
    ],
    [0.62, { hy: -0.03, hp: 0.05, llp: 0.1, llk: 0.2, rlp: 0.12, rlk: 0.25, lar: 0.3, rar: 0.3, lae: 0.5, rae: 0.5, llr: 0.06, rlr: 0.06 }],
  ]);
}
/** Stopping the ball with the inside of the foot. */
export function trap(p: Pose, t: number) {
  const u = smooth(-0.3, 0, t) * (1 - smooth(0.12, 0.4, t));
  p.fill(0);
  set(p, {
    hy: -0.05,
    hp: 0.08,
    np: 0.4,
    llp: 0.1,
    llk: 0.28,
    rlp: 0.1 + 0.5 * u,
    rlk: 0.25 + 0.2 * u,
    rlr: 0.1 + 0.25 * u,
    rla: 0.25 * u,
    lar: 0.45 + 0.25 * u,
    rar: 0.45,
    lae: 0.6,
    rae: 0.6,
    lap: 0.2,
    rap: -0.1,
  });
}
/** In the air, the whole body stretched to the ball. `e` is how stretched. */
export function dive(p: Pose, e: number, side: number, t: number) {
  p.fill(0);
  const a = 0.6 + 2.35 * e;
  set(p, {
    hp: 0.05,
    sp: -0.12 * e,
    sr: 0.1 * side * e,
    np: -0.35 * e,
    lap: a,
    rap: a,
    lar: 0.18,
    rar: 0.18,
    lae: 0.75 * (1 - e) + 0.08,
    rae: 0.75 * (1 - e) + 0.08,
  });
  const near = { p: 0.95 * (1 - 0.4 * e), k: 1.25 * (1 - 0.35 * e) },
    far = { p: -0.25 * e + 0.05 * sin(t * 20), k: 0.35 };
  set(
    p,
    side > 0 ? { llp: near.p, llk: near.k, rlp: far.p, rlk: far.k, rlr: 0.12 } : { rlp: near.p, rlk: near.k, llp: far.p, llk: far.k, llr: 0.12 },
  );
}
/**
 * Over on both hands to one side, close to the ground: `u` from the first move to the ball, `after` until it stands again. The
 * leg that is lower as the feet come round is the one that meets the ball, long and straight, and the other stays open behind it.
 */
export function wheel(p: Pose, u: number, after: number, side: number) {
  p.fill(0);
  const up = smooth(0, 0.3, u) * (1 - smooth(0.2, 0.9, after)),
    crouch = smooth(0, 0.2, u) * (1 - smooth(0.24, 0.5, u)) + smooth(0.45, 0.8, after) * (1 - smooth(0.8, 1, after)),
    kick = smooth(0.55, 0.92, u) * (1 - smooth(0.1, 0.7, after)),
    open = smooth(0.2, 0.6, u) * (1 - smooth(0.1, 0.9, after));
  set(p, {
    hp: 0.05,
    sp: 0.12 * crouch,
    // The back bends, so that the hands stay on the ground while the foot gets there.
    sr: side * 0.4 * kick,
    np: -0.35 * up,
    lap: 2.95 * up + 0.2,
    rap: 2.95 * up + 0.2,
    lar: 0.3,
    rar: 0.3,
    lae: 0.45 + 1.25 * kick,
    rae: 0.45 + 1.25 * kick,
  });
  const low = { p: 0.8 * crouch + 0.05, k: 1.2 * crouch, r: 0.55 * open * (1 - kick), a: -0.35 * kick },
    high = { p: 0.8 * crouch + 0.1 * open, k: 1.2 * crouch + 0.55 * kick, r: 0.6 * open + 0.4 * kick, a: 0 };
  const [L, R] = side > 0 ? [high, low] : [low, high];
  set(p, { llp: L.p, llk: L.k, llr: L.r + 0.04, lla: L.a, rlp: R.p, rlk: R.k, rlr: R.r + 0.04, rla: R.a });
}
/** Jumping to block with the body, hands kept in. */
export function block(p: Pose, e: number) {
  p.fill(0);
  set(p, {
    hy: 0,
    hp: -0.05,
    sp: 0.1,
    np: -0.1,
    lap: 0.55,
    rap: 0.55,
    lar: 0.05,
    rar: 0.05,
    lae: 1.9,
    rae: 1.9,
    lat: 0.6,
    rat: 0.6,
    llp: 0.25 * e,
    llk: 0.65 * e,
    rlp: -0.1 * e,
    rlk: 0.8 * e,
    lla: -0.4 * e,
    rla: -0.4 * e,
  });
}

// Joy. Each has its own.
export function wings(p: Pose, ph: number, turn: number) {
  run(p, ph, 0.75);
  set(p, { lap: 0, rap: 0, lar: 1.45 - turn * 0.5, rar: 1.45 + turn * 0.5, lae: 0.12, rae: 0.12, sr: turn * 0.4, np: -0.3, sy: 0 });
}
export function jump(p: Pose, t: number, seed: number) {
  const q = (t * 2.3 + seed) % 1,
    up = max(0, sin(q * PI)),
    c = 1 - up;
  p.fill(0);
  set(p, {
    hy: -0.13 * c * c,
    hp: 0.08,
    np: -0.4,
    lap: 2.7 + 0.25 * sin(t * 17),
    rap: 2.7 - 0.25 * sin(t * 17),
    lar: 0.35,
    rar: 0.35,
    lae: 0.35 * c + 0.1,
    rae: 0.35 * c + 0.1,
    llp: 0.62 * c,
    llk: 1.05 * c + 0.3 * up,
    rlp: 0.62 * c,
    rlk: 1.05 * c + 0.55 * up,
    lla: 0.3 * c - 0.5 * up,
    rla: 0.3 * c - 0.5 * up,
    llr: 0.12,
    rlr: 0.12,
  });
  return up * 0.34;
}
/** A step of kuduro: low, on the beat, one leg out and then the other. */
export function dance(p: Pose, t: number, seed: number) {
  const b = t * 2.25 + seed,
    q = b % 1,
    s = Math.floor(b) % 2 ? 1 : -1,
    hit = sin(q * PI),
    snap = smooth(0, 0.35, q) * (1 - smooth(0.6, 1, q));
  p.fill(0);
  set(p, {
    hy: -0.17 + 0.07 * hit,
    hp: 0.22,
    ht: 0.32 * s * snap,
    hr: 0.16 * s * snap,
    sp: 0.1 + 0.1 * hit,
    sy: -0.5 * s * snap,
    sr: -0.16 * s * snap,
    np: -0.1 + 0.2 * hit,
    ny: 0.3 * s * snap,
  });
  const out = { p: 0.85, k: 0.35, r: 0.6 },
    in0 = { p: 0.75, k: 1.15, r: 0.12 };
  const L = s > 0 ? out : in0,
    R = s > 0 ? in0 : out;
  set(p, {
    llp: lerp(0.75, L.p, snap),
    llk: lerp(1.05, L.k, snap),
    llr: lerp(0.2, L.r, snap),
    rlp: lerp(0.75, R.p, snap),
    rlk: lerp(1.05, R.k, snap),
    rlr: lerp(0.2, R.r, snap),
    lla: 0.2,
    rla: 0.2,
    lap: 0.9 + 0.7 * s * snap,
    rap: 0.9 - 0.7 * s * snap,
    lar: 0.75 + 0.35 * hit,
    rar: 0.75 + 0.35 * hit,
    lae: 1.35 - 0.5 * snap,
    rae: 1.35 - 0.5 * snap,
  });
}
/** The turn in the air: the tuck, for someone who is already off the ground. */
export function tuck(p: Pose, u: number) {
  const k = sin(clamp(u) * PI);
  p.fill(0);
  set(p, {
    hp: 0.1,
    sp: 0.35 * k,
    np: 0.3 * k,
    lap: lerp(2.6, 0.9, k),
    rap: lerp(2.6, 0.9, k),
    lar: 0.3,
    rar: 0.3,
    lae: 0.2 + 1.2 * k,
    rae: 0.2 + 1.2 * k,
    llp: 0.2 + 1.75 * k,
    rlp: 0.2 + 1.75 * k,
    llk: 0.4 + 1.8 * k,
    rlk: 0.4 + 1.8 * k,
  });
}
export function slide(p: Pose, t: number) {
  p.fill(0);
  set(p, {
    hy: -0.42,
    hp: -0.18,
    sp: -0.12,
    np: -0.35,
    lap: 1.3 + 0.1 * sin(t * 9),
    rap: 1.3 - 0.1 * sin(t * 9),
    lar: 1.15,
    rar: 1.15,
    lae: 0.5,
    rae: 0.5,
    llp: 0.35,
    rlp: 0.35,
    llk: 1.95,
    rlk: 1.95,
    llr: 0.22,
    rlr: 0.22,
    lla: -0.9,
    rla: -0.9,
  });
}
export function sorry(p: Pose, t: number, seed: number) {
  stand(p, t, seed);
  set(p, { sp: 0.2, np: 0.42 + 0.05 * sin(t * 1.4 + seed), hp: 0.06, lap: 2.45, rap: 2.45, lar: 0.42, rar: 0.42, lae: 2.15, rae: 2.15 });
}
export function sit(p: Pose, t: number, seed: number) {
  const k = sin(t * 1.7 + seed),
    b = sin(t * 1.9 + seed * 2);
  p.fill(0);
  set(p, {
    sp: 0.16 + 0.02 * k,
    np: -0.12,
    ny: 0.25 * sin(t * 0.37 + seed * 3),
    sr: 0.05 * sin(t * 0.7 + seed),
    llp: 1.48,
    rlp: 1.48,
    llk: 1.42 + 0.2 * k,
    rlk: 1.42 - 0.2 * b,
    llr: 0.14,
    rlr: 0.14,
    lap: 0.12,
    rap: 0.12,
    lar: 0.3,
    rar: 0.3,
    lae: 0.15,
    rae: 0.15,
  });
}
export function sitCheer(p: Pose, t: number, seed: number) {
  sit(p, t, seed);
  const k = sin(t * 11 + seed * 5);
  set(p, {
    sp: -0.02 + 0.06 * k,
    np: -0.25,
    lap: 2.75 + 0.25 * k,
    rap: 2.75 - 0.25 * k,
    lar: 0.4,
    rar: 0.4,
    lae: 0.3 - 0.2 * k,
    rae: 0.3 + 0.2 * k,
    llk: 1.2 + 0.35 * k,
    rlk: 1.2 - 0.35 * k,
  });
}
/** An arm in the air: here, I am free. */
export function call(p: Pose, t: number, seed: number) {
  stand(p, t, seed);
  const k = sin(t * 6.4 + seed);
  set(p, {
    rap: 2.7 + 0.2 * k,
    rar: 0.26,
    rae: 0.3 - 0.14 * k,
    np: -0.12,
    hy: -0.03 + 0.03 * abs(k),
    llk: 0.12 + 0.1 * abs(k),
    rlk: 0.12 + 0.1 * abs(k),
  });
}
/** Small quick steps to a side, without turning the back to the ball. */
export function shuffle(p: Pose, ph: number, k: number) {
  const s = sin(ph * PI * 2),
    c = cos(ph * PI * 2);
  add(p, {
    llr: 0.17 * s * k,
    rlr: -0.17 * s * k,
    llp: 0.1 * c * k,
    rlp: -0.1 * c * k,
    llk: 0.34 * max(0, c) * k,
    rlk: 0.34 * max(0, -c) * k,
    hy: 0.025 * abs(s) * k,
    hr: 0.04 * s * k,
  });
}
/** Hands on the hips, one foot forward: waiting for someone to decide. */
export function wait(p: Pose, t: number, seed: number) {
  stand(p, t, seed);
  set(p, { lar: 0.62, rar: 0.62, lap: -0.22, rap: -0.22, lae: 1.45, rae: 1.45, lat: -0.9, rat: -0.9, llr: 0.12, rlr: 0.1 });
}
