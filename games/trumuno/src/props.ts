// What else is on the pitch: a goat that minds its own business, and a tyre hung
// from the bar for whoever wants to show off.
import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Euler, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { lch as pure, mix } from '../../sdk/color';
import { paint, type Look } from './look';
import { GOAL, TYRE, type Match } from './match';
import { ball, damp, limb, loft, merge, smooth } from './shape';
import { toon } from './toon';

const E = new Euler(),
  Q = new Quaternion(),
  P = new Vector3(),
  ONE = new Vector3(1, 1, 1),
  M = new Matrix4(),
  L = new Matrix4(),
  W = new Matrix4();
const put = (o: Matrix4, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  o.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);
const LEGS = [
  [-0.095, 0.24],
  [0.095, 0.24],
  [-0.095, -0.25],
  [0.095, -0.25],
];

/** Where the ropes are: how far from the middle, and so how far round the tyre they are tied. */
const HANG = { x: 0.17, a: Math.asin(0.17 / (TYRE.r + TYRE.t)) };

export class Props {
  readonly group = new Group();
  private body: InstancedMesh;
  private head: InstancedMesh;
  private leg: InstancedMesh;
  private tyre = new Group();
  private a = 0;
  private v = 0;
  private was = 0;
  private ph = [0, 0, 0];
  private yaw = [0, 0, 0];
  private go = [0, 0, 0];

  constructor(look: Look) {
    const night = (c: ReturnType<typeof pure>) => paint(look.dark ? mix(c, look.ink, 0.22) : c),
      coat = night(pure(0.93, 0.03, 76)),
      horn = night(pure(0.5, 0.04, 60)),
      hoof = night(pure(0.28, 0.03, 40)),
      nose = night(pure(0.62, 0.09, 28)),
      eye = night(pure(0.16, 0.02, 40)),
      tag = paint(look.gold);
    // Patches of brown, as if someone had spilt coffee on it.
    const patch = (p: Vector3) => (Math.sin(p.x * 9 + 1.2) * 0.35 + Math.sin(p.z * 8.4 + 0.6) + Math.sin(p.y * 10 + p.z * 3) * 0.5 > 0.52 ? 0.36 : 1),
      mat = toon({ vertexColors: true }, { rim: look.dark ? 0.5 : 0.8 });
    const make = (g: ReturnType<typeof merge>, n: number) => {
      const m = new InstancedMesh(g, mat, n);
      m.count = 0;
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      return m;
    };
    this.body = make(
      merge([
        {
          g: loft(
            [
              [-0.4, 0.05, 0.06],
              [-0.37, 0.12, 0.13],
              [-0.27, 0.165, 0.175, 0.005],
              [-0.08, 0.175, 0.185, 0.02],
              [0.12, 0.165, 0.18, 0.012],
              [0.27, 0.14, 0.17, -0.005],
              [0.36, 0.085, 0.12, -0.03],
              [0.39, 0.04, 0.05, -0.04],
            ],
            18,
            0.95,
          ).rotateX(Math.PI / 2),
          c: coat,
          shade: patch,
        },
        { g: limb(0.3, 0.12, 0.078, 12).rotateX(-2.45).translate(0, 0.05, 0.28), c: coat, shade: patch },
        { g: limb(0.15, 0.036, 0.018, 7).rotateX(2.55).translate(0, 0.09, -0.36), c: coat },
        { g: new TorusGeometry(0.092, 0.016, 6, 16).rotateX(-0.85).translate(0, 0.2, 0.41), c: tag },
      ]),
      3,
    );
    this.head = make(
      merge([
        {
          g: loft(
            [
              [-0.12, 0.034, 0.042],
              [-0.1, 0.05, 0.056],
              [0, 0.062, 0.068],
              [0.1, 0.085, 0.09],
              [0.17, 0.075, 0.08],
              [0.2, 0.04, 0.05],
            ],
            14,
            0.95,
          )
            .rotateX(-Math.PI / 2 + 0.42)
            .translate(0, 0, 0.1),
          c: coat,
          shade: (p) => (p.z < 0.06 ? 0.36 : 1),
        },
        { g: ball(0.034, 0, -0.045, 0.21, 1.1, 0.7, 0.7, 10, 8), c: nose },
        ...[-1, 1].flatMap((s) => [
          {
            g: limb(0.13, 0.03, 0.012, 7)
              .rotateX(0.5)
              .rotateZ(s * 1.18)
              .translate(s * 0.066, 0.045, -0.015),
            c: coat,
            shade: () => 0.36,
          },
          {
            g: limb(0.17, 0.024, 0.007, 7)
              .rotateX(2.35)
              .translate(s * 0.036, 0.075, 0.0),
            c: horn,
          },
          { g: new SphereGeometry(0.018, 8, 6).translate(s * 0.073, 0.03, 0.07), c: eye },
        ]),
        { g: limb(0.09, 0.022, 0.004, 6).rotateX(0.15).translate(0, -0.07, 0.15), c: coat },
      ]),
      3,
    );
    this.leg = make(
      merge([
        { g: limb(0.34, 0.056, 0.027, 8), c: coat, shade: (p) => (p.y < -0.2 ? 0.4 : 1) },
        { g: new CylinderGeometry(0.028, 0.036, 0.06, 8).translate(0, -0.365, 0.004), c: hoof },
      ]),
      12,
    );

    // The tyre: two ropes, tied round the bar and round the rubber, and paint left over from the wall.
    const rope = night(pure(0.9, 0.055, 88)),
      dark = night(pure(0.27, 0.015, 280)),
      r = TYRE.r,
      t = TYRE.t,
      bits = [];
    const loop = (round: number) => new TorusGeometry(round, 0.022, 6, 14).rotateY(Math.PI / 2);
    for (const s of [-1, 1])
      bits.push({
        g: loop(t + 0.012)
          .translate(0, r, 0)
          .rotateZ(-s * HANG.a),
        c: rope,
      });
    for (let i = 0; i < 30; i++)
      bits.push({ g: new BoxGeometry(0.035, 0.03, t * 1.5).translate(0, r + t * 0.98, 0).rotateZ((i / 30) * Math.PI * 2), c: dark });
    const tyre = new Mesh(
      merge([
        { g: new TorusGeometry(r, t, 12, 36).scale(1, 1, 0.92), c: dark },
        { g: new TorusGeometry(r, t * 0.62, 10, 36).translate(0, 0, t * 0.5), c: tag },
        { g: new TorusGeometry(r, t * 0.24, 6, 36).translate(0, 0, t * 0.98), c: paint(look.paper) },
        ...bits,
      ]),
      toon({ vertexColors: true }, { rim: 0.4 }),
    );
    tyre.castShadow = true;
    const ropes = new Mesh(
      merge([-1, 1].map((s) => ({ g: new CylinderGeometry(0.022, 0.022, 1, 6).translate(s * HANG.x, -0.5, 0), c: rope }))),
      tyre.material,
    );
    const knots = new Mesh(merge([-1, 1].map((s) => ({ g: loop(GOAL.r + 0.014).translate(s * HANG.x, 0, 0), c: rope }))), tyre.material);
    ropes.castShadow = true;
    this.tyre.add(tyre, ropes, knots);
    this.tyre.visible = false;
    this.group.add(this.tyre);
  }

