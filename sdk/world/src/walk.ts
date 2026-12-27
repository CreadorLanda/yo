import { LAND, LOOSE, SOLID, STEP, STILL, type Met, type Physics, type Three } from './physics/index.ts';
import type { Doing } from './seen.ts';

/**
 * How somebody moves. A body that is round at both ends floats a step above the ground, and a foot looks for the
 * ground under it: so stairs, stones and the edges of things are walked over and never stumbled on, and what is higher
 * than a step is a wall. It goes at the pace of the physics and answers to the finger in the same step.
 */

/** Metres, metres a second, and seconds. The same in every world, so that a jump that looks possible is possible. */
export const PACE = {
  high: 1.6,
  wide: 0.3,
  walk: 2.6,
  run: 6.2,
  /** How high a full jump goes. */
  jump: 1.6,
  /** What is no higher than this is a step, and is walked over. */
  step: 0.35,
  /** Up to this many degrees it is ground, and beyond it a wall or a slide. */
  steep: 48,
  swim: 3,
  climb: 2.4,
  /** After an edge one may still jump for so long, and a jump that was asked for a little too soon still happens. */
  grace: 0.1,
} as const;

/** Up slowly and down quickly: a full jump lasts 0.73 s, which at a run is 4.5 m. */
const RISE = 20;
const FALL = 30;
/** Going up with nobody holding the button. */
const CUT = 54;
const TERMINAL = 24;
/** Seconds in the air of a jump that goes `high` metres up, until something that is `up` metres above where it began. Null when it does not get there. */
export const flies = (high: number, up = 0): number | null => (up > high ? null : Math.sqrt((2 * high) / RISE) + Math.sqrt((2 * (high - up)) / FALL));
/** How quickly the speed changes, in metres a second each second. */
const START = 58;
const TURN = 78;
const STOP = 42;
const AIR = 27;
const DRIFT = 9;
const WET = 15;
/** Between a body and what it stands against. Less than this is nothing to anybody's eye. */
const SKIN = 0.015;
const FOOT = 0.2;
const FLAT = Math.cos((PACE.steep * Math.PI) / 180);
/** Below the water up to here, and one swims. */
const DEEP = 0.95;
const FLOAT = 1.12;

/**
 * Hanging from an edge, where a world asks for it: how high over the feet the hands reach, at least and at most, how far below
 * it one hangs, how long before getting up alone, and how long each way of getting up takes.
 */
const HANDS = { low: 0.95, high: 1.95, hangs: 1.42, before: 0.3, alone: 0.62, helped: 0.24 } as const;

/** What somebody wants, whoever they are: a finger, a key, another phone, or nobody at all. */
export type Wish = {
  /** Which way over the ground, and how much: up to 1 metre long. */
  x: number;
  z: number;
  /** The button is down. */
  jump: boolean;
};
export const STILL_WISH: Wish = { x: 0, z: 0, jump: false };

/** What a surface does to whoever stands on it. */
export type Feel = { /** 0 to 1, as ice. */ slip?: number; /** A belt, in metres a second. */ belt?: Three; /** Throws whoever steps on it this high. */ bounce?: number; climbs?: boolean };

/** What somebody has to know of the world to move in it. */
export interface Around {
  readonly physics: Physics;
  /** Where this place of a body that moves by itself went in the last step, or null when it did not move. */
  gone(body: number, at: Three): Three | null;
  /** How much it turned around itself in the last step, in degrees. */
  turned(body: number): number;
  feel(body: number): Feel | undefined;
  /** How high the water is at a place, or null. */
  water(at: Three): number | null;
  /** Wind and other things that push whoever is in them, in metres a second. */
  wind(at: Three): Three | null;
}

export type News =
  | { kind: 'jump' }
  | { kind: 'land'; from: number; body: number }
  | { kind: 'bounce'; body: number }
  | { kind: 'knock'; much: number; body: number }
  | { kind: 'splash'; much: number }
  | { kind: 'push'; body: number; much: number }
  /** They threw themselves ahead. */
  | { kind: 'dive' }
  /** Their hands caught an edge, and then they are up on it: `helped` when it was a friend who pulled. */
  | { kind: 'hang'; body: number }
  | { kind: 'up'; helped: boolean }
  /** Between a wall and something that comes: whoever decides puts them somewhere else. */
  | { kind: 'tight' };

const RAD = Math.PI / 180;
const { abs, max, min, hypot, sqrt, exp, atan2 } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
/** Metres a second for how far the thumb went: a walk in the first half of it, and a run in the rest. */
export const paceOf = (much: number) => (much < 0.06 ? 0 : much < 0.5 ? PACE.walk * (0.35 + (0.65 * much) / 0.5) : PACE.walk + (PACE.run - PACE.walk) * min(1, (much - 0.5) / 0.38));

export class Walker {
  /** The feet. */
  readonly at: Three = { x: 0, y: 0, z: 0 };
  /** How fast they go by themselves: what they stand on adds `carried`. */
  readonly v: Three = { x: 0, y: 0, z: 0 };
  readonly carried: Three = { x: 0, y: 0, z: 0 };
  /** Degrees, around `y`. 0 looks to +z, and 90 to +x. */
  turn = 0;
  doing: Doing = 'stand';
  /** What they stand on: whose it is, and which way it faces. */
  ground: { body: number; nx: number; ny: number; nz: number } | null = null;
  /** On something too steep to stand on: which way it faces. */
  slides: Three | null = null;
  /** Since they last stood on something, in seconds. */
  air = 0;
  /** How many times as fast, as high and as big as anybody. */
  fast = 1;
  high = 1;
  size = 1;
  /** The body that this one is in the physics, which others bump into. It does not stop itself. */
  body = 0xffffffff;
  /** What of the last step is still to be seen going up or down: feet go up a stair at once, and the eye is told little by little. */
  lift = 0;
  /** Every body that they touched in this step. */
  readonly touching = new Set<number>();
  /** Nothing holds them and nothing stops them: somebody else moves them, in a car or on a bench. */
  held = false;
  /** Whether their hands catch the edge of what they just missed. */
  hands = false;
  /** Whether a hard knock takes them off their feet, and they may dive. */
  tumbles = false;

