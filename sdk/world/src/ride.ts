import type { Game } from './game.ts';
import type { Item } from './item.ts';
import { heard } from './loose.ts';
import { GHOST, LAND, LOOSE, MOVING, STEP, STILL, spin, times, turned, type Going, type Three, type Turn } from './physics/index.ts';
import type { Somebody } from './somebody.ts';
import type { Wish } from './walk.ts';

/**
 * Cars, boats and gliders. They go where the thumb points, like people do. A car is two wheels, one at each end, that find the
 * ground by themselves and pull each other along: so it leans on hills, flies off ramps and never turns over. Whoever drives
 * works it out on their phone, and the others see it a moment later with everybody who is in it.
 */
const { PI, abs, atan2, cos, exp, hypot, max, min, sin } = Math;
const SOLID = LAND | STILL | MOVING | LOOSE;
const DEG = 180 / PI;
const FALL = 24;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
const turnTo = (a: number, b: number) => ((((b - a) % 360) + 540) % 360) - 180;

type Wheel = { x: number; y: number; z: number; vy: number; on: boolean };
class Ride {
  /** Degrees, around `y`. */
  yaw: number;
  speed = 0;
  /** Sideways: it slides a little before it goes where it looks. */
  side = 0;
  lean = 0;
  pitch = 0;
  readonly front: Wheel;
  readonly rear: Wheel;
  readonly r: number;
  readonly long: number;
  readonly track: (Going & { t: number })[] = [];
  /** Since when it is in the water, and since when nobody drives it. */
  wet = 0;
  still = 0;
  bob = 0;
  constructor(readonly item: Item) {
    const [w, , d] = item.model.size;
    const [sx, , sz] = item.size;
    this.r = max(0.35, (w * sx) / 2);
    this.long = max(0.3, d * sz - this.r * 2);
    this.yaw = item.turn;
    const wheel = (k: number): Wheel => ({ x: item.is.x + (sin(this.yaw / DEG) * this.long * k) / 2, y: item.is.y, z: item.is.z + (cos(this.yaw / DEG) * this.long * k) / 2, vy: 0, on: true });
    this.front = wheel(1);
    this.rear = wheel(-1);
  }
}

export class Riding {
  private readonly rides = new Map<Item, Ride>();
  constructor(private readonly game: Game) {}

