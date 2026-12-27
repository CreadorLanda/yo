// How the cars go. Metres and seconds, no drawing, and the same for the same touches.
import { RALLY, type Make } from './shape';
import { clamp, damp, lerp, smooth, type Course, type Place, type Way } from './way';

export const STEP = 1 / 120;
/** From the middle of the road: where it ends, and where nobody goes. */
export const EDGE = 3.95;
export const WALL = 5.35;

/** Park, back, nothing, forward. */
export type Gear = 'P' | 'R' | 'N' | 'D';
/** What hands and feet want: the wheel from -1 to 1, the pedals from 0 to 1, and where the lever is. */
export type Steer = { turn: number; brake: number; gas: number; gear: Gear };
/** How far the wheel goes to each side, in degrees: no further than a thumb goes round without letting go. */
export const LOCK = 60;
/** What the wheel asks for at this angle, from -1 to 1: gentle about the middle, to keep a straight line at speed. */
export const turned = (angle: number) => Math.sign(angle) * Math.min(1, Math.abs(angle) / LOCK) ** 1.4;
export type Heard = { kind: 'hit'; hard: number; side: number } | { kind: 'touch'; hard: number } | { kind: 'stuck' } | { kind: 'go' } | { kind: 'done'; place: number } | { kind: 'passed'; place: number };

export class Car {
  /** Metres along the road, and to the right of its middle. */
  s = 0;
  off = 0;
  x = 0;
  z = 0;
  y = 0;
  /** Where it looks, and how it moves: along itself and across. */
  yaw = 0;
  spin = 0;
  fwd = 0;
  side = 0;
  /** What is seen of it: the wheels, the body on its springs. */
  wheel = 0;
  roll = 0;
  pitch = 0;
  steer = 0;
  braking = false;
  gear: Gear = 'D';
  /** How much the engine is asked for, also when nothing is in gear. */
  gas = 0;
  /** How much the tyres slide, 0 to 1, and whether they are on earth. */
  slide = 0;
  rough = 0;
  finished = 0;
  /** Whoever drove it has left: it is not there any more. */
  gone = false;
  place = 1;
  readonly at: Place = {} as Place;

  constructor(
    readonly way: Way,
    s: number,
    off: number,
    readonly who = 0,
    readonly make: Make = RALLY,
  ) {
    this.put(s, off);
  }

  put(s: number, off: number) {
    this.s = s;
    this.off = off;
    const p = this.way.at(s, this.at);
    this.x = p.x - p.tz * off;
    this.z = p.z + p.tx * off;
    this.yaw = Math.atan2(p.tx, -p.tz);
    this.y = p.y + p.bank * off;
  }

  get speed() {
    return Math.hypot(this.fwd, this.side);
  }

