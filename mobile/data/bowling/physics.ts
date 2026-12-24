/**
 * One throw, worked out as rigid bodies: a ball that skids over the oil, bites
 * and hooks, and ten pins that tip, tumble, spin and knock into each other.
 *
 * Metres, kilograms, seconds. x goes right, y up, z down the lane from the foul
 * line. No engine: spheres against bodies of revolution is all bowling needs,
 * and it has to give the same answer on every phone in a match.
 *
 * It runs in an interpreter on a phone, so the state is in flat arrays and a
 * throw can be worked out in slices: the roll takes over a second to reach the
 * pins, and what they do is ready by then (`beginThrow`).
 */

export const LANE = {
  /** Half the width of the lane. */
  half: 0.53,
  gutterMid: 0.65,
  gutterR: 0.115,
  /** The walls beside the pins. */
  wall: 0.86,
  /** The head pin, the end of the lane, and the curtain behind the pit. */
  head: 7.5,
  end: 8.6,
  curtain: 9.5,
  pit: -0.3,
} as const;
export const BALL_RADIUS = 0.108;
export const MAX_AIM_X = LANE.half - BALL_RADIUS;
export const MAX_POWER = 1.25;
export const MAX_HOOK = 1.6;
/** Where the oil ends on an average lane (`laneOil` in match.ts moves it). */
export const OIL_END = 3.4;

/** What decides how hard the game is. All of it can be seen on the lane: there is no hidden luck. */
const BALL_KG = 5.4;
const SLOW = 4.6;
const FAST = 8.2;
const TURN = 26;
const GRIP = { oil: 0.05, dry: 0.3, pit: 0.2, deck: 0.45, pins: 0.16, wall: 0.6 };
const BOUNCE = { pins: 0.5, ball: 0.72, wall: 0.1, deck: 0.42 };
/** How fast a pin lying on the deck stops rolling. */
const LIE = 4;

const PIN_KG = 1.53;
const GRAVITY = 9.81;
const HZ = 600;
const DT = 1 / HZ;
/** Frames kept per second. Playback blends between them, and slows down at the pins. */
export const FPS = 120;
const EVERY = HZ / FPS;
const MAX_SECONDS = 7;

/** x y z, then the turn as a quaternion x y z w. A pin's place is the middle of its base. */
export const BODY_FLOATS = 7;
/** The ball, then the ten pins. */
export const FRAME_FLOATS = BODY_FLOATS * 11;
/** Where a pin is put that is not in play. */
export const AWAY = -5;

const SPACING = 0.305;
export const PIN_SPOTS: readonly (readonly [number, number])[] = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: row + 1 }, (_, i) => [(i - row / 2) * SPACING, LANE.head + (row * SPACING * Math.sqrt(3)) / 2] as const),
);

const PIN_HEIGHT = 0.381;

/** The outline of a pin: its radius at a height. The shader draws the same curve. */
export function pinRadius(h: number): number {
  if (h <= 0 || h >= PIN_HEIGHT) return h <= 0 ? 0.0258 : 0;
  if (h < 0.1143) {
    const t = h / 0.1143;
    return 0.0258 + 0.0347 * (1.6 * t - 0.2 * t * t - 0.4 * t * t * t);
  }
  if (h < 0.254) {
    let t = (h - 0.1143) / 0.1397;
    t = t * (0.6 + 0.4 * t);
    return 0.0605 - 0.0377 * t * t * (3 - 2 * t);
  }
  if (h < 0.3429) {
    let t = (h - 0.254) / 0.0889;
    t = t * (0.9 + 0.1 * t);
    return 0.0228 + 0.0095 * t * t * (3 - 2 * t);
  }
  const t = (h - 0.3429) / 0.0381;
  return 0.0323 * Math.sqrt(1 - t * t);
}

const OUTLINE = 40;
const OUT_H = Array.from({ length: OUTLINE + 1 }, (_, i) => (PIN_HEIGHT * i) / OUTLINE);
const OUT_R = OUT_H.map(pinRadius);

