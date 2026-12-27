import type { Camera, Person, Where } from './api.ts';
import { LAND, MOVING, STILL, type Physics, type Three } from './physics/index.ts';
import type { V3 } from './piece.ts';

/**
 * Whoever holds the camera. They walk behind the person with a little weight, look where they are going, rise and fall less
 * than they do, step around what is in the way, and give way at once to the thumb. Only numbers: where it is, where it looks and
 * how wide it sees.
 */
const { PI, abs, atan2, cos, exp, hypot, max, min, sin, tan, atan } = Math;
const DEG = 180 / PI;
const WALLS = LAND | STILL | MOVING;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
const short = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;
const ease = (v: number, to: number, quick: number, dt: number) => v + (to - v) * (1 - exp(-quick * dt));

/** Whom it looks after, as they are in this picture. */
export type Subject = Three & {
  vx: number;
  vy: number;
  vz: number;
  /** Where they look, in degrees. */
  turn: number;
  size: number;
  /** They stand, climb or swim: their height is where the eye should be. */
  stands: boolean;
  /** They ride something this long. */
  rides?: number;
};

type Mode = 'follow' | 'side' | 'above' | 'first' | 'still' | 'path';
type Path = { places: V3[]; long: number; to?: Where; t: number; done: () => void; after: Mode };

export class Eyes implements Camera {
  mode: Mode = 'follow';
  /** Where the camera looks, in degrees: 0 is +z. Whoever goes forward goes this way. */
  yaw = 0;
  /** How far down it looks. */
  pitch = 14;
  /** What it sees of the world, from here to there. */
  readonly at: Three = { x: 0, y: 3, z: -6 };
  readonly to: Three = { x: 0, y: 1, z: 0 };
  fov = 60;
  who: Person | null = null;
  private far = 5.6;
  private high = 1.25;
  private sideFrom = 180;
  private aboveFrom = 0;
  private spot: V3 = [0, 4, -8];
  private eyes: Where = [0, 0, 0];
  private path_: Path | null = null;
  /** The point that it goes around, which is a little behind the person in everything they do. */
  private readonly middle: Three = { x: 0, y: 0, z: 0 };
  private readonly lead = { x: 0, z: 0 };
  /** How far it is now: less than it wants when there is a wall. */
  private now = 5.6;
  private touched = 99;
  private jolt = 0;
  /** Where a game asked it to look, and for how long it goes on turning. */
  private aim: { to: Where; for: number } | null = null;
  private t = 0;
  private born = false;
  private falls = 0;
  /** It looks at somebody's face, wherever they are put. */
  private faces: number | null = null;

  constructor(
    private readonly physics: Physics,
    private readonly where: (at: Where) => V3,
    private readonly calm: boolean,
  ) {}

  // ---- what a game asks for

  follow(how: { far?: number; high?: number; who?: Person } = {}) {
    this.mode = 'follow';
    this.far = clamp(how.far ?? 5.6, 1.5, 40);
    this.high = clamp(how.high ?? 1.25, 0, 20);
    this.who = how.who ?? null;
    this.faces = null;
  }
  side(how: { far?: number; high?: number; from?: number } = {}) {
    this.mode = 'side';
    this.far = clamp(how.far ?? 10, 2, 60);
    this.high = clamp(how.high ?? 1.6, -5, 30);
    this.sideFrom = how.from ?? 180;
  }
  above(how: { far?: number; from?: number } = {}) {
    this.mode = 'above';
    this.far = clamp(how.far ?? 15, 3, 80);
    this.aboveFrom = how.from ?? 0;
  }
  first() {
    this.mode = 'first';
    this.pitch = 0;
  }
  still(at: V3, to: Where) {
    this.mode = 'still';
    this.spot = at;
    this.eyes = to;
  }
  path(places: readonly V3[], how: { in?: number; to?: Where } = {}): Promise<void> {
    if (!places.length) return Promise.resolve();
    this.path_?.done();
    return new Promise((done) => {
      const after = this.path_ ? this.path_.after : this.mode;
      this.path_ = { places: places.map((p) => [...p] as V3), long: max(0.1, how.in ?? places.length * 1.6), to: how.to, t: 0, done, after };
      this.mode = 'path';
    });
  }
  look(to: Where, seconds = 1.6) {
    this.aim = { to, for: seconds };
  }
  /** How high the water is, where there is some. The eye stays over it. */
  water: number | null = null;
  /** How wet the glass is, for whoever draws it. */
  glass = 0;
  wet(much: number) {
    this.glass = Math.min(1, Math.max(0, much));
  }
  shake(much = 0.5) {
    if (!this.calm) this.jolt = min(1, max(this.jolt, much));
  }

  // ---- what the hand and the picture ask of it