  step(want: Steer, dt: number, tell?: (e: Heard) => void) {
    const v = this.fwd,
      p = this.at;
    // From one way to the other only when it hardly moves: before that the lever waits.
    if (want.gear !== this.gear && (want.gear === 'N' || Math.abs(v) < 2.2 || (want.gear === 'D' && v > 0) || (want.gear === 'R' && v < 0))) this.gear = want.gear;
    this.gas = want.gas;
    this.steer = damp(this.steer, want.turn, 18, dt);
    this.rough = smooth(EDGE - 0.75, EDGE + 0.35, Math.abs(this.off));
    const grip = this.make.grip * (1 - 0.42 * this.rough * this.make.soft);
    // ---- along: the engine pulls less the faster it goes, the hill helps
    const way_ = Math.sign(v) || 0,
      facing = Math.sin(this.yaw) * p.tx - Math.cos(this.yaw) * p.tz;
    let a = 0;
    if (this.gear === 'D') a = want.gas * this.make.gas * (1 - (Math.max(v, 0) / this.make.most) ** 1.7) * (1 - 0.25 * this.rough);
    else if (this.gear === 'R') a = -want.gas * this.make.gas * 0.62 * (1 - (Math.max(-v, 0) / 11) ** 2);
    // An automatic creeps by itself when nobody brakes.
    if (want.gas < 0.05 && want.brake < 0.05 && Math.abs(v) < 1.6) a += this.gear === 'D' ? 1.1 : this.gear === 'R' ? -1.1 : 0;
    a -= v * Math.abs(v) * 0.0009 + way_ * Math.min(Math.abs(v), 1) * (0.35 + (1 - want.gas) * (this.gear === 'D' || this.gear === 'R' ? 1.0 : 0));
    a -= 9.8 * p.ty * facing * 0.72 + this.rough * this.make.soft * v * 0.16;
    this.braking = want.brake > 0.05;
    const held = this.gear === 'P' ? 1 : want.brake;
    if (held > 0) a = Math.abs(v) > 0.4 ? a * (1 - held) - way_ * held * this.make.brakes * (1 - 0.3 * this.rough) : -v * 8;
    // ---- turning: as fast as the tyres allow, and with the brake on a little more, as with the hand on it
    const quick = Math.max(Math.abs(v), 1.5),
      loose = 1 + 0.22 * want.brake,
      most = Math.min(2.3, (grip * loose) / quick, quick * 0.30) * smooth(0, 1.2, Math.abs(v)) * (v < 0 ? -1 : 1);
    const spin = this.steer * most;
    this.spin = damp(this.spin, spin, 12 - 5 * this.slide, dt);
    this.yaw += this.spin * dt;
    // What it was doing goes on while it turns: that is the slide.
    const c = Math.cos(this.spin * dt),
      s = Math.sin(this.spin * dt);
    let f = this.fwd * c + this.side * s,
      l = this.side * c - this.fwd * s;
    // Too much of the pedal in the middle of a bend, or the brake, and the back steps out.
    const push = Math.abs(this.steer) * (want.brake * 0.62 + Math.max(0, want.gas - 0.75) * 0.9 * smooth(9, 20, v));
    const hold = 6.2 * (1 - 0.45 * this.rough) * (1 - clamp(push, 0, 0.66));
    l *= Math.exp(-hold * dt);
    f += a * dt;
    if (f > 0) f -= Math.min(Math.abs(l) * 0.35 * dt, f);
    // The brake stops it, and does not send it back.
    if (held > 0.05 && f * this.fwd < 0) f = 0;
    this.fwd = f;
    this.side = l;
    this.slide = damp(this.slide, clamp((Math.abs(l) - 0.9) / 4.5) + (want.brake > 0.6 && v > 8 ? 0.25 : 0), 10, dt);
    // ---- where that leaves it
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw);
    this.x += (sin * this.fwd + cos * this.side) * dt;
    this.z += (-cos * this.fwd + sin * this.side) * dt;
    this.follow();
    // ---- the rail and the rock
    const over = Math.abs(this.off) + this.make.half * 0.95 - WALL;
    if (over > 0) {
      const d = Math.sign(this.off),
        nx = p.tz * d,
        nz = -p.tx * d;
      this.x += nx * over;
      this.z += nz * over;
      let vx = sin * this.fwd + cos * this.side,
        vz = -cos * this.fwd + sin * this.side;
      const into = -(vx * nx + vz * nz);
      if (into > 0) {
        // How much it looks into the wall: a little and it scrapes along, a lot and there it stays.
        const along = Math.atan2(p.tx, -p.tz),
          off = Math.atan2(Math.sin(this.yaw - along), Math.cos(this.yaw - along)),
          nose = Math.abs(Math.sin(off)),
          square = smooth(0.30, 0.62, nose);
        vx += nx * into * (1.10 + 0.22 * (1 - square));
        vz += nz * into * (1.10 + 0.22 * (1 - square));
        const scrape = Math.exp(-(0.014 * into + 0.6 * dt)) * (1 - square * clamp(into / 5) * 0.92);
        vx *= scrape;
        vz *= scrape;
        this.fwd = sin * vx - cos * vz;
        this.side = cos * vx + sin * vz;
        if (square < 1 && off * d > 0) this.yaw -= Math.sin(off) * clamp(0.06 + into * 0.035) * (1 - square);
        if (into > 1.2) {
          tell?.({ kind: 'hit', hard: clamp(into / 11), side: d });
          if (square > 0.5) tell?.({ kind: 'stuck' });
        }
      }
      this.follow();
    }
    // ---- what the eye sees
    this.wheel += (this.fwd / this.make.wheel) * dt;
    this.roll = damp(this.roll, clamp(this.spin * v * 0.0052, -0.085, 0.085), 7, dt);
    this.pitch = damp(this.pitch, clamp(-a * 0.0028, -0.022, 0.042), 6, dt);
  }

  /** Somebody else drives it, on another phone: this puts it where it was said to be, `age` seconds ago. */
  shown(v: readonly number[], age: number, dt: number) {
    const [s, off, yaw, fwd, steer, slide, braking] = v,
      was = this.fwd;
    this.fwd = clamp(fwd, -15, 80);
    this.s = clamp(s + this.fwd * age, 0, this.way.long - 1);
    this.off = clamp(off, -WALL, WALL);
    const turned = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw += turned;
    const p = this.way.at(this.s, this.at);
    this.x = p.x - p.tz * this.off;
    this.z = p.z + p.tx * this.off;
    this.y = p.y + p.bank * this.off - 0.05 * smooth(EDGE, EDGE + 1, Math.abs(this.off));
    this.rough = smooth(EDGE - 0.75, EDGE + 0.35, Math.abs(this.off));
    this.steer = clamp(steer, -1, 1);
    this.slide = clamp(slide);
    this.braking = braking > 0.5;
    this.wheel += (this.fwd / this.make.wheel) * dt;
    const spin = clamp(turned / Math.max(dt, 1e-3), -2.5, 2.5);
    this.roll = damp(this.roll, clamp(spin * this.fwd * 0.0052, -0.085, 0.085), 7, dt);
    this.pitch = damp(this.pitch, clamp((was - this.fwd) / Math.max(dt, 1e-3) * 0.0028, -0.022, 0.042), 6, dt);
  }

  private follow() {
    this.s = this.way.near(this.x, this.z, this.s);
    const p = this.way.at(this.s, this.at);
    this.off = (this.x - p.x) * -p.tz + (this.z - p.z) * p.tx;
    this.y = p.y + p.bank * clamp(this.off, -5, 5) - 0.05 * smooth(EDGE, EDGE + 1, Math.abs(this.off));
  }
}

