/**
 * One throw, simulated from release to rest before anything is drawn.
 *
 * The result is a list of frames the UI thread plays back, so a slow phone
 * drops frames instead of changing the outcome, and the same throw always
 * knocks down the same pins.
 *
 * Metres and seconds. x is right, y up, z down the lane from the foul line.
 * The lane is shortened to fit a portrait screen; pins, ball and rack are
 * regulation size. It is a game model, not a rigid-body solver: the ball and
 * the pins collide as discs on the floor, and a falling pin is a segment that
 * sweeps whatever it lands on.
 */

export const LANE = {
  halfWidth: 0.53,
  /** Outer edge of the gutter. */
  gutter: 0.77,
  gutterDepth: 0.09,
  headPin: 7.5,
  /** The deck ends and the pit begins. */
  deckEnd: 8.6,
  backWall: 9.4,
} as const;

export const BALL_RADIUS = 0.108;
export const MAX_AIM_X = LANE.halfWidth - BALL_RADIUS;

const PIN_RADIUS = 0.06;
const PIN_HEIGHT = 0.38;
const PIN_SPACING = 0.305;
const BALL_MASS = 6.8;
const PIN_MASS = 1.5;
const GRAVITY = 9.8;
/** Slowest push that still tips a pin over. */
const TIP_SPEED = 0.2;

const STEP = 1 / 240;
export const FPS = 30;
const STEPS_PER_FRAME = 240 / FPS;
const MAX_SECONDS = 6;

/** Ball: x y z, quaternion x y z w. Pin: x y z, then the axis x y z. */
export const BALL_FLOATS = 7;
export const PIN_FLOATS = 6;
export const FRAME_FLOATS = BALL_FLOATS + 10 * PIN_FLOATS;

/** Pins 1 to 10, head pin first. */
export const PIN_SPOTS: readonly (readonly [number, number])[] = [0, 1, 2, 3].flatMap((row) =>
  Array.from({ length: row + 1 }, (_, i) => [
    (i - row / 2) * PIN_SPACING,
    LANE.headPin + row * PIN_SPACING * (Math.sqrt(3) / 2),
  ] as const),
);

export interface Throw {
  /** Where the ball is let go, across the lane. */
  x: number;
  /** Radians off straight ahead; positive goes right. */
  angle: number;
  /** 0 to 1. */
  power: number;
  /** -1 to 1: how hard it curves, positive to the right. */
  hook: number;
}

export interface ThrowResult {
  /** FRAME_FLOATS numbers per frame, FPS frames per second. */
  frames: number[];
  count: number;
  /** Per pin, whether this throw knocked it down. */
  knocked: boolean[];
  /** Frame of the first ball-pin hit, or -1. */
  hitFrame: number;
  gutter: boolean;
}