  /** Off their feet: seconds that are left of it, which only count on the ground, and how long it has been. */
  private limp = 0;
  private rolled = 0;
  /** Flat on their way ahead, and then for a moment on the belly. */
  private flat: { for: number; down: number } | null = null;
  private pressed = 9;
  private down = false;
  private jumping = false;
  /** Thrown: their legs do nothing for a moment. */
  private loose = 0;
  /** What they were carried at when they left the ground. */
  private readonly drift: Three = { x: 0, y: 0, z: 0 };
  private top = 0;
  private rising = 0;
  private tight = 0;
  private wet = false;
  private climbing: { body: number; nx: number; nz: number } | null = null;
  /** For so long after they let go of a ladder, they do not take hold of one. */
  private off = 0;
  private rested = 0;
  /** What they hang from: which way it faces, for how long, and how far they are when they are getting up. */
  private edge_: { body: number; nx: number; nz: number; for: number; up: { from: Three; to: Three; in: number; for: number; helped: boolean } | null } | null = null;
  /** On their way through the air, to where something takes them. */
  private flight: { from: Three; to: Three; in: number; for: number; high: number } | null = null;
  private readonly went = { x: 0, z: 0 };
  private wedged = 0;

  constructor(
    private readonly around: Around,
    private readonly tell: (news: News) => void = () => {},
  ) {}

  private get r() {
    return PACE.wide * this.size;
  }
  /** Half of what is straight in the body, between its two round ends. */
  private get half() {
    return ((PACE.high - PACE.step) * this.size) / 2 - this.r;
  }
  private middle(): Three {
    const { x, y, z } = this.at;
    return { x, y: y + ((PACE.high + PACE.step) * this.size) / 2, z };
  }

  /** Somewhere else, at once and standing still. What is in the way is stepped onto. */
  put(at: Three, turn = this.turn) {
    Object.assign(this.at, { x: at.x, y: at.y, z: at.z });
    for (const v of [this.v, this.carried, this.drift]) v.x = v.y = v.z = 0;
    this.turn = turn;
    this.ground = null;
    this.climbing = this.edge_ = this.flight = null;
    this.limp = this.rolled = 0;
    this.flat = null;
    this.jumping = this.wet = false;
    this.slides = null;
    this.lift = this.loose = this.tight = this.rising = 0;
    this.top = at.y;
    for (let up = 0; up < 40 && this.inside(); up++) this.at.y += 0.25;
  }
  /** Taken there in so many seconds, over everything, in a curve that goes `high` metres over the higher end of it. */
  carry(to: Three, seconds: number, high = 1.5) {
    this.leave();
    this.climbing = this.edge_ = null;
    this.flight = { from: { ...this.at }, to: { x: to.x, y: to.y, z: to.z }, in: max(0.1, seconds), for: 0, high };
  }
  get flies() {
    return this.flight !== null;
  }
  /** Whether they hang from an edge, and are not getting up yet. */
  get hangs() {
    return this.edge_ !== null && !this.edge_.up;
  }
  /** Nothing that they want is done just now. */
  get helpless() {
    return this.limp > 0 || this.flat !== null;
  }
  /** Throws themselves ahead, flat. It goes further than a jump, and then they lie there for a moment. */
  dive() {
    if (!this.tumbles || this.held || this.flight || this.wet || this.climbing || this.edge_ || this.helpless) return;
    const { v } = this;
    const [x, z] = [Math.sin(this.turn * RAD), Math.cos(this.turn * RAD)];
    const on = this.ground !== null;
    const up = this.carried.y;
    this.leave();
    const fast = max(PACE.run * this.fast, hypot(v.x, v.z)) * 1.14 + 0.6;
    v.x = x * fast + this.drift.x;
    v.z = z * fast + this.drift.z;
    v.y = on ? 4.4 + max(0, up) : max(v.y, 2.6);
    this.jumping = false;
    this.flat = { for: 0, down: 0 };
    this.tell({ kind: 'dive' });
  }
  /** Off their feet, for so many seconds on the ground. */
  tumble(seconds: number) {
    if (!this.tumbles || this.held || this.flight) return;
    this.limp = max(this.limp, seconds);
    this.rolled = 0;
    this.flat = null;
    this.climbing = this.edge_ = null;
  }
  /** How long they are off their feet, step by step. */
  private lies() {
    const { flat, ground } = this;
    if (flat) {
      flat.for += STEP;
      if (ground) flat.down += STEP;
      if (flat.down > 0.42 || flat.for > 2.5 || this.wet) this.flat = null;
    }
    if (!this.limp) return;
    this.rolled += STEP;
    const { x, z } = this.v;
    // They get up when they have stopped, or nearly.
    if (ground && hypot(x, z) < 2.2) this.limp = max(0, this.limp - STEP);
    if (this.rolled > 3.2 || this.wet) this.limp = 0;
  }
  /** A friend gives them a hand. */
  lifted() {
    if (this.hangs) this.rises(true);
  }
  /** Whether there is no room for them here. */
  private inside() {
    return this.around.physics.near(this.middle(), this.r, this.half, 0, LAND | STILL, this.body).some((m) => m.far < -0.008);
  }
  /** Thrown: this much is added to how they go. */
  push(by: Three) {
    const { v } = this;
    v.x += by.x + (this.ground ? this.carried.x : 0);
    v.z += by.z + (this.ground ? this.carried.z : 0);
    if (by.y > 0) v.y = max(v.y, 0) + by.y;
    else v.y += by.y;
    this.climbing = this.edge_ = null;
    if (by.y > 0.5 || hypot(by.x, by.z) > 2) {
      this.loose = max(this.loose, min(0.45, 0.12 + hypot(by.x, by.z) * 0.025));
      if (by.y > 0.5) this.leave();
    }
  }
  /** Up to so many metres, whatever the finger does. */
  throwUp(high: number) {
    this.leave();
    this.v.y = sqrt(2 * RISE * max(0.05, high));
    this.jumping = false;
  }
  private leave() {
    if (this.ground) {
      Object.assign(this.drift, this.carried);
      this.v.x += this.carried.x;
      this.v.z += this.carried.z;
    }
    this.ground = null;
    this.air = max(this.air, PACE.grace + 0.001);
    this.carried.x = this.carried.y = this.carried.z = 0;
    this.top = this.at.y;
  }

