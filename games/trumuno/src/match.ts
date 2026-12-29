// The match itself: who is where, what the ball does and what each one tries. It
// draws nothing and has no clock, so a play can be tested, replayed and checked.
import { Vector3 } from 'three';
import { at, pace, R, type Path } from './path';
import { clamp, lerp, random, smooth } from './shape';

export const STEP = 1 / 120;
export const GOAL = { w: 5, h: 2.1, d: 1.7, r: 0.055 };
/** A tyre hung from the bar: how wide it is, and how thick. */
export const TYRE = { r: 0.5, t: 0.12 };
const WALL = { z: -4.45, h: 1.3 };

export type Spot = [x: number, z: number];
/** Those who go after the ball: how fast, for how long at each touch, and from how near they take it. As long for a slow pass as for a quick one: whoever draws with care does not lose by it. */
const HUNT = { pace: 3.7, run: 0.95, takes: 0.9 };
/**
 * A ball that goes far out to one side and comes in at the other fools the eye of any keeper, every time. So the keeper goes
 * along with it to the post, puts both feet on it and flies across the goal. A gentler bend, from `bend` metres down, is
 * read as ever. The jump goes high, so a ball along the ground gets under it, and it has to have somewhere to go: one that
 * comes in by the post it went out by, less than `across` from it, is not for this.
 */
const SPRING = { bend: 2.25, across: 1.5, run: 0.1, hop: 0.17, plant: 0.14, fly: 0.34, lift: 0.55, low: 1.05, z: 0.22 };
/**
 * The low corner is where no keeper gets to in time. Once in a play this one does (`trick`): over to that side on both hands,
 * close to the ground, and a foot comes round and takes the ball off the line. `takes`: from the first move to the ball, in
 * seconds, and `least` when there is no more. `after`: until both feet are on the ground again. `leg`: from the hips to the
 * foot. `hips`: how high they are as the foot meets the ball, and `z` how far in front of the line.
 */
const WHEEL = { low: 0.85, away: 1.05, takes: 0.66, least: 0.44, after: 0.36, leg: 0.8, hips: 0.4, z: 0.3 };
/** From the middle of a keeper to the hands, stretched out. */
const ARMS = 0.92;

export type Aim = 'goal' | 'bend' | 'corner' | 'first' | 'post' | 'tyre';
export type Goat = { at: Vector3; was: Vector3; home: Vector3; to: Vector3; yaw: number; speed: number; hop: number; seed: number };
export type Level = {
  id: number;
  name: [pt: string, en: string];
  hint?: [pt: string, en: string];
  ball: Spot;
  mates?: { at: Spot; run?: Spot }[];
  /**
   * `tall`: next to the others, which are 1. `quick`: how fast it walks, next to the others. `hunts`: runs for the ball
   * each time that it is played, and takes it from whoever keeps it too near.
   */
  foes?: { at: Spot; walk?: Spot; tall?: number; quick?: number; hunts?: boolean }[];
  goats?: { at: Spot; walk: Spot }[];
  /** Where in the goal the tyre hangs: across, and up. */
  tyre?: [x: number, y: number];
  /** How far to each side the tyre goes, along the bar. */
  swing?: number;
  /** How good the keeper is, from 0 to 1. None if left out. */
  keeper?: number;
  /** How big the keeper is, next to the others: arms and jump go with it. */
  tall?: number;
  aims: [Aim, Aim, Aim];
};

export type Dive = { from: Vector3; dir: Vector3; far: number; t: number; T: number; side: number; hands: Vector3; /** From the feet on a post: from where on the ground, how long the hop up to it and the wait there. */ post?: { x: number; hop: number; plant: number; lift: number }; /** Over on the hands: from where to where the hips go, how long until the ball, and how far round the body is as it meets it. */ wheel?: Wheel };
export type Wheel = { from: number; to: number; takes: number; round: number; size: number; z: number };

/** Where the hips are and how far round the body is, `t` seconds before (less than 0) or after the foot meets the ball. */
export function wheelAt(w: Wheel, t: number) {
  const u = clamp(t / w.takes + 1),
    after = clamp(t / WHEEL.after),
    stands = 0.77 * w.size,
    meets = WHEEL.hips * w.size;
  if (after > 0) {
    const e = 1 - (1 - after) ** 2;
    return { x: w.to, y: lerp(meets, stands, e * e), round: lerp(w.round, Math.PI * 2, e), u: 1, after };
  }
  // Down first, and then up over the hands: as high as the arms are long, a little bent.
  const down = smooth(0, 0.24, u),
    over = smooth(0.2, 0.62, u),
    out = smooth(0.74, 1, u);
  return {
    x: lerp(w.from, w.to, smooth(0.1, 0.94, u)),
    y: lerp(lerp(lerp(stands, 0.52 * w.size, down), 0.84 * w.size, over), meets, out),
    round: w.round * lerp(clamp((u - 0.12) / 0.88), smooth(0.08, 1.12, u), 0.5),
    u,
    after,
  };
}
export type Body = {
  kind: 'me' | 'mate' | 'foe' | 'keeper';
  n: number;
  at: Vector3;
  yaw: number;
  home: Vector3;
  to: Vector3 | null;
  pace: number;
  /** What it is doing, and for how long. */
  state: 'stand' | 'ready' | 'run' | 'strike' | 'follow' | 'block' | 'dive' | 'hold' | 'joy' | 'sorry';
  t: number;
  jump: { t: number; at: number; h: number } | null;
  dive: Dive | null;
  size: number;
  /** How fast a defender walks, next to the others. */
  quick: number;
  /** For how much longer it runs after the ball, in seconds. Null for those who never do. */
  hunt: number | null;
  seed: number;
  /** Where it was one step ago: slow motion is drawn between the two. */
  was: Vector3;
};
export type Said =
  | { kind: 'strike' }
  | { kind: 'received'; n: number }
  | { kind: 'bounce'; v: number; x: number; z: number }
  | { kind: 'post' }
  | { kind: 'block'; n: number }
  | { kind: 'save'; hold: boolean }
  | { kind: 'dive' }
  | { kind: 'land' }
  /** Both feet on the post. */
  | { kind: 'spring' }
  /** Both hands on the ground. */
  | { kind: 'hands' }
  | { kind: 'goat' }
  | { kind: 'tyre' }
  | { kind: 'goal'; caps: boolean[] }
  | { kind: 'miss'; why: 'saved' | 'blocked' | 'wide' | 'over' | 'post' | 'lost' | 'short' | 'goat' | 'stolen' | 'spring' | 'wheel' };