  private of(item: Item): Ride {
    let it = this.rides.get(item);
    if (!it) this.rides.set(item, (it = new Ride(item)));
    return it;
  }
  private inside(item: Item): (Somebody | undefined)[] {
    const seats: (Somebody | undefined)[] = Array.from({ length: item.what.rides?.seats ?? 1 });
    for (const p of this.game.everybody) if (p.kept.r?.[0] === item.id && p.kept.r[1] < seats.length) seats[p.kept.r[1]] = p;
    return seats;
  }
  room(item: Item) {
    return this.inside(item).some((p) => !p);
  }
  driver(item: Item) {
    return this.inside(item)[0];
  }
  in(who: Somebody, item: Item) {
    const seat = this.inside(item).findIndex((p) => !p);
    if (seat < 0 || !item.what.rides) return;
    if (!seat && item.what.rides.kind === 'kite') {
      // A run and a jump, and it is in the air.
      const ride = this.of(item);
      ride.speed = max(ride.speed, item.what.rides.speed * 0.7);
      ride.front.vy = ride.rear.vy = 6.5;
    }
    who.keep({ r: [item.id, seat] });
    this.game.face.sound('door', { at: item.at, pitch: 1.4 });
  }
  out(who: Somebody) {
    if (who.kept.r) who.keep({ r: undefined });
  }
  left(who: Somebody) {
    if (who.kept.r) this.changed(who, who.kept.r, undefined);
  }
  /** Somebody got in, got out, or changed seats. */
  changed(who: Somebody, was: [string, number] | undefined, is: [string, number] | undefined) {
    const { game } = this;
    const w = who.walker;
    if (was && !is && w) {
      const item = game.byId(was[0]);
      w.held = false;
      if (item) {
        const ride = this.of(item);
        // Out by their own side, as one gets out of a car; and from a glider, down.
        const a = (ride.yaw + (was[1] % 2 ? -90 : 90)) / DEG;
        const far = item.what.rides?.kind === 'kite' ? 0 : ride.r + 0.5;
        w.put({ x: item.is.x + sin(a) * far, y: item.is.y + 0.15, z: item.is.z + cos(a) * far }, ride.yaw);
        w.v.x = sin(ride.yaw / DEG) * ride.speed * 0.5;
        w.v.z = cos(ride.yaw / DEG) * ride.speed * 0.5;
        who.puts++;
        who.settle();
      }
      if (item && was[1] === 0) this.rest(item);
    }
    if (is) {
      const item = game.byId(is[0]);
      if (item) this.of(item).still = 0;
      if (w) w.held = true;
      // Two in the same seat: whoever has the lower name keeps it, and the other one takes the next.
      if (item && w && who === game.me) {
        const other = [...game.everybody].find((p) => p !== who && p.kept.r?.[0] === is[0] && p.kept.r[1] === is[1]);
        if (other && other.id < who.id) queueMicrotask(() => (this.room(item) ? this.in(who, item) : this.out(who)));
      }
    }
  }
  /** What somebody is in, and whether they hold the wheel. */
  under(who: Somebody): { item: Item; drives: boolean } | null {
    const r = who.kept.r;
    const item = r && this.game.byId(r[0]);
    return item && item.what.rides ? { item, drives: r[1] === 0 } : null;
  }
  /** What it goes through or runs into, from one end to the other. */
  meets(item: Item): Item[] {
    const { game } = this;
    const { r, long } = this.of(item);
    // On the phone of whoever only goes along its wheels are not worked out, and where it is is all that is known.
    const ahead = spin(item.is.q, { x: 0, y: 0, z: long / 2 });
    const out = new Set<Item>();
    const high = max(0.2, (item.model.size[1] * item.size[1]) / 2 - r);
    for (const k of [-1, 0, 1]) {
      const at = { x: item.is.x + ahead.x * k, y: item.is.y + ahead.y * k + r + high + 0.1, z: item.is.z + ahead.z * k };
      for (const m of game.physics.near(at, r, high, 0.08, GHOST | STILL | MOVING, item.body)) {
        const it = game.bodies.get(m.body);
        if (it?.solid && (it.kind === 'ghost' || it.what.hurt || it.what.check || it.what.finish || it.what.send)) out.add(it);
      }
    }
    return [...out];
  }
  /** Somewhere else, at once, with everybody who is in it. */
  place(item: Item, at: Three, turn: number) {
    const ride = this.of(item);
    ride.wet = ride.side = ride.lean = 0;
    ride.front.on = ride.rear.on = true;
    this.put(item, ride, { x: at.x, y: at.y + 0.1, z: at.z }, turned(turn));
    Object.assign(item.was, item.is);
  }
  /**
   * For another round, everything that somebody took away is where it was put. What somebody drives is put there by their own
   * phone, `mine`, before they get out, and the rest by the phone that decides.
   */
  home(mine?: Somebody) {
    for (const [item, ride] of this.rides) {
      if (item.gone || !item.what.rides || !item.driven || this.driver(item) !== mine) continue;
      ride.track.length = 0;
      this.put(item, ride, item.base, item.base.q);
      this.rest(item);
    }
  }
  /** Where it was left, for whoever comes later. */
  private rest(item: Item) {
    const { game } = this;
    const ride = this.of(item);
    if (game.me.walker) game.shared.set(`d.${item.id}`, this.say(ride, item));
  }
  private say(ride: Ride, item: Item): number[] {
    const { x, y, z, q } = item.is;
    const [vx, vz] = [sin(ride.yaw / DEG) * ride.speed, cos(ride.yaw / DEG) * ride.speed];
    return [Math.round(this.game.time * 1000), ...[x, y, z].map((v) => Math.round(v * 200)), ...[q.x, q.y, q.z, q.w].map((v) => Math.round(v * 1000)), Math.round(vx * 50), Math.round(((ride.front.vy + ride.rear.vy) / 2) * 50), Math.round(vz * 50), 0, 0, 0];
  }
  /** What the driver's phone says to the others, with how the driver goes. */
  tell(): [string, number[]] | null {
    const r = this.game.me.kept.r;
    const item = r && r[1] === 0 ? this.game.byId(r[0]) : undefined;
    return item ? [item.id, this.say(this.of(item), item)] : null;
  }
  hear(who: string, v: unknown) {
    if (!Array.isArray(v) || typeof v[0] !== 'string') return;
    const item = this.game.byId(v[0]);
    const how = heard(v[1]);
    if (!item?.what.rides || !how || this.driver(item)?.id !== who) return;
    const { track } = this.of(item);
    if (track.length && how.t <= track[track.length - 1].t) return;
    track.push(how);
    if (track.length > 16) track.shift();
  }
  /** Where somebody left it, from the room. */
  left_(item: Item, v: unknown) {
    const how = heard(v);
    if (!how || !item.what.rides || this.driver(item)?.isMe) return;
    const ride = this.of(item);
    if (this.driver(item)) return;
    ride.track.length = 0;
    this.put(item, ride, how, how.q);
  }
  private put(item: Item, ride: Ride, at: Three, q: Turn) {
    const ahead = spin(q, { x: 0, y: 0, z: 1 });
    ride.yaw = atan2(ahead.x, ahead.z) * DEG;
    for (const [w, k] of [[ride.front, 0.5], [ride.rear, -0.5]] as const) Object.assign(w, { x: at.x + ahead.x * ride.long * k, y: at.y + ahead.y * ride.long * k, z: at.z + ahead.z * ride.long * k, vy: 0 });
    ride.speed = 0;
    this.show(item, at, q);
  }
  private show(item: Item, at: Three, q: Turn) {
    Object.assign(item.was, item.is);
    Object.assign(item.is, { x: at.x, y: at.y, z: at.z, q });
    item.driven = true;
    if (item.body >= 0) this.game.physics.go(item.body, at, q);
  }