  /** One step of the world. */
  step(asks: Wish) {
    this.lies();
    const wish = this.helpless ? STILL_WISH : asks;
    this.touching.clear();
    this.pressed = wish.jump && !this.down ? 0 : this.pressed + STEP;
    this.down = wish.jump;
    this.loose = max(0, this.loose - STEP);
    this.off = max(0, this.off - STEP);
    this.lift *= exp(-15 * STEP);
    if (abs(this.lift) < 0.002) this.lift = 0;
    if (this.held) return;
    if (this.flight) return this.fly();

    this.ride();
    if (this.edge_ && this.hang(wish)) return;
    this.pushed();
    if (this.climbing && this.climb(wish)) return;

    const { at, v, around } = this;
    const surface = around.water(at);
    const depth = surface === null ? 0 : (surface - at.y) / this.size;
    // Whoever jumps out of the water is out of it.
    let swims = depth > (this.wet ? DEEP - 0.15 : DEEP) && !(this.jumping && v.y > 0);
    if (swims !== this.wet) {
      this.wet = swims;
      if (swims) {
        const fast = -v.y;
        if (fast > 2) this.tell({ kind: 'splash', much: min(1, fast / 14) });
        this.leave();
        this.jumping = false;
      }
    }

    this.steer(wish, swims, depth);
    const wind = around.wind(at);
    if (this.jump(swims, depth)) swims = false;

    // What goes up comes down, on the exact curve and not in small steps of it.
    let up = 0;
    if (swims) {
      const to = surface! - FLOAT * this.size;
      const pull = (to - at.y) * 34 - v.y * 7;
      v.y = clamp(v.y + pull * STEP, -9, 3.2);
      up = v.y * STEP;
    } else if (!this.ground) {
      const falls = v.y > 0 ? (this.jumping && !wish.jump ? CUT : RISE) : FALL;
      const next = max(-TERMINAL, v.y - falls * STEP);
      up = ((v.y + next) / 2) * STEP;
      v.y = next;
      this.air += STEP;
    }
    if (wind) {
      v.x += (wind.x - clamp(v.x, min(0, wind.x), max(0, wind.x))) * min(1, 5 * STEP);
      v.z += (wind.z - clamp(v.z, min(0, wind.z), max(0, wind.z))) * min(1, 5 * STEP);
      if (wind.y > 0 && v.y < wind.y) {
        if (this.ground) this.leave();
        v.y += (wind.y - v.y) * min(1, 7 * STEP) + FALL * STEP;
      }
    }

    const was = { ...at };
    this.move(v.x * STEP, up, v.z * STEP, wish);
    if (this.jumping && v.y <= 0) this.jumping = false;
    this.stand(was, wish, swims);
    this.settle(was);
    this.wedge(was, swims);
    this.top = this.ground || swims ? at.y : max(this.top, at.y);
    this.look(wish);
    this.called(wish, swims);
    this.feel(wish);
    if (this.hands && !swims && !this.helpless) this.reach(wish);
  }

  private fly() {
    const f = this.flight!;
    const { at, v } = this;
    const was = { ...at };
    f.for += STEP;
    const u = min(1, f.for / f.in);
    // Quick to leave and soft to arrive.
    const s = 1 - (1 - u) ** 1.7;
    const { from, to } = f;
    const top = max(from.y, to.y) + f.high;
    at.x = from.x + (to.x - from.x) * s;
    at.z = from.z + (to.z - from.z) * s;
    at.y = (1 - s) ** 2 * from.y + 2 * s * (1 - s) * (2 * top - (from.y + to.y) / 2) + s * s * to.y;
    [v.x, v.y, v.z] = [(at.x - was.x) / STEP, (at.y - was.y) / STEP, (at.z - was.z) / STEP];
    this.doing = v.y > 0 ? 'jump' : 'fall';
    if (hypot(v.x, v.z) > 0.5) this.turn = near(this.turn, atan2(v.x, v.z) / RAD, 8);
    this.wet = this.jumping = false;
    if (u === 1) this.put(to);
  }

  /** They are falling beside an edge that their hands can catch, and going for it. */
  private reach(wish: Wish) {
    const { at, v, size, around, r } = this;
    if (this.ground || this.climbing || this.off || this.loose || v.y > 1.2 || v.y < -13) return;
    const long = hypot(wish.x, wish.z);
    if (long < 0.3) return;
    const [wx, wz] = [wish.x / long, wish.z / long];
    const { physics } = around;
    // The side of it in front of the chest, and from there its top, a little further in.
    const front = [1.25, 0.8].map((y) => physics.ray({ x: at.x, y: at.y + y * size, z: at.z }, { x: wx, y: 0, z: wz }, r + 0.34 * size, SOLID & ~LOOSE, this.body)).find((m) => m && abs(m.ny) < 0.75);
    const flat = front ? hypot(front.nx, front.nz) : 0;
    const [nx, nz] = front && flat > 0.3 ? [front.nx / flat, front.nz / flat] : [-wx, -wz];
    if (-(wx * nx + wz * nz) < 0.45) return;
    const far = front ? hypot(front.x - at.x, front.z - at.z) + 0.16 : r + 0.22 * size;
    const top = physics.ray({ x: at.x - nx * far, y: at.y + HANDS.high * size, z: at.z - nz * far }, DOWN, (HANDS.high - HANDS.low) * size, SOLID & ~LOOSE, this.body);
    if (!top || top.ny < FLAT || around.feel(top.body)?.bounce) return;
    // What flies by is not caught: a swing is, and a hammer is not.
    const goes = around.gone(top.body, top);
    if (goes && hypot(goes.x - top.x, goes.y - top.y, goes.z - top.z) > 3.4 * STEP) return;
    // Nobody hangs where there is no room to get up.
    const middle = { x: top.x - nx * 0.12, y: top.y + ((PACE.high + PACE.step) * size) / 2 + 0.03, z: top.z - nz * 0.12 };
    if (physics.near(middle, r, this.half, 0, LAND | STILL, this.body).some((m) => m.far < -0.01)) return;
    this.edge_ = { body: top.body, nx, nz, for: 0, up: null };
    this.jumping = false;
    const y = top.y - HANDS.hangs * size;
    this.lift = clamp(this.lift + at.y - y, -0.6, 0.6);
    Object.assign(at, { x: top.x + nx * (r + 0.2), y, z: top.z + nz * (r + 0.2) });
    v.x = v.y = v.z = 0;
    this.doing = 'hang';
    this.turn = atan2(-nx, -nz) / RAD;
    this.tell({ kind: 'hang', body: top.body });
  }
  private rises(helped: boolean) {
    const e = this.edge_!;
    const { at, size, r } = this;
    const to = { x: at.x - e.nx * (r + 0.42 * size), y: at.y + HANDS.hangs * size + 0.02, z: at.z - e.nz * (r + 0.42 * size) };
    e.up = { from: { ...at }, to, in: helped ? HANDS.helped : HANDS.alone, for: 0, helped };
  }
  /** On an edge: up alone after a moment, at once with a hand from above, and off it when they turn away. False when they are off it. */
  private hang(wish: Wish): boolean {
    const e = this.edge_!;
    const { at, v, around, size } = this;
    const { physics } = around;
    const holds = { x: at.x - e.nx * 0.5, y: at.y + HANDS.hangs * size, z: at.z - e.nz * 0.5 };
    const go = around.gone(e.body, holds);
    if (go)
      for (const p of e.up ? [at, e.up.from, e.up.to] : [at]) {
        p.x += go.x - holds.x;
        p.y += go.y - holds.y;
        p.z += go.z - holds.z;
      }
    e.for += STEP;
    this.air = PACE.grace + 0.001;
    this.top = at.y;
    v.x = v.y = v.z = 0;
    const { up } = e;
    if (!up) {
      this.doing = 'hang';
      const still = physics.ray({ x: at.x - e.nx * (this.r + 0.3), y: at.y + (HANDS.hangs + 0.25) * size, z: at.z - e.nz * (this.r + 0.3) }, DOWN, 0.6 * size, SOLID & ~LOOSE, this.body);
      const wants = -(wish.x * e.nx + wish.z * e.nz);
      // Nor does anybody hang on under water, when it is the water that rises.
      if (!still || wants < -0.45 || this.under()) {
        this.edge_ = null;
        this.off = 0.5;
        return false;
      }
      // Any push but the one that takes them away from it: nobody aims at a wall while they hang from it.
      if (e.for > HANDS.before && (hypot(wish.x, wish.z) > 0.3 || this.pressed <= STEP)) this.rises(false);
      return true;
    }
    up.for += STEP;
    const u = min(1, up.for / up.in);
    // Up first, and then over it.
    const [rise, over] = [min(1, u / 0.72), max(0, (u - 0.45) / 0.55)];
    const was = at.y;
    at.y = up.from.y + (up.to.y - up.from.y) * rise * rise * (3 - 2 * rise);
    at.x = up.from.x + (up.to.x - up.from.x) * over;
    at.z = up.from.z + (up.to.z - up.from.z) * over;
    v.y = (at.y - was) / STEP;
    this.doing = 'climb';
    if (u < 1) return true;
    this.edge_ = null;
    this.off = 0.2;
    // Whoever had a hand comes up running.
    const fast = up.helped ? PACE.run : PACE.walk;
    v.x = -e.nx * fast;
    v.y = 0;
    v.z = -e.nz * fast;
    this.tell({ kind: 'up', helped: up.helped });
    return false;
  }

