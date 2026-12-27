
import type { Bones, Cast, Mood, Move, Now } from '../seen.ts';
import { BONE, BONES, jointsOf, JOINTS, RIGHT_ARM, RIGHT_LEG, SIZE } from './body.ts';
import { APART, AT, IDLES, IDLE_TIME, MANY, MOODS, MOVES, air, cadence, clamp, climb, dive, gait, hang, hold, idle, lerp, mix, newPose, out, ride, sit, smooth, stance, stand, swim, tumble, type Channel, type Face } from './moves.ts';

/**
 * Turns how somebody is into where every bone of theirs is. The feet are planted in the world and stay there
 * until it is their turn, and everything soft follows with a little delay: arms, head, hair and skirts.
 */
const { sin, cos, sqrt, atan2, acos, max, min, abs, floor, hypot, exp, PI, sign } = Math;
const TAU = PI * 2;
const DEG = PI / 180;

/** Three numbers for each axis, one after the other: x, y and z of a thing, as it is seen from the body. */
type Axes = Float64Array;
type V = [number, number, number];

const mul = (o: Axes, a: Axes, b: Axes) => {
  for (let c = 0; c < 3; c++) {
    const [x, y, z] = [b[c * 3], b[c * 3 + 1], b[c * 3 + 2]];
    for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * x + a[3 + r] * y + a[6 + r] * z;
  }
  return o;
};
const T1 = new Float64Array(9);
const T2 = new Float64Array(9);
/** Turned around one of its own axes. */
const spin = (o: Axes, axis: 0 | 1 | 2, a: number) => {
  if (!a) return o;
  const [c, s] = [cos(a), sin(a)];
  const [i, j] = [((axis + 1) % 3) * 3, ((axis + 2) % 3) * 3];
  for (let r = 0; r < 3; r++) {
    const [u, v] = [o[i + r], o[j + r]];
    o[i + r] = u * c + v * s;
    o[j + r] = v * c - u * s;
  }
  return o;
};
const apply = (m: Axes, x: number, y: number, z: number): V => [m[0] * x + m[3] * y + m[6] * z, m[1] * x + m[4] * y + m[7] * z, m[2] * x + m[5] * y + m[8] * z];
const ONE = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

/** What goes after something as if it hung on a spring: how fast it is, and how soon it is quiet. */
class Spring {
  v = 0;
  constructor(
    public x = 0,
    private readonly w = 20,
    private readonly z = 0.5,
  ) {}
  /** Worked out, and not stepped: it is as calm at 10 pictures a second as at 60. */
  go(to: number, dt: number) {
    const { w, z } = this;
    const d = w * sqrt(1 - z * z);
    const e = exp(-z * w * dt);
    const [c, s] = [cos(d * dt), sin(d * dt)];
    const a = this.x - to;
    const b = (this.v + z * w * a) / d;
    this.x = to + e * (a * c + b * s);
    this.v = e * ((b * d - z * w * a) * c - (a * d + z * w * b) * s);
    return this.x;
  }
}

type Foot = {
  /** Where it stands in the world. */
  x: number;
  y: number;
  z: number;
  yaw: number;
  down: boolean;
  /** Where it was in the body when it went up, and how far on its way it is when it takes one step by itself. */
  from: V;
  step: number;
  /** Where it is now, from under the hips. */
  at: V;
  pitch: number;
};
const foot = (): Foot => ({ x: 0, y: 0, z: 0, yaw: 0, down: false, from: [0, 0, 0], step: 1, at: [0, 0, 0], pitch: 0 });

/** The channels that follow with a delay: how fast each goes, and how much it swings past. */
const FOLLOW: [Channel, number, number][] = [
  ...(['lap', 'rap'] as Channel[]).map((c): [Channel, number, number] => [c, 25, 0.58]),
  ...(['lar', 'rar'] as Channel[]).map((c): [Channel, number, number] => [c, 21, 0.55]),
  ...(['lae', 'rae'] as Channel[]).map((c): [Channel, number, number] => [c, 23, 0.6]),
  ...(['lat', 'rat', 'lhb', 'rhb', 'lhw', 'rhw'] as Channel[]).map((c): [Channel, number, number] => [c, 19, 0.7]),
  ...(['lfg', 'rfg', 'lix', 'rix', 'lth', 'rth', 'las', 'ras', 'lsh', 'rsh'] as Channel[]).map((c): [Channel, number, number] => [c, 24, 0.85]),
  ...(['hx', 'hy', 'hz', 'hp', 'ht', 'hr'] as Channel[]).map((c): [Channel, number, number] => [c, 38, 0.85]),
  ...(['sp', 'st', 'sr'] as Channel[]).map((c): [Channel, number, number] => [c, 27, 0.68]),
  ...(['np', 'nt', 'nr'] as Channel[]).map((c): [Channel, number, number] => [c, 18, 0.72]),
];
const LEGS = (['hx', 'hy', 'hz', 'hp', 'ht', 'hr', 'lfx', 'lfy', 'lfz', 'lfp', 'lkn', 'rfx', 'rfy', 'rfz', 'rfp', 'rkn', 'over', 'side'] as Channel[]).map((c) => AT[c]);
const NOT_LEGS = Array.from({ length: MANY }, (_, i) => i).filter((i) => !LEGS.includes(i));
const FEET = (['lfx', 'lfy', 'lfz', 'lfp', 'lkn', 'rfx', 'rfy', 'rfz', 'rfp', 'rkn'] as Channel[]).map((c) => AT[c]);
void FEET;

type Way = 'ground' | 'air' | 'swim' | 'climb' | 'sit' | 'ride' | 'out' | 'hang' | 'dive' | 'tumble';
const WAYS: readonly Way[] = ['ground', 'air', 'swim', 'climb', 'sit', 'ride', 'out', 'hang', 'dive', 'tumble'];
/** How fast each way of being comes in. */
const COMES: Record<Way, number> = { ground: 17, air: 15, swim: 6, climb: 9, sit: 8, ride: 9, out: 5, hang: 14, dive: 16, tumble: 22 };

/** A thing that hangs or stands on the body and swings: hair, a skirt. */
class Swing {
  x = new Spring(0, 11, 0.24);
  z = new Spring(0, 11, 0.24);
  constructor(speed: number, calm: number) {
    this.x = new Spring(0, speed, calm);
    this.z = new Spring(0, speed, calm);
  }
}