  /** Whoever is in something goes with it. Answers whether they are. */
  takes(who: Somebody, _wish: Wish): boolean {
    const r = who.kept.r;
    const item = r && this.game.byId(r[0]);
    const w = who.walker;
    if (!r || !item || !w) return false;
    w.held = true;
    const at = this.seat(item, r[1]);
    Object.assign(w.at, { x: at.x, y: at.y, z: at.z });
    w.turn = at.turn;
    // Whoever hangs from something has their hands over their head, as on a ladder.
    w.doing = item.what.rides?.kind === 'kite' ? 'climb' : r[1] === 0 ? 'ride' : 'sit';
    const ride = this.of(item);
    w.v.x = sin(ride.yaw / DEG) * ride.speed;
    w.v.z = cos(ride.yaw / DEG) * ride.speed;
    w.v.y = 0;
    w.ground = null;
    return true;
  }
  /** Where somebody sits: a place of the piece, or side by side in rows. */
  seat(item: Item, n: number): Three & { turn: number } {
    const spot = n ? item.spot(`seat${n}`) : (item.spot('driver') ?? item.spot('seat') ?? item.spot('hold'));
    // From a glider they hang by their hands.
    const down = !n && item.made.spots?.hold ? HANGS * item.size[1] : 0;
    if (spot) return { x: spot[0], y: spot[1] - down, z: spot[2], turn: spot.turn ?? item.turn };
    const [w, h, d] = item.model.size;
    const seats = item.what.rides?.seats ?? 1;
    const across = seats > 1 && w > 1.3 ? 2 : 1;
    const rows = Math.ceil(seats / across);
    const row = Math.floor(n / across);
    const at = spin(item.is.q, {
      x: (across === 2 ? (n % 2 ? -1 : 1) * w * 0.22 : 0) * item.size[0],
      y: h * (item.what.rides?.kind === 'kite' ? -0.2 : 0.28) * item.size[1],
      z: (rows > 1 ? (0.5 - (row + 0.5) / rows) * d * 0.6 : 0) * item.size[2],
    });
    return { x: item.is.x + at.x, y: item.is.y + at.y, z: item.is.z + at.z, turn: item.turn };
  }