  /** What they stand on goes, and they go with it. */
  private ride() {
    const { ground, carried, at, around } = this;
    if (!ground) return;
    const to = around.gone(ground.body, at);
    const belt = around.feel(ground.body)?.belt;
    carried.x = carried.y = carried.z = 0;
    if (to) {
      const by = { x: to.x - at.x, y: to.y - at.y, z: to.z - at.z };
      this.move(by.x, 0, by.z);
      // A lift that goes down into the floor leaves them on the floor.
      const floor = by.y < 0 ? around.physics.ray({ x: at.x, y: at.y + PACE.step, z: at.z }, DOWN, PACE.step - by.y, LAND | STILL, this.body) : null;
      at.y = max(at.y + by.y, floor ? min(at.y, floor.y) : -Infinity);
      carried.x = by.x / STEP;
      carried.y = by.y / STEP;
      carried.z = by.z / STEP;
      this.turn += around.turned(ground.body);
    }
    if (belt) {
      this.move(belt.x * STEP, 0, belt.z * STEP);
      carried.x += belt.x;
      carried.z += belt.z;
    }
  }

  /** Something came into them: they get out of it, and take its speed. */
  private pushed() {
    const { at, v, around, r, half } = this;
    const { physics } = around;
    let deep = 0;
    for (let i = 0; i < 4; i++) {
      const all = physics.near(this.middle(), r, half, 0.001, SOLID, this.body);
      deep = 0;
      let [px, py, pz] = [0, 0, 0];
      for (const m of all) {
        if (m.far > -0.002) continue;
        this.touching.add(m.body);
        const out = -m.far - (px * m.nx + py * m.ny + pz * m.nz);
        if (out <= 0) continue;
        deep = max(deep, -m.far);
        // A crate that leans on somebody gives way, and so do they.
        const much = physics.loose(m.body) ? out * 0.5 : out;
        px += m.nx * much;
        py += m.ny * much;
        pz += m.nz * much;
        const to = around.gone(m.body, m);
        if (!to || i) continue;
        const comes = ((to.x - m.x) * m.nx + (to.y - m.y) * m.ny + (to.z - m.z) * m.nz) / STEP;
        const goes = (v.x + carriedOf(this, 'x')) * m.nx + v.y * m.ny + (v.z + carriedOf(this, 'z')) * m.nz;
        if (comes < 0.4 || goes >= comes) continue;
        if (comes > 3.2) {
          // Hit by a bar or a hammer: off the ground, and away.
          this.leave();
          const flat = hypot(m.nx, m.nz) || 1;
          const [hx, hz] = [m.nx / flat, m.nz / flat];
          const along = v.x * hx + v.z * hz;
          v.x += hx * (comes * 1.15 + 1 - along);
          v.z += hz * (comes * 1.15 + 1 - along);
          v.y = max(v.y, min(7.5, 3 + comes * 0.42));
          this.loose = 0.35;
          this.climbing = null;
          this.tumble(clamp(0.35 + comes * 0.045, 0.5, 1));
          this.tell({ kind: 'knock', much: comes, body: m.body });
        } else {
          v.x += m.nx * (comes - goes);
          v.z += m.nz * (comes - goes);
          if (m.ny > 0.3) v.y = max(v.y, comes * m.ny);
        }
      }
      if (!deep) break;
      at.x += px;
      at.y += max(0, py);
      at.z += pz;
    }
    this.tight = deep > 0.07 ? this.tight + STEP : 0;
    if (this.tight > 0.22) {
      this.tight = 0;
      this.tell({ kind: 'tight' });
    }
  }

