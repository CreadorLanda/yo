// Turns what happens in the match into bodies that move: who looks where, who
// calls for the ball, who dives, and how each one celebrates.
import { Vector3 } from 'three';
import type { Actor, Cast } from './cast';
import { STEP, wheelAt, type Body, type Match } from './match';
import * as rig from './rig';
import { J } from './rig';
import { clamp, damp, lerp, smooth } from './shape';
import type { World } from './world';

const V = new Vector3(),
  W = new Vector3(),
  TAU = Math.PI * 2;
const near = (a: number, b: number) => {
  const d = b - a;
  return d - Math.round(d / TAU) * TAU;
};
/** So many of each side can be drawn: whoever shoots and these mates, and these defenders. */
export const MATES = 3,
  FOES = 5;
export const FIRST_FOE = MATES + 1,
  KEEPER = FIRST_FOE + FOES,
  WATCH = KEEPER + 1;
const seat = (b: Body) => (b.kind === 'keeper' ? KEEPER : b.kind === 'foe' ? FIRST_FOE - 1 + b.n : b.n);

export type Joy = { t: number; style: number; hero: number; from: Vector3; spin: number; fell: boolean };

export class Acting {
  joy: Joy | null = null;
  private ph = new Float32Array(16);
  private spot = Array.from({ length: 16 }, () => new Vector3());
  /** What the feet do to the ground: the view turns it into dust. */
  onStep: (at: Vector3, much: number) => void = () => {};
  readonly ball = new Vector3();

  constructor(
    private cast: Cast,
    private seats: World['seats'],
  ) {}

  /** Where the one who scored is. */
  hero() {
    return this.joy ? this.cast.all[this.joy.hero].at : null;
  }

  /** Whoever lost stays behind the one who scored, out of the way of the camera. */
  clear(m: Match) {
    const h = this.hero();
    if (!h) return;
    m.bodies.forEach((b, i) => {
      if (b.kind !== 'foe') return;
      const s = i % 2 ? 1 : -1;
      if (b.at.z > h.z - 1.2) {
        b.at.z = h.z - 1.5 - 0.5 * i;
        b.at.x = Math.min(8, Math.max(-8, h.x + s * (1.3 + 0.55 * i)));
        b.was.copy(b.at);
        b.jump = null;
        b.at.y = 0;
      }
    });
  }

  /** Everyone in place at once, for the first picture of a play. */
  place(m: Match) {
    this.joy = null;
    for (const b of m.bodies) this.spot[seat(b)].copy(b.at);
    for (let i = 0; i < 40; i++) this.tick(1 / 60, m, m.time + 3);
    for (const a of this.cast.all) a.pose.set(a.want);
  }

  tick(dt: number, m: Match, t: number) {
    const k = m.between,
      all = this.cast.all,
      here = new Set<number>();
    this.ball.lerpVectors(m.ball.was, m.ball.p, k);
    if (m.scored && !this.joy)
      this.joy = { t: 0, style: (m.level.id + m.passes) % 3, hero: m.me.n, from: m.me.at.clone(), spin: m.ball.p.x > 0 ? 1 : -1, fell: false };
    if (!m.scored) this.joy = null;
    if (this.joy) this.joy.t += dt;
    for (const b of m.bodies) {
      const i = seat(b),
        a = all[i],
        p = a.want;
      here.add(i);
      a.mood = 'calm';
      a.quick = 16;
      a.size = b.size * a.wear.size;
      V.lerpVectors(b.was, b.at, k);
      if (this.joy && b.state === 'joy') {
        this.celebrate(a, i, dt, t);
        this.watch(a, 0.2);
        continue;
      }
      const gone = Math.hypot(V.x - this.spot[i].x, V.z - this.spot[i].z),
        pace = gone < 1 ? gone / Math.max(dt, 1e-4) : 0;
      this.spot[i].copy(V);
      a.at.copy(V);
      a.yaw += near(a.yaw, b.yaw) * (1 - Math.exp(-dt * 22));
      a.roll = damp(a.roll, 0, 9, dt);
      a.flip = 0;
      const was = this.ph[i];
      this.ph[i] += (Math.min(pace, 7) * dt) / lerp(1.05, 2.15, clamp(pace / 5.5));
      if (pace > 2 && Math.floor(this.ph[i] * 2) !== Math.floor(was * 2)) this.onStep(a.foot, pace / 6);
      this.pose(b, a, p, m, t, pace, i);
      if (b.state !== 'strike') this.watch(a, b.kind === 'keeper' ? 0.8 : 1);
    }
    for (let i = 0; i < WATCH; i++) if (!here.has(i)) all[i].at.y = -40;
    this.crowd(m, t);
  }