/** The balance point and the inertia, along the axis and across it, of a solid of that outline. */
const [COM, I_AXIS, I_ACROSS] = (() => {
  const n = 400;
  const dh = PIN_HEIGHT / n;
  let m = 0;
  let mh = 0;
  let axis = 0;
  let across = 0;
  for (let i = 0; i < n; i++) {
    const h = (i + 0.5) * dh;
    const r = pinRadius(h);
    const dm = r * r;
    m += dm;
    mh += dm * h;
    axis += (dm * r * r) / 2;
    across += dm * ((r * r) / 4 + h * h);
  }
  const k = PIN_KG / m;
  const c = mh / m;
  return [c, axis * k, across * k - PIN_KG * c * c];
})();
const I_BALL = 0.4 * BALL_KG * BALL_RADIUS * BALL_RADIUS;

/** Spheres that stand for a pin when it meets another pin. */
const BEAD_H = [0.03, 0.07, 0.1143, 0.158, 0.198, 0.25, 0.3, 0.345];
const BEAD_R = BEAD_H.map(pinRadius);

export interface Throw {
  /** Where the ball starts, metres from the centre of the lane. */
  x: number;
  /** Where it is sent, radians from straight ahead. */
  angle: number;
  /** 0 is a slow ball, 1 a fast one; up to MAX_POWER. */
  power: number;
  /** Side spin, either way; up to MAX_HOOK. */
  hook: number;
}

/** Something that made a noise: when, how hard (m/s), where across, and what met what. */
export interface Knock {
  t: number;
  v: number;
  x: number;
  kind: 'ball' | 'pin' | 'wood' | 'wall';
}

export interface ThrowResult {
  /** `count` frames of FRAME_FLOATS each. */
  frames: Float32Array;
  count: number;
  /** Pins that were standing and no longer are. */
  knocked: boolean[];
  /** When the ball met the first pin, in seconds; -1 if it did not. */
  hitTime: number;
  /** When the last pin went over, in seconds; 0 if none did. */
  fallTime: number;
  gutter: boolean;
  /** When it fell in there before reaching a pin, in seconds; -1 if it did not. */
  gutterTime: number;
  knocks: Knock[];
}

/** A throw being worked out. */
export interface Roll {
  /** Go on until `seconds` into the throw. True once there is no more of it. */
  advance: (seconds: number) => boolean;
  /** What is known so far; `knocked` only once it is over. */
  result: ThrowResult;
}

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

// Bodies 0 to 9 are the pins, 10 is the ball. One throw at a time: `owner` is
// the one the state belongs to.
const BALL = 10;
const P = new Float64Array(33);
const V = new Float64Array(33);
const W = new Float64Array(33);
const Q = new Float64Array(44);
/** Where each pin's axis points. */
const A = new Float64Array(33);
const awake = new Uint8Array(11);
const absent = new Uint8Array(11);
const still = new Float64Array(11);
const lastKnock = new Float64Array(64);
let owner = 0;
let now = 0;
let oilEnd = OIL_END;
let knocks: Knock[] = [];

function pointAxis(i: number) {
  const q = i * 4;
  const x = Q[q];
  const y = Q[q + 1];
  const z = Q[q + 2];
  const w = Q[q + 3];
  const a = i * 3;
  A[a] = 2 * (x * y - w * z);
  A[a + 1] = 1 - 2 * (x * x + z * z);
  A[a + 2] = 2 * (y * z + w * x);
}

function integrate(i: number) {
  const a = i * 3;
  const q = i * 4;
  for (let k = 0; k < 3; k++) P[a + k] += V[a + k] * DT;
  const hx = W[a] * DT * 0.5;
  const hy = W[a + 1] * DT * 0.5;
  const hz = W[a + 2] * DT * 0.5;
  const x = Q[q];
  const y = Q[q + 1];
  const z = Q[q + 2];
  const w = Q[q + 3];
  const nx = x + hx * w + hy * z - hz * y;
  const ny = y + hy * w + hz * x - hx * z;
  const nz = z + hz * w + hx * y - hy * x;
  const nw = w - hx * x - hy * y - hz * z;
  const l = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  Q[q] = nx * l;
  Q[q + 1] = ny * l;
  Q[q + 2] = nz * l;
  Q[q + 3] = nw * l;
  if (i < BALL) pointAxis(i);
}

// Vectors come back in these rather than in new objects.
let rx = 0;
let ry = 0;
let rz = 0;