  /** From the finger to a speed. */
  private steer(wish: Wish, swims: boolean, depth: number) {
    const { v, ground, drift } = this;
    const long = hypot(wish.x, wish.z);
    const much = min(1, long);
    let fast = paceOf(much) * this.fast;
    if (swims) fast = min(fast, PACE.swim * this.fast) * (much > 0.06 ? 1 : 0);
    // Wading is slow, and slower the deeper it is.
    else if (depth > 0.15) fast *= 1 - 0.5 * min(1, (depth - 0.15) / 0.7);
    const [wx, wz] = long > 1e-4 ? [wish.x / long, wish.z / long] : [0, 0];
    if (ground && fast) {
      const climbs = -(ground.nx * wx + ground.nz * wz);
      fast *= climbs > 0 ? 1 - 0.42 * climbs : 1 - 0.12 * climbs;
    }
    let [tx, tz] = [wx * fast, wz * fast];
    let much2: number;
    const slip = ground ? (this.around.feel(ground.body)?.slip ?? 0) : 0;
    if (swims) much2 = fast ? WET : WET * 0.6;
    else if (ground) {
      const along = v.x * tx + v.z * tz;
      much2 = this.helpless ? (this.flat ? 13 : 7) : !fast ? STOP : along < 0 ? TURN : START;
      if (this.loose) much2 *= 0.2;
      if (slip) much2 *= (1 - slip) ** 2 * 0.9 + 0.045;
      // On ice a slope wins over the feet.
      if (slip > 0.3 && ground.ny < 0.995) {
        v.x += ground.nx * ground.ny * FALL * slip * STEP;
        v.z += ground.nz * ground.ny * FALL * slip * STEP;
      }
    } else {
      // In the air they keep what they were carried at, so that a jump straight up from a raft comes down on it.
      tx += drift.x;
      tz += drift.z;
      const now = hypot(v.x - drift.x, v.z - drift.z);
      much2 = !fast ? DRIFT : now > fast + 0.4 && (v.x - drift.x) * wx + (v.z - drift.z) * wz > 0 ? DRIFT : AIR;
      if (this.loose || this.helpless) much2 = this.helpless ? 0.8 : 4;
      if (this.slides) {
        // Nobody runs up what they are sliding down.
        const { x, z } = this.slides;
        const up = (tx * x + tz * z) / (x * x + z * z || 1);
        if (up < 0) [tx, tz] = [tx - x * up, tz - z * up];
        const into = ((v.x - tx) * x + (v.z - tz) * z) / (x * x + z * z || 1);
        if (into > 0) [tx, tz] = [tx + x * into, tz + z * into];
      }
    }
    const [dx, dz] = [tx - v.x, tz - v.z];
    const far = hypot(dx, dz);
    const by = min(far, much2 * STEP);
    if (far > 1e-6) {
      v.x += (dx / far) * by;
      v.z += (dz / far) * by;
    }
  }

  private jump(swims: boolean, depth: number): boolean {
    const { v } = this;
    if (this.pressed > PACE.grace + 1e-6) return false;
    const stands = this.ground !== null || (this.air < PACE.grace && !this.jumping && v.y <= 0.1);
    if (!stands && !(swims && depth < FLOAT + 0.35)) return false;
    const up = this.carried.y;
    this.leave();
    v.y = sqrt(2 * RISE * PACE.jump * this.high) + clamp(up, 0, 6);
    this.pressed = 9;
    this.jumping = true;
    this.wet = false;
    this.tell({ kind: 'jump' });
    return true;
  }

  /** Goes that far, along what is in the way and never through it. */
  private move(dx: number, dy: number, dz: number, wish?: Wish) {
    const { at, v, around, r, half, ground } = this;
    const { physics } = around;
    const planes: { x: number; y: number; z: number }[] = [];
    let [x, y, z] = [dx, dy, dz];
    for (let i = 0; i < 5; i++) {
      const long = hypot(x, y, z);
      if (long < 1e-6) return;
      const from = this.middle();
      // A little further than it goes, so that it never stops touching what it is beside.
      const more = 1 + SKIN / long;
      const m = physics.cast(from, { x: x * more, y: y * more, z: z * more }, r, half, SOLID, this.body);
      if (!m) {
        at.x += x;
        at.y += y;
        at.z += z;
        return;
      }
      this.touching.add(m.body);
      let [nx, ny, nz] = [m.nx, m.ny, m.nz];
      if (wish !== undefined && ((ground && !dy) || (physics.loose(m.body) && abs(ny) < 0.8))) {
        // On the ground whatever stops them is a wall, however it leans, and so is what floats beside them in the water.
        const flat = hypot(nx, nz);
        if (flat < 1e-3) [nx, nz] = [-x / long, -z / long];
        else [nx, nz] = [nx / flat, nz / flat];
        ny = 0;
      }
      const into = -(x * nx + y * ny + z * nz) / long;
      if (into <= 1e-4) {
        // It only brushes by.
        at.x += x;
        at.y += y;
        at.z += z;
        return;
      }
      const go = clamp(m.far * more - SKIN / long / max(0.2, into), 0, 1);
      at.x += x * go;
      at.y += y * go;
      at.z += z * go;
      const left = 1 - go;
      [x, y, z] = [x * left, y * left, z * left];
      if (wish !== undefined) this.shove(m, nx, nz);
      planes.push({ x: nx, y: ny, z: nz });
      [x, y, z] = along(x, y, z, planes);
      if (wish !== undefined) {
        // What they cannot do they stop trying, or they would shoot off at the end of the wall.
        const speed = physics.loose(m.body) ? null : along(v.x, ground ? 0 : v.y, v.z, planes);
        if (speed) {
          v.x = speed[0];
          v.z = speed[2];
          if (!ground) v.y = speed[1];
        } else {
          const goes = physics.read(m.body, HOW).v;
          const theirs = goes.x * nx + goes.z * nz;
          const mine = v.x * nx + v.z * nz;
          if (mine < theirs) {
            v.x += nx * (theirs - mine);
            v.z += nz * (theirs - mine);
          }
        }
      }
    }
  }

  /** A crate goes where it is pushed, the lighter the quicker, and a ball is kicked. */
  private shove(m: Met, nx: number, nz: number) {
    const { v, around } = this;
    const kilos = around.physics.mass(m.body);
    if (!kilos) return;
    const into = -(v.x * nx + v.z * nz);
    if (into < 0.2) return;
    const how = around.physics.read(m.body, HOW);
    const goes = -(how.v.x * nx + how.v.z * nz);
    const light = kilos < 4;
    const wants = light ? into * 1.3 + 0.6 : into * clamp(1.15 - kilos / 130, 0, 0.92);
    if (goes >= wants) return;
    const much = (wants - goes) * kilos;
    // At the height of its middle, so that a crate slides and does not fall over its own edge.
    around.physics.knock(m.body, { x: -nx * much, y: light ? kilos * into * 0.28 : 0, z: -nz * much }, { x: how.x, y: how.y, z: how.z });
    this.tell({ kind: 'push', body: m.body, much: wants - goes });
  }