export class Rig {
  /** Three rows for each bone, for the graphics card. */
  readonly out: Float32Array;
  readonly face: Face = { ...MOODS.calm };
  /** The left eye and the right one, 1 open and 0 shut. */
  blink = 1;
  look: [x: number, y: number] = [0, 0];
  talk = 0;
  tears = 0;
  readonly hands: V = [0, 0.8, 0.2];
  readonly top: V = [0, 1.7, 0];
  /** Where a foot has just come down, and how hard. */
  onStep: ((x: number, y: number, z: number, hard: number) => void) | null = null;

  private readonly pose = newPose();
  private readonly want = newPose();
  private readonly part = newPose();
  private readonly springs = FOLLOW.map(([, w, z]) => new Spring(0, w, z));
  private readonly ways: Record<Way, number> = { ground: 1, air: 0, swim: 0, climb: 0, sit: 0, ride: 0, out: 0, hang: 0, dive: 0, tumble: 0 };
  private readonly feet = [foot(), foot()];
  private readonly was: V = [0, 0, 0];
  private yaw = 0;
  private begun = false;
  private ph = 0;
  private up = 0;
  private speed = 0;
  private readonly lean = new Spring(0, 9, 0.75);
  private readonly bank = new Spring(0, 9, 0.75);
  /** How tall the body is just now: pressed when it lands, and drawn out when it goes up. */
  private readonly tall = new Spring(1, 23, 0.33);
  private readonly dip = new Spring(0, 21, 0.5);
  private readonly drop = new Spring(0, 24, 0.95);
  private move: { is: Move; t: number; k: number; over: boolean } | null = null;
  private little: { is: number; t: number } | null = null;
  private wait: number;
  private mood: Mood = 'calm';
  private tired = 0;
  private ran = 0;
  private hold = 0;
  private holds: 'front' | 'high' = 'front';
  private nextBlink = 1.4;
  private gaze: V = [0, 0, 0];
  private readonly eyes = [new Spring(0, 26, 0.9), new Spring(0, 26, 0.9)];
  private readonly turned = [new Spring(0, 10, 0.85), new Spring(0, 10, 0.85)];
  private readonly swings: Record<number, Swing> = {
    [BONE.hairBack]: new Swing(10.5, 0.17),
    [BONE.hairLeft]: new Swing(12, 0.17),
    [BONE.hairRight]: new Swing(12, 0.17),
    [BONE.hairTop]: new Swing(19, 0.16),
    [BONE.skirtFront]: new Swing(15, 0.3),
    [BONE.skirtBack]: new Swing(13.5, 0.27),
    [BONE.skirtLeft]: new Swing(14, 0.28),
    [BONE.skirtRight]: new Swing(14, 0.28),
  };
  private readonly headWas: V = [0, 0, 0];
  private readonly headRan: V = [0, 0, 0];
  private readonly shake: V = [0, 0, 0];
  private doing: Now['doing'] = 'stand';
  private t = 0;
  private aired = 0;
  private rng: number;

  private readonly S: Bones;
  private readonly J: Float32Array;
  /** How long their legs are and how high their hips, beside those of the kit. */
  private readonly leg_: number;
  private readonly high: number;
  private readonly far: number;
  private readonly stride: number;
  private readonly own: readonly (readonly [number, number])[];
  /** How far around they are, when they roll. */
  private roll = 0;

  constructor(
    readonly seed: number,
    row?: Float32Array,
    cast?: Pick<Cast, 'bones' | 'pose' | 'stride'> | null,
  ) {
    const S = (this.S = cast?.bones ?? SIZE);
    this.J = cast ? jointsOf(S) : JOINTS;
    this.leg_ = (S.thigh + S.shin) / (SIZE.thigh + SIZE.shin);
    this.high = S.root / SIZE.root;
    this.far = S.hipX / SIZE.hipX;
    this.stride = cast?.stride ?? 1;
    this.own = Object.entries(cast?.pose ?? {}).map(([c, v]) => [AT[c as Channel], v] as const).filter(([k]) => k !== undefined);
    this.out = row ?? new Float32Array(BONES * 12);
    this.rng = floor(seed * 4294967295) || 1;
    this.wait = 5 + seed * 6;
    this.ph = seed;
  }
  private luck() {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0;
    return this.rng / 4294967296;
  }

  play(move: Move | null) {
    if (!move) {
      if (this.move) this.move.over = true;
      return;
    }
    this.move = { is: move, t: 0, k: this.move?.k ?? 0, over: false };
    this.little = null;
    this.wait = 6;
  }
  feel(mood: Mood) {
    this.mood = mood;
  }
  speak(seconds: number) {
    this.talk = seconds;
  }
  land(from: number) {
    const k = clamp(sqrt(max(0, from)) * 0.62, 0.15, 1.5);
    this.tall.v -= 5.2 * k;
    this.dip.v -= 2.3 * k;
    this.aired = 0;
  }