/** The inverse of a body's inertia times a vector, in r. */
function yields(i: number, x: number, y: number, z: number) {
  if (i === BALL) {
    rx = x / I_BALL;
    ry = y / I_BALL;
    rz = z / I_BALL;
    return;
  }
  const a = i * 3;
  const d = (A[a] * x + A[a + 1] * y + A[a + 2] * z) * (1 / I_AXIS - 1 / I_ACROSS);
  rx = x / I_ACROSS + A[a] * d;
  ry = y / I_ACROSS + A[a + 1] * d;
  rz = z / I_ACROSS + A[a + 2] * d;
}

function push(i: number, px: number, py: number, pz: number, jx: number, jy: number, jz: number) {
  const a = i * 3;
  const m = i === BALL ? 1 / BALL_KG : 1 / PIN_KG;
  V[a] += jx * m;
  V[a + 1] += jy * m;
  V[a + 2] += jz * m;
  yields(i, py * jz - pz * jy, pz * jx - px * jz, px * jy - py * jx);
  W[a] += rx;
  W[a + 1] += ry;
  W[a + 2] += rz;
}

/** From each body's middle to where they touch. */
let ax = 0;
let ay = 0;
let az = 0;
let bx = 0;
let by = 0;
let bz = 0;

/** One over the mass the touching pair has along a direction. */
function give(i: number, j: number, dx: number, dy: number, dz: number) {
  let k = i === BALL ? 1 / BALL_KG : 1 / PIN_KG;
  const tx = ay * dz - az * dy;
  const ty = az * dx - ax * dz;
  const tz = ax * dy - ay * dx;
  yields(i, tx, ty, tz);
  k += rx * tx + ry * ty + rz * tz;
  if (j >= 0) {
    k += j === BALL ? 1 / BALL_KG : 1 / PIN_KG;
    const sx = by * dz - bz * dy;
    const sy = bz * dx - bx * dz;
    const sz = bx * dy - by * dx;
    yields(j, sx, sy, sz);
    k += rx * sx + ry * sy + rz * sz;
  }
  return k;
}

/**
 * One touch, at c, with the normal n pointing towards body `i`. `j` is the
 * other body, or -1 for the building.
 */
function touch(
  i: number, j: number, cx: number, cy: number, cz: number, nx: number, ny: number, nz: number,
  depth: number, bounce: number, grip: number, kind: Knock['kind'],
) {
  const a = i * 3;
  ax = cx - P[a];
  ay = cy - P[a + 1];
  az = cz - P[a + 2];
  let ux = V[a] + W[a + 1] * az - W[a + 2] * ay;
  let uy = V[a + 1] + W[a + 2] * ax - W[a] * az;
  let uz = V[a + 2] + W[a] * ay - W[a + 1] * ax;
  if (j >= 0) {
    const b = j * 3;
    bx = cx - P[b];
    by = cy - P[b + 1];
    bz = cz - P[b + 2];
    ux -= V[b] + W[b + 1] * bz - W[b + 2] * by;
    uy -= V[b + 1] + W[b + 2] * bx - W[b] * bz;
    uz -= V[b + 2] + W[b] * by - W[b + 1] * bx;
  }
  const un = ux * nx + uy * ny + uz * nz;
  const apart = Math.min(1.2, Math.max(0, depth - 0.0006) * 60);
  if (un > apart) return;
  const hard = -un;
  const target = hard > 0.25 ? Math.max(apart, bounce * hard) : apart;
  const jn = (target - un) / give(i, j, nx, ny, nz);
  let tx = ux - un * nx;
  let ty = uy - un * ny;
  let tz = uz - un * nz;
  const slide = Math.sqrt(tx * tx + ty * ty + tz * tz);
  let jt = 0;
  if (slide > 1e-5) {
    tx /= slide;
    ty /= slide;
    tz /= slide;
    jt = Math.min(grip * jn, slide / give(i, j, tx, ty, tz));
  }
  const jx = nx * jn - tx * jt;
  const jy = ny * jn - ty * jt;
  const jz = nz * jn - tz * jt;
  push(i, ax, ay, az, jx, jy, jz);
  if (j >= 0) push(j, bx, by, bz, -jx, -jy, -jz);
  if (hard > 0.35) {
    const key = (i * 5 + (j + 1) * 3 + kind.length) & 63;
    if (now - lastKnock[key] > 0.012) {
      lastKnock[key] = now;
      knocks.push({ t: now, v: hard, x: cx, kind });
    }
  }
}