  /** Looks for the ground under the feet: down a slope, up a stair, or where a fall ends. */
  private stand(was: Three, wish: Wish, swims: boolean) {
    const { at, v, size } = this;
    const before = this.ground;
    this.slides = null;
    if (v.y > 0.01 && !before) return;
    const [step, foot] = [PACE.step * size, FOOT * size];
    const reach = before ? step : 0.03;
    let found = this.foot(at, step, foot, reach);
    // A ball at the feet is kicked, and a crate that leans is no hill.
    if (found && (found.wall ? this.around.physics.loose(found.wall.body) : !found.holds && this.around.physics.loose(found.body))) {
      if (found.wall) this.shove(found.wall.met, found.wall.nx, found.wall.nz);
      found = this.foot(at, step, foot, reach, SOLID & ~LOOSE);
    }
    if (found?.wall) {
      const { nx, nz, deep } = found.wall;
      if (deep) this.move(nx * deep, 0, nz * deep);
      const into = v.x * nx + v.z * nz;
      if (into < 0) {
        v.x -= nx * into;
        v.z -= nz * into;
      }
    }
    if (found && !found.holds && before) {
      // Too steep to walk up: they go along it.
      const flat = hypot(found.nx, found.nz);
      if (flat > 1e-3) {
        const [hx, hz] = [-found.nx / flat, -found.nz / flat];
        const into = (at.x - was.x) * hx + (at.z - was.z) * hz;
        if (into > 0 && found.y > was.y - 0.02) {
          at.x -= hx * into;
          at.z -= hz * into;
          const speed = v.x * hx + v.z * hz;
          if (speed > 0) {
            v.x -= hx * speed;
            v.z -= hz * speed;
          }
          found = this.foot(at, step, foot, reach);
        }
      }
    }
    if (!found && !before && !swims && (wish.x || wish.z)) found = this.edge(wish, step, foot);
    if (!found) {
      if (before) this.over();
      return;
    }
    if (!found.holds) {
      // On a slope that is too much: down along it.
      this.slides = { x: found.nx, y: found.ny, z: found.nz };
      if (before) this.leave();
      const deep = (found.y - at.y) * found.ny;
      if (deep > 0) this.move(found.nx * deep, found.ny * deep, found.nz * deep);
      const into = v.x * found.nx + v.y * found.ny + v.z * found.nz;
      if (into < 0) {
        v.x -= found.nx * into;
        v.y -= found.ny * into;
        v.z -= found.nz * into;
      }
      this.touching.add(found.body);
      return;
    }
    if (swims && found.y < at.y) return;
    const rise = found.y - at.y;
    if (rise > 0.004 && found.y > was.y + 0.004) {
      // Up a step only where there is room for the head.
      const y = at.y;
      at.y = found.y;
      if (this.inside()) {
        // There is none: they do not go further towards it, and away from it they go as they like.
        at.y = y;
        const [ox, oz] = [found.x - at.x, found.z - at.z];
        const far = hypot(ox, oz);
        if (far < 1e-3) return;
        const into = ((at.x - was.x) * ox + (at.z - was.z) * oz) / far;
        if (into > 0) {
          at.x -= (ox / far) * into;
          at.z -= (oz / far) * into;
        }
        const quick = (v.x * ox + v.z * oz) / far;
        if (quick > 0) {
          v.x -= (ox / far) * quick;
          v.z -= (oz / far) * quick;
        }
        return;
      }
    } else if (rise < -0.06 && before) {
      // Down beside something that is in the way of the body: they slide off its edge, and are not put into it.
      const y = at.y;
      at.y = found.y;
      const stuck = this.inside();
      at.y = y;
      if (stuck) return this.over();
    }
    if (before) {
      // What the slope explains is seen as it is. The rest is a stair.
      const slope = -(before.nx * (at.x - was.x) + before.nz * (at.z - was.z)) / before.ny;
      const jolt = found.y - was.y - slope;
      if (abs(jolt) > 0.03) this.lift = clamp(this.lift - jolt, -0.5, 0.5);
      // How fast a ramp takes them up. Its very end takes them nowhere, and is not counted.
      if (!found.edge) this.rising += (clamp((found.y - was.y) / STEP, -8, 8) - this.rising) * 0.4;
    } else {
      if (rise > 0.03) this.lift = clamp(this.lift - rise, -0.5, 0.5);
      this.rising = 0;
    }
    at.y = found.y;
    this.ground = { body: found.body, nx: found.nx, ny: found.ny, nz: found.nz };
    this.touching.add(found.body);
    if (before) return;
    // Down again. How fast the ground itself goes is not theirs.
    const from = this.top - at.y;
    const fell = -v.y;
    const to = this.around.gone(found.body, at);
    this.carried.x = to ? (to.x - at.x) / STEP : 0;
    this.carried.y = 0;
    this.carried.z = to ? (to.z - at.z) / STEP : 0;
    v.x -= this.carried.x;
    v.z -= this.carried.z;
    v.y = 0;
    this.air = 0;
    this.jumping = false;
    this.rested = 0;
    if (fell > 1.2) this.tell({ kind: 'land', from: max(0, from), body: found.body });
  }

  /** Over an edge. Whoever ran up a ramp flies off it. */
  private over() {
    this.leave();
    this.air = STEP;
    this.v.y = clamp(this.rising, -5, 5.5);
  }
  /** Pushed into a corner they would go a little to one side and a little to the other. There they stand still. */
  private settle(was: Three) {
    const { at, went } = this;
    const [x, z] = [at.x - was.x, at.z - was.z];
    const back = this.ground && hypot(x, z) < 0.008 && x * went.x + z * went.z < 0;
    if (back) [at.x, at.z] = [was.x, was.z];
    else [went.x, went.z] = [x, z];
  }
  /** Between things that hold them where no foot stands: that is as good as standing, and they may jump out of it. */
  private wedge(was: Three, swims: boolean) {
    const { at, v } = this;
    if (this.ground || swims || v.y > 1 || hypot(at.x - was.x, at.y - was.y, at.z - was.z) > 0.004) {
      this.wedged = 0;
      return;
    }
    if (++this.wedged < 4) return;
    this.wedged = 0;
    const [body] = this.touching;
    if (body === undefined) return;
    this.ground = { body, nx: 0, ny: 1, nz: 0 };
    this.air = 0;
    v.x = v.y = v.z = 0;
    this.jumping = false;
  }

