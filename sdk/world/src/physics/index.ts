import { inflateSync } from 'three/addons/libs/fflate.module.js';
import type { Solid } from '../piece.ts';
import { BYTES } from './bytes.ts';

/**
 * What is solid, what falls and what is in the way, over Rapier (`physics/src/lib.rs`). It goes in steps that are always the
 * same, and knows nothing of people, of rules or of what is seen.
 */

/** Of a second. Every world goes at this pace on every phone, however many pictures it draws. */
export const STEP = 1 / 60;
/** Things fall as fast as people do, or a ball would float beside whoever jumps after it. */
export const GRAVITY = 22;

/** What something is, one bit for each, so that a question can be about several of them. */
export const LAND = 1;
export const STILL = 2;
/** Moved by the clock: a platform, a door, a bar. */
export const MOVING = 4;
/** Falls, rolls and is pushed. */
export const LOOSE = 8;
/** Seen or felt, and never in the way. */
export const GHOST = 16;
export const PERSON = 32;
export const RIDE = 64;
export const SOLID = LAND | STILL | MOVING | LOOSE | RIDE;
/** Nobody has this one: whoever only meets it is met by nobody, and can still be asked about. */
const NOBODY = 1 << 30;
const MEETS: Record<number, number> = {
  [LAND]: LOOSE | RIDE,
  [STILL]: LOOSE | RIDE,
  [MOVING]: LOOSE | RIDE,
  [LOOSE]: LAND | STILL | MOVING | LOOSE | PERSON | RIDE,
  [GHOST]: NOBODY,
  [PERSON]: LOOSE,
  [RIDE]: LAND | STILL | MOVING | LOOSE,
};

export type Three = { x: number; y: number; z: number };
export type Turn = { x: number; y: number; z: number; w: number };
export type Pose = Three & { q: Turn };
/** Where a loose body is, and how it goes. */
export type Going = Pose & { v: Three; w: Three; rests: boolean };

/** What was met: which part and whose, how far along (0 to 1) or how far away, which way it faces, and where. */
export type Met = { part: number; body: number; far: number; nx: number; ny: number; nz: number; x: number; y: number; z: number };

type Raw = {
  memory: WebAssembly.Memory;
  floats(): number;
  words(): number;
  room(bytes: number): number;
  begin(gravity: number, dt: number): void;
  body(n: number, kind: number): void;
  drop_body(n: number): void;
  change(n: number, kind: number): void;
  solid(n: number, body: number, shape: number, kinds: number, meets: number, ghost: number, points: number, corners: number): number;
  drop_solid(n: number): void;
  there(n: number, yes: number): void;
  place(n: number, now: number): void;
  drive(n: number): void;
  knock(n: number): void;
  mass(n: number): number;
  rest(n: number): void;
  weight(n: number, scale: number): void;
  read(n: number): number;
  step(): number;
  ray(most: number, kinds: number, but: number): number;
  cast(kinds: number, but: number): number;
  near(kinds: number, but: number): number;
};

let compiled: Promise<WebAssembly.Module> | undefined;
const compile = () =>
  (compiled ??= (() => {
    const packed = Uint8Array.from(atob(BYTES), (c) => c.charCodeAt(0));
    return WebAssembly.compile(inflateSync(packed) as BufferSource);
  })());

/** Numbers that are given out and come back. */
class Numbers {
  private next = 0;
  private readonly free: number[] = [];
  take = () => this.free.pop() ?? this.next++;
  give = (n: number) => void this.free.push(n);
}

/** How a body is, beyond its shape. */
export type Stuff = { hold?: number; bounce?: number; heavy?: number };
const NOWHERE = 0xffffffff;
/** Less than a tenth of a millimetre. */
const ASIDE = 9e-5;

export class Physics {
  private f: Float32Array;
  private u: Uint32Array;
  private readonly bodies = new Numbers();
  private readonly parts = new Numbers();
  /** Whose each part is. */
  private readonly whose: number[] = [];
  private readonly partsOf = new Map<number, number[]>();
  private readonly falls = new Set<number>();
  /** How many bodies were awake in the last step. */
  awake = 0;

  private constructor(private readonly raw: Raw) {
    raw.begin(-GRAVITY, STEP);
    [this.f, this.u] = this.look();
  }
  static async open(): Promise<Physics> {
    const { exports } = await WebAssembly.instantiate(await compile(), {});
    return new Physics(exports as unknown as Raw);
  }