  private pose(b: Body, a: Actor, p: rig.Pose, m: Match, t: number, pace: number, i: number) {
    if (b.kind === 'keeper') {
      if (b.dive?.wheel) {
        const d = b.dive,
          now = d.t - (1 - m.between) * STEP,
          { u, after, round } = wheelAt(d.wheel!, now);
        a.yaw = 0;
        a.quick = 40;
        if (after < 1) {
          rig.wheel(p, u, after, d.side);
          a.roll = -d.side * round;
        } else {
          // On both feet again, and very pleased.
          a.roll = 0;
          a.quick = 14;
          a.at.y = now < 2.4 ? rig.jump(p, now, 0) : 0;
          if (now >= 2.4) rig.stand(p, t, b.seed);
        }
        a.mood = after > 0.5 ? 'happy' : 'shout';
        return;
      }
      if (b.dive) {
        const d = b.dive,
          e = smooth(0, 0.8, clamp((d.t + 0.01) / Math.min(d.T, 0.45))),
          up = Math.atan2(Math.abs(d.dir.x), Math.max(0.12, d.dir.y + 0.1));
        rig.dive(p, e, d.side, d.t);
        a.quick = 26;
        a.roll = -d.side * up * e * (b.at.y < 0 ? 1.04 : 1);
        if (d.post) {
          // Lying on the air with both feet on the post, folded, and then all of it lets go.
          const fold = smooth(-d.post.plant - d.post.hop, -d.post.plant, d.t) * (1 - smooth(-0.02, 0.13, d.t));
          a.roll = -d.side * 1.42 * smooth(-d.post.plant - d.post.hop, -d.post.plant * 0.8, d.t);
          p[J.llp] = lerp(p[J.llp], 1.5, fold);
          p[J.rlp] = lerp(p[J.rlp], 1.5, fold);
          p[J.llk] = lerp(p[J.llk], 1.75, fold);
          p[J.rlk] = lerp(p[J.rlk], 1.75, fold);
          p[J.llr] = p[J.rlr] = 0.1;
          if (d.t > 0.05 && d.t < d.T) p[J.llp] = p[J.rlp] = p[J.llk] = p[J.rlk] = 0.06;
        }
        a.mood = 'shout';
        if (b.state === 'hold') {
          p[J.lae] = p[J.rae] = 0.7;
          p[J.lat] = p[J.rat] = 0.5;
        }
        return;
      }
      rig.ready(p, t, b.seed, m.phase === 'fly' ? 1.25 : 1.02);
      if (pace > 0.15) rig.shuffle(p, this.ph[i] * 1.6, clamp(pace));
      return;
    }
    switch (b.state) {
      case 'strike':
      case 'follow': {
        const u = b.t - 0.36;
        if (u < rig.KICK.to) {
          rig.kick(p, u, m.path ? clamp((m.path.speed - 12) / 14) : 0.6);
          a.quick = 46;
        } else {
          rig.ready(p, t, b.seed, 0.45);
          a.quick = 9;
        }
        a.mood = u > -0.15 && u < 0.3 ? 'shout' : 'calm';
        return;
      }
      case 'run':
        rig.run(p, this.ph[i], clamp(pace / 5.4));
        a.quick = 24;
        return;
      case 'ready':
        rig.ready(p, t, b.seed, 0.82);
        if (pace > 0.15) {
          rig.shuffle(p, this.ph[i] * 1.5, clamp(pace));
          a.quick = 24;
        }
        return;
      case 'block': {
        const e = b.jump ? smooth(-0.2, 0.14, b.jump.t - (b.jump.at - 0.27)) : 0.25;
        rig.block(p, e);
        a.quick = 22;
        a.blink = Math.min(a.blink, b.t > 0.2 && b.t < 1.4 ? -0.02 : a.blink);
        a.mood = 'sad';
        if (pace > 0.3) rig.shuffle(p, this.ph[i] * 1.5, 1);
        return;
      }
      case 'sorry':
        rig.sorry(p, t, b.seed);
        a.quick = 8;
        a.mood = 'sad';
        return;
      default:
        if (pace > 0.5) {
          rig.run(p, this.ph[i], clamp(pace / 5.4));
          a.quick = 24;
          return;
        }
        if (b.kind === 'mate' && m.phase === 'aim') {
          rig.call(p, t, b.seed);
          a.mood = 'shout';
          return;
        }
        if (b.kind === 'me' && m.passes && m.t < 0.4 && m.phase === 'aim') {
          rig.trap(p, m.t - 0.12);
          a.quick = 24;
          return;
        }
        if (b.kind === 'me') {
          rig.ready(p, t * 0.62, b.seed, 0.34);
          p[J.lar] = p[J.rar] = 0.34;
          p[J.lae] = p[J.rae] = 0.62;
          p[J.lap] = 0.16;
          p[J.rap] = 0.24;
          p[J.llp] += 0.22;
          p[J.llk] += 0.12;
          p[J.rlp] -= 0.2;
          a.mood = 'happy';
          return;
        }
        rig.stand(p, t, b.seed);
    }
  }