/** A line to draw at a step, or how to make it from where the ball is by then. */
export type Cue = { at: number; path: Path | ((from: Vector3) => Path) };

const V = new Vector3(),
  W = new Vector3(),
  G = 9.8;

export class Match {
  phase: 'aim' | 'strike' | 'fly' | 'after' = 'aim';
  /** Seconds in the phase. */
  t = 0;
  time = 0;
  /** Steps since the play began: with the lines that were drawn, enough to see it again exactly. */
  ticks = 0;
  readonly drawn: { at: number; path: Path }[] = [];
  readonly ball = {
    p: new Vector3(),
    v: new Vector3(),
    r: R,
    mode: 'still' as 'still' | 'path' | 'free' | 'held',
    roll: new Vector3(),
    was: new Vector3(),
  };
  bodies: Body[] = [];
  me!: Body;
  keeper: Body | null = null;
  goats: Goat[] = [];
  tyre: { x: number; y: number; hits: number; push: number; through: boolean } | null = null;
  path: Path | null = null;
  s = 0;
  passes = 0;
  scored = false;
  hitPost = false;
  shot: Path | null = null;
  /** Lines to draw by itself, each at its step: a play seen again. */
  script: Cue[] | null = null;
  private line = 0;
  private left = 0;
  private rnd = random(1);
  private read = { at: 9, done: false };
  /** The jump off the post that is coming: to which side the ball pretends to go, and where and when it is met. */
  spring: { side: number; x: number; y: number; when: number } | null = null;

  /** The keeper still has the one save that nobody expects. Whoever plays alone meets it once in each play; a goal that is seen again never has it. */
  trick = false;
  /** That save is coming: where and when the foot meets the ball. */
  wheel: { x: number; y: number; when: number } | null = null;

  constructor(
    public level: Level,
    private tell: (e: Said) => void = () => {},
    readonly seed = 1,
  ) {
    this.reset();
  }

  reset(level = this.level) {
    this.level = level;
    this.phase = 'aim';
    this.t = this.time = this.left = this.ticks = this.line = 0;
    this.drawn.length = 0;
    this.passes = 0;
    this.scored = this.hitPost = false;
    this.path = this.shot = this.spring = this.wheel = null;
    this.rnd = random(level.id * 977 + this.seed);
    const b = (kind: Body['kind'], n: number, [x, z]: Spot, to?: Spot): Body => ({
      kind,
      n,
      at: new Vector3(x, 0, z),
      yaw: 0,
      home: new Vector3(x, 0, z),
      to: to ? new Vector3(to[0], 0, to[1]) : null,
      pace: 0,
      state: kind === 'foe' || kind === 'keeper' ? 'ready' : 'stand',
      t: 0,
      jump: null,
      dive: null,
      size: kind === 'keeper' ? (level.tall ?? 1) : kind === 'foe' ? (level.foes![n - 1].tall ?? 1) : 1,
      quick: kind === 'foe' ? (level.foes![n - 1].quick ?? 1) : 1,
      hunt: kind === 'foe' && level.foes![n - 1].hunts ? 0 : null,
      seed: n * 1.7 + level.id,
      was: new Vector3(x, 0, z),
    });
    this.ball.p.set(level.ball[0], R, level.ball[1]);
    this.ball.was.copy(this.ball.p);
    this.ball.v.set(0, 0, 0);
    this.ball.roll.set(0, 0, 0);
    this.ball.mode = 'still';
    const d = V.set(-level.ball[0], 0, -level.ball[1]).normalize();
    this.me = b('me', 0, [level.ball[0] - d.x * 0.95 + d.z * 0.34, level.ball[1] - d.z * 0.95 - d.x * 0.34]);
    this.keeper = level.keeper === undefined ? null : b('keeper', 9, [0, 0.5]);
    this.bodies = [
      this.me,
      ...(level.mates ?? []).map((m, i) => b('mate', i + 1, m.at, m.run)),
      ...(level.foes ?? []).map((f, i) => b('foe', i + 1, f.at, f.walk)),
      ...(this.keeper ? [this.keeper] : []),
    ];
    this.goats = (level.goats ?? []).map((g, i) => ({
      at: new Vector3(g.at[0], 0, g.at[1]),
      was: new Vector3(g.at[0], 0, g.at[1]),
      home: new Vector3(g.at[0], 0, g.at[1]),
      to: new Vector3(g.walk[0], 0, g.walk[1]),
      yaw: Math.atan2(g.walk[0] - g.at[0], g.walk[1] - g.at[1]),
      speed: 0,
      hop: 0,
      seed: i * 1.9,
    }));
    this.tyre = level.tyre ? { x: level.tyre[0], y: level.tyre[1], hits: 0, push: 0, through: false } : null;
    for (const g of this.goats) {
      this.graze(g, 0);
      g.was.copy(g.at);
    }
    for (const o of this.bodies) this.face(o, o === this.me ? new Vector3(0, 0, 0) : this.ball.p, 1);
  }