/** The hands of somebody else: they look ahead, keep to a line, and slow down for what they see. */
export class Driver {
  private lane: number;
  private wants: Steer = { turn: 0, brake: 0, gas: 1, gear: 'D' };
  /** For how long it has not gone anywhere, and how much of going back is left. */
  private still = 0;
  private back = 0;
  constructor(
    readonly car: Car,
    /** 0 to 1: how much of what the car can do they use. */
    readonly skill: number,
    seed: number,
  ) {
    this.lane = ((seed * 0.618) % 1) * 3.4 - 1.7;
  }

  think(others: readonly Car[], pull: number): Steer {
    const { car } = this,
      way = car.way,
      p = way.at(car.s + 7 + car.fwd * 0.62),
      bend = way.at(car.s + 10 + car.fwd * 0.9).turn;
    // Wide before a bend and inside in it.
    let off = clamp(this.lane * 0.55 + bend * 95, -2.35, 2.35);
    for (const o of others) {
      const ahead = o.s - car.s;
      if (o === car || ahead < 0.5 || ahead > 13 || o.fwd > car.fwd + 1.5) continue;
      if (Math.abs(o.off - off) < 2.1) off = o.off > 0 ? o.off - 2.35 : o.off + 2.35;
    }
    const tx = p.x - p.tz * clamp(off, -2.7, 2.7),
      tz = p.z + p.tx * clamp(off, -2.7, 2.7),
      to = Math.atan2(tx - car.x, -(tz - car.z)),
      wrong = Math.atan2(Math.sin(to - car.yaw), Math.cos(to - car.yaw));
    const pace = way.pace(car.s, car.make.grip * lerp(0.36, 0.86, this.skill), lerp(6.5, 11.5, this.skill), car.make.most * lerp(0.60, 0.95, this.skill)) * pull;
    const w = this.wants;
    this.still = Math.abs(car.fwd) < 1.2 && car.at ? this.still + STEP : 0;
    if (this.still > 1.1) {
      this.back = 1.7;
      this.still = 0;
    }
    if (this.back > 0) {
      this.back -= STEP;
      Object.assign(w, { turn: clamp(-wrong * 2.5, -1, 1), brake: 0, gas: 0.8, gear: 'R' } satisfies Steer);
      return w;
    }
    w.turn = clamp(wrong * 3.4 - car.spin * 0.12, -1, 1);
    w.gear = 'D';
    w.brake = car.gear === 'D' ? clamp((car.fwd - pace - 1.2) / 3) : 1;
    w.gas = car.fwd < pace ? clamp((pace - car.fwd) / 2) : 0;
    return w;
  }
}