  /** The thumb went this many degrees across and down. */
  turn(across: number, down: number) {
    this.aim = null;
    this.touched = 0;
    this.yaw += across;
    this.pitch = clamp(this.pitch + down, this.mode === 'first' ? -70 : -22, this.mode === 'first' ? 70 : 72);
  }
  /** Nearer or further, by a wheel. */
  nearer(much: number) {
    this.far = clamp(this.far * (1 + much * 0.12), 2.2, 14);
  }
  /** In front of somebody, to see their face. */
  front(turn: number) {
    this.faces = this.yaw = turn + 172;
    this.pitch = 9;
  }
  /** What a game had asked for, to be asked for again. */
  keeps(): () => void {
    const { mode, far, high, who } = this;
    return () => {
      Object.assign(this, { mode: mode === 'path' ? 'follow' : mode, far, high, who, faces: null });
    };
  }
  /** Behind somebody at once: they were put somewhere else. */
  behind(s: Subject) {
    this.yaw = this.faces ?? s.turn;
    this.pitch = this.faces === null ? 14 : 9;
    Object.assign(this.middle, { x: s.x, y: s.y, z: s.z });
    this.lead.x = this.lead.z = 0;
    this.now = this.far;
    this.born = true;
  }
  /** Which way is forward for the stick. */
  get ahead(): number {
    if (this.mode === 'side') return this.sideFrom + 180;
    if (this.mode === 'above') return this.aboveFrom;
    if (this.mode === 'still' || this.mode === 'path') return atan2(this.to.x - this.at.x, this.to.z - this.at.z) * DEG;
    return this.yaw;
  }

  /** Another picture. `wide`: how many times as wide as high. */
  update(dt: number, s: Subject, wide: number) {
    this.t += dt;
    this.touched += dt;
    if (!this.born) this.behind(s);
    const { middle, lead } = this;
    const speed = hypot(s.vx, s.vz);
    // Along the ground it is right behind them. Up and down it waits: a jump is seen, and is not a lift.
    const near = hypot(s.x - middle.x, s.y - middle.y, s.z - middle.z);
    if (near > 12) this.behind({ ...s, turn: this.mode === 'follow' ? s.turn : this.yaw });
    middle.x = ease(middle.x, s.x, s.rides ? 16 : 13, dt);
    middle.z = ease(middle.z, s.z, s.rides ? 16 : 13, dt);
    const up = s.y - middle.y;
    if (s.stands || s.rides) middle.y = ease(middle.y, s.y, abs(up) > 1.2 ? 9 : 6, dt);
    else if (up > 1.7) middle.y = ease(middle.y, s.y - 1.7, 8, dt);
    else if (up < -0.4) middle.y = min(s.y + 1.5, ease(middle.y, s.y + 0.4, 11, dt));
    const ahead = this.calm ? 0 : min(1.25, speed * 0.17) * (s.rides ? 1.5 : 1);
    lead.x = ease(lead.x, speed > 0.5 ? (s.vx / speed) * ahead : 0, 2.6, dt);
    lead.z = ease(lead.z, speed > 0.5 ? (s.vz / speed) * ahead : 0, 2.6, dt);
    this.jolt = max(0, this.jolt - dt * 2.6);

    if (this.mode === 'path') this.along(dt);
    else if (this.mode === 'still') this.stay();
    else if (this.mode === 'first') this.inside(s);
    else if (this.mode === 'side') this.beside(s);
    else if (this.mode === 'above') this.over(s);
    else this.after(dt, s, speed);

    // As much of the world for a tall phone as for a wide one: it sees at least so far to the sides.
    const least = this.mode === 'follow' || this.mode === 'first' ? 37 : 32;
    const tall = wide < 1 ? 2 * atan(tan((least / DEG) / 2) / wide) * DEG : 50;
    const quick = this.calm ? 0 : clamp((speed - 5) * 0.55, 0, 6);
    this.fov = ease(this.fov, clamp(tall, 46, 72) + quick, 3, dt);
    if (this.jolt > 0) {
      const k = this.jolt * this.jolt * 0.16;
      this.to.x += sin(this.t * 71) * k;
      this.to.y += sin(this.t * 93 + 1) * k;
      this.to.z += sin(this.t * 83 + 2) * k;
    }
  }