  private face(o: Body, to: Vector3, k: number) {
    const w = Math.atan2(to.x - o.at.x, to.z - o.at.z);
    let d = w - o.yaw;
    d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
    o.yaw += d * k;
  }
  private set(o: Body, state: Body['state']) {
    if (o.state !== state) {
      o.state = state;
      o.t = 0;
    }
  }

  get holder() {
    return this.me;
  }
  mates() {
    return this.bodies.filter((b) => b.kind === 'mate' && b !== this.me);
  }
  /** Where a mate will be `t` seconds after the ball is played. */
  soon(o: Body, t: number, out: Vector3) {
    const to = o.to ?? o.home,
      d = Math.hypot(to.x - o.at.x, to.z - o.at.z),
      go = Math.max(0, t - 0.1) * 5.4;
    return out.copy(o.at).lerp(to, d < 0.01 ? 1 : clamp(go / d));
  }

  /** The finger let go: this is the way the ball will take. */
  play(path: Path) {
    if (this.phase !== 'aim') return;
    this.path = path;
    this.phase = 'strike';
    this.t = 0;
    this.s = 0;
    this.set(this.me, 'strike');
    if (path.kind !== 'pass') this.shot = path;
    this.drawn.push({ at: this.ticks, path });
  }

  /** How far the picture is between the last two steps. */
  get between() {
    return this.left / STEP;
  }
  step(dt: number) {
    this.left += dt;
    while (this.left >= STEP) {
      this.left -= STEP;
      this.tick(STEP);
    }
  }

  private tick(dt: number) {
    const next = this.script?.[this.line];
    if (next && this.ticks >= next.at) {
      this.line++;
      this.play(typeof next.path === 'function' ? next.path(this.ball.p) : next.path);
    }
    this.time += dt;
    this.t += dt;
    this.ticks++;
    this.ball.was.copy(this.ball.p);
    for (const o of this.bodies) o.was.copy(o.at);
    for (const o of this.bodies) this.move(o, dt);
    this.hang();
    for (const g of this.goats) {
      g.was.copy(g.at);
      this.graze(g, dt);
    }
    if (this.phase === 'strike') {
      const p = this.path!,
        me = this.me,
        d = pace(p, 0, V).setY(0).normalize(),
        u = smooth(0, 0.27, this.t);
      // Three short steps, and the foot is beside the ball when it has to be.
      me.yaw = lerp(me.yaw, me.yaw + turnTo(me.yaw, Math.atan2(d.x, d.z)), 1 - Math.exp(-dt * 16));
      W.set(this.ball.p.x - d.x * 0.43 + d.z * 0.1, 0, this.ball.p.z - d.z * 0.43 - d.x * 0.1);
      me.at.lerp(W, clamp(u * 0.3 + 0.02));
      if (this.t >= 0.36) {
        this.phase = 'fly';
        this.t = 0;
        this.ball.mode = 'path';
        this.launch();
        this.tell({ kind: 'strike' });
      }
    } else if (this.phase === 'fly' || this.phase === 'after') this.fly(dt);
  }

  /** From side to side along the bar, and still once it was hit or the ball went by. */
  private hang() {
    if (this.tyre && this.level.swing && !this.tyre.hits && this.phase !== 'after') this.tyre.x = this.level.tyre![0] + this.level.swing * Math.sin(this.time * 1.15);
  }

  /** Goes from one side to the other, and stops at each to think about it. */
  private graze(g: Goat, dt: number) {
    if (g.hop > 0) {
      g.hop = Math.max(0, g.hop - dt);
    }
    const L = V.subVectors(g.to, g.home).length(),
      T = L / 1.55,
      stay = 0.9,
      all = 2 * (T + stay),
      u = (this.time + 0.35 * T + g.seed) % all,
      back = u > T + stay,
      k = clamp((back ? u - T - stay : u) / T),
      e = k * k * (3 - 2 * k);
    g.at.lerpVectors(back ? g.to : g.home, back ? g.home : g.to, e);
    g.speed = k < 1 ? (6 * k * (1 - k) * L) / T : 0;
    g.yaw = Math.atan2(g.to.x - g.home.x, g.to.z - g.home.z) + (back ? Math.PI : 0);
  }

  // ---------------------------------------------------------------- the ball
  private launch() {
    const p = this.path!;
    for (const o of this.bodies) {
      if (o.kind === 'mate' && o !== this.me && o.to) {
        this.set(o, 'run');
      }
      if (o.kind !== 'foe') continue;
      if (o.hunt !== null) o.hunt = HUNT.run;
      // Each defender sees where the ball will pass, and does what there is time for.
      let best = 9,
        bs = 0;
      for (let i = 2; i <= 40; i++) {
        at(p, i / 40, W);
        const q = Math.hypot(W.x - o.at.x, W.z - o.at.z);
        if (q < best) {
          best = q;
          bs = i / 40;
        }
      }
      at(p, bs, W);
      const when = bs * p.T,
        reach = Math.max(0, when - 0.24) * 2.1;
      if (best < 1.7 && when > 0.1) {
        const go = Math.min(best, reach, 0.62);
        o.to = o.at.clone().add(V.set(W.x - o.at.x, 0, W.z - o.at.z).setLength(best > 0.05 ? go : 0));
        o.home.copy(o.at);
        if (W.y > 1.05 * o.size && W.y < 2.35 * o.size) o.jump = { t: 0, at: when, h: 0.42 * o.size };
        if (W.y < 2.4 * o.size) {
          o.state = 'block';
          o.t = 0;
        }
      }
    }
    this.wheel = null;
    this.spring = this.keeper ? turns(p) : null;
    this.read = { at: this.keeper ? lerp(0.3, 0.13, this.level.keeper!) : 9, done: false };
    const foot = this.trick && this.keeper ? corner(p, this.keeper.at.x) : null;
    // Only for one that would have gone in.
    if (foot && this.scores()) [this.wheel, this.spring] = [foot, null];
  }