  /** The head goes after the ball. */
  private watch(a: Actor, k: number) {
    const dx = this.ball.x - a.at.x,
      dz = this.ball.z - a.at.z,
      d = Math.hypot(dx, dz);
    if (d < 0.3) return;
    const y = clamp(near(a.yaw + a.want[J.sy] + a.want[J.ht], Math.atan2(dx, dz)), -1.05, 1.05) * k,
      x = clamp(Math.atan2(a.at.y + 1.35 - this.ball.y, d), -0.5, 0.62) * k;
    a.want[J.ny] = y;
    a.want[J.np] = lerp(a.want[J.np], x - a.want[J.sp] - a.want[J.hp], 0.75 * k);
  }

  private crowd(m: Match, t: number) {
    const all = this.cast.all,
      on = m.phase === 'fly' && m.path?.kind !== 'pass';
    this.seats.forEach((s, i) => {
      const a = all[WATCH + i];
      if (!a) return;
      a.size = a.wear.size;
      a.at.set(s.x, s.y - this.cast.tall(WATCH + i) * a.size + 0.09, s.z);
      a.yaw = s.yaw;
      a.quick = 12;
      if (m.scored) {
        rig.sitCheer(a.want, t, i);
        a.mood = 'shout';
      } else if (m.phase === 'after') {
        rig.sit(a.want, t, i);
        if (i % 2) {
          a.want[J.lap] = a.want[J.rap] = 2.4;
          a.want[J.lae] = a.want[J.rae] = 2.1;
        }
        a.mood = 'sad';
      } else {
        rig.sit(a.want, t, i);
        if (on) {
          a.want[J.sp] = 0.42;
          a.mood = 'shout';
        } else a.mood = i % 3 ? 'happy' : 'calm';
      }
      this.watch(a, 0.9);
    });
  }