  /** Its memory grows when it needs more, and what looked into the old one sees nothing. */
  private look(): [Float32Array, Uint32Array] {
    const { memory, floats, words } = this.raw;
    return [(this.f = new Float32Array(memory.buffer, floats(), 16384)), (this.u = new Uint32Array(memory.buffer, words(), 2048))];
  }
  private get F() {
    return this.f.buffer === this.raw.memory.buffer ? this.f : this.look()[0];
  }
  private get U() {
    return this.u.buffer === this.raw.memory.buffer ? this.u : this.look()[1];
  }
  private pose(at: Three, q?: Turn) {
    const f = this.F;
    f[0] = at.x;
    f[1] = at.y;
    f[2] = at.z;
    f[3] = q?.x ?? 0;
    f[4] = q?.y ?? 0;
    f[5] = q?.z ?? 0;
    f[6] = q?.w ?? 1;
    return f;
  }

  /** `still` never moves, `moved` goes where it is told, and `loose` falls. `fast`: so quick or so small that it could go through a wall. */
  body(kind: 'still' | 'moved' | 'loose', at: Three, q?: Turn, how: { slow?: number; turns?: number; fast?: boolean } = {}): number {
    const n = this.bodies.take();
    const f = this.pose(at, q);
    f[7] = how.slow ?? 0;
    f[8] = how.turns ?? 0;
    f[9] = how.fast ? 1 : 0;
    this.raw.body(n, kind === 'still' ? 0 : kind === 'moved' ? 1 : 2);
    this.partsOf.set(n, []);
    if (kind === 'loose') this.falls.add(n);
    return n;
  }
  drop(body: number) {
    for (const part of this.partsOf.get(body) ?? []) this.parts.give(part);
    this.partsOf.delete(body);
    this.falls.delete(body);
    this.raw.drop_body(body);
    this.bodies.give(body);
  }
  has(body: number) {
    return this.partsOf.has(body);
  }
  /** From falling by itself to being moved, and back. */
  change(body: number, kind: 'still' | 'moved' | 'loose') {
    this.falls[kind === 'loose' ? 'add' : 'delete'](body);
    this.raw.change(body, kind === 'still' ? 0 : kind === 'moved' ? 1 : 2);
  }

  /** A part of a body that can be touched, `size` times as big. False when there is no such shape. */
  part(body: number, kind: number, solid: Solid, size: [number, number, number] = [1, 1, 1], { hold = 0.7, bounce = 0, heavy = 1 }: Stuff = {}): boolean {
    const { raw } = this;
    const [sx, sy, sz] = size;
    const wide = Math.min(sx, sz);
    const [points, corners] = [solid.kind === 'hull' || solid.kind === 'mesh' ? solid.points.length / 3 : 0, solid.kind === 'mesh' ? solid.corners.length : 0];
    if (points) {
      const from = (solid as { points: Float32Array }).points;
      const at = raw.room(points * 12 + corners * 4);
      const p = new Float32Array(raw.memory.buffer, at, points * 3);
      for (let i = 0; i < p.length; i += 3) {
        p[i] = from[i] * sx;
        p[i + 1] = from[i + 1] * sy;
        p[i + 2] = from[i + 2] * sz;
      }
      if (solid.kind === 'mesh') new Uint32Array(raw.memory.buffer, at + points * 12, corners).set(solid.corners);
    }
    const at = 'at' in solid && solid.at ? solid.at : [0, 0, 0];
    // A post and a cone stand on their place, and here everything is known by its middle.
    const tilt = 'tilt' in solid ? solid.tilt : undefined;
    const q = turned(('turn' in solid ? solid.turn : 0) ?? 0, tilt);
    const middle = { x: at[0] * sx, y: at[1] * sy, z: at[2] * sz };
    if (solid.kind === 'post' || solid.kind === 'cone') {
      const up = spin(q, { x: 0, y: (solid.high * sy) / 2, z: 0 });
      middle.x += up.x;
      middle.y += up.y;
      middle.z += up.z;
    }
    const f = this.pose(middle, q);
    f[7] = f[8] = f[9] = 0;
    let shape = 0;
    if (solid.kind === 'box') {
      f[7] = solid.half[0] * sx;
      f[8] = solid.half[1] * sy;
      f[9] = solid.half[2] * sz;
    } else if (solid.kind === 'ball') {
      shape = 1;
      f[7] = solid.r * Math.min(sx, sy, sz);
    } else if (solid.kind === 'post' || solid.kind === 'cone') {
      shape = solid.kind === 'post' ? 2 : 3;
      f[7] = solid.r * wide;
      f[8] = (solid.high * sy) / 2;
    } else shape = solid.kind === 'hull' ? 5 : 6;
    f[10] = hold;
    f[11] = bounce;
    f[12] = heavy;
    return this.added(body, kind, shape, points, corners);
  }
  private added(body: number, kind: number, shape: number, points: number, corners: number): boolean {
    const n = this.parts.take();
    if (!this.raw.solid(n, body, shape, kind, MEETS[kind], kind === GHOST ? 1 : 0, points, corners)) {
      this.parts.give(n);
      return false;
    }
    this.whose[n] = body;
    this.partsOf.get(body)!.push(n);
    return true;
  }
  /** The ground: `cells` squares on each side, with a height at each corner, row by row from north to south. */
  land(side: number, cells: number, heights: Float32Array): number {
    const body = this.body('still', { x: 0, y: 0, z: 0 });
    const many = cells + 1;
    const at = this.raw.room(many * many * 4);
    // Rapier goes down the columns: the rows are along z, and the columns along x, as here.
    const to = new Float32Array(this.raw.memory.buffer, at, many * many);
    for (let row = 0; row < many; row++) for (let col = 0; col < many; col++) to[col * many + row] = heights[row * many + col];
    const f = this.pose({ x: 0, y: 0, z: 0 });
    f[7] = side;
    f[8] = 1;
    f[9] = side;
    f[10] = 0.8;
    f[11] = 0;
    f[12] = 1;
    this.added(body, LAND, 7, many, many);
    return body;
  }