export const GRID = 5;
/** Who starts where: the player is last, and has the road before them. */
const SPOTS = [
  [70, 1.7],
  [61, -1.7],
  [52, 1.7],
  [43, -1.7],
];

export class Race {
  readonly me: Car;
  readonly cars: Car[];
  private drivers: Driver[];
  /** Cars that are driven on other phones. */
  readonly ghosts: Car[] = [];
  /** Whoever drives here gave up, or was not waited for: the car stops where it is, and does not arrive. */
  gaveUp = false;
  time = 0;
  started = false;
  /** The line at the end. */
  readonly end: number;
  private was = GRID;

  constructor(
    readonly way: Way,
    private tell: (e: Heard) => void = () => {},
    level = 0.5,
    make: Make = RALLY,
    /** The cars that somebody else drives, and which place of the grid is whose, the first being this one's. */
    friends?: { makes: Make[]; places: number[] },
    readonly course: Course = way.courses[0],
  ) {
    this.end = course.to;
    const { from } = course,
      grid = (k: number): [number, number] => [from + 70 - 9 * k, k % 2 ? -1.7 : 1.7];
    if (friends) {
      this.me = new Car(way, ...grid(friends.places[0]), 0, make);
      this.ghosts = friends.makes.map((m, i) => new Car(way, ...grid(friends.places[i + 1]), i + 1, m));
      this.cars = [this.me, ...this.ghosts];
      this.drivers = [];
      this.was = this.cars.length;
      this.places();
      return;
    }
    this.me = new Car(way, from + 34, 1.7, 0, make);
    this.drivers = SPOTS.map(([s, off], i) => new Driver(new Car(way, from + s, off, i + 1), clamp(level + [0.30, 0.12, -0.06, -0.20][i], 0, 1), i + 1));
    this.cars = [this.me, ...this.drivers.map((d) => d.car)];
    this.places();
  }

  go() {
    this.started = true;
    this.tell({ kind: 'go' });
  }

  step(mine: Steer) {
    const { me } = this;
    if (!this.started) {
      // The lever and the pedals are theirs before the start; the car is held.
      me.gear = mine.gear;
      me.gas = mine.gas;
      return;
    }
    this.time += STEP;
    if (this.gaveUp) me.step({ turn: this.keep(me), brake: 0.7, gas: 0, gear: 'D' }, STEP);
    else if (me.finished) me.step(this.park(me), STEP);
    else me.step({ ...mine, turn: this.help(mine.turn) }, STEP, this.tell);
    for (const d of this.drivers) {
      // They wait a little for whoever fell far behind, and try harder when they are the ones behind.
      const gap = d.car.s - me.s,
        pull = d.car.finished ? 0.35 : clamp(1 - gap * 0.0016, 0.86, 1.09) * me.make.pace;
      d.car.step(d.car.finished ? this.park(d.car) : d.think(this.cars, pull), STEP);
    }
    this.bump();
    for (const c of this.cars) if (!c.finished && !this.ghosts.includes(c) && !(this.gaveUp && c === me) && c.s >= this.end) c.finished = this.time;
    this.places();
    if (me.finished && !this.done) {
      this.done = true;
      this.tell({ kind: 'done', place: me.place });
    } else if (!me.finished && me.place !== this.was) {
      this.tell({ kind: 'passed', place: me.place });
      this.was = me.place;
    }
  }
  private done = false;