  update(dt: number, now: Now, near = true) {
    dt = min(dt, 0.1);
    this.t += dt;
    const t = this.t;
    const size = now.size ?? 1;
    const yaw = now.turn * DEG;
    const at: V = [now.at.x, now.at.y, now.at.z];
    if (!this.begun) {
      this.begun = true;
      this.was.splice(0, 3, ...at);
      this.yaw = yaw;
      this.plant(at, yaw, now, size);
    }
    const [mx, mz] = [at[0] - this.was[0], at[2] - this.was[2]];
    let gone = hypot(mx, mz);
    const jumped = gone > 1.6 * size || abs(at[1] - this.was[1]) > 4;
    if (jumped) {
      gone = 0;
      this.plant(at, yaw, now, size);
    }
    const climbed = at[1] - this.was[1];
    this.was.splice(0, 3, ...at);
    let dyaw = yaw - this.yaw;
    dyaw -= Math.round(dyaw / TAU) * TAU;
    if (jumped) dyaw = 0;
    this.yaw = yaw;

    // ---- which way of being
    const way: Way = now.doing === 'jump' || now.doing === 'fall' ? 'air' : now.doing === 'swim' || now.doing === 'climb' || now.doing === 'sit' || now.doing === 'ride' || now.doing === 'dive' || now.doing === 'tumble' || now.doing === 'out' || now.doing === 'hang' ? now.doing : 'ground';
    const wasAir = this.doing === 'jump' || this.doing === 'fall';
    const isAir = way === 'air';
    if (isAir && !wasAir) {
      // Off the ground: the whole body is drawn out.
      if (now.rise > 1.5) this.tall.v += 2.1 + min(3, now.rise * 0.22);
      for (const f of this.feet) f.down = false;
    }
    if (isAir) this.aired += dt;
    else if (wasAir && way === 'ground') {
      this.plant(at, yaw, now, size);
      this.aired = 0;
    }
    this.doing = now.doing;
    let sum = 0;
    // Getting up again takes longer than falling over.
    const lay = this.ways.dive + this.ways.tumble;
    const comes = way === 'ground' ? lerp(COMES.ground, 6.5, smooth(0.05, 0.4, lay)) : COMES[way];
    for (const w of WAYS) {
      const k = this.ways[w];
      this.ways[w] = w === way ? k + (1 - k) * (1 - exp(-comes * dt)) : k * exp(-comes * dt);
      sum += this.ways[w];
    }
    for (const w of WAYS) this.ways[w] /= sum;

    // ---- how fast, for the legs: with weight, but never behind what the ground does
    const v = max(0, now.speed) / size;
    const before = this.speed;
    this.speed += (v - this.speed) * (1 - exp(-14 * dt));
    const speed = this.speed;
    this.ran = clamp(this.ran + (speed > 4.6 && way === 'ground' ? dt / 14 : -dt / 5), 0, 1);
    this.tired = max(this.tired - dt / 4.5, speed > 4.6 ? smooth(0.55, 1, this.ran) : 0);

    const { want, part, ways } = this;
    want.fill(0);
    const take = (k: number) => {
      for (let i = 0; i < MANY; i++) want[i] += part[i] * k;
    };
    const go = smooth(0.12, 0.7, speed);
    if (ways.ground > 0.003) {
      if (go < 1) {
        stand(part, t, this.seed * 10, speed < 0.4 ? this.tired : 0);
        take(ways.ground * (1 - go));
      }
      if (go > 0) {
        // The stride goes on with the ground that is covered.
        this.ph = (this.ph + (gone / size / max(0.35 * this.stride, (speed / cadence(speed)) * this.stride))) % 1;
        gait(part, this.ph, speed);
        take(ways.ground * go);
      }
    }
    if (ways.air > 0.003) {
      air(part, now.rise, t, this.seed * 10, smooth(2, 5.5, speed));
      take(ways.air);
    }
    if (ways.swim > 0.003) {
      swim(part, t + this.seed * 3, speed);
      take(ways.swim);
    }
    if (ways.climb > 0.003) {
      this.up = (this.up + climbed / size / 0.62 + 10) % 1;
      climb(part, this.up);
      take(ways.climb);
    }
    const floorY = ((now.floor ?? at[1] - 9) - at[1]) / size;
    const turning = clamp(dyaw / max(dt, 0.004) / 2.4, -1, 1);
    if (ways.sit > 0.003) {
      sit(part, t, this.seed * 10, floorY);
      take(ways.sit);
    }
    if (ways.ride > 0.003) {
      ride(part, t, this.seed * 10, floorY, this.bank.x * 3);
      take(ways.ride);
    }
    if (ways.hang > 0.003) {
      hang(part, t, this.seed * 10);
      take(ways.hang);
    }
    if (ways.dive > 0.003) {
      dive(part, t, floorY > -0.25);
      take(ways.dive);
    }
    if (ways.tumble > 0.003 || way === 'tumble') {
      const fast = max(speed, abs(now.rise) * 0.5);
      if (way === 'tumble' && fast > 1.4) this.roll += (gone / size + abs(now.rise) * dt * 0.4) / (0.4 * this.high);
      // It ends on the belly or on the back, whichever is nearer.
      else this.roll += (sign(this.roll || 1) * (PI / 2) - this.roll) * (1 - exp(-9 * dt));
      this.roll -= Math.round(this.roll / TAU) * TAU;
      // On the ground the hips are as low as the head lets them be: over it, it is the head that they stand on.
      const { S } = this;
      const head = S.head - S.neck;
      const over = max(0.19 * this.high + 0.06, head + 0.06 - (S.head - S.root) * cos(this.roll) * 0.97, S.root * 0.8 * cos(this.roll));
      const low = lerp(-0.1, (over - S.root) / this.high, smooth(-0.6, -0.1, floorY));
      tumble(part, t, this.seed * 10, this.roll, low, smooth(1, 5, fast));
      take(ways.tumble);
    } else this.roll = 0;
    if (ways.out > 0.003) {
      out(part, t, this.seed * 10);
      take(ways.out);
    }

    for (const [k, v] of this.own) want[k] += v;

    // ---- what they do because they want to
    const free = way === 'ground' && speed < 0.4;
    let feel: Mood = this.mood;
    let mouth = 0;
    let legs = 1 - ways.ground;
    if (this.move) {
      const m = this.move;
      const is = MOVES[m.is];
      m.t += dt;
      if (is.lasts && m.t > is.lasts) m.over = true;
      // A dance ends when somebody walks away.
      if (!is.arms && !free && m.t > 0.25) m.over = true;
      m.k = clamp(m.k + (m.over ? -dt / 0.22 : dt / 0.16));
      if (m.over && m.k <= 0) this.move = null;
      else {
        const k = smooth(0, 1, m.k);
        part.set(want);
        is.act(part, m.t, is.lasts ? clamp(m.t / is.lasts) : 0, this.seed);
        if (free || !is.arms) {
          mix(want, part, k);
          if (!is.arms) legs = max(legs, k);
        } else mix(want, part, k, NOT_LEGS);
        if (!m.over) feel = is.mood;
        mouth = (is.mouth?.(m.t) ?? 0) * k;
      }
    } else if (free && this.tired < 0.1 && !now.holds && near) {
      this.wait -= dt;
      if (this.wait < 0 && !this.little) this.little = { is: floor(this.luck() * IDLES.length), t: 0 };
      if (this.little) {
        const l = this.little;
        l.t += dt;
        const u = l.t / IDLE_TIME[l.is];
        if (u >= 1) {
          this.little = null;
          this.wait = 6 + this.luck() * 9;
        } else idle(want, l.is, u, t);
        if (l.is === 3 || l.is === 2) legs = max(legs, smooth(0, 0.2, u) * (1 - smooth(0.8, 1, u)));
      }
    } else {
      this.little = null;
      this.wait = max(this.wait, 3);
    }
    const holding = now.holds ? 1 : 0;
    if (now.holds) this.holds = now.holds;
    this.hold += (holding - this.hold) * (1 - exp(-13 * dt));
    if (this.hold > 0.01) hold(want, this.holds, this.hold);

    // ---- leaning into it
    const faster = (speed - before) / max(dt, 0.004);
    const lean = this.lean.go(way === 'ground' ? clamp(faster * 0.021, -0.3, 0.28) : 0, dt);
    const bank = this.bank.go(way === 'ground' || way === 'ride' ? clamp(turning * 0.2 * smooth(0.6, 5, speed), -0.24, 0.24) : 0, dt);
    want[AT.sp] += lean * 0.6;
    want[AT.hp] += lean * 0.55;
    want[AT.st] += turning * 0.12 * go;

    // ---- everything soft follows
    const { pose, springs } = this;
    pose.set(want);
    FOLLOW.forEach(([c], i) => {
      const s = springs[i];
      const a = AT[c];
      // The arm of a swimmer goes round and round.
      const d = want[a] - s.x;
      if (abs(d) > PI && (c === 'lap' || c === 'rap')) s.x += sign(d) * TAU;
      pose[a] = near ? s.go(want[a], dt) : (s.x = want[a]);
    });

    // ---- the head goes where they look
    this.watch(dt, now, at, yaw, size, speed, turning, near);

    this.legs(dt, now, at, yaw, size, speed, go, legs, way);
    this.solve(dt, now, at, yaw, size, bank, way);
    this.mimic(dt, feel, mouth, way, now);
  }