  there(body: number, yes: boolean) {
    this.raw.there(body, yes ? 1 : 0);
  }
  /** At once, wherever that is. */
  put(body: number, at: Three, q: Turn) {
    if (!real(at, q)) return;
    this.pose(at, q);
    this.raw.place(body, 1);
  }
  /** In the next step, and what is in its way or on it goes along. */
  go(body: number, at: Three, q: Turn) {
    if (!real(at, q)) return;
    this.pose(at, q);
    this.raw.place(body, 0);
  }
  drive(body: number, v: Three, w: Three) {
    if (!real(v, w)) return;
    const f = this.F;
    f[0] = v.x;
    f[1] = v.y;
    f[2] = v.z;
    f[3] = w.x;
    f[4] = w.y;
    f[5] = w.z;
    this.raw.drive(body);
  }
  /** A knock: how much (kilos times metres a second), and where. */
  knock(body: number, much: Three, at: Three) {
    if (!real(much, at)) return;
    const f = this.F;
    f[0] = much.x;
    f[1] = much.y;
    f[2] = much.z;
    f[3] = at.x;
    f[4] = at.y;
    f[5] = at.z;
    this.raw.knock(body);
  }
  loose(body: number) {
    return this.falls.has(body);
  }
  /** In kilos. What does not fall weighs nothing, for whoever would push it. */
  mass(body: number) {
    return this.falls.has(body) ? this.raw.mass(body) : 0;
  }
  rest(body: number) {
    this.raw.rest(body);
  }
  /** How much it weighs, against what it does by itself: 0 floats in the air. */
  weight(body: number, scale: number) {
    this.raw.weight(body, scale);
  }
  read(body: number, to: Going): Going {
    to.rests = this.raw.read(body) > 0;
    return this.told(0, to);
  }
  private told(at: number, to: Going): Going {
    const f = this.F;
    to.x = f[at];
    to.y = f[at + 1];
    to.z = f[at + 2];
    to.q.x = f[at + 3];
    to.q.y = f[at + 4];
    to.q.z = f[at + 5];
    to.q.w = f[at + 6];
    to.v.x = f[at + 7];
    to.v.y = f[at + 8];
    to.v.z = f[at + 9];
    to.w.x = f[at + 10];
    to.w.y = f[at + 11];
    to.w.z = f[at + 12];
    return to;
  }

  /** One step of `STEP`. `tell` hears of each loose body that is awake. */
  step(tell?: (body: number, how: Going) => void) {
    this.awake = this.raw.step();
    if (!tell || !this.awake) return;
    // Whoever hears may ask other things, and what is asked goes through the same memory.
    const [who, how] = [this.U.slice(0, this.awake), this.F.slice(0, this.awake * 13)];
    for (let i = 0; i < who.length; i++) {
      for (let k = 0; k < 13; k++) NUMBERS[k] = how[i * 13 + k];
      tell(who[i], from(NUMBERS));
    }
  }