  /** How the shot that has just left ends, seen ahead: this very match goes on by itself, in another copy. */
  private scores(): boolean {
    const m = new Match(this.level, () => {}, this.seed),
      copy = <T extends object>(from: T): T => Object.fromEntries(Object.entries(from).map(([k, v]) => [k, v instanceof Vector3 ? v.clone() : v && typeof v === 'object' ? copy(v) : v])) as T;
    m.bodies = this.bodies.map(copy);
    m.me = m.bodies[this.bodies.indexOf(this.me)];
    m.keeper = m.bodies[this.bodies.indexOf(this.keeper!)];
    m.goats = this.goats.map(copy);
    m.tyre = this.tyre && copy(this.tyre);
    Object.assign(m.ball, copy(this.ball));
    m.read = { ...this.read };
    [m.phase, m.t, m.time, m.path, m.shot, m.s, m.passes, m.spring] = ['fly', this.t, this.time, this.path, this.shot, this.s, this.passes, this.spring];
    for (let i = 0; i < 480 && m.phase === 'fly'; i++) m.tick(STEP);
    return m.scored;
  }

  private fly(dt: number) {
    const b = this.ball,
      from = V.copy(b.p);
    if (b.mode === 'path') {
      const p = this.path!;
      this.s += dt / p.T;
      if (this.s >= 1) {
        if (p.kind === 'pass') {
          const m = this.bodies.find((o) => o.kind !== 'foe' && o.kind !== 'keeper' && o.n === p.to && o !== this.me);
          if (m && Math.hypot(m.at.x - p.b.x, m.at.z - p.b.z) < 1.3) {
            this.receive(m);
            return;
          }
        }
        at(p, 1, b.p);
        pace(p, 1, b.v);
        b.mode = 'free';
      } else {
        at(p, this.s, b.p);
        b.v.subVectors(b.p, from).divideScalar(dt);
      }
    } else if (b.mode === 'free') {
      b.v.y -= G * dt;
      b.v.multiplyScalar(1 - 0.1 * dt);
      b.p.addScaledVector(b.v, dt);
      if (b.p.y < R) {
        b.p.y = R;
        if (b.v.y < -0.7) {
          this.tell({ kind: 'bounce', v: -b.v.y, x: b.p.x, z: b.p.z });
          b.v.y *= -0.52;
          b.v.x *= 0.82;
          b.v.z *= 0.82;
        } else {
          b.v.y = 0;
          const f = Math.exp(-dt * 0.9);
          b.v.x *= f;
          b.v.z *= f;
        }
      }
      this.netting(dt);
    } else if (b.mode === 'held' && this.keeper) {
      const h = this.keeper.dive?.hands;
      if (h) b.p.lerp(h, 0.5);
      return;
    }
    b.roll.set(b.v.z, 0, -b.v.x).multiplyScalar(1 / R);
    if (b.mode !== 'held') this.meet(from);
    if (this.phase === 'fly') this.judge(from);
  }