  /** Both feet where somebody stands who has just come here. */
  private plant(at: V, yaw: number, now: Now, size: number) {
    this.feet.forEach((f, i) => {
      const s = i ? -1 : 1;
      const v = this.speed;
      const z = v > 1 ? (i ? -0.1 : 0.12) : s * 0.012;
      this.setDown(f, [s * APART * this.far, 0, z * this.leg_], at, yaw, now, size);
      f.step = 1;
    });
  }
  private setDown(f: Foot, b: V, at: V, yaw: number, now: Now, size: number) {
    const [c, s] = [cos(yaw), sin(yaw)];
    f.x = at[0] + (b[0] * c + b[2] * s) * size;
    f.z = at[2] + (b[2] * c - b[0] * s) * size;
    f.y = at[1] + this.slope(now, f.x - at[0], f.z - at[2]);
    f.yaw = yaw;
    f.down = true;
    f.at = [b[0], (f.y - at[1]) / size, b[2]];
  }
  /** How much higher the ground is a little further on. */
  private slope(now: Now, dx: number, dz: number) {
    const n = now.slope;
    if (!n || n.y < 0.3) return 0;
    return clamp(-(n.x * dx + n.z * dz) / n.y, -0.4, 0.4);
  }

  private legs(dt: number, now: Now, at: V, yaw: number, size: number, speed: number, go: number, posed: number, way: Way) {
    const { pose, feet } = this;
    const [c, s] = [cos(yaw), sin(yaw)];
    /** A place in the world, from under the hips. */
    const inBody = (x: number, y: number, z: number): V => {
      const [dx, dz] = [(x - at[0]) / size, (z - at[2]) / size];
      return [dx * c - dz * s, (y - at[1]) / size, dx * s + dz * c];
    };
    // What they stand on may go up or down with them, and a foot that is on it goes along.
    const rose = isFinite(this.stood) ? at[1] - this.stood : 0;
    this.stood = at[1];
    const strides = go > 0.35;
    const S0 = stance(speed) * this.stride;
    const T = cadence(speed) / this.stride;
    const L = speed / T;
    const duty = clamp((S0 * T) / max(speed, 0.01), 0.12, 0.72);
    const run = smooth(2.2, 5.8, speed);
    feet.forEach((f, i) => {
      const side = i ? -1 : 1;
      const name = i ? 'r' : 'l';
      const rest: V = [pose[AT[`${name}fx` as Channel]] * this.far, 0, pose[AT[`${name}fz` as Channel]] * this.leg_];
      if (way === 'ground') {
        if (strides) {
          const ph = (this.ph + (i ? 0.5 : 0)) % 1;
          if (ph < duty) {
            const u = ph / duty;
            const ideal: V = [rest[0], 0, S0 * (0.5 - u) + 0.02];
            if (!f.down) {
              this.setDown(f, ideal, at, yaw, now, size);
              this.onStep?.(f.x, f.y, f.z, lerp(0.35, 1, run));
            }
            f.step = 1;
            const b = inBody(f.x, f.y, f.z);
            // It stays where it came down. Only when the body went somewhere else does it give in.
            const off = hypot(b[0] - ideal[0], b[2] - ideal[2]);
            const k = smooth(0.1, 0.34, off) * (1 - exp(-16 * dt));
            if (k > 0) {
              f.x += ((ideal[0] - b[0]) * c + (ideal[2] - b[2]) * s) * size * k;
              f.z += ((ideal[2] - b[2]) * c - (ideal[0] - b[0]) * s) * size * k;
            }
            const high = at[1] + this.slope(now, f.x - at[0], f.z - at[2]);
            // On a stair it is still on the step below for a while. More than that is a floor that moves.
            f.y += (high - f.y) * max(k, smooth(0.09, 0.2, abs(high - f.y)));
            f.at = inBody(f.x, f.y, f.z);
            f.pitch = 0.3 * (1 - run * 0.6) * (1 - smooth(0, 0.22, u)) - lerp(0.62, 0.85, run) * smooth(0.58, 1, u);
          } else {
            const u = (ph - duty) / (1 - duty);
            if (f.down) {
              f.down = false;
              f.from = [...f.at];
            }
            const e = smooth(0, 1, u);
            const m = -(1 - duty) * L * 0.9;
            const [u2, u3] = [u * u, u * u * u];
            const z = (2 * u3 - 3 * u2 + 1) * f.from[2] + (u3 - 2 * u2 + u) * m + (3 * u2 - 2 * u3) * (S0 / 2 + 0.02) + (u3 - u2) * m;
            const lift = lerp(0.075, 0.24, run) * this.leg_ * smooth(0, 0.42, u) * (1 - smooth(0.42, 1, u)) + 0.02 * sin(u * PI);
            const [wx, wz] = [rest[0] * c + z * s, z * c - rest[0] * s];
            f.at = [lerp(f.from[0], rest[0], e), lift + this.slope(now, wx * size, wz * size) / size, z];
            f.pitch = lerp(-lerp(0.62, 0.85, run) - 0.5 * run * sin(PI * min(1, u * 1.6)), 0.3 * (1 - run * 0.6), smooth(0.15, 0.92, u));
          }
        } else {
          // Nobody walks: a foot that is no longer under the body takes one step.
          if (!f.down && f.step >= 1) {
            f.from = [...f.at];
            f.step = 0;
          }
          const other = feet[1 - i];
          if (f.down) {
            const high = at[1] + this.slope(now, f.x - at[0], f.z - at[2]);
            f.y += rose + (high - f.y - rose) * (1 - exp(-10 * dt));
          }
          const b = inBody(f.x, f.y, f.z);
          let twist = yaw - f.yaw;
          twist -= Math.round(twist / TAU) * TAU;
          if (f.down && other.step >= 1 && (hypot(b[0] - rest[0], b[2] - rest[2]) > 0.075 || abs(twist) > 0.45)) {
            f.down = false;
            f.step = 0;
            f.from = [...f.at];
          }
          if (!f.down) {
            f.step = min(1, f.step + dt / 0.19);
            const e = smooth(0, 1, f.step);
            f.at = [lerp(f.from[0], rest[0], e), lerp(f.from[1], 0, e) + 0.055 * sin(PI * f.step), lerp(f.from[2], rest[2], e)];
            f.pitch = -0.4 * sin(PI * f.step);
            if (f.step >= 1) {
              this.setDown(f, rest, at, yaw, now, size);
              this.onStep?.(f.x, f.y, f.z, 0.2);
            }
          } else {
            f.at = b;
            f.pitch *= exp(-12 * dt);
          }
        }
      } else f.down = false;
      if (posed > 0.001) {
        const k = min(1, posed);
        const to: V = [rest[0], pose[AT[`${name}fy` as Channel]] * this.leg_, rest[2]];
        if (way !== 'ground' && !f.down) f.at = f.at.map((q, a) => q + (to[a] - q) * (1 - exp(-18 * dt))) as V;
        const shown: V = [lerp(f.at[0], to[0], k), lerp(f.at[1], to[1] + (way === 'ground' ? f.at[1] : 0), k), lerp(f.at[2], to[2], k)];
        this.shown[i] = shown;
        this.pitch[i] = lerp(f.pitch, pose[AT[`${name}fp` as Channel]], k);
        if (way !== 'ground') f.pitch = this.pitch[i];
        void side;
      } else {
        this.shown[i] = f.at;
        this.pitch[i] = f.pitch;
      }
    });
  }
  /** How high they were in the last picture. */
  private stood = NaN;
  private readonly shown: [V, V] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  private readonly pitch: [number, number] = [0, 0];
  private readonly soles: [V, V] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  /** Where a foot is in the world. */
  feetAt(i: number): V {
    return this.soles[i];
  }