  /** A wheel on glass has no weight: only what a real one does by itself is done, to go back a little to where the car goes. */
  private help(turn: number): number {
    const { me } = this;
    if (me.fwd < 6 || Math.abs(turn) > 0.5) return turn;
    const p = this.way.at(me.s + me.fwd * 0.2),
      along = Math.atan2(p.tx, -p.tz),
      wrong = Math.atan2(Math.sin(along - me.yaw), Math.cos(along - me.yaw));
    return clamp(turn + clamp(wrong, -0.12, 0.12) * 0.6 * (1 - Math.abs(turn) * 2), -1, 1);
  }
  /** Past the line they slow down, and stop one behind the other before the road ends. */
  private park(c: Car): Steer {
    const left = this.end + 100 - 9 * c.place - c.s,
      may = Math.sqrt(Math.max(0, left - 3) * 2 * c.make.brakes * 0.45);
    return { turn: this.keep(c), brake: left < 3 ? 1 : clamp((c.fwd - Math.min(may, 24)) / 4), gas: c.fwd < Math.min(may, 9) ? 0.4 : 0, gear: 'D' };
  }
  private keep(c: Car): number {
    const p = this.way.at(c.s + 9),
      to = Math.atan2(p.x - c.x, -(p.z - c.z));
    return clamp(Math.atan2(Math.sin(to - c.yaw), Math.cos(to - c.yaw)) * 3, -1, 1);
  }

  private bump() {
    const { cars } = this;
    for (let i = 0; i < cars.length; i++)
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i],
          b = cars[j],
          ds = b.s - a.s,
          dOff = b.off - a.off;
        if (a.gone || b.gone) continue;
        const deep = a.make.long + b.make.long - Math.abs(ds),
          wide = a.make.half + b.make.half - Math.abs(dOff);
        if (deep <= 0 || wide <= 0) continue;
        // Side by side they push each other aside; one behind the other, the one behind loses to the one before.
        if (wide < deep * 0.6) {
          const k = Math.sign(dOff || 1),
            hard = Math.abs(a.side - b.side) + 0.6;
          for (const [c, m] of [
            [a, -k],
            [b, k],
          ] as const) {
            // On its own phone it is pushed as well.
            if (this.ghosts.includes(c)) continue;
            c.x += -c.at.tz * m * wide * 0.5;
            c.z += c.at.tx * m * wide * 0.5;
            c.side += m * 0.7;
          }
          if (i === 0 && hard > 1.4) this.tell({ kind: 'touch', hard: clamp(hard / 7) });
        } else {
          const [back, front] = ds > 0 ? [a, b] : [b, a],
            fast = back.fwd - front.fwd;
          if (fast > 0) {
            if (!this.ghosts.includes(back)) back.fwd -= fast * 0.72;
            if (!this.ghosts.includes(front)) front.fwd += fast * 0.42;
            if (i === 0 && fast > 1.5) this.tell({ kind: 'touch', hard: clamp(fast / 14) });
          }
          if (this.ghosts.includes(back)) continue;
          back.x -= back.at.tx * deep * 0.5;
          back.z -= back.at.tz * deep * 0.5;
        }
      }
  }

  private places() {
    const order = [...this.cars].sort((a, b) => +a.gone - +b.gone || (a.finished && b.finished ? a.finished - b.finished : b.s - a.s || a.who - b.who));
    order.forEach((c, i) => (c.place = i + 1));
  }
}