interface Pin {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Angle from upright, and which way it leans. */
  tilt: number;
  tiltSpeed: number;
  heading: number;
  headingSpeed: number;
  up: boolean;
  present: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A pin that is out of play is parked under the floor, where nothing draws it. */
const HIDDEN_Y = -5;

export function writeRest(standing: readonly boolean[], x: number): number[] {
  const out = [x, BALL_RADIUS, 0, 0, 0, 0, 1];
  PIN_SPOTS.forEach(([px, pz], i) => out.push(px, standing[i] ? 0 : HIDDEN_Y, pz, 0, 1, 0));
  return out;
}

function push(pin: Pin, dvx: number, dvz: number, spin: number) {
  pin.vx += dvx;
  pin.vz += dvz;
  if (!pin.up) return;
  const speed = Math.hypot(pin.vx, pin.vz);
  if (speed < TIP_SPEED) {
    pin.vx = 0;
    pin.vz = 0;
    return;
  }
  pin.up = false;
  pin.heading = Math.atan2(pin.vx, pin.vz);
  pin.headingSpeed = clamp(spin, -7, 7);
  pin.tiltSpeed = 2.5 + Math.min(speed, 5) * 1.6;
  pin.vy = Math.min(speed, 6) * 0.22;
}

export function simulateThrow(standing: readonly boolean[], input: Throw): ThrowResult {
  const speed = 4.2 + clamp(input.power, 0, 1) * 3.6;
  const ball = {
    x: clamp(input.x, -MAX_AIM_X, MAX_AIM_X),
    y: BALL_RADIUS,
    z: 0,
    vx: Math.sin(input.angle) * speed,
    vy: 0,
    vz: Math.cos(input.angle) * speed,
  };
  const q = [0, 0, 0, 1];
  let gutter = false;
  const hook = clamp(input.hook, -1, 1);
  const pins: Pin[] = PIN_SPOTS.map(([x, z], i) => ({
    x, y: standing[i] ? 0 : HIDDEN_Y, z, vx: 0, vy: 0, vz: 0,
    tilt: 0, tiltSpeed: 0, heading: 0, headingSpeed: 0, up: true, present: standing[i],
  }));

  const frames: number[] = [];
  let count = 0;
  let hitFrame = -1;
  const record = () => {
    frames.push(ball.x, ball.y, ball.z, q[0], q[1], q[2], q[3]);
    for (const p of pins) {
      const s = Math.sin(p.tilt);
      frames.push(p.x, p.y, p.z, Math.sin(p.heading) * s, Math.cos(p.tilt), Math.cos(p.heading) * s);
    }
    count++;
  };
  record();

  const dt = STEP;
  for (let step = 1; step <= MAX_SECONDS * 240; step++) {
    // --- Ball
    if (!gutter && ball.z > 1.8 && ball.z < LANE.headPin) {
      ball.vx += hook * 0.62 * Math.min(1, (ball.z - 1.8) / 2) * dt;
    }
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;
    const inPit = ball.z > LANE.deckEnd;
    if (!gutter && !inPit && Math.abs(ball.x) > LANE.halfWidth) gutter = true;
    if (gutter && !inPit) {
      const centre = (Math.sign(ball.x) * (LANE.halfWidth + LANE.gutter)) / 2;
      ball.vx = (centre - ball.x) * 9;
    }
    const floor = inPit ? -2 : BALL_RADIUS - (gutter ? LANE.gutterDepth : 0);
    ball.vy -= GRAVITY * dt;
    ball.y += ball.vy * dt;
    if (ball.y < floor) {
      ball.y = floor;
      ball.vy = 0;
    }
    if (ball.z > LANE.backWall - BALL_RADIUS && ball.vz > 0) ball.vz *= -0.1;
    // Rolling: the angular velocity is up × v / r.
    const wx = (ball.vz / BALL_RADIUS) * dt * 0.5;
    const wz = (-ball.vx / BALL_RADIUS) * dt * 0.5;
    const [qx, qy, qz, qw] = q;
    q[0] = qx + wx * qw - wz * qy;
    q[1] = qy + wz * qx - wx * qz;
    q[2] = qz + wz * qw + wx * qy;
    q[3] = qw - wx * qx - wz * qz;
    const len = Math.hypot(q[0], q[1], q[2], q[3]);
    for (let k = 0; k < 4; k++) q[k] /= len;

    // --- Ball against pins
    if (!gutter && !inPit) {
      for (const p of pins) {
        if (!p.present || p.y > 0.2) continue;
        const dx = p.x - ball.x;
        const dz = p.z - ball.z;
        const d = Math.hypot(dx, dz);
        const reach = BALL_RADIUS + PIN_RADIUS;
        if (d >= reach || d === 0) continue;
        const nx = dx / d;
        const nz = dz / d;
        const closing = (ball.vx - p.vx) * nx + (ball.vz - p.vz) * nz;
        if (closing <= 0) continue;
        const j = (1.65 * closing) / (1 / BALL_MASS + 1 / PIN_MASS);
        ball.vx -= (j / BALL_MASS) * nx;
        ball.vz -= (j / BALL_MASS) * nz;
        const across = ball.vx * nz - ball.vz * nx;
        push(p, (j / PIN_MASS) * nx, (j / PIN_MASS) * nz, across * 1.5);
        if (hitFrame < 0) hitFrame = count;
      }
    }

    // --- Pins
    let moving = false;
    for (const p of pins) {
      if (!p.present || p.up) continue;
      const v = Math.hypot(p.vx, p.vz);
      const onDeck = p.z < LANE.deckEnd;
      if (p.y <= 0 && onDeck && v > 0) {
        const slowed = Math.max(0, v - 2.6 * dt) / v;
        p.vx *= slowed;
        p.vz *= slowed;
      }
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      if (onDeck && p.y < 0) {
        p.y = 0;
        p.vy = p.vy < -0.6 ? -p.vy * 0.3 : 0;
      }
      if (p.y < -1) {
        p.present = false;
        p.y = HIDDEN_Y;
        continue;
      }
      if (Math.abs(p.x) > LANE.gutter - PIN_RADIUS && p.x * p.vx > 0) p.vx *= -0.55;
      if (p.z > LANE.backWall - PIN_RADIUS && p.vz > 0) p.vz *= -0.12;
      p.tiltSpeed += 26 * Math.sin(p.tilt) * dt;
      p.tilt += p.tiltSpeed * dt;
      if (p.tilt >= Math.PI / 2) {
        p.tilt = Math.PI / 2;
        p.tiltSpeed = 0;
        p.headingSpeed *= 1 - 3 * dt;
      }
      p.heading += p.headingSpeed * dt;
      if (v > 0.05 || p.tilt < Math.PI / 2 || p.y > 0.01 || !onDeck) moving = true;
    }

    // --- Pins against pins
    for (let i = 0; i < 10; i++) {
      const a = pins[i];
      if (!a.present || a.up) continue;
      const lean = Math.sin(a.tilt) * PIN_HEIGHT;
      const hx = Math.sin(a.heading);
      const hz = Math.cos(a.heading);
      for (let k = 0; k < 10; k++) {
        const b = pins[k];
        if (k === i || !b.present || (!b.up && k < i)) continue;
        if (Math.abs(a.y - b.y) > 0.3) continue;
        // The closest point of the leaning pin to the other one.
        const s = clamp((b.x - a.x) * hx + (b.z - a.z) * hz, 0, lean);
        const dx = b.x - (a.x + hx * s);
        const dz = b.z - (a.z + hz * s);
        const d = Math.hypot(dx, dz);
        // The neck is thinner than the belly.
        const reach = PIN_RADIUS + (s > 0.2 ? 0.035 : PIN_RADIUS);
        if (d >= reach || d === 0) continue;
        const nx = dx / d;
        const nz = dz / d;
        const sweep = a.tilt < Math.PI / 2 ? a.tiltSpeed * Math.cos(a.tilt) * s : 0;
        const closing = (a.vx + hx * sweep - b.vx) * nx + (a.vz + hz * sweep - b.vz) * nz;
        if (closing <= 0) continue;
        const j = 0.72 * closing;
        a.vx -= j * nx;
        a.vz -= j * nz;
        push(b, j * nx, j * nz, (hx * nz - hz * nx) * closing * 1.5);
      }
    }

    if (step % STEPS_PER_FRAME === 0) record();
    if (ball.z > LANE.deckEnd && ball.y < -0.5 && !moving) break;
    // A ball that has lost its speed against the rack is swept away with it.
    if (Math.hypot(ball.vx, ball.vz) < 0.05 && !moving && !inPit) break;
  }
  // A beat on the result before the rack is cleared.
  for (let k = 0; k < FPS / 2; k++) record();

  return { frames, count, knocked: pins.map((p, i) => standing[i] && !p.up), hitFrame, gutter };
}