  step() {
    for (const [item, ride] of this.rides) {
      if (item.gone || !item.what.rides) {
        this.rides.delete(item);
        continue;
      }
      const driver = this.driver(item);
      if (driver?.walker) this.drive(item, ride, driver, driver.isBot || this.game.ruled?.holds ? STILL_ : driver.wish);
      else if (driver) this.follow(item, ride);
      else {
        // Nobody holds the wheel: it rolls to a stop where it is, on the phone of whoever left it and on all of them.
        ride.still += STEP;
        if (ride.still < 4 && (abs(ride.speed) > 0.05 || !ride.front.on || !ride.rear.on)) {
          this.go(item, ride, STILL_, false);
          if (item.is.y < this.game.below) {
            this.put(item, ride, item.base, item.base.q);
            ride.still = 4;
          }
          if (ride.still + STEP >= 4 || abs(ride.speed) <= 0.05) this.rest(item);
        }
      }
    }
  }
  /** Somebody else drives it: it is where it was on their phone, a moment ago. */
  private follow(item: Item, ride: Ride) {
    const { track } = ride;
    const driver = this.driver(item)!;
    if (!track.length) return;
    const t = this.game.time - driver.track.behind;
    let i = track.length - 1;
    while (i > 0 && track[i].t > t) i--;
    const [a, b] = [track[i], track[i + 1]];
    if (!b) {
      const more = clamp(t - a.t, 0, 0.2);
      return this.show(item, { x: a.x + a.v.x * more, y: a.y + a.v.y * more, z: a.z + a.v.z * more }, a.q);
    }
    const u = clamp((t - a.t) / (b.t - a.t), 0, 1);
    const s = a.q.x * b.q.x + a.q.y * b.q.y + a.q.z * b.q.z + a.q.w * b.q.w < 0 ? -1 : 1;
    const q = { x: a.q.x + (s * b.q.x - a.q.x) * u, y: a.q.y + (s * b.q.y - a.q.y) * u, z: a.q.z + (s * b.q.z - a.q.z) * u, w: a.q.w + (s * b.q.w - a.q.w) * u };
    const long = hypot(q.x, q.y, q.z, q.w) || 1;
    this.show(item, { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }, { x: q.x / long, y: q.y / long, z: q.z / long, w: q.w / long });
    ride.speed = hypot(a.v.x, a.v.z);
    ride.yaw = item.turn;
  }
  private drive(item: Item, ride: Ride, who: Somebody, wish: Wish) {
    this.go(item, ride, wish, true);
    if (item.is.y < this.game.below || ride.wet > 2.2) {
      // It fell out of the world, or went into the sea: whoever drives it is back at the last place that they reached, and it with them.
      ride.wet = 0;
      if (who.isMe) this.game.comeBack(0);
      else this.put(item, ride, item.base, item.base.q);
    }
  }