  private watch(dt: number, now: Now, at: V, yaw: number, size: number, speed: number, turning: number, near: boolean) {
    const { pose } = this;
    let [x, y] = [0, 0];
    if (now.eyes) {
      const [dx, dy, dz] = [now.eyes.x - at[0], now.eyes.y - at[1] - 1.33 * size, now.eyes.z - at[2]];
      let a = atan2(dx, dz) - yaw;
      a -= Math.round(a / TAU) * TAU;
      // What is behind them is not looked at with a broken neck.
      const seen = smooth(2.5, 2.0, abs(a));
      x = clamp(a, -1.25, 1.25) * seen;
      y = clamp(atan2(dy, max(0.2, hypot(dx, dz))), -0.8, 0.8) * seen;
    } else {
      // Nobody stares: the eyes go from one thing to another, and look into the turn.
      this.gaze[2] -= dt;
      if (this.gaze[2] < 0) {
        this.gaze[2] = 0.7 + this.luck() * 2.6;
        const wide = speed > 0.6 ? 0.18 : 0.55;
        this.gaze[0] = this.luck() < 0.4 ? 0 : (this.luck() - 0.5) * 2 * wide;
        this.gaze[1] = (this.luck() - 0.55) * 0.3;
      }
      x = this.gaze[0] + turning * 0.5 * smooth(0.5, 3, speed);
      y = this.gaze[1];
    }
    if (!near) return;
    const body = pose[AT.ht] + pose[AT.st];
    const [tx, ty] = [this.turned[0].go(x * 0.72, dt), this.turned[1].go(y * 0.62, dt)];
    const k = this.move && !MOVES[this.move.is].arms ? 0.15 : 1;
    pose[AT.nt] = pose[AT.nt] * (1 - 0.8 * k) + (tx - body * 0.85) * k;
    // Up is less, and what the back does the neck undoes, so that the face stays on the world.
    pose[AT.np] += -ty * k - (pose[AT.sp] + pose[AT.hp]) * 0.45;
    this.look[0] = clamp(this.eyes[0].go((x - tx) * 1.6 + x * 0.15, dt), -1, 1);
    this.look[1] = clamp(this.eyes[1].go((y - ty) * 1.8 + y * 0.2, dt), -1, 1);
  }