  /** Posts, bar, wall and bodies. */
  private meet(from: Vector3) {
    const b = this.ball,
      g = GOAL;
    for (const x of [-g.w / 2, g.w / 2]) {
      const dx = b.p.x - x,
        dz = b.p.z,
        l = Math.hypot(dx, dz),
        m = R + g.r;
      if (l < m && b.p.y < g.h + 0.05) this.bump(dx / l, 0, dz / l, m - l, 0.62, 'post');
    }
    {
      const dy = b.p.y - g.h,
        dz = b.p.z,
        l = Math.hypot(dy, dz),
        m = R + g.r;
      if (l < m && Math.abs(b.p.x) < g.w / 2 + 0.1) this.bump(0, dy / l, dz / l, m - l, 0.62, 'post');
    }
    if (b.p.z < WALL.z + R && b.p.y < WALL.h) this.bump(0, 0, 1, WALL.z + R - b.p.z, 0.45, 'wall');
    if (this.tyre) {
      const t = this.tyre,
        dx = b.p.x - t.x,
        dy = b.p.y - t.y,
        q = Math.hypot(dx, dy) || 1e-6,
        ex = dx - (dx / q) * TYRE.r,
        ey = dy - (dy / q) * TYRE.r,
        l = Math.hypot(ex, ey, b.p.z) || 1e-6,
        m = R * 0.8 + TYRE.t;
      if (l < m) {
        const v = b.v.z;
        this.bump(ex / l, ey / l, b.p.z / l, m - l, 0.45, 'tyre');
        if (v < -1) {
          t.hits++;
          t.push = clamp(v * 0.13, -3.2, 0);
          this.tell({ kind: 'tyre' });
        }
      }
    }
    for (const g of this.goats) {
      const sx = Math.sin(g.yaw),
        sz = Math.cos(g.yaw),
        k = clamp((b.p.x - g.at.x) * sx + (b.p.z - g.at.z) * sz, -0.3, 0.42),
        x = b.p.x - g.at.x - sx * k,
        y = b.p.y - (k > 0.3 ? 0.78 : 0.6),
        z = b.p.z - g.at.z - sz * k,
        l = Math.hypot(x, y, z),
        m = R + 0.17;
      if (l < m) {
        this.bump(x / l, y / l, z / l, m - l, 0.4, 'block');
        if (!g.hop) {
          g.hop = 0.62;
          this.tell({ kind: 'goat' });
        }
        this.lose('goat');
      }
    }
    for (const o of this.bodies) {
      if (o.kind !== 'foe' && o.kind !== 'keeper') continue;
      if (o.kind === 'keeper') {
        if (this.phase === 'fly' && !this.scored) this.save(o);
        continue;
      }
      const dx = b.p.x - o.at.x,
        dz = b.p.z - o.at.z,
        l = Math.hypot(dx, dz),
        m = 0.21 * o.size + R,
        y = b.p.y - o.at.y;
      if (l < m && y > 0 && y < 1.62 * o.size) {
        this.bump(dx / (l || 1), 0.12, dz / (l || 1), m - l, 0.34, 'block');
        if (this.phase === 'fly') {
          this.tell({ kind: 'block', n: o.n });
          this.lose('blocked');
        }
      }
    }
    void from;
  }
  private bump(x: number, y: number, z: number, deep: number, back: number, what: string) {
    const b = this.ball,
      n = b.v.x * x + b.v.y * y + b.v.z * z;
    b.mode = 'free';
    b.p.x += x * deep;
    b.p.y += y * deep;
    b.p.z += z * deep;
    if (n >= 0) return;
    b.v.x -= (1 + back) * n * x;
    b.v.y -= (1 + back) * n * y;
    b.v.z -= (1 + back) * n * z;
    if (what === 'block') b.v.multiplyScalar(0.72);
    if (what === 'post') {
      this.hitPost = true;
      this.tell({ kind: 'post' });
    }
  }
  /** Inside, the net gives way and pushes back. */
  private netting(dt: number) {
    const b = this.ball,
      g = GOAL;
    if (!this.scored || b.p.z > 0) return;
    const soft = (nx: number, ny: number, nz: number, deep: number) => {
      if (deep <= 0) return;
      const vn = b.v.x * nx + b.v.y * ny + b.v.z * nz,
        a = 620 * deep - 30 * vn;
      b.v.x += nx * a * dt;
      b.v.y += ny * a * dt;
      b.v.z += nz * a * dt;
      const f = Math.exp(-dt * 7);
      b.v.multiplyScalar(f);
    };
    const L = Math.hypot(g.h, g.d),
      ny = -g.d / L,
      nz = g.h / L;
    soft(0, ny, nz, -(b.p.z * nz + (b.p.y - g.h) * ny) + 0.04);
    soft(-1, 0, 0, b.p.x + R - g.w / 2);
    soft(1, 0, 0, -b.p.x + R - g.w / 2);
  }

  private judge(from: Vector3) {
    const b = this.ball,
      g = GOAL,
      fast = Math.hypot(b.v.x, b.v.z);
    if (from.z > 0 && b.p.z <= 0) {
      const k = from.z / (from.z - b.p.z),
        x = lerp(from.x, b.p.x, k),
        y = lerp(from.y, b.p.y, k);
      if (this.tyre && Math.hypot(x - this.tyre.x, y - this.tyre.y) < TYRE.r) this.tyre.through = true;
      if (Math.abs(x) < g.w / 2 && y < g.h) {
        this.goal(x, y);
        return;
      }
      this.lose(this.hitPost ? 'post' : y >= g.h && Math.abs(x) < g.w / 2 + 0.6 ? 'over' : 'wide');
      return;
    }
    if (b.mode === 'free' && this.t > 0.3) {
      if (Math.abs(b.p.x) > 13 || b.p.z > 36) this.lose(this.hitPost ? 'post' : 'lost');
      else if (fast < 0.7 && b.p.y < 0.3) this.lose(this.hitPost ? 'post' : 'short');
      else if (this.t > 5) this.lose('lost');
    }
  }
  private goal(x: number, y: number) {
    this.scored = true;
    this.phase = 'after';
    this.t = 0;
    // A pass that nobody gets can roll in too.
    const p = (this.shot ?? this.path)!,
      met: Record<Aim, boolean> = {
        goal: true,
        bend: Math.abs(p.bend) > 1.05,
        corner: Math.abs(x) > GOAL.w / 2 - 0.85 && y > GOAL.h - 0.85,
        first: true,
        post: this.hitPost,
        tyre: !!this.tyre?.through,
      };
    if (this.ball.mode === 'path') {
      pace(this.path!, Math.min(1, this.s), this.ball.v);
      this.ball.mode = 'free';
    }
    for (const o of this.bodies) this.set(o, o.kind === 'me' || o.kind === 'mate' ? 'joy' : o.dive ? o.state : 'sorry');
    this.tell({ kind: 'goal', caps: this.level.aims.map((a) => met[a]) });
  }
  /** Whoever is there is happy, with no ball in it: how a duel closes. */
  cheer() {
    this.scored = true;
    this.phase = 'after';
    this.t = 0;
    for (const o of this.bodies) this.set(o, o.kind === 'me' || o.kind === 'mate' ? 'joy' : 'sorry');
  }
  private lose(why: Extract<Said, { kind: 'miss' }>['why']) {
    // The ball is taken from whoever is still aiming.
    if (this.phase !== 'fly' && !(why === 'stolen' && this.phase === 'aim')) return;
    this.phase = 'after';
    this.t = 0;
    if (this.ball.mode === 'path') {
      pace(this.path!, Math.min(1, this.s), this.ball.v);
      this.ball.mode = 'free';
    }
    this.set(this.me, 'sorry');
    for (const o of this.mates()) this.set(o, 'sorry');
    this.tell({ kind: 'miss', why });
  }
  private receive(m: Body) {
    const b = this.ball,
      old = this.me;
    this.passes++;
    b.mode = 'still';
    b.v.set(0, 0, 0);
    this.path = null;
    this.phase = 'aim';
    this.t = 0;
    old.kind = 'mate';
    old.to = null;
    old.home.copy(old.at);
    this.set(old, 'stand');
    const n = old.n;
    void n;
    m.kind = 'me';
    this.me = m;
    this.set(m, 'stand');
    m.to = null;
    b.p.set(m.at.x, R, m.at.z);
    const d = V.set(-b.p.x, 0, -b.p.z).normalize();
    b.p.addScaledVector(d, 0.72);
    b.p.x -= d.z * 0.12;
    b.p.z += d.x * 0.12;
    for (const o of this.bodies)
      if (o.kind === 'foe') {
        o.jump = null;
        if (o.state === 'block') this.set(o, 'ready');
        o.to = null;
        o.home.copy(o.at);
      }
    this.tell({ kind: 'received', n: m.n });
  }