/** A sphere of radius r at x y z, part of body `i`, against the lane, the gutters, the walls and the pit. */
function building(i: number, x: number, y: number, z: number, r: number, bounce: number, grip: number) {
  const side = Math.abs(x);
  if (z < LANE.end + r && y < r) {
    // The nearest point of the lane, its edges included.
    const qx = clamp(x, -LANE.half, LANE.half);
    const qz = Math.min(z, LANE.end);
    const dx = x - qx;
    const dz = z - qz;
    const over = dx === 0 && dz === 0;
    if (y > -0.05) {
      const dy = over ? Math.max(y, 1e-4) : y;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < r && over) touch(i, -1, x, y - r, z, 0, 1, 0, r - y, bounce, grip, 'wood');
      else if (d < r && d > 1e-5) touch(i, -1, qx, 0, qz, dx / d, dy / d, dz / d, r - d, bounce, grip, 'wood');
    }
    if (side > LANE.half && side < LANE.gutterMid + LANE.gutterR && y < 0.02) {
      const s = x > 0 ? 1 : -1;
      const gx = x - s * LANE.gutterMid;
      const d = Math.sqrt(gx * gx + y * y);
      if (d + r > LANE.gutterR && d > 1e-5 && y < 0) {
        touch(i, -1, x + (gx / d) * r, y + (y / d) * r, z, -gx / d, -y / d, 0, d + r - LANE.gutterR, 0.2, grip, 'wood');
      } else if (y < r - LANE.gutterR) {
        touch(i, -1, x, y - r, z, 0, 1, 0, r - LANE.gutterR - y, 0.2, grip, 'wood');
      }
    } else if (side >= LANE.gutterMid + LANE.gutterR && y < r + 0.045) {
      touch(i, -1, x, y - r, z, 0, 1, 0, r + 0.045 - y, 0.3, grip, 'wood');
    }
  }
  if (z > 7 && side + r > LANE.wall) {
    const s = x > 0 ? -1 : 1;
    touch(i, -1, x - s * r, y, z, s, 0, 0, side + r - LANE.wall, BOUNCE.wall, GRIP.wall, 'wall');
  }
  if (z + r > LANE.curtain) touch(i, -1, x, y, z + r, 0, 0, -1, z + r - LANE.curtain, 0.04, 0.5, 'wall');
  // The lane stops at a wall: nothing in the pit slides back under it.
  if (z < LANE.end + r && z > LANE.end - 0.3 && y < (side < LANE.half ? -0.03 : -0.15)) {
    touch(i, -1, x, y, z - r, 0, 0, 1, Math.min(0.03, LANE.end + r - z), 0.2, 0.4, 'wall');
  }
  if (z > LANE.end - 0.3 && y < 0 && y - r < LANE.pit) {
    touch(i, -1, x, y - r, z, 0, 1, 0, LANE.pit + r - y, 0.05, 0.9, 'wall');
  }
}

const RIM = 0.0258;

function pinOnGround(i: number) {
  const a = i * 3;
  const x = P[a];
  const y = P[a + 1];
  const z = P[a + 2];
  const ux = A[a];
  const uy = A[a + 1];
  const uz = A[a + 2];
  if (y > 0.3 && Math.abs(x) < 0.6 && z < 9.2) return;
  const px = x - ux * COM;
  const py = y - uy * COM;
  const pz = z - uz * COM;
  if (uy > 0.2 && py < 0.03) {
    // The rim of the base: its lowest point and three more round it.
    let dx = ux * uy;
    let dy = uy * uy - 1;
    let dz = uz * uy;
    let l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l < 1e-4) {
      dx = 1;
      dy = 0;
      dz = 0;
      l = 1;
    }
    dx /= l;
    dy /= l;
    dz /= l;
    const ex = uy * dz - uz * dy;
    const ey = uz * dx - ux * dz;
    const ez = ux * dy - uy * dx;
    for (let k = 0; k < 4; k++) {
      const c = k === 0 ? RIM : k === 1 ? -RIM : 0;
      const s = k === 2 ? RIM : k === 3 ? -RIM : 0;
      const rimX = px + dx * c + ex * s;
      const rimY = py + dy * c + ey * s;
      const rimZ = pz + dz * c + ez * s;
      if (rimY < 0.0004 && rimY > -0.03 && Math.abs(rimX) < LANE.half && rimZ < LANE.end) {
        touch(i, -1, rimX, 0, rimZ, 0, 1, 0, -rimY, 0.32, GRIP.deck, 'wood');
      }
    }
  }
  building(i, px + ux * 0.1143, py + uy * 0.1143, pz + uz * 0.1143, 0.0605, BOUNCE.deck, GRIP.deck);
  building(i, px + ux * 0.345, py + uy * 0.345, pz + uz * 0.345, 0.0323, BOUNCE.deck, GRIP.deck);
  if (uy < 0.2 || z > LANE.end || Math.abs(x) > LANE.half) {
    building(i, px + ux * 0.026, py + uy * 0.026, pz + uz * 0.026, 0.033, BOUNCE.deck, GRIP.deck);
  }
}