  /** Runs to whoever is watching, and then does what only this one does. */
  private celebrate(a: Actor, i: number, dt: number, t: number) {
    const j = this.joy!,
      p = a.want,
      hero = i === j.hero;
    a.mood = 'shout';
    a.quick = 18;
    a.roll = damp(a.roll, 0, 9, dt);
    const h = this.cast.all[j.hero];
    if (!hero) {
      // The others come running and jump around.
      const side = i % 2 ? 1 : -1,
        tx = h.at.x + side * 1.12,
        tz = h.at.z - 0.28 - 0.22 * (i % 3),
        dx = tx - a.at.x,
        dz = tz - a.at.z,
        l = Math.hypot(dx, dz);
      if (l > 0.35) {
        const v = Math.min(6.2, 2 + l * 2.6);
        a.at.x += (dx / l) * Math.min(l, v * dt);
        a.at.z += (dz / l) * Math.min(l, v * dt);
        a.at.y = 0;
        a.yaw += near(a.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-dt * 10));
        this.ph[i] += (v * dt) / 2.1;
        rig.run(p, this.ph[i], clamp(v / 6));
        p[J.lap] = p[J.rap] = 2.3;
        p[J.lae] = p[J.rae] = 0.4;
        a.quick = 24;
      } else {
        a.at.y = rig.jump(p, t, i * 0.37);
        a.yaw += near(a.yaw, Math.atan2(h.at.x - a.at.x, h.at.z + 1.6 - a.at.z)) * (1 - Math.exp(-dt * 6));
      }
      return;
    }
    const RUN = 1.15,
      u = j.t - RUN;
    if (u < 0) {
      const way = Math.atan2(-j.from.x * 0.22 + j.spin * 1.1 * Math.cos(j.t * 2.1), 3.4),
        v = 5.4 * smooth(0, 0.35, j.t);
      a.yaw += near(a.yaw, way) * (1 - Math.exp(-dt * 7));
      a.at.x += Math.sin(a.yaw) * v * dt;
      a.at.z += Math.cos(a.yaw) * v * dt;
      a.at.y = 0;
      const was = this.ph[i];
      this.ph[i] += (v * dt) / 2.1;
      if (Math.floor(this.ph[i] * 2) !== Math.floor(was * 2)) this.onStep(a.foot, 1);
      const lean = Math.sin(j.t * 4.2) * 0.8;
      rig.wings(p, this.ph[i], lean);
      a.roll = -lean * 0.16;
      a.quick = 24;
      return;
    }
    a.yaw += near(a.yaw, 0) * (1 - Math.exp(-dt * 5));
    if (j.style === 0) {
      // on the knees, sliding in the dust
      const v = 5.2 * Math.max(0, 1 - u / 0.85);
      a.at.x += Math.sin(a.yaw) * v * dt;
      a.at.z += Math.cos(a.yaw) * v * dt;
      if (v > 0.6) this.onStep(V.copy(a.at).setY(0.05), 1.5 * (v / 5));
      if (u < 2.6) {
        rig.slide(p, t);
        a.at.y = 0;
        a.quick = 15;
      } else a.at.y = rig.jump(p, t, 0);
    } else if (j.style === 1) {
      // heels over head
      const T = 0.74,
        q = clamp(u / T);
      if (u < T) {
        const v = 3.1;
        a.at.z += Math.cos(a.yaw) * v * dt;
        a.at.x += Math.sin(a.yaw) * v * dt;
        a.at.y = 1.02 * 4 * q * (1 - q);
        a.flip = smooth(0.04, 0.96, q) * TAU;
        rig.tuck(p, q);
        a.quick = 26;
      } else {
        a.flip = 0;
        if (!j.fell) {
          j.fell = true;
          this.onStep(V.copy(a.at).setY(0.05), 2.4);
        }
        if (u < 1.3) {
          a.at.y = 0;
          rig.slide(p, t);
          p[J.hy] = -0.16;
          p[J.llp] = p[J.rlp] = 0.75;
          p[J.llk] = p[J.rlk] = 1.2;
          p[J.lla] = p[J.rla] = 0.35;
        } else {
          a.at.y = 0;
          rig.dance(p, t, 0);
        }
      }
    } else {
      a.at.y = 0;
      rig.dance(p, t, 0);
    }
    void W;
  }
}