  // ---------------------------------------------------------------- the bodies
  private move(o: Body, dt: number) {
    o.t += dt;
    const b = this.ball;
    if (o.jump) {
      o.jump.t += dt;
      const u = (o.jump.t - (o.jump.at - 0.27)) / 0.54;
      o.at.y = u > 0 && u < 1 ? o.jump.h * 4 * u * (1 - u) : 0;
      if (u >= 1) {
        o.jump = null;
        o.at.y = 0;
      }
    }
    if (o.kind === 'keeper') {
      this.keep(o, dt);
      return;
    }
    if (o.state === 'run' && o.to) {
      const d = V.set(o.to.x - o.at.x, 0, o.to.z - o.at.z),
        l = d.length();
      if (l > 0.08) {
        o.pace = lerp(o.pace, 5.4, 1 - Math.exp(-dt * 7));
        const s = Math.min(l, 5.4 * dt);
        o.at.addScaledVector(d.normalize(), s);
        this.face(o, W.copy(o.at).add(d), 1 - Math.exp(-dt * 12));
      } else {
        o.pace *= Math.exp(-dt * 9);
        this.set(o, 'stand');
      }
      return;
    }
    if (o.kind === 'foe' && o.hunt && o.state !== 'block' && this.phase !== 'after') {
      this.chase(o, dt);
      return;
    }
    if (o.kind === 'foe') {
      this.face(o, b.p, 1 - Math.exp(-dt * 8));
      if (o.state === 'block' && o.to) {
        const d = V.set(o.to.x - o.at.x, 0, o.to.z - o.at.z),
          l = d.length();
        if (o.t > 0.24 && l > 0.02) o.at.addScaledVector(d.normalize(), Math.min(l, 2.1 * dt));
      } else if (o.to && o.state === 'ready' && this.phase !== 'after') {
        const u = 0.5 - 0.5 * Math.cos(this.time * 1.25 * o.quick + o.seed);
        o.at.lerpVectors(o.home, o.to, u);
      }
    } else if (o.state === 'stand' && this.phase !== 'strike') this.face(o, o === this.me ? W.set(0, 0, 0) : b.p, 1 - Math.exp(-dt * 6));
  }

  /** To where the ball was played, each a little to a side of the others. It stops when it is out of breath, or has the ball. */
  private chase(o: Body, dt: number) {
    o.hunt = Math.max(0, o.hunt! - dt);
    // Whoever was walking up and down is after the ball now.
    o.to = null;
    const b = this.ball,
      to = this.path?.kind === 'pass' && this.phase === 'fly' ? this.path.b : b.p,
      side = ((o.n % 3) - 1) * 0.55,
      d = V.set(to.x + side - o.at.x, 0, to.z - 0.5 - o.at.z),
      l = d.length();
    if (this.phase === 'aim' && Math.hypot(b.p.x - o.at.x, b.p.z - o.at.z) < HUNT.takes) {
      o.hunt = 0;
      this.set(o, 'ready');
      b.mode = 'free';
      b.v.set((o.at.x - b.p.x) * 2.4, 1.1, 5.2);
      this.lose('stolen');
      return;
    }
    o.pace = lerp(o.pace, HUNT.pace, 1 - Math.exp(-dt * 7));
    if (l > 0.05) o.at.addScaledVector(d.normalize(), Math.min(l, o.pace * dt));
    this.face(o, to, 1 - Math.exp(-dt * 12));
    if (!o.hunt || l <= 0.05) {
      o.pace = 0;
      this.set(o, 'ready');
    } else this.set(o, 'run');
    o.home.copy(o.at);
  }