  /**
   * What holds a foot that comes down here. `y` is how high it stands, `holds` whether it can, and `wall` is something steep
   * beside it, that far into the foot.
   */
  private foot(at: Three, step: number, foot: number, reach: number, kinds = SOLID): Footing | null {
    const { physics } = this.around;
    const top = at.y + step;
    const long = step + reach + SKIN;
    const m = physics.cast({ x: at.x, y: top + foot, z: at.z }, { x: 0, y: -long, z: 0 }, foot, 0, kinds, this.body);
    if (!m) return null;
    const under = physics.ray({ x: at.x, y: top + 0.05, z: at.z }, DOWN, long + 0.05 + foot, kinds, this.body);
    // The middle of the foot is over the same surface that the foot touches: that is how high they are.
    if (
      under &&
      abs((m.x - under.x) * under.nx + (m.y - under.y) * under.ny + (m.z - under.z) * under.nz) < 0.02 &&
      (under.ny >= FLAT || (under.ny > 0.05 && under.nx * m.nx + under.ny * m.ny + under.nz * m.nz > 0.97))
    )
      return standing(under, under.y);
    // It touches something beside its middle: an edge, or the foot of a slope. What is there is seen from above, and a
    // round edge is looked at a little further in.
    const flat = hypot(m.x - at.x, m.z - at.z);
    const [ox, oz] = flat > 1e-4 ? [(m.x - at.x) / flat, (m.z - at.z) / flat] : [0, 0];
    let it: Met = m;
    for (const far of [0.012, 0.1 * this.size]) {
      const seen = physics.ray({ x: m.x + ox * far, y: m.y + 0.14, z: m.z + oz * far }, DOWN, 0.24, kinds, this.body);
      if (!seen || seen.ny < 0.05 || seen.y < m.y - 0.05) continue;
      it = seen;
      if (seen.ny >= FLAT) break;
    }
    const safe = under !== null && under.ny >= FLAT && under.y > at.y - reach - 0.06;
    if (it.ny >= FLAT) {
      // The foot of a slope that can be walked: the middle still stands on what is under it.
      if (safe && it.ny < 0.995 && it.nx * m.nx + it.ny * m.ny + it.nz * m.nz > 0.99) return standing(under, under.y);
      // On an edge one stands while the middle is not too far out, or while it is a step up.
      if (m.ny >= 0.72 || (under !== null && it.y - under.y < step)) return { ...standing(it, it.y), edge: true };
      if (!safe) return null;
    }
    // The side of something, with nothing above it, holds nobody.
    if (!safe) return under && under.ny > 0.05 ? standing(under, under.y) : it !== m && it.ny > 0.05 ? standing(it, it.y) : null;
    const wide = hypot(m.nx, m.nz);
    const gap = (at.x - m.x) * m.nx + (under.y + foot - m.y) * m.ny + (at.z - m.z) * m.nz - foot;
    return { ...standing(under, under.y), wall: wide > 0.1 ? { body: m.body, nx: m.nx / wide, nz: m.nz / wide, deep: clamp(-gap / wide, 0, 0.12), met: m } : undefined };
  }

  /** Falling beside something whose edge is no higher than a step, and going for it: they get up on it. */
  private edge(wish: Wish, step: number, foot: number) {
    const { at, v } = this;
    const long = hypot(wish.x, wish.z);
    const [wx, wz] = [wish.x / long, wish.z / long];
    const to = { x: at.x + wx * 0.24 * this.size, y: at.y, z: at.z + wz * 0.24 * this.size };
    const found = this.foot(to, step, foot, 0);
    if (!found || !found.holds || found.y < at.y + 0.02) return null;
    // Only if there is room for them up there.
    const up = { x: to.x, y: found.y + ((PACE.high + PACE.step) * this.size) / 2, z: to.z };
    if (this.around.physics.near(up, this.r, this.half, 0, LAND | STILL, this.body).some((m) => m.far < -0.01)) return null;
    at.x = to.x;
    at.z = to.z;
    const speed = max(0, v.x * wx + v.z * wz);
    v.x = wx * max(speed, 1.5);
    v.z = wz * max(speed, 1.5);
    return found;
  }

  /** Whether the water is up to their chest and more. */
  private under() {
    const water = this.around.water(this.at);
    return water !== null && water > this.at.y + this.size;
  }
  /** On a ladder, a rope or a net. Towards it is up, away from it is down. Answers false when they let go. */
  private climb(wish: Wish): boolean {
    const { at, v, around } = this;
    const c = this.climbing!;
    const to = around.gone(c.body, at);
    if (to) {
      at.x = to.x;
      at.y = to.y;
      at.z = to.z;
      const by = around.turned(c.body) * RAD;
      if (by) [c.nx, c.nz] = [c.nx * Math.cos(by) + c.nz * Math.sin(by), c.nz * Math.cos(by) - c.nx * Math.sin(by)];
    }
    if (this.under()) {
      this.climbing = null;
      this.off = 0.5;
      return false;
    }
    if (this.pressed <= STEP) {
      // Off it, with a jump.
      this.climbing = null;
      this.off = 0.3;
      this.pressed = 9;
      this.leave();
      this.drift.x = v.x = c.nx * 4;
      this.drift.z = v.z = c.nz * 4;
      v.y = sqrt(2 * RISE * PACE.jump * this.high) * 0.85;
      this.jumping = true;
      this.turn = atan2(c.nx, c.nz) / RAD;
      this.tell({ kind: 'jump' });
      return false;
    }
    const wants = -(wish.x * c.nx + wish.z * c.nz);
    const side = wish.x * -c.nz + wish.z * c.nx;
    const up = clamp(abs(wants) < 0.2 ? 0 : wants * 1.4, -1, 1) * PACE.climb;
    const reach = this.r + 0.42 * this.size;
    const hands = (y: number, along = 0) => {
      const m = around.physics.ray({ x: at.x - c.nz * along, y: at.y + y * this.size, z: at.z + c.nx * along }, { x: -c.nx, y: 0, z: -c.nz }, reach, SOLID, this.body);
      return m && m.body === c.body ? m : null;
    };
    const [low, chest] = [hands(0.25) ?? hands(0.5), hands(1) ?? hands(0.75)];
    if (!low && !chest) {
      this.climbing = null;
      return false;
    }
    if (!chest && up > 0 && !hands(0.05)) {
      // Over the top, and onto what is behind it.
      this.climbing = null;
      this.off = 0.6;
      this.leave();
      v.y = 3.6;
      v.x = -c.nx * 2.8;
      v.z = -c.nz * 2.8;
      this.jumping = false;
      return false;
    }
    if (!chest && up > 0) {
      const on = around.physics.ray({ x: at.x - c.nx * 0.62 * this.size, y: at.y + 0.9 * this.size, z: at.z - c.nz * 0.62 * this.size }, DOWN, 0.95 * this.size, SOLID, this.body);
      if (on && on.ny > FLAT) {
        this.climbing = null;
        this.off = 0.6;
        this.leave();
        v.y = sqrt(2 * RISE * max(0.12, on.y - at.y + 0.12));
        v.x = -c.nx * 2.6;
        v.z = -c.nz * 2.6;
        this.jumping = false;
        return false;
      }
    }
    v.y = up;
    v.x = v.z = 0;
    // A net is wide: along it too, while there is something to hold.
    const across = abs(side) > 0.35 && hands(1, side * 0.3) ? side * PACE.climb * 0.7 : 0;
    const was = at.y;
    this.climbing = null;
    const ground = this.ground;
    this.ground = null;
    this.move(-c.nz * across * STEP, up * STEP, c.nx * across * STEP);
    this.climbing = c;
    this.ground = ground;
    this.touching.add(c.body);
    this.air = PACE.grace + 0.001;
    this.top = at.y;
    const under = this.foot(at, PACE.step * this.size, FOOT * this.size, 0);
    if (under?.holds && under.body !== c.body && under.y > at.y - 0.02) {
      at.y = max(at.y, under.y);
      if (up <= 0) {
        if (up < 0 || !wants) this.climbing = null;
        if (up < 0) return false;
      }
    }
    if (!this.climbing) return false;
    this.ground = null;
    this.doing = 'climb';
    this.rising = (at.y - was) / STEP;
    this.turn = near(this.turn, atan2(-c.nx, -c.nz) / RAD, 20);
    return true;
  }
  /** How much they go up or along while they climb: for the hands. */
  get climbs() {
    return this.climbing || this.edge_ ? this.v.y : 0;
  }