  set(m: Match) {
    this.body.count = this.head.count = m.goats.length;
    this.leg.count = m.goats.length * 4;
    m.goats.forEach((g, i) => {
      this.ph[i] = 0;
      this.yaw[i] = g.yaw;
      this.go[i] = 0;
    });
    this.a = this.v = this.was = 0;
    const t = m.tyre;
    this.tyre.visible = !!t;
    if (t) {
      this.tyre.position.set(t.x, GOAL.h, 0);
      this.tyre.children[0].position.set(0, t.y - GOAL.h, 0);
      this.tyre.children[1].scale.y = GOAL.h - t.y - (TYRE.r + TYRE.t) * Math.cos(HANG.a);
    }
    this.tick(0, m);
  }

  tick(dt: number, m: Match) {
    const t = m.tyre;
    if (t) {
      if (t.hits !== this.was) {
        this.was = t.hits;
        this.v += t.push;
      }
      this.v += (-(9.8 / 0.9) * Math.sin(this.a) - 0.5 * this.v) * dt;
      this.a += this.v * dt;
      this.tyre.rotation.x = this.a;
      // Some go along the bar, and are seen where the ball would meet them.
      this.tyre.position.x = t.x;
    }
    m.goats.forEach((g, i) => {
      P.lerpVectors(g.was, g.at, m.between);
      const x = P.x,
        z = P.z,
        v = g.speed;
      let d = g.yaw - this.yaw[i];
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      this.yaw[i] += d * (1 - Math.exp(-7 * dt));
      this.ph[i] += v * dt * 5.2;
      this.go[i] = damp(this.go[i], Math.min(1, v / 1.1), 8, dt);
      const f = this.ph[i],
        w = this.go[i],
        up = g.hop > 0 ? smooth(0, 0.12, 0.62 - g.hop) * 4 * (g.hop / 0.62) * (1 - g.hop / 0.62) : 0,
        y = 0.6 + Math.abs(Math.sin(f)) * 0.018 * w + up * 0.34,
        fear = g.hop > 0 ? 1 : 0;
      put(W, x, y, z, up * -0.22, this.yaw[i], Math.sin(f) * 0.02 * w);
      this.body.setMatrixAt(i, W);
      put(
        L,
        0,
        0.31,
        0.47,
        fear ? -0.35 : 0.12 * Math.sin(f * 2) * w + (1 - w) * (0.05 + 0.05 * Math.sin(m.time * 0.9 + i)),
        (1 - w) * 0.35 * Math.sin(m.time * 0.7 + i * 2),
      );
      this.head.setMatrixAt(i, M.multiplyMatrices(W, L));
      LEGS.forEach(([lx, lz], k) => {
        const s = Math.sin(f + (k === 0 || k === 3 ? 0 : Math.PI));
        put(L, lx, -0.2, lz, fear ? (lz > 0 ? -0.5 : 0.5) * up * 2 : s * 0.5 * w, 0, 0);
        this.leg.setMatrixAt(i * 4 + k, M.multiplyMatrices(W, L));
      });
    });
    this.body.instanceMatrix.needsUpdate = this.head.instanceMatrix.needsUpdate = this.leg.instanceMatrix.needsUpdate = true;
  }
}