  /** The first thing on a line, up to `most` metres along `way` (which is one metre long). */
  ray(at: Three, way: Three, most: number, kinds: number, but = NOWHERE): Met | null {
    const f = this.F;
    // Between two cells of the ground there is a line that belongs to none of them, and round numbers are often on it.
    const aside = kinds & LAND ? ASIDE : 0;
    f[0] = at.x + aside;
    f[1] = at.y;
    f[2] = at.z + aside * 0.61;
    f[3] = way.x;
    f[4] = way.y;
    f[5] = way.z;
    const part = this.raw.ray(most, kinds, but);
    if (part < 0) return null;
    const g = this.F;
    const far = g[0];
    return { part, body: this.whose[part], far, nx: g[1], ny: g[2], nz: g[3], x: at.x + way.x * far, y: at.y + way.y * far, z: at.z + way.z * far };
  }
  /** What stops a ball (`half` 0) or an upright body that goes `by` that much. `far` is which part of it can be gone. */
  cast(at: Three, by: Three, r: number, half: number, kinds: number, but = NOWHERE): Met | null {
    const f = this.F;
    f[0] = at.x;
    f[1] = at.y;
    f[2] = at.z;
    f[3] = by.x;
    f[4] = by.y;
    f[5] = by.z;
    f[6] = r;
    f[7] = half;
    const part = this.raw.cast(kinds, but);
    if (part < 0) return null;
    const g = this.F;
    return { part, body: this.whose[part], far: g[0], nx: g[1], ny: g[2], nz: g[3], x: g[4], y: g[5], z: g[6] };
  }
  /** All that is within `reach` of a ball or an upright body. `far` is how far away, below zero when they are in each other. */
  near(at: Three, r: number, half: number, reach: number, kinds: number, but = NOWHERE): Met[] {
    const f = this.F;
    f[0] = at.x;
    f[1] = at.y;
    f[2] = at.z;
    f[3] = r;
    f[4] = half;
    f[5] = reach;
    const many = this.raw.near(kinds, but);
    if (!many) return NONE;
    const [g, u] = [this.F, this.U];
    return Array.from({ length: many }, (_, i) => {
      const k = i * 7;
      return { part: u[i], body: this.whose[u[i]], nx: g[k], ny: g[k + 1], nz: g[k + 2], far: g[k + 3], x: g[k + 4], y: g[k + 5], z: g[k + 6] };
    });
  }
}
/** A number that is none, in one body, stops the physics of all of them for good. */
const real = (a: Three, b: Three & { w?: number }) => Number.isFinite(a.x + a.y + a.z + b.x + b.y + b.z + (b.w ?? 0));
const NONE: Met[] = [];
const NUMBERS = new Float32Array(13);
const from = (f: Float32Array): Going => ({
  x: f[0],
  y: f[1],
  z: f[2],
  q: { x: f[3], y: f[4], z: f[5], w: f[6] },
  v: { x: f[7], y: f[8], z: f[9] },
  w: { x: f[10], y: f[11], z: f[12] },
  rests: false,
});

const RAD = Math.PI / 180;
/** As a thing is turned: first `tilt` around x and z, and then `turn` around y. In degrees. */
export function turned(turn: number, tilt?: readonly [number, number]): Turn {
  const [a, b] = [Math.sin((turn * RAD) / 2), Math.cos((turn * RAD) / 2)];
  if (!tilt || (!tilt[0] && !tilt[1])) return { x: 0, y: a, z: 0, w: b };
  const [sx, cx, sz, cz] = [Math.sin((tilt[0] * RAD) / 2), Math.cos((tilt[0] * RAD) / 2), Math.sin((tilt[1] * RAD) / 2), Math.cos((tilt[1] * RAD) / 2)];
  return times({ x: 0, y: a, z: 0, w: b }, { x: sx * cz, y: -sx * sz, z: cx * sz, w: cx * cz });
}
/** One turn after another: `b` first. */
export const times = (a: Turn, b: Turn): Turn => ({
  x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
  y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
  z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
});
export function spin(q: Turn, v: Three): Three {
  const [tx, ty, tz] = [2 * (q.y * v.z - q.z * v.y), 2 * (q.z * v.x - q.x * v.z), 2 * (q.x * v.y - q.y * v.x)];
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
}