function wake(i: number) {
  if (awake[i]) return;
  awake[i] = 1;
  still[i] = 0;
}

function pinOnPin(i: number, j: number) {
  const a = i * 3;
  const b = j * 3;
  const X = P[a] - P[b];
  const Y = P[a + 1] - P[b + 1];
  const Z = P[a + 2] - P[b + 2];
  if (X * X + Y * Y + Z * Z > 0.17) return;
  if ((!awake[i] && still[j] > 0) || (!awake[j] && still[i] > 0)) return;
  for (let k = 0; k < 8; k++) {
    const h = BEAD_H[k] - COM;
    const x = P[a] + A[a] * h;
    const y = P[a + 1] + A[a + 1] * h;
    const z = P[a + 2] + A[a + 2] * h;
    const r = BEAD_R[k];
    // Only the spheres of `j` next to the nearest point of its axis.
    const along = (x - P[b]) * A[b] + (y - P[b + 1]) * A[b + 1] + (z - P[b + 2]) * A[b + 2] + COM;
    let m = 0;
    while (m < 7 && BEAD_H[m + 1] < along) m++;
    for (let n = m; n <= m + 1 && n < 8; n++) {
      const g = BEAD_H[n] - COM;
      const dx = x - P[b] - A[b] * g;
      const dy = y - P[b + 1] - A[b + 1] * g;
      const dz = z - P[b + 2] - A[b + 2] * g;
      const reach = r + BEAD_R[n];
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= reach * reach || d2 < 1e-9) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d;
      const ny = dy / d;
      const nz = dz / d;
      wake(i);
      wake(j);
      const q = BEAD_R[n] - (reach - d) * 0.5;
      touch(
        i, j, P[b] + A[b] * g + nx * q, P[b + 1] + A[b + 1] * g + ny * q, P[b + 2] + A[b + 2] * g + nz * q,
        nx, ny, nz, reach - d, BOUNCE.pins, GRIP.pins, 'pin',
      );
    }
  }
}

function ballOnPin(i: number) {
  const a = i * 3;
  const b = BALL * 3;
  const x = P[b] - P[a];
  const y = P[b + 1] - P[a + 1];
  const z = P[b + 2] - P[a + 2];
  if (x * x + y * y + z * z > 0.12) return;
  const h = x * A[a] + y * A[a + 1] + z * A[a + 2];
  let sx = x - A[a] * h;
  let sy = y - A[a + 1] * h;
  let sz = z - A[a + 2] * h;
  const out = Math.sqrt(sx * sx + sy * sy + sz * sz);
  if (out < 1e-6) return;
  sx /= out;
  sy /= out;
  sz /= out;
  const H = h + COM;
  let best = 1e9;
  let k = 0;
  for (let n = 0; n <= OUTLINE; n++) {
    const e = H - OUT_H[n];
    const f = out - OUT_R[n];
    const d = e * e + f * f;
    if (d < best) {
      best = d;
      k = n;
    }
  }
  const d = Math.sqrt(best);
  const inside = out < OUT_R[k] && H > 0 && H < PIN_HEIGHT;
  if ((!inside && d >= BALL_RADIUS) || d < 1e-6) return;
  const f = OUT_H[k] - COM;
  const cx = P[a] + A[a] * f + sx * OUT_R[k];
  const cy = P[a + 1] + A[a + 1] * f + sy * OUT_R[k];
  const cz = P[a + 2] + A[a + 2] * f + sz * OUT_R[k];
  let nx = P[b] - cx;
  let ny = P[b + 1] - cy;
  let nz = P[b + 2] - cz;
  const l = (inside ? -1 : 1) / Math.sqrt(nx * nx + ny * ny + nz * nz);
  nx *= l;
  ny *= l;
  nz *= l;
  wake(i);
  touch(BALL, i, cx, cy, cz, nx, ny, nz, inside ? BALL_RADIUS + d : BALL_RADIUS - d, BOUNCE.ball, 0.12, 'ball');
}