  /** The keeper reads the ball as it comes: straight on from where it goes now. A bend fools the eye. */
  private keep(k: Body, dt: number) {
    const b = this.ball,
      skill = this.level.keeper!;
    if (k.dive) {
      this.dive(k, dt);
      return;
    }
    if (this.wheel && this.phase === 'fly' && b.mode === 'path') {
      this.over(k);
      return;
    }
    if (this.spring && this.phase === 'fly' && b.mode === 'path') {
      this.vault(k, dt);
      return;
    }
    if (this.phase === 'aim' || this.phase === 'strike') {
      const x = clamp(b.p.x * 0.13, -0.8, 0.8);
      k.at.x = lerp(k.at.x, x, 1 - Math.exp(-dt * 3));
      this.face(k, b.p, 1 - Math.exp(-dt * 6));
      return;
    }
    if (this.phase !== 'fly' || b.v.z > -1 || !this.path || this.path.kind === 'pass') {
      this.face(k, b.p, 1 - Math.exp(-dt * 6));
      return;
    }
    if (this.t < this.read.at) return;
    const eta = (b.p.z - k.at.z) / -b.v.z;
    if (eta < 0) return;
    const x = b.p.x + b.v.x * eta,
      y = clamp(b.mode === 'path' ? at(this.path, clamp(this.s + eta / this.path.T), W).y : b.p.y + b.v.y * eta - 4.9 * eta * eta, 0.2, 2.25);
    if (Math.abs(x) > GOAL.w / 2 + 0.75) {
      return;
    }
    // A step to the side first, if there is time.
    const need = Math.abs(x - k.at.x),
      quick = lerp(2.2, 5, skill);
    const reach = Math.hypot(need, y - 0.75 * k.size),
      takes = Math.max(0, reach - 0.95 * k.size) / quick + 0.2;
    if (eta > takes + 0.1 && need > 0.2) {
      k.at.x += Math.sign(x - k.at.x) * Math.min(need, 2.5 * dt);
      this.set(k, 'ready');
      return;
    }
    if (eta > takes + 0.03) return;
    const from = new Vector3(k.at.x, 0.72 * k.size, k.at.z),
      to = new Vector3(clamp(x, -GOAL.w / 2 - 0.15, GOAL.w / 2 + 0.15), y, k.at.z - 0.05),
      dir = to.clone().sub(from),
      far = dir.length();
    dir.normalize();
    k.dive = {
      from,
      dir,
      far: Math.min(Math.max(0, far - ARMS * k.size), Math.max(0, eta - 0.08) * quick + 0.15),
      t: 0,
      T: Math.max(0.2, eta),
      side: Math.sign(dir.x) || 1,
      hands: from.clone(),
    };
    this.set(k, 'dive');
    this.tell({ kind: 'dive' });
  }
  /** Whether the keeper is on the way to the post, on it, or off it and across: for whoever watches. */
  get springs() {
    return !!this.spring && (this.phase === 'after' || (this.phase === 'fly' && this.t > this.spring.when - 0.78));
  }

  /** Whether the keeper is about to go over on the hands, or on the way: for whoever watches. */
  get wheels() {
    return !!this.wheel && (!!this.keeper?.dive?.wheel || (this.phase === 'fly' && this.t > this.wheel.when - WHEEL.takes - 0.12));
  }
  private over(k: Body) {
    const w = this.wheel!,
      takes = Math.min(WHEEL.takes, Math.max(WHEEL.least, w.when - 0.06));
    if (this.t < w.when - takes) return;
    const side = Math.sign(w.x - k.at.x) || 1,
      leg = WHEEL.leg * k.size,
      // As far round as it takes for the foot to be as high as the ball.
      c = clamp((WHEEL.hips * k.size - w.y) / leg, -0.7, 0.7),
      from = k.at.clone();
    k.yaw = 0;
    k.dive = {
      from,
      dir: new Vector3(side, 0, 0),
      far: 0,
      t: this.t - w.when,
      T: WHEEL.after,
      side,
      hands: from.clone(),
      wheel: { from: k.at.x, to: w.x - side * leg * Math.sqrt(1 - c * c), takes, round: Math.PI * 2 - Math.acos(c), size: k.size, z: k.at.z },
    };
    this.set(k, 'dive');
    this.tell({ kind: 'dive' });
  }
  private roll(k: Body, dt: number) {
    const d = k.dive!,
      w = d.wheel!,
      was = d.t,
      b = this.ball;
    d.t += dt;
    const { x, y, u } = wheelAt(w, d.t);
    k.at.set(x, y - 0.77 * k.size, lerp(w.z, WHEEL.z - 0.06, u));
    d.hands.set(x, 0.1, k.at.z);
    const plants = -w.takes * 0.6;
    if (was < plants && d.t >= plants) this.tell({ kind: 'hands' });
    if (was < WHEEL.after && d.t >= WHEEL.after) this.tell({ kind: 'land' });
    if (was < 0 && d.t >= 0 && b.mode === 'path' && this.phase === 'fly') {
      b.mode = 'free';
      b.v.set(-d.side * (0.6 + this.rnd()), 3.7 + 0.5 * this.rnd(), 7 + this.rnd());
      this.tell({ kind: 'save', hold: false });
      this.lose('wheel');
    }
  }

  /** Along with the ball to the post, and up on it. */
  private vault(k: Body, dt: number) {
    const s = this.spring!,
      all = SPRING.hop + SPRING.plant + SPRING.fly,
      // With less time than it takes, all of it is quicker.
      f = Math.min(1, (s.when - SPRING.run) / (all + 0.24)),
      up = s.when - all * f,
      x = s.side * (GOAL.w / 2 - 0.75);
    if (this.t < up) {
      if (this.t < SPRING.run) return;
      const left = Math.max(dt, up - this.t);
      k.at.x += ((x - k.at.x) * dt) / left;
      k.at.z += ((SPRING.z - k.at.z) * dt) / left;
      this.face(k, this.ball.p, 1 - Math.exp(-dt * 6));
      this.set(k, 'ready');
      return;
    }
    const from = new Vector3(s.side * (GOAL.w / 2 - 0.5 * k.size), 0.72 * k.size + SPRING.lift, SPRING.z),
      to = new Vector3(clamp(s.x, -GOAL.w / 2 + 0.1, GOAL.w / 2 - 0.1), Math.max(s.y, SPRING.low), SPRING.z),
      dir = to.sub(from),
      far = dir.length();
    dir.normalize();
    k.dive = {
      from,
      dir,
      far: Math.max(0, far - ARMS * k.size),
      t: -(SPRING.hop + SPRING.plant) * f,
      T: SPRING.fly * f,
      side: -s.side,
      hands: from.clone(),
      post: { x: k.at.x, hop: SPRING.hop * f, plant: SPRING.plant * f, lift: SPRING.lift },
    };
    this.set(k, 'dive');
    this.tell({ kind: 'dive' });
  }

