// The one who holds the camera, and decides how fast time goes.
import { PerspectiveCamera, Vector3 } from 'three';
import type { Acting } from './act';
import { EYE } from './cover';
import type { Match } from './match';
import { clamp, damp, lerp, smooth } from './shape';
import { stand, type Stand } from './stand';

export type Shot = 'open' | 'aim' | 'follow' | 'net' | 'joy' | 'sad' | 'side' | 'above' | 'cover';
const ease = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const D = new Vector3(),
  A = new Vector3(),
  B = new Vector3();

export class Film {
  shot: Shot = 'open';
  t = 0;
  /** How fast time goes, 1 being the truth. */
  time = 1;
  calm = false;
  readonly pos = new Vector3();
  readonly look = new Vector3();
  fov = 54;
  private toPos = new Vector3();
  private toLook = new Vector3();
  private toFov = 54;
  private from = { pos: new Vector3(), look: new Vector3(), fov: 54, T: 0 };
  private shake = 0;
  private clock = 0;
  private cut = true;
  private eye: Stand = { pos: new Vector3(), look: new Vector3(), fov: 54 };

  constructor(
    readonly cam: PerspectiveCamera,
    private act: Acting,
  ) {}

  /** Changes shot: at once, or going there in `T` seconds. */
  go(shot: Shot, T = 0) {
    this.from.pos.copy(this.pos);
    this.from.look.copy(this.look);
    this.from.fov = this.fov;
    this.from.T = this.calm ? 0 : T;
    this.cut = !this.from.T && shot !== 'follow';
    this.shot = shot;
    this.t = 0;
  }
  /** Goes on from where another camera was, in the middle of whatever it was doing. */
  as(other: Film) {
    for (const k of ['pos', 'look', 'toPos', 'toLook'] as const) this[k].copy(other[k]);
    this.from = other.from;
    for (const k of ['fov', 'toFov', 't', 'time', 'clock'] as const) this[k] = other[k];
    this.shot = other.shot;
    this.calm = other.calm;
    this.cut = false;
  }
  /** Whether the camera has arrived where the play begins. */
  get settled() {
    return this.shot !== 'open' || this.t > 3.8;
  }
  bump(k: number) {
    if (!this.calm) this.shake = Math.max(this.shake, k);
  }

  private frame(m: Match, touching: boolean) {
    const b = this.act.ball,
      P = this.toPos,
      L = this.toLook,
      wide = this.cam.aspect;
    this.toFov = 54;
    switch (this.shot) {
      case 'open':
      case 'aim': {
        const { pos, look, fov } = stand(m, wide, this.eye);
        P.copy(pos);
        L.copy(look);
        this.toFov = fov;
        if (touching) P.addScaledVector(D.subVectors(L, P).setY(0).normalize(), 0.22);
        if (this.shot === 'open') {
          // the camera comes back from the wall where they all sit
          const u = clamp((this.t - 1.15) / 2.6),
            e = ease(u),
            slow = Math.min(this.t, 1.4);
          A.set(-6.05 + slow * 0.1, 1.35, 6.5 - slow * 0.25);
          P.lerpVectors(A, B.copy(P), e);
          P.y += Math.sin(e * Math.PI) * 0.8;
          A.set(-6.62 + slow * 0.04, 1.85, -4.6);
          L.lerpVectors(A, B.copy(L), smooth(0.04, 0.9, u));
          this.toFov = lerp(52, this.toFov, e);
        }
        break;
      }
      case 'follow': {
        if (m.wheels) {
          // Low, and with all of the corner in it: this one is close to the ground.
          const x = m.wheel!.x;
          P.set(x * 0.42, 0.95, 6.4);
          L.set(x * 0.7, 0.74, 0);
          this.toFov = clamp((Math.atan(2.15 / 6.4 / wide) * 360) / Math.PI, 32, 78);
          break;
        }
        if (m.springs) {
          // Both posts are in the picture, for the jump from one to the other.
          P.set(0, 1.7, 9.4);
          L.set(0, 1.12, 0);
          this.toFov = clamp((Math.atan(3 / 9.4 / wide) * 360) / Math.PI, 34, 80);
          break;
        }
        const v = m.ball.v,
          l = Math.hypot(v.x, v.z),
          pass = m.path?.kind === 'pass',
          to = m.path?.b ?? b;
        if (l > 1) D.set(v.x / l, 0, v.z / l);
        const z = Math.max(pass ? -99 : 7.2, b.z - D.z * 3.7),
          near = smooth(13, 5, b.z);
        P.set(lerp(b.x - D.x * 3.7, lerp(b.x, to.x, 0.6) * 0.5, pass ? 0 : near), 1.5 + 0.2 * b.y, z);
        // Over the heads of whoever is in the way, never through them.
        let up = 0;
        for (const o of m.bodies) if (o.kind === 'foe') up = Math.max(up, smooth(2.6, 1, Math.hypot(o.at.x - P.x, o.at.z - P.z)));
        P.y += up * 1.05;
        L.set(pass ? b.x + D.x * 1.6 : lerp(b.x, to.x, 0.45 * near), lerp(0.55, 0.95, near) + b.y * 0.3, Math.min(b.z, b.z + D.z * 2.4));
        this.toFov = pass ? 58 : lerp(56, 68, near);
        break;
      }
      case 'net':
        P.set(b.x * 0.62, 0.84 + 0.16 * this.t, -3.5);
        L.set(b.x * 0.86, lerp(1.0, b.y, 0.35), 2.2);
        this.toFov = 66 - this.t * 4;
        break;
      case 'side':
        P.set(b.x > 0 ? -4.6 : 4.6, 1.15, Math.max(2.6, b.z * 0.62 + 2));
        L.set(b.x * 0.75, 0.85 + b.y * 0.3, b.z - 0.9);
        this.toFov = 52;
        break;
      case 'above':
        P.set(b.x * 0.4 + 2.4, 5.4, b.z + 4.4);
        L.set(b.x * 0.8, 0.4, b.z - 2.6);
        this.toFov = 50;
        break;
      case 'cover':
        P.copy(EYE.pos);
        L.copy(EYE.look);
        this.toFov = EYE.fov;
        break;
      case 'joy': {
        const j = this.act.joy,
          h = this.act.hero();
        if (!j || !h) break;
        const a = -j.spin * (0.42 - this.t * 0.11),
          r = 3.9 + 0.12 * this.t;
        P.set(h.x + Math.sin(a) * r, 0.92 + 0.05 * this.t, h.z + Math.cos(a) * r);
        L.set(h.x, 0.98 + 0.45 * Math.max(0, h.y), h.z);
        this.toFov = 50;
        break;
      }
      case 'sad': {
        const h = m.me.at;
        D.set(-h.x, 0, -h.z).normalize();
        P.set(h.x + D.x * 2.6 + D.z * 0.9, 1.35, h.z + D.z * 2.6 - D.x * 0.9);
        L.set(h.x, 1.16, h.z);
        this.toFov = 44;
        break;
      }
    }
  }

