// From a line drawn with a finger to the way of a ball. What is drawn is what
// will be seen: each point of the line is found again in the air, on its own ray.
import { PerspectiveCamera, Vector3 } from 'three';
import type { Match } from './match';
import { PASSES } from './message';
import { makePath, N, R, type Path } from './path';
import { clamp, lerp, smooth } from './shape';

const O = new Vector3(),
  D = new Vector3(),
  P = new Vector3(),
  Q = new Vector3(),
  E = new Vector3();
export type Pt = { x: number; y: number; t: number };
/** How fast the ball leaves, in metres a second: from a line drawn with care to one drawn in one go. */
export const SHOT = { slow: 19, quick: 28 };

export class Aim {
  /** The line, on the screen, from the ball. */
  pts: Pt[] = [];
  private raw: Pt[] = [];
  constructor(private cam: PerspectiveCamera) {}

  /** Where a point of the world is on the screen, in points. */
  screen(p: Vector3, w: number, h: number) {
    Q.copy(p).project(this.cam);
    return { x: (Q.x * 0.5 + 0.5) * w, y: (0.5 - Q.y * 0.5) * h };
  }
  private ray(x: number, y: number, w: number, h: number) {
    O.setFromMatrixPosition(this.cam.matrixWorld);
    D.set((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5)
      .unproject(this.cam)
      .sub(O)
      .normalize();
  }

  /** The line starts at the ball wherever the finger lands, so the hand never hides where it goes. */
  begin(x: number, y: number, t: number) {
    this.raw = [{ x, y, t }];
    this.pts = [];
  }
  move(x: number, y: number, t: number) {
    const p = this.raw[this.raw.length - 1];
    if (Math.hypot(x - p.x, y - p.y) >= 3) this.raw.push({ x, y, t });
  }
  /** The camera may still be on its way: the line goes with the ball. */
  private hold(m: Match, w: number, h: number) {
    const b = this.screen(m.ball.p, w, h),
      o = this.raw[0];
    this.pts = this.raw.map((p) => ({ x: p.x - o.x + b.x, y: p.y - o.y + b.y, t: p.t }));
  }
  get length() {
    let l = 0;
    for (let i = 1; i < this.pts.length; i++) l += Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].y - this.pts[i - 1].y);
    return l;
  }

  /** The path so far, or nothing if the line is too short to mean anything. */
  path(m: Match, w: number, h: number): Path | null {
    this.hold(m, w, h);
    const n = this.pts.length;
    if (n < 3 || this.length < h * 0.045) return null;
    const end = this.pts[n - 1],
      ms = Math.max(60, end.t - this.pts[0].t),
      quick = this.length / h / (ms / 1000);
    let speed = lerp(SHOT.slow, SHOT.quick, smooth(0.35, 2.3, quick)),
      kind: Path['kind'] = 'shot',
      to = -1;
    const a = m.ball.p;
    // On a friend: it is a pass, to where the friend will be.
    let best = Math.max(34, h * 0.05);
    for (const o of m.passes < PASSES ? m.mates() : []) {
      let near = 1e9;
      for (const y of [0.1, 0.8, 1.4]) {
        m.soon(o, 0.8, P);
        const s = this.screen(P.setY(y), w, h),
          c = this.screen(Q.clone().copy(o.at).setY(y), w, h);
        near = Math.min(near, Math.hypot(s.x - end.x, s.y - end.y), Math.hypot(c.x - end.x, c.y - end.y) * 1.1);
      }
      if (near < best) {
        best = near;
        to = o.n;
      }
    }
    if (to >= 0) {
      kind = 'pass';
      speed = lerp(11.5, 17, smooth(0.35, 2.3, quick));
      const o = m.mates().find((x) => x.n === to)!;
      E.copy(o.at);
      for (let i = 0; i < 4; i++) m.soon(o, Math.hypot(E.x - a.x, E.z - a.z) / speed, E);
      E.y = R;
    } else {
      this.ray(end.x, end.y, w, h);
      const u = -O.z / D.z,
        y = O.y + D.y * u;
      if (D.z < -0.01 && y >= R * 0.7) E.set(O.x + D.x * u, clamp(y, R, 6), 0);
      else {
        const g = (R - O.y) / D.y;
        if (!(g > 0)) return null;
        E.copy(O).addScaledVector(D, g);
        kind = 'ground';
        if (E.z > a.z - 0.6 && Math.abs(E.x - a.x) < 0.6) return null;
      }
    }
    const lat = this.sides(a, E, speed, kind, w, h);
    return makePath(a, E, lat, speed, kind, to);
  }

  private sides(a: Vector3, b: Vector3, speed: number, kind: Path['kind'], w: number, h: number) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      L = Math.hypot(dx, dz),
      ux = dx / L,
      uz = dz / L,
      T = L / speed,
      rise = kind === 'shot' ? (9.8 * T * T) / 8 : kind === 'pass' ? Math.min(0.16, 0.016 * L) : 0;
    const got: [number, number][] = [[0, 0]],
      Y = (s: number) => lerp(a.y, b.y, s) + 4 * rise * s * (1 - s);
    for (let i = 1; i < this.pts.length - 1; i++) {
      const p = this.pts[i];
      this.ray(p.x, p.y, w, h);
      let lo = 0,
        hi = 0;
      // The far end of the search is where the ray gets level with the target.
      const along = D.x * ux + D.z * uz;
      if (along <= 0.02) continue;
      hi = (L * 1.02 - ((O.x - a.x) * ux + (O.z - a.z) * uz)) / along;
      const f = (u: number) => {
        const px = O.x + D.x * u - a.x,
          pz = O.z + D.z * u - a.z;
        return O.y + D.y * u - Y((px * ux + pz * uz) / L);
      };
      if (hi <= 0 || f(hi) > 0) continue;
      for (let k = 0; k < 22; k++) {
        const c = (lo + hi) / 2;
        if (f(c) > 0) lo = c;
        else hi = c;
      }
      const px = O.x + D.x * hi - a.x,
        pz = O.z + D.z * hi - a.z,
        s = (px * ux + pz * uz) / L;
      if (s > got[got.length - 1][0] + 0.004 && s < 0.995) got.push([s, -px * uz + pz * ux]);
    }
    got.push([1, 0]);
    let l = new Float32Array(N + 1);
    let j = 0;
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      while (j < got.length - 2 && got[j + 1][0] < s) j++;
      const [s0, l0] = got[j],
        [s1, l1] = got[j + 1];
      l[i] = lerp(l0, l1, clamp((s - s0) / Math.max(1e-4, s1 - s0)));
    }
    // A hand trembles, a ball does not.
    for (let k = 0; k < 7; k++) {
      const o = l.slice();
      for (let i = 1; i < N; i++) o[i] = l[i - 1] * 0.25 + l[i] * 0.5 + l[i + 1] * 0.25;
      l = o;
    }
    return l;
  }
}