  private dive(k: Body, dt: number) {
    if (k.dive!.wheel) {
      this.roll(k, dt);
      return;
    }
    const d = k.dive!,
      was = d.t,
      lift = d.post?.lift ?? 0;
    d.t += dt;
    if (d.post && d.t < 0) {
      const u = clamp((d.t + d.post.plant + d.post.hop) / d.post.hop);
      k.at.set(lerp(d.post.x, d.from.x, u), lift * (u + 0.35 * 4 * u * (1 - u)), d.from.z);
      d.hands.copy(d.from).addScaledVector(d.dir, ARMS * k.size * 0.45);
      if (was < -d.post.plant && d.t >= -d.post.plant) this.tell({ kind: 'spring' });
      return;
    }
    const u = clamp(d.t / d.T),
      e = smooth(0, 0.85, u),
      out = ARMS * k.size * (0.45 + 0.55 * e),
      go = d.far * (1 - (1 - u) ** 1.7);
    d.hands.copy(d.from).addScaledVector(d.dir, out + go);
    k.at.set(d.from.x + d.dir.x * go, Math.max(0, lift + d.dir.y * go), d.from.z);
    if (d.t > d.T) {
      const f = d.t - d.T,
        y = Math.max(lift + d.dir.y * d.far, 0) + 0.02;
      k.at.y = y - 4.9 * f * f;
      const floor = -0.52 * k.size * Math.abs(d.dir.x) ** 2;
      if (k.at.y < floor) {
        k.at.y = floor;
        if (was - d.T < Math.sqrt((y - floor) / 4.9)) this.tell({ kind: 'land' });
      }
      k.at.x = d.from.x + d.dir.x * d.far + d.dir.x * 0.5 * (1 - Math.exp(-f * 3.5));
      d.hands.y = Math.max(0.16, d.hands.y - 4.9 * f * f);
      d.hands.x = k.at.x + d.dir.x * ARMS * k.size;
    }
  }
  private save(k: Body) {
    const b = this.ball,
      d = k.dive;
    // Here it is the foot or nothing.
    if (d?.wheel || Math.abs(b.p.z - k.at.z) > 0.42) return;
    const hit = d
      ? segment(b.p, W.copy(d.hands), V.copy(d.hands).addScaledVector(d.dir, -0.95 * k.size))
      : segment(b.p, W.set(k.at.x, 0.1, k.at.z), V.set(k.at.x, 1.45 * k.size, k.at.z));
    const near = d ? b.p.distanceTo(d.hands) : 9;
    if (hit > R + 0.17 && near > R + 0.19) return;
    const speed = b.v.length(),
      hold = near < R + 0.1 && speed < 20 && this.rnd() < 0.55 + 0.4 * this.level.keeper!;
    if (hold && d) {
      b.mode = 'held';
      b.v.set(0, 0, 0);
      this.set(k, 'hold');
    } else {
      const side = Math.sign(b.p.x - k.at.x) || 1;
      b.mode = 'free';
      b.v.set(side * (2.4 + this.rnd() * 2.6), Math.max(1.2, b.p.y * 1.4 + 1.2 * this.rnd()), Math.abs(b.v.z) * (0.16 + 0.1 * this.rnd()));
    }
    this.tell({ kind: 'save', hold });
    this.lose(d?.post ? 'spring' : 'saved');
  }
}
/** Where and when the keeper meets a shot that goes in at the other side. Null for any other. */
function turns(p: Path) {
  if (p.kind !== 'shot' || Math.abs(p.bend) < SPRING.bend || Math.abs(p.b.x) > GOAL.w / 2 || p.b.y > GOAL.h) return null;
  // The side that it pretends to go to.
  const side = Math.sign(at(p, 0.55, V).x - lerp(p.a.x, p.b.x, 0.55)) || 1;
  let s = 1;
  while (s > 0.5 && at(p, s, W).z < SPRING.z) s -= 0.004;
  const { x, y } = at(p, s, W);
  return Math.abs(side * GOAL.w * 0.5 - x) < SPRING.across ? null : { side, x, y, when: s * p.T };
}
/** Where and when the foot takes a shot that goes in low at a corner. Null for any other. */
function corner(p: Path, x0: number) {
  if (p.kind === 'pass' || Math.abs(p.b.x) > GOAL.w / 2 - 0.05 || p.b.y > WHEEL.low) return null;
  let s = 1;
  while (s > 0.5 && at(p, s, W).z < WHEEL.z) s -= 0.004;
  const { x, y } = at(p, s, W);
  return Math.abs(x - x0) < WHEEL.away || Math.abs(x) < WHEEL.away || y > WHEEL.low + 0.1 || s * p.T < WHEEL.least ? null : { x, y: Math.max(y, R), when: s * p.T };
}
const turnTo = (a: number, b: number) => {
  const d = b - a;
  return d - Math.round(d / (Math.PI * 2)) * Math.PI * 2;
};
/** How far a point is from a line between two others. */
function segment(p: Vector3, a: Vector3, b: Vector3) {
  const ab = b.clone().sub(a),
    t = clamp(p.clone().sub(a).dot(ab) / (ab.lengthSq() || 1));
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}