/** A frame with the ball waiting at x and the pins of `standing` on their spots. */
export function restFrame(standing: readonly boolean[], x: number): Float32Array {
  const frame = new Float32Array(FRAME_FLOATS);
  frame[0] = x;
  frame[1] = BALL_RADIUS;
  frame[6] = 1;
  for (let i = 0; i < 10; i++) {
    const at = (i + 1) * BODY_FLOATS;
    frame[at] = PIN_SPOTS[i][0];
    frame[at + 1] = standing[i] ? 0 : AWAY;
    frame[at + 2] = PIN_SPOTS[i][1];
    frame[at + 6] = 1;
  }
  return frame;
}

/** Let go of the ball. Starting another throw ends this one. */
export function beginThrow(standing: readonly boolean[], input: Throw, oil = OIL_END): Roll {
  const mine = ++owner;
  [P, V, W, Q, still, awake, absent].forEach((state) => state.fill(0));
  lastKnock.fill(-1);
  knocks = [];
  now = 0;
  oilEnd = oil;
  for (let i = 0; i < 10; i++) {
    P[i * 3] = PIN_SPOTS[i][0];
    P[i * 3 + 1] = COM;
    P[i * 3 + 2] = PIN_SPOTS[i][1];
    Q[i * 4 + 3] = 1;
    pointAxis(i);
    if (!standing[i]) absent[i] = 1;
  }
  const speed = SLOW + clamp(input.power, 0, MAX_POWER) * (FAST - SLOW);
  const hook = clamp(input.hook, -MAX_HOOK, MAX_HOOK);
  const b = BALL * 3;
  P[b] = clamp(input.x, -MAX_AIM_X, MAX_AIM_X);
  P[b + 1] = BALL_RADIUS;
  V[b] = Math.sin(input.angle) * speed;
  V[b + 2] = Math.cos(input.angle) * speed;
  Q[BALL * 4 + 3] = 1;
  awake[BALL] = 1;
  // It leaves the hand sliding: rolling a little, and turning sideways, which is what makes it hook.
  W[b] = (0.55 * speed) / BALL_RADIUS;
  W[b + 2] = -hook * TURN;
  W[b + 1] = hook * 5;

  const result: ThrowResult = {
    frames: new Float32Array((MAX_SECONDS * FPS + 1) * FRAME_FLOATS),
    count: 0,
    knocked: standing.map(() => false),
    hitTime: -1,
    fallTime: 0,
    gutter: false,
    gutterTime: -1,
    knocks,
  };
  const { frames } = result;
  const up = standing.map(Boolean);
  const keep = () => {
    let at = result.count * FRAME_FLOATS;
    for (let k = 0; k < 3; k++) frames[at++] = P[b + k];
    for (let k = 0; k < 4; k++) frames[at++] = Q[BALL * 4 + k];
    for (let i = 0; i < 10; i++) {
      const a = i * 3;
      frames[at++] = P[a] - A[a] * COM;
      frames[at++] = absent[i] ? AWAY : P[a + 1] - A[a + 1] * COM;
      frames[at++] = P[a + 2] - A[a + 2] * COM;
      for (let k = 0; k < 4; k++) frames[at++] = Q[i * 4 + k];
      if (awake[i] && !absent[i] && upright(i) !== up[i]) {
        up[i] = !up[i];
        result.fallTime = now;
      }
    }
    result.count++;
  };
  keep();

  let step = 0;
  let quiet = 0;
  let done = false;

  const tick = () => {
    now = ++step * DT;
    V[b + 1] -= GRAVITY * DT;
    const onLane = Math.abs(P[b]) < LANE.half && P[b + 2] < LANE.end;
    if (!result.gutter && !onLane && P[b + 2] < LANE.end && P[b + 1] < BALL_RADIUS - 0.01) {
      result.gutter = true;
      if (result.hitTime < 0) result.gutterTime = now;
    }
    integrate(BALL);
    building(BALL, P[b], P[b + 1], P[b + 2], BALL_RADIUS, 0.05, !onLane ? GRIP.pit : P[b + 2] < oilEnd ? GRIP.oil : GRIP.dry);
    if (P[b + 2] > 7 && !result.gutter) {
      for (let i = 0; i < 10; i++) {
        if (absent[i]) continue;
        const was = awake[i];
        ballOnPin(i);
        if (!was && awake[i] && result.hitTime < 0) result.hitTime = now;
      }
    }
    if (P[b + 2] > LANE.end && P[b + 1] < LANE.pit + BALL_RADIUS + 0.02 && Math.abs(V[b + 2]) < 0.4) {
      V[b] *= 0.98;
      V[b + 2] *= 0.98;
    }

    let moving = false;
    for (let i = 0; i < 10; i++) {
      if (!awake[i] || absent[i]) continue;
      moving = true;
      V[i * 3 + 1] -= GRAVITY * DT;
      integrate(i);
    }
    if (moving) {
      for (let i = 0; i < 10; i++) {
        if (absent[i]) continue;
        for (let j = i + 1; j < 10; j++) if (!absent[j] && (awake[i] || awake[j])) pinOnPin(i, j);
      }
      for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 10; i++) if (awake[i] && !absent[i]) pinOnGround(i);
      const late = result.hitTime > 0 ? now - result.hitTime - 1.9 : 0;
      for (let i = 0; i < 10; i++) if (awake[i] && !absent[i]) settle(i, late);
    }
    if (step % EVERY === 0) keep();
    const ballDone = P[b + 2] > LANE.end && P[b + 1] < LANE.pit + BALL_RADIUS + 0.05;
    quiet = !moving && ballDone ? quiet + DT : 0;
    done = quiet > 0.15 || (result.hitTime > 0 && now > result.hitTime + 3.4) || step >= MAX_SECONDS * HZ;
  };

  return {
    result,
    advance: (seconds) => {
      if (mine !== owner) return true;
      while (!done && now < seconds) tick();
      if (done) result.knocked = standing.map((up, i) => up && !upright(i));
      return done;
    },
  };
}