  tick(dt: number, m: Match, touching: boolean) {
    this.t += dt;
    this.clock += dt;
    this.frame(m, touching);
    const f = this.from,
      stiff = this.shot === 'follow' ? 7.5 : this.shot === 'joy' ? 5 : this.shot === 'aim' ? 9 : 0;
    if (this.shot === 'open' || this.cut || (!stiff && !f.T)) {
      this.cut = false;
      this.pos.copy(this.toPos);
      this.look.copy(this.toLook);
      this.fov = this.toFov;
    } else if (f.T && this.t < f.T) {
      const e = ease(clamp(this.t / f.T));
      this.pos.lerpVectors(f.pos, this.toPos, e);
      this.look.lerpVectors(f.look, this.toLook, e);
      this.fov = lerp(f.fov, this.toFov, e);
    } else if (stiff) {
      const k = 1 - Math.exp(-stiff * dt);
      this.pos.lerp(this.toPos, k);
      this.look.lerp(this.toLook, 1 - Math.exp(-stiff * 1.5 * dt));
      this.fov = damp(this.fov, this.toFov, stiff * 0.7, dt);
    } else {
      this.pos.copy(this.toPos);
      this.look.copy(this.toLook);
      this.fov = this.toFov;
    }
    this.shake *= Math.exp(-dt * 6.5);
    const s = this.shake,
      c = this.clock,
      b = this.calm ? 0 : 0.012;
    this.cam.position.set(
      this.pos.x + Math.sin(c * 61) * s * 0.07 + Math.sin(c * 0.9) * b,
      this.pos.y + Math.sin(c * 73 + 1) * s * 0.07 + Math.sin(c * 1.3) * b,
      this.pos.z,
    );
    this.cam.lookAt(this.look.x + Math.sin(c * 57) * s * 0.05, this.look.y + Math.sin(c * 67) * s * 0.05, this.look.z);
    if (Math.abs(this.cam.fov - this.fov) > 0.01) {
      this.cam.fov = this.fov;
      this.cam.updateProjectionMatrix();
    }
    this.cam.updateMatrixWorld();
    this.time = damp(this.time, this.wish(m, touching), 13, dt);
  }

  /** The world holds its breath while a line is drawn, and again when the ball gets there. */
  private wish(m: Match, touching: boolean) {
    if (m.phase === 'aim') return touching ? 0.05 : 1;
    if (this.calm) return 1;
    // Slow from the hands on the ground until the foot has been.
    const over = m.keeper?.dive?.wheel && m.keeper.dive.t;
    if (typeof over === 'number' && over < 0.3) return over > -0.42 ? 0.26 : 0.6;
    const post = m.keeper?.dive?.post;
    // From the feet on the post until the hands are there.
    if (post && m.phase === 'fly') return m.keeper!.dive!.t > -post.plant - 0.03 ? 0.24 : 0.7;
    if (m.phase === 'fly' && m.path && m.path.kind !== 'pass' && m.ball.v.z < -2) {
      const eta = m.ball.p.z / -m.ball.v.z;
      if (eta < 0.3) return 0.27;
    }
    if (this.shot === 'net') return this.t < 0.75 ? 0.2 : 0.75;
    return 1;
  }
}