  /** From angles to bones. */
  private solve(dt: number, now: Now, at: V, yaw: number, size: number, bank: number, way: Way) {
    const { pose: p, shown } = this;
    const g = (c: Channel) => p[AT[c]];
    const tall = clamp(this.tall.go(1 + (way === 'air' ? clamp(abs(now.rise) * 0.011, 0, 0.09) : 0), dt), 0.62, 1.32);
    const wide = 1 / sqrt(tall);
    const dip = this.dip.go(0, dt);
    // Where the body is seen from: on its feet, or on what it sits on.
    const seat = this.ways.sit + this.ways.ride;
    const base = lerp(0, 0.115 - this.S.root, seat);

    // The hips come down as far as the legs need.
    let need = 0;
    if (way === 'ground')
      for (let i = 0; i < 2; i++) {
        const f = shown[i];
        const x = (i ? -1 : 1) * this.S.hipX + g('hx');
        const heel = max(0, -this.pitch[i]) * 0.085;
        const flat = hypot(f[0] - x, f[2] - g('hz'));
        const reach = (this.S.thigh + this.S.shin) * 1.045;
        const high = sqrt(max(0.02, reach * reach - flat * flat)) + this.S.ankle + heel + f[1];
        need = min(need, high - this.S.hipY - g('hy') * this.high);
      }
    const low = this.drop.go(max(need, -0.22), dt);

    const lean: V = [sin(bank) * 0.55, 0, 0];
    const hip: V = [g('hx') + lean[0], this.S.root + base + g('hy') * this.high + low + clamp(dip, -0.2, 0.05), g('hz')];
    const F: Record<number, { m: Axes; o: V; s: V }> = this.frames;
    const root = F[BONE.root];
    root.m.set(ONE);
    spin(root.m, 1, g('ht'));
    spin(root.m, 0, g('over') + g('hp'));
    spin(root.m, 2, bank * -1 + g('hr') + g('side'));
    root.o = hip;
    /** What turns on something else: where its joint is in it, and how it is turned. */
    const child = (b: number, from: number, turn: (m: Axes) => void, more: V = [0, 0, 0]) => {
      const f = F[b];
      const u = F[from];
      const j = (k: number) => this.J[b * 3 + k] - this.J[from * 3 + k] + more[k];
      const d = apply(u.m, j(0), j(1), j(2));
      f.o = [u.o[0] + d[0], u.o[1] + d[1], u.o[2] + d[2]];
      f.m.set(u.m);
      turn(f.m);
      return f;
    };
    child(BONE.spine, BONE.root, (m) => {
      spin(m, 1, g('st') * 0.4);
      spin(m, 0, g('sp') * 0.5);
      spin(m, 2, g('sr') * 0.5);
    });
    child(BONE.chest, BONE.spine, (m) => {
      spin(m, 1, g('st') * 0.6);
      spin(m, 0, g('sp') * 0.5);
      spin(m, 2, g('sr') * 0.5);
    });
    const head = child(BONE.head, BONE.chest, (m) => {
      spin(m, 1, g('nt'));
      spin(m, 0, g('np'));
      spin(m, 2, g('nr'));
    });

    for (const i of [0, 1]) {
      const [n, m] = [i ? 'r' : 'l', i ? -1 : 1];
      const a = i * RIGHT_ARM;
      const q = (c: string) => p[AT[`${n}${c}` as Channel]];
      const long = 1 + clamp(q('as'), -0.2, 0.5);
      const f = child(
        BONE.upper + a,
        BONE.chest,
        (o) => {
          spin(o, 0, -q('ap'));
          spin(o, 2, m * q('ar'));
          spin(o, 1, -m * q('at'));
        },
        [0, q('sh') + 0.022 * smooth(1.6, 3, q('ap')) * (1 - abs(cos(q('ar'))) * 0.2), 0],
      );
      f.s = [1 / sqrt(long), long, 1 / sqrt(long)];
      const e = child(BONE.fore + a, BONE.upper + a, (o) => spin(o, 0, -clamp(q('ae'), -0.05, 2.5)), [0, -this.S.upper * (long - 1), 0]);
      e.s = f.s;
      child(
        BONE.hand + a,
        BONE.fore + a,
        (o) => {
          spin(o, 1, -m * q('hw'));
          spin(o, 2, -m * q('hb'));
        },
        [0, -this.S.fore * (long - 1), 0],
      );
      for (const [b, tip, c] of [
        [BONE.fingers, BONE.tips, 'fg'],
        [BONE.index, BONE.indexTip, 'ix'],
      ] as const) {
        child(b + a, BONE.hand + a, (o) => spin(o, 2, -m * q(c) * 0.95));
        child(tip + a, b + a, (o) => spin(o, 2, -m * q(c) * 1.1));
      }
      child(BONE.thumb + a, BONE.hand + a, (o) => {
        spin(o, 0, 0.35 * q('th'));
        spin(o, 2, -m * q('th') * 0.8);
      });
    }

    for (const i of [0, 1]) this.leg(i as 0 | 1, i ? g('rkn') : g('lkn'), now, yaw);
    this.sway(dt, now, yaw, at, size);

    // ---- out: every bone from where it is in the body that stands still, to where it is in the world
    const [c, s] = [cos(yaw) * size, sin(yaw) * size];
    const { out } = this;
    for (let b = 0; b < BONES; b++) {
      const { m, o, s: k } = F[b];
      const [jx, jy, jz] = [this.J[b * 3], this.J[b * 3 + 1], this.J[b * 3 + 2]];
      // In the body, then pressed or drawn out, then turned and put where they are.
      const row = (r: number): [number, number, number, number] => {
        const [x, y, z] = [m[r] * k[0], m[3 + r] * k[1], m[6 + r] * k[2]];
        return [x, y, z, o[r] - x * jx - y * jy - z * jz];
      };
      const [X, Y, Z] = [row(0), row(1), row(2)];
      for (let q = 0; q < 4; q++) {
        const [x, y, z] = [X[q] * wide, Y[q] * tall, Z[q] * wide];
        out[b * 12 + q] = x * c + z * s + (q === 3 ? at[0] : 0);
        out[b * 12 + 4 + q] = y * size + (q === 3 ? at[1] : 0);
        out[b * 12 + 8 + q] = z * c - x * s + (q === 3 ? at[2] : 0);
      }
    }
    const place = (b: number, x: number, y: number, z: number): V => {
      const f = F[b];
      const d = apply(f.m, x, y, z);
      const [px, py, pz] = [(f.o[0] + d[0]) * wide, (f.o[1] + d[1]) * tall, (f.o[2] + d[2]) * wide];
      return [at[0] + px * c + pz * s, at[1] + py * size, at[2] + pz * c - px * s];
    };
    const [hl, hr] = [place(BONE.hand, 0, -0.06, 0), place(BONE.hand + RIGHT_ARM, 0, -0.06, 0)];
    this.hands.splice(0, 3, (hl[0] + hr[0]) / 2, (hl[1] + hr[1]) / 2, (hl[2] + hr[2]) / 2);
    this.right.splice(0, 3, ...hr);
    this.top.splice(0, 3, ...place(BONE.head, 0, 0.62, 0));
    this.headNow.splice(0, 3, ...place(BONE.head, 0, 0.26, 0));
    for (const i of [0, 1]) this.soles[i].splice(0, 3, ...place(BONE.foot + i * RIGHT_LEG, 0, -this.S.ankle, 0.04));
    void head;
  }
  /** The right hand, for what is held in one. */
  readonly right: V = [0, 0, 0];
  readonly headNow: V = [0, 0, 0];
  private readonly frames: Record<number, { m: Axes; o: V; s: V }> = Object.fromEntries(Array.from({ length: BONES }, (_, b) => [b, { m: new Float64Array(9), o: [0, 0, 0] as V, s: [1, 1, 1] as V }]));