/** What a pin loses to the air and to rolling, until it sleeps. */
function settle(i: number, late: number) {
  const a = i * 3;
  const energy =
    V[a] * V[a] + V[a + 1] * V[a + 1] + V[a + 2] * V[a + 2] +
    0.01 * (W[a] * W[a] + W[a + 1] * W[a + 1] + W[a + 2] * W[a + 2]);
  const lying = P[a + 1] < 0.09 && A[a + 1] < 0.6 ? 1 - LIE * DT : 1 - 0.05 * DT;
  for (let k = 0; k < 3; k++) W[a + k] *= lying;
  if (P[a + 2] > LANE.end + 0.1 && P[a + 1] < LANE.pit + 0.09) {
    V[a] *= 0.97;
    V[a + 2] *= 0.97;
    for (let k = 0; k < 3; k++) W[a + k] *= 0.97;
  }
  if (late > 0 && P[a + 1] < 0.1) {
    const f = 1 - Math.min(9, late * 9) * DT;
    for (let k = 0; k < 3; k++) {
      W[a + k] *= f;
      if (k !== 1) V[a + k] *= f;
    }
  }
  still[i] = energy < 0.004 ? still[i] + DT : 0;
  if (still[i] > 0.14) {
    awake[i] = 0;
    for (let k = 0; k < 3; k++) {
      V[a + k] = 0;
      W[a + k] = 0;
    }
  }
}

/** Whether a pin still stands on the lane, wherever it has slid to. */
function upright(i: number): boolean {
  const a = i * 3;
  return A[a + 1] > 0.9 && P[a + 1] > COM - 0.02 && Math.abs(P[a]) < LANE.half + 0.03 && P[a + 2] < LANE.end + 0.03;
}

/** A throw from the hand to the last pin at rest. */
export function simulateThrow(standing: readonly boolean[], input: Throw, oil = OIL_END): ThrowResult {
  const roll = beginThrow(standing, input, oil);
  roll.advance(Infinity);
  return roll.result;
}