  /** One step of it, for whoever moves it. */
  private go(item: Item, ride: Ride, wish: Wish, driven: boolean) {
    const { game } = this;
    const { kind, speed: most } = item.what.rides!;
    const much = min(1, hypot(wish.x, wish.z));
    const [front, rear] = [ride.front, ride.rear];
    const middle = { x: (front.x + rear.x) / 2, y: (front.y + rear.y) / 2, z: (front.z + rear.z) / 2 };
    const water = game.waterAt(middle);
    const flies = kind === 'kite';
    const floats = kind === 'boat' && water !== null && water > middle.y - 1;
    const grounded = front.on || rear.on;

    // Where to: the way that the thumb points. Right behind, it goes backwards.
    let by = much > 0.08 ? turnTo(ride.yaw, atan2(wish.x, wish.z) * DEG) : 0;
    let wants = most * much;
    if (!flies && much > 0.08 && abs(by) > 135 && ride.speed < most * 0.35) {
      wants = -most * 0.4 * much;
      by = turnTo(ride.yaw + 180, atan2(wish.x, wish.z) * DEG);
    } else if (abs(by) > 60) wants *= 0.55;
    if (flies && driven) wants = most * (0.75 + 0.25 * much);
    const pull = floats ? 5.5 : flies ? 4 : grounded ? (abs(wants) < abs(ride.speed) || wants * ride.speed < 0 ? 17 : 10) : 0.6;
    ride.speed += clamp(wants - ride.speed, -pull * STEP, pull * STEP);
    if (kind === 'boat' && !floats) ride.speed *= exp(-3.5 * STEP);
    const quick = flies ? 75 : floats ? 85 : 165;
    const grip = flies ? 1 : min(1, abs(ride.speed) / (floats ? 3 : 2.4));
    const turning = clamp(by * 3.6, -quick, quick) * grip * (grounded || floats || flies ? 1 : 0.35);
    ride.yaw += turning * STEP;
    // Out of the bend, a little: on water more than on the ground.
    const drift = floats ? 0.16 : 0.06;
    ride.side += ((-turning / DEG) * ride.speed * drift - ride.side) * min(1, (floats ? 2 : 5) * STEP);
    ride.lean += ((flies ? -clamp(by * 0.6, -38, 38) : (turning / 165) * (floats ? -7 : 5) * min(1, abs(ride.speed) / 8)) - ride.lean) * min(1, 6 * STEP);

    const [sy, cy] = [sin(ride.yaw / DEG), cos(ride.yaw / DEG)];
    const [vx, vz] = [sy * ride.speed + cy * ride.side, cy * ride.speed - sy * ride.side];
    const was = { ...middle };
    // The end that goes first finds the way, and pulls the other one behind it.
    const ahead = ride.speed >= 0 ? 1 : -1;
    const [lead, trail] = ahead > 0 ? [front, rear] : [rear, front];
    const to = { x: trail.x + vx * STEP + sy * ride.long * ahead, z: trail.z + vz * STEP + cy * ride.long * ahead };
    this.roll(item, ride, lead, to.x - lead.x, to.z - lead.z);
    let [dx, dz] = [lead.x - trail.x, lead.z - trail.z];
    let far = hypot(dx, dz) || 1;
    this.roll(item, ride, trail, lead.x - (dx / far) * ride.long - trail.x, lead.z - (dz / far) * ride.long - trail.z);
    [dx, dz] = [lead.x - trail.x, lead.z - trail.z];
    far = hypot(dx, dz);
    if (far > 0.05) {
      [dx, dz] = [dx / far, dz / far];
      if (ride.long > 0.6) ride.yaw = atan2(dx * ahead, dz * ahead) * DEG;
      // They are always as far from each other, whatever one of them met.
      if (far > ride.long) [lead.x, lead.z] = [trail.x + dx * ride.long, trail.z + dz * ride.long];
      else [trail.x, trail.z] = [lead.x - dx * ride.long, lead.z - dz * ride.long];
    }
    const [mx, mz] = [(front.x + rear.x) / 2, (front.z + rear.z) / 2];
    // What it met took its speed.
    const went = ((mx - was.x) * sy + (mz - was.z) * cy) / STEP;
    if (abs(went) < abs(ride.speed) - 0.5) {
      const lost = abs(ride.speed - went);
      ride.speed = went;
      if (lost > 4 && driven) {
        game.face.sound('hit', { at: item.at, loud: min(1, lost / 14) });
        game.face.shake(min(0.7, lost / 18));
      }
    }
    for (const w of [front, rear]) this.fall(item, ride, w, flies, floats, water, wish.jump);
    if (kind === 'car') ride.wet = water !== null && water - (front.y + rear.y) / 2 > 0.9 ? ride.wet + STEP : 0;

    const rise = atan2(front.y - rear.y, ride.long) * DEG;
    ride.pitch += (clamp(-rise, -50, 50) - ride.pitch) * min(1, (grounded ? 16 : 5) * STEP);
    ride.bob += STEP;
    const sway = floats ? sin(ride.bob * 1.5) * 2.2 : 0;
    const q = times(turned(ride.yaw), turned(0, [ride.pitch + (floats ? sin(ride.bob * 1.1) * 1.4 : 0), ride.lean + this.tilt(item, ride) + sway]));
    this.show(item, { x: (front.x + rear.x) / 2, y: (front.y + rear.y) / 2 + (floats ? sin(ride.bob * 1.9) * 0.03 : 0), z: (front.z + rear.z) / 2 }, q);
  }
  /** The ground is higher on one side: it leans with it. */
  private tilt(item: Item, ride: Ride): number {
    if (!ride.front.on || !ride.rear.on || item.what.rides?.kind !== 'car') return 0;
    const { x, y, z } = item.is;
    const [sx, sz] = [cos(ride.yaw / DEG) * ride.r * 0.8, -sin(ride.yaw / DEG) * ride.r * 0.8];
    const at = (k: number) => this.game.physics.ray({ x: x + sx * k, y: y + 1, z: z + sz * k }, DOWN, 1.8, LAND | STILL, item.body)?.y ?? y;
    return clamp(atan2(at(1) - at(-1), ride.r * 1.6) * DEG, -30, 30);
  }
  /** One end goes along what is in its way. */
  private roll(item: Item, ride: Ride, w: Wheel, dx: number, dz: number) {
    const { physics } = this.game;
    const r = ride.r * 0.96;
    let [x, z] = [dx, dz];
    for (let i = 0; i < 3; i++) {
      const long = hypot(x, z);
      if (long < 1e-5) return;
      const more = 1 + 0.02 / long;
      const at = { x: w.x, y: w.y + r + 0.32, z: w.z };
      const m = physics.cast(at, { x: x * more, y: 0, z: z * more }, r, 0, SOLID, item.body);
      if (!m) {
        w.x += x;
        w.z += z;
        return;
      }
      const flat = hypot(m.nx, m.nz) || 1;
      const [nx, nz] = [m.nx / flat, m.nz / flat];
      if (physics.loose(m.body)) {
        // Whatever is loose is thrown aside.
        const kilos = physics.mass(m.body);
        const into = max(0, -(x * nx + z * nz) / STEP);
        physics.knock(m.body, { x: -nx * into * kilos * 1.05, y: into * kilos * 0.3, z: -nz * into * kilos * 1.05 }, { x: m.x, y: m.y, z: m.z });
        const it = this.game.bodies.get(m.body);
        if (it) this.game.loose.claim(it);
        w.x += x;
        w.z += z;
        ride.speed *= 1 - min(0.3, kilos / 900);
        return;
      }
      const go = clamp(m.far * more - 0.02 / long, 0, 1);
      w.x += x * go;
      w.z += z * go;
      [x, z] = [x * (1 - go), z * (1 - go)];
      const into = x * nx + z * nz;
      if (into < 0) [x, z] = [x - nx * into, z - nz * into];
    }
  }
  /** One end finds what is under it: ground, water, or air. */
  private fall(item: Item, ride: Ride, w: Wheel, flies: boolean, floats: boolean, water: number | null, up: boolean) {
    const { physics } = this.game;
    const before = w.y;
    if (floats) {
      const to = water! - 0.12;
      w.vy += ((to - w.y) * 40 - w.vy * 7) * STEP;
      w.y += w.vy * STEP;
      w.on = true;
      const bed = physics.ray({ x: w.x, y: w.y + 1, z: w.z }, DOWN, 1.2, LAND | STILL, item.body);
      if (bed && bed.y > w.y) w.y = bed.y;
      return;
    }
    if (flies) {
      // It goes down slowly, and up while the button is held and there is speed to spend, or where the wind goes up.
      const air = this.game.physics.near({ x: w.x, y: w.y + 0.6, z: w.z }, 0.6, 0, 0, GHOST).map((m) => this.game.bodies.get(m.body)?.what.push?.by[1] ?? 0);
      const lift = max(0, ...air);
      const wants = lift > 0 ? lift * 0.8 : up && ride.speed > 5 ? 2.4 : -1.7;
      if (up && ride.speed > 5) ride.speed -= 1.6 * STEP;
      w.vy += (wants - w.vy) * min(1, 2.4 * STEP);
    } else w.vy = max(-26, w.vy - FALL * STEP);
    w.y += w.vy * STEP;
    const reach = w.on && !flies ? 0.45 : 0.02;
    // Whoever hangs from it has their feet that much lower.
    const feet = flies && this.driver(item) && item.made.spots?.hold ? HANGS - 0.12 : 0;
    const m = physics.ray({ x: w.x, y: before + 1, z: w.z }, DOWN, 1 + feet + max(0, before - w.y) + reach, SOLID, item.body);
    if (m && (w.vy <= 0 || m.y + feet > w.y) && m.ny > 0.35) {
      const hard = -w.vy;
      const climbs = (m.y + feet - before) / STEP;
      w.y = m.y + feet;
      // Off a ramp it goes on up.
      w.vy = flies ? 0 : clamp(climbs, 0, 9);
      if (!w.on && hard > 5 && ride.item.what.rides?.kind === 'car') this.game.face.sound('land', { at: item.at, loud: min(1, hard / 14) });
      w.on = true;
    } else w.on = false;
  }
}
/** From the hands of somebody who hangs to their feet. */
const HANGS = 1.6;
const DOWN = { x: 0, y: -1, z: 0 };
const STILL_: Wish = { x: 0, z: 0, jump: false };