  /** A leg from the hip to where the foot is, with the knee in front. */
  private leg(i: 0 | 1, out: number, now: Now, yaw: number) {
    const F = this.frames;
    const l = i * RIGHT_LEG;
    const m = i ? -1 : 1;
    const root = F[BONE.root];
    const d0 = apply(root.m, m * this.S.hipX, this.S.hipY - this.S.root, 0);
    const hip: V = [root.o[0] + d0[0], root.o[1] + d0[1], root.o[2] + d0[2]];
    const f = this.shown[i];
    const pitch = this.pitch[i];
    // The foot turns on its toes when the heel is up, and on the heel when the toes are.
    const turn = this.frames[BONE.foot + l];
    turn.m.set(ONE);
    const swim = min(1, this.ways.swim + this.ways.dive + this.ways.tumble);
    if (swim > 0.01) spin(turn.m, 0, (this.pose[AT.over] + this.pose[AT.hp]) * swim);
    spin(turn.m, 1, m * 0.16 + (this.feet[i].down ? clamp(this.turnOf(i, yaw), -0.7, 0.7) : 0));
    // On a slope it lies on the slope.
    if (now.slope && now.slope.y > 0.3 && this.ways.ground > 0.5) {
      const [c, s] = [cos(yaw), sin(yaw)];
      const [nx, nz] = [now.slope.x * c - now.slope.z * s, now.slope.x * s + now.slope.z * c];
      const k = this.feet[i].down ? 1 : 0.5;
      spin(turn.m, 0, atan2(nz, now.slope.y) * k);
      spin(turn.m, 2, -atan2(nx, now.slope.y) * k);
    }
    const flat = T1;
    flat.set(turn.m);
    spin(turn.m, 0, -pitch);
    const hinge = pitch < 0 ? this.S.toeZ + 0.012 : -0.045;
    const a = apply(flat, 0, 0, hinge);
    const b = apply(turn.m, 0, this.S.ankle, -hinge);
    let ankle: V = [f[0] + a[0] + b[0], f[1] + a[1] + b[1], f[2] + a[2] + b[2]];
    if (swim > 0.01) {
      // The feet are behind somebody who swims, and not under them.
      const lying = apply(root.m, f[0], f[1] - this.S.root + this.S.ankle, f[2]);
      ankle = [lerp(ankle[0], root.o[0] + lying[0], swim), lerp(ankle[1], root.o[1] + lying[1], swim), lerp(ankle[2], root.o[2] + lying[2], swim)];
    }
    let v: V = [ankle[0] - hip[0], ankle[1] - hip[1], ankle[2] - hip[2]];
    let d = hypot(...v) || 1e-4;
    const whole = this.S.thigh + this.S.shin;
    // A leg gives a little before it lets go of the ground.
    const stretch = clamp(d / (whole * 0.998), 1, 1.12);
    const far = whole * 0.998 * stretch;
    if (d > far) {
      v = [(v[0] * far) / d, (v[1] * far) / d, (v[2] * far) / d];
      ankle = [hip[0] + v[0], hip[1] + v[1], hip[2] + v[2]];
      d = far;
    }
    const near = max(d, 0.12);
    const [A, B] = [this.S.thigh * stretch, this.S.shin * stretch];
    const bend = acos(clamp((A * A + near * near - B * B) / (2 * A * near), -1, 1));
    const n: V = [v[0] / d, v[1] / d, v[2] / d];
    // Which way the knee looks: ahead, and out as much as it is asked.
    const ahead = apply(root.m, sin(m * out), 0.0, cos(m * out));
    // For somebody whose foot is right in front of them, up is ahead.
    const pole: V = [ahead[0], ahead[1] + 0.25 * max(0, n[2]), ahead[2]];
    const k = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
    let q: V = [pole[0] - n[0] * k, pole[1] - n[1] * k, pole[2] - n[2] * k];
    const ql = hypot(...q) || 1;
    q = [q[0] / ql, q[1] / ql, q[2] / ql];
    const knee: V = [hip[0] + (n[0] * cos(bend) + q[0] * sin(bend)) * A, hip[1] + (n[1] * cos(bend) + q[1] * sin(bend)) * A, hip[2] + (n[2] * cos(bend) + q[2] * sin(bend)) * A];
    const bone = (at: { m: Axes; o: V; s: V }, from: V, to: V) => {
      const y: V = [from[0] - to[0], from[1] - to[1], from[2] - to[2]];
      const yl = hypot(...y) || 1;
      y[0] /= yl;
      y[1] /= yl;
      y[2] /= yl;
      const e = q[0] * y[0] + q[1] * y[1] + q[2] * y[2];
      let z: V = [q[0] - y[0] * e, q[1] - y[1] * e, q[2] - y[2] * e];
      const zl = hypot(...z) || 1;
      z = [z[0] / zl, z[1] / zl, z[2] / zl];
      at.m.set([y[1] * z[2] - y[2] * z[1], y[2] * z[0] - y[0] * z[2], y[0] * z[1] - y[1] * z[0], ...y, ...z]);
      at.o = from;
      at.s = [1 / sqrt(stretch), stretch, 1 / sqrt(stretch)];
    };
    bone(F[BONE.thigh + l], hip, knee);
    bone(F[BONE.shin + l], knee, ankle);
    turn.o = ankle;
    const toe = F[BONE.toe + l];
    const t0 = apply(turn.m, 0, 0.02 - this.S.ankle, this.S.toeZ);
    toe.o = [ankle[0] + t0[0], ankle[1] + t0[1], ankle[2] + t0[2]];
    // The toes stay flat for as long as they are on the ground.
    toe.m.set(turn.m);
    spin(toe.m, 0, pitch < 0 ? max(pitch, -0.95) * (this.feet[i].down || this.ways.ground < 0.5 ? 0.95 : 0.5) : 0);
  }
  private turnOf(i: 0 | 1, yaw: number) {
    const d = this.feet[i].yaw - yaw;
    return d - Math.round(d / TAU) * TAU;
  }