  /** Whoever goes that way looks that way. */
  private look(wish: Wish) {
    const { v } = this;
    const much = hypot(wish.x, wish.z);
    if (this.limp) {
      // Head over heels, the way that they go.
      if (hypot(v.x, v.z) > 1.5) this.turn = near(this.turn, atan2(v.x, v.z) / RAD, 14);
      return;
    }
    if (this.loose || this.slides || this.flat) return;
    if (much > 0.06) this.turn = near(this.turn, atan2(wish.x, wish.z) / RAD, this.ground ? 19 : 10);
    else if (hypot(v.x, v.z) > 1.2 && this.ground) this.turn = near(this.turn, atan2(v.x, v.z) / RAD, 8);
  }

  private called(wish: Wish, swims: boolean) {
    const { v } = this;
    const fast = hypot(v.x, v.z);
    this.rested = this.ground ? this.rested + STEP : 0;
    if (this.limp) this.doing = 'tumble';
    else if (this.flat) this.doing = 'dive';
    else if (swims && !this.jumping) this.doing = 'swim';
    else if (this.ground || (this.air < 0.09 && !this.jumping && v.y <= 0 && v.y > -4)) {
      const legs = hypot(wish.x, wish.z) > 0.06 || fast > 0.6;
      this.doing = !legs || fast < 0.25 ? 'stand' : fast > (PACE.walk + 0.9) * this.fast ? 'run' : 'walk';
    } else this.doing = v.y > -0.5 && !this.slides ? 'jump' : 'fall';
  }

  /** What they touch does something: a trampoline throws, a ladder is held on to. */
  private feel(wish: Wish) {
    const { around, at, v } = this;
    for (const body of this.touching) {
      const does = around.feel(body);
      if (!does) continue;
      if (does.bounce && ((this.ground?.body === body && this.rested <= STEP * 2) || (this.ground?.body === body && this.rested > 0.12))) {
        this.throwUp(does.bounce);
        this.tell({ kind: 'bounce', body });
        return;
      }
      if (does.bounce && this.ground && this.ground.body !== body && this.goesFor(body, wish)) {
        // A trampoline is too high to be stepped on, and whoever runs into it means to be thrown.
        this.throwUp(does.bounce);
        this.tell({ kind: 'bounce', body });
        return;
      }
      if (does.climbs && !this.climbing && !this.off) {
        const m = around.physics.near(this.middle(), this.r, this.half, 0.09, SOLID, this.body).find((it) => it.body === body);
        const flat = m ? hypot(m.nx, m.nz) : 0;
        if (!m || flat < 0.5) continue;
        const [nx, nz] = [m.nx / flat, m.nz / flat];
        const into = -(wish.x * nx + wish.z * nz);
        // Straight at it, and not only passing by.
        if (into < 0.55 || (this.jumping && v.y > 3)) continue;
        this.climbing = { body, nx, nz };
        this.leave();
        v.x = v.y = v.z = 0;
        this.jumping = false;
        at.y += 0.02;
        this.doing = 'climb';
      }
    }
  }
  /** They are going for the top of something that is right in front of them, and not higher than their chest. */
  private goesFor(body: number, wish: Wish): boolean {
    const { at, size } = this;
    const long = hypot(wish.x, wish.z);
    if (long < 0.3) return false;
    const far = (this.r + 0.25) / long;
    const top = this.around.physics.ray({ x: at.x + wish.x * far, y: at.y + 1.15 * size, z: at.z + wish.z * far }, DOWN, 1.1 * size, SOLID, this.body);
    return !!top && top.body === body && top.ny > FLAT;
  }
}

type Footing = { body: number; x: number; y: number; z: number; nx: number; ny: number; nz: number; holds: boolean; edge?: boolean; wall?: { body: number; nx: number; nz: number; deep: number; met: Met } };
const standing = (m: Met, y: number): Footing => ({ body: m.body, x: m.x, y, z: m.z, nx: m.nx, ny: m.ny, nz: m.nz, holds: m.ny >= FLAT });
const DOWN = { x: 0, y: -1, z: 0 };
const HOW = { x: 0, y: 0, z: 0, q: { x: 0, y: 0, z: 0, w: 1 }, v: { x: 0, y: 0, z: 0 }, w: { x: 0, y: 0, z: 0 }, rests: false };
const carriedOf = (w: Walker, k: 'x' | 'z') => (w.ground ? w.carried[k] : 0);

/** From one angle to another by the short way, a part of it in each step. */
export function near(from: number, to: number, quick: number): number {
  const by = ((((to - from) % 360) + 540) % 360) - 180;
  return from + by * (1 - exp(-quick * STEP));
}

/** What is left of a way once it cannot go into any of these. */
function along(x: number, y: number, z: number, planes: readonly Three[]): [number, number, number] {
  const free = (a: number, b: number, c: number) => planes.every((p) => a * p.x + b * p.y + c * p.z >= -1e-5);
  if (free(x, y, z)) return [x, y, z];
  for (const p of planes) {
    const into = x * p.x + y * p.y + z * p.z;
    const [a, b, c] = [x - p.x * into, y - p.y * into, z - p.z * into];
    if (into < 0 && free(a, b, c)) return [a, b, c];
  }
  // In a corner: only along the line where two of them meet.
  for (let i = 0; i < planes.length; i++)
    for (let j = i + 1; j < planes.length; j++) {
      const [p, q] = [planes[i], planes[j]];
      let [a, b, c] = [p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x];
      const long = hypot(a, b, c);
      if (long < 1e-3) continue;
      const much = (x * a + y * b + z * c) / long / long;
      [a, b, c] = [a * much, b * much, c * much];
      if (free(a, b, c)) return [a, b, c];
    }
  return [0, 0, 0];
}