  private after(dt: number, s: Subject, speed: number) {
    const { at, to, middle, lead } = this;
    const free = this.touched > (s.rides ? 0.7 : 1.1);
    if (this.aim) {
      const [x, , z] = this.where(this.aim.to);
      const goes = short(this.yaw, atan2(x - at.x, z - at.z) * DEG);
      this.yaw += clamp(goes * 3.2, -150, 150) * dt;
      this.aim.for -= dt;
      if (this.aim.for < 0) this.aim = null;
    } else if (free && speed > 1 && this.faces === null) {
      // Little by little behind where they go, but not when they come towards it: then they want to see their own face.
      const goes = short(this.yaw, atan2(s.vx, s.vz) * DEG);
      const much = s.rides ? clamp(goes, -70, 70) * 2.1 : sin(goes / DEG) * min(1, speed / 6) * (abs(goes) > 155 ? 0.2 : 1) * (this.calm ? 26 : 44);
      this.yaw += much * dt;
    }
    // From high up they look at where they will come down.
    this.falls = !s.stands && s.vy < -9 ? this.falls + dt : 0;
    if (this.falls > 0.25) this.pitch = ease(this.pitch, 42, 2.4, dt);
    else if (free) this.pitch = ease(this.pitch, s.rides ? 17 : 14, speed > 1 ? 0.9 : 0.15, dt);

    const size = 0.45 + s.size * 0.55;
    const wants = (this.far + (s.rides ? s.rides * 0.9 : 0)) * size;
    const eye = { x: middle.x, y: middle.y + (this.high + 0.15) * s.size + (s.rides ? 0.5 : 0), z: middle.z };
    const way = (yaw: number, pitch: number) => ({ x: -sin(yaw / DEG) * cos(pitch / DEG), y: sin(pitch / DEG), z: -cos(yaw / DEG) * cos(pitch / DEG) });
    const room = (yaw: number, pitch = this.pitch) => {
      const w = way(yaw, pitch);
      const m = this.physics.cast(eye, { x: w.x * wants, y: w.y * wants, z: w.z * wants }, 0.22, 0, WALLS);
      return m ? m.far * wants : wants;
    };
    const has = room(this.yaw);
    if (has < wants * 0.8 && free) {
      // Something is in the way. If there is more room to one side, it steps there.
      const [left, right] = [room(this.yaw - 24), room(this.yaw + 24)];
      const over = this.pitch < 50 ? room(this.yaw, this.pitch + 22) : 0;
      if (over > has + 0.6 && over >= max(left, right)) this.pitch += 55 * dt;
      else if (max(left, right) > has + 0.6) this.yaw += (left > right ? -1 : 1) * 46 * dt;
    }
    // Nearer at once, or it would see through walls. Away again without a hurry.
    this.now = has < this.now ? max(has, ease(this.now, has, 26, dt)) : ease(this.now, has, 2.8, dt);
    if (this.now > has + 0.35) this.now = has + 0.35;
    const w = way(this.yaw, this.pitch);
    const far = max(0.55, this.now - 0.05);
    at.x = eye.x + w.x * far;
    at.y = eye.y + w.y * far;
    if (this.water !== null && eye.y > this.water - 0.6) at.y = max(at.y, this.water + 0.4);
    at.z = eye.z + w.z * far;
    to.x = eye.x + lead.x;
    to.y = eye.y + 0.1;
    to.z = eye.z + lead.z;
  }
  private beside(s: Subject) {
    const { at, to, middle, lead } = this;
    const a = this.sideFrom / DEG;
    Object.assign(to, { x: middle.x + lead.x * 1.3, y: middle.y + 1.1 * s.size, z: middle.z + lead.z * 1.3 });
    Object.assign(at, { x: to.x + sin(a) * this.far, y: to.y + this.high, z: to.z + cos(a) * this.far });
  }
  private over(s: Subject) {
    const { at, to, middle, lead } = this;
    const a = (this.aboveFrom + 180) / DEG;
    Object.assign(to, { x: middle.x + lead.x, y: middle.y + 0.6 * s.size, z: middle.z + lead.z });
    Object.assign(at, { x: to.x + sin(a) * this.far * 0.42, y: to.y + this.far * 0.9, z: to.z + cos(a) * this.far * 0.42 });
  }
  private inside(s: Subject) {
    const { at, to } = this;
    const [a, b] = [this.yaw / DEG, this.pitch / DEG];
    Object.assign(at, { x: s.x + sin(a) * 0.12, y: s.y + 1.42 * s.size, z: s.z + cos(a) * 0.12 });
    Object.assign(to, { x: at.x + sin(a) * cos(b), y: at.y - sin(b), z: at.z + cos(a) * cos(b) });
  }
  private stay() {
    const to = this.where(this.eyes);
    Object.assign(this.at, { x: this.spot[0], y: this.spot[1], z: this.spot[2] });
    Object.assign(this.to, { x: to[0], y: to[1] + (typeof this.eyes === 'object' && !Array.isArray(this.eyes) ? 1 : 0), z: to[2] });
  }
  /** Through all of the places, without a corner at any of them. */
  private along(dt: number) {
    const p = this.path_!;
    p.t += dt / p.long;
    const all = p.places;
    const point = (u: number): Three => {
      const x = clamp(u, 0, 1) * (all.length - 1);
      const i = min(all.length - 2, Math.floor(x));
      if (all.length < 2) return { x: all[0][0], y: all[0][1], z: all[0][2] };
      const f = x - i;
      const [a, b, c, d] = [all[max(0, i - 1)], all[i], all[i + 1], all[min(all.length - 1, i + 2)]];
      const one = (k: 0 | 1 | 2) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f);
      return { x: one(0), y: one(1), z: one(2) };
    };
    const u = p.t < 1 ? (1 - cos(PI * clamp(p.t, 0, 1))) / 2 : 1;
    Object.assign(this.at, point(u));
    if (p.to !== undefined) {
      const to = this.where(p.to);
      Object.assign(this.to, { x: to[0], y: to[1] + 0.8, z: to[2] });
    } else {
      const next = point(min(1, u + 0.04));
      if (hypot(next.x - this.at.x, next.y - this.at.y, next.z - this.at.z) > 0.01) Object.assign(this.to, next);
    }
    if (p.t >= 1) {
      this.path_ = null;
      this.mode = p.after;
      p.done();
    }
  }
}