  /** Hair and skirts: what holds them moves, and they come after. */
  private sway(dt: number, now: Now, yaw: number, at: V, size: number) {
    const F = this.frames;
    const { shake, headWas, headRan, swings, pose } = this;
    const head = F[BONE.head];
    const [c, s] = [cos(yaw), sin(yaw)];
    // Where the head is in the world, and how it speeds up and slows down there.
    const w: V = [at[0] / size + head.o[0] * c + head.o[2] * s, at[1] / size + head.o[1], at[2] / size + head.o[2] * c - head.o[0] * s];
    const h = max(dt, 0.008);
    const v: V = [0, 1, 2].map((k) => clamp((w[k] - headWas[k]) / h, -14, 14)) as V;
    for (let k = 0; k < 3; k++) {
      const a = clamp((v[k] - headRan[k]) / h, -60, 60);
      shake[k] += (a - shake[k]) * (1 - exp(-20 * dt));
      headRan[k] = v[k];
      headWas[k] = w[k];
    }
    // As the body sees it: to its left, up, ahead. The air holds hair back as well.
    const drag = 0.55;
    const [ax, ay, az] = [shake[0] * c - shake[2] * s + (v[0] * c - v[2] * s) * drag, shake[1] + v[1] * 0.75, shake[0] * s + shake[2] * c + (v[0] * s + v[2] * c) * drag];
    const tip = pose[AT.np] + pose[AT.sp] + pose[AT.hp] + pose[AT.over];
    const side = pose[AT.nr] + pose[AT.sr] + pose[AT.hr];
    const breeze = sin(this.t * 1.7 + this.seed * 9) * 0.025;
    for (const b of [BONE.hairBack, BONE.hairLeft, BONE.hairRight, BONE.hairTop]) {
      const q = swings[b];
      const top = b === BONE.hairTop;
      const k = top ? 0.007 : 0.036;
      // Hanging hair goes back to straight down, and lifts when they fall.
      const x = q.x.go(top ? -az * k : clamp(az * k - tip * 0.75, b === BONE.hairBack ? -0.35 : -0.9, 1.25) + breeze, dt);
      const lift = top ? 0 : clamp(-ay * 0.016, 0, 0.9);
      const z = q.z.go(top ? ax * k : clamp(-ax * k * 0.8 - side * 0.7, -0.8, 0.8) + (b === BONE.hairLeft ? lift : b === BONE.hairRight ? -lift : 0), dt);
      const f = F[b];
      const d = apply(head.m, this.J[b * 3], this.J[b * 3 + 1] - this.S.neck, this.J[b * 3 + 2]);
      f.o = [head.o[0] + d[0], head.o[1] + d[1], head.o[2] + d[2]];
      f.m.set(head.m);
      spin(f.m, 0, x + (b === BONE.hairBack ? lift : 0));
      spin(f.m, 2, z);
      if (top) {
        const e = clamp(1 + q.x.v * 0.01 - ay * 0.0016, 0.86, 1.16);
        f.s = [1 / sqrt(e), e, 1 / sqrt(e)];
      }
    }
    // A skirt is pushed by the thighs, and flies up when they come down.
    const root = F[BONE.root];
    const thigh = (i: number) => {
      const y = F[BONE.thigh + i * RIGHT_LEG].m;
      return [atan2(-y[5], max(0.05, y[4])), atan2(-y[3], max(0.05, y[4]))] as const;
    };
    const [l, r] = [thigh(0), thigh(1)];
    const lean = pose[AT.hp] + pose[AT.over];
    const fly = clamp(-ay * 0.018, -0.05, 0.75);
    for (const [b, x, z] of [
      [BONE.skirtFront, -max(0.02, max(l[0], r[0]) * 0.86 + lean * 0.4) - fly * 0.8, 0],
      [BONE.skirtBack, max(0.02, -min(l[0], r[0]) * 0.8 - lean * 0.2) + fly * 0.8 + clamp(az * 0.012, 0, 0.35), 0],
      [BONE.skirtLeft, -((l[0] + r[0]) / 2) * 0.35 + clamp(az * 0.01, -0.2, 0.3), max(0, l[1]) * 0.7 + fly * 0.8 - clamp(ax * 0.01, -0.2, 0.2)],
      [BONE.skirtRight, -((l[0] + r[0]) / 2) * 0.35 + clamp(az * 0.01, -0.2, 0.3), min(0, r[1]) * 0.7 - fly * 0.8 - clamp(ax * 0.01, -0.2, 0.2)],
    ] as const) {
      const q = swings[b];
      const f = F[b];
      const d = apply(root.m, this.J[b * 3], this.J[b * 3 + 1] - this.S.root, this.J[b * 3 + 2]);
      f.o = [root.o[0] + d[0], root.o[1] + d[1], root.o[2] + d[2]];
      f.m.set(root.m);
      spin(f.m, 0, clamp(q.x.go(x, dt), -1.75, 1.3));
      spin(f.m, 2, clamp(q.z.go(z, dt), -1, 1));
    }
    void now;
  }

  /** The face goes from one mood to the next. */
  private mimic(dt: number, feel: Mood, mouth: number, way: Way, now: Now) {
    const { face } = this;
    // A long fall is not something to smile at.
    if (way === 'tumble' || way === 'dive') feel = way === 'dive' ? 'shout' : 'wow';
    if (way === 'air' && now.rise < -6.5 && this.aired > 0.7) feel = 'wow';
    const to = { ...MOODS[feel] };
    if (this.speed > 4.8 && way === 'ground' && feel === 'calm') Object.assign(to, { mouth: 0.16 + 0.12 * this.ran, wide: 0.032, teeth: 0.8, brow: 0.2, curve: 0.55 });
    if (this.tired > 0.25 && feel === 'calm') Object.assign(to, { mouth: 0.42 + 0.2 * sin(this.t * 6), wide: 0.026, open: 0.7, tilt: 0.45, curve: 0.1 });
    const asleep = this.move?.is === 'sleep' && !this.move.over;
    const crying = this.move?.is === 'cry' && !this.move.over;
    if (asleep || crying) to.open = 0;
    if (this.move?.is === 'laugh' && !this.move.over) Object.assign(to, { open: 0.08, squint: 1, mouth: 1 });
    if (mouth) to.mouth = max(to.mouth * 0.4, mouth);
    if (this.talk > 0) {
      this.talk -= dt;
      const t = this.t;
      to.mouth = clamp(0.42 + 0.4 * sin(t * 21) * sin(t * 13.3 + 1) + 0.25 * sin(t * 33), 0.02, 0.9);
      to.wide += 0.007 * sin(t * 17);
      to.teeth = 0.7;
    }
    for (const k in face) {
      const c = k as keyof Face;
      face[c] += (to[c] - face[c]) * (1 - exp(-(c === 'mouth' ? 26 : 13) * dt));
    }
    this.tears = crying ? (this.tears + dt * 0.9) % 1 || 0.001 : 0;
    this.nextBlink -= dt;
    if (this.nextBlink < -0.13) this.nextBlink = this.luck() < 0.18 ? 0.12 : 1.6 + this.luck() * 3.4;
    this.blink = this.nextBlink < 0 ? 1 - sin((-this.nextBlink / 0.13) * PI) ** 0.7 : 1;
  }
}
void [T2, mul];

