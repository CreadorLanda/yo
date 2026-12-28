// Everyone on the pitch, drawn together: each part of a body is one call for the
// graphics chip, however many bodies there are.
import {
  BoxGeometry,
  Color,
  Euler,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  Vector3,
  Group,
  CylinderGeometry,
  BufferAttribute,
  MeshBasicMaterial,
  SphereGeometry,
} from 'three';
import { mix, type Lab } from '../../sdk/color';
import { HAIR, paint, SKIN, type Look } from './look';
import { J, newPose, stand, type Pose } from './rig';
import { ball, damp, limb, loft, merge, smooth } from './shape';
import { toon } from './toon';
import { canvasTexture } from './world';

/** Bones, in metres. Children: the head is large and the legs are quick. */
export const B = {
  hip: 0.77,
  thigh: 0.36,
  shin: 0.34,
  foot: 0.07,
  legX: 0.08,
  spine: 0.04,
  shoulder: 0.365,
  armX: 0.168,
  upper: 0.235,
  fore: 0.225,
  neck: 0.42,
};
export type Hair = 'short' | 'afro' | 'puffs' | 'high' | 'braids' | 'cap' | 'shaved';
export type Mood = 'calm' | 'happy' | 'shout' | 'sad';
export type Wear = { skin: number; hair: Hair; shirt: Lab; shorts: Lab; shoe: Lab | null; number: number; digits: Lab; size?: number };

export class Actor {
  readonly at = new Vector3();
  yaw = 0;
  /** The body turned as a whole: over to a side in a dive, or head over heels. */
  roll = 0;
  flip = 0;
  readonly pose: Pose = newPose();
  readonly want: Pose = newPose();
  quick = 16;
  mood: Mood = 'calm';
  readonly hand = new Vector3();
  readonly foot = new Vector3();
  readonly head = new Vector3();
  readonly chest = new Vector3();
  readonly hips = new Vector3();
  blink = 0;
  size: number;
  constructor(
    readonly n: number,
    readonly wear: Wear,
  ) {
    this.size = wear.size ?? 1;
    stand(this.pose, n, n);
    this.want.set(this.pose);
    this.blink = 1 + n * 0.37;
  }
  tick(dt: number) {
    const k = 1 - Math.exp(-this.quick * dt);
    for (let i = 0; i < 25; i++) this.pose[i] += (this.want[i] - this.pose[i]) * k;
    this.blink -= dt;
    if (this.blink < -0.12) this.blink = 1.4 + Math.random() * 3;
  }
}

const E = new Euler(),
  Q = new Quaternion(),
  V = new Vector3(),
  ONE = new Vector3(1, 1, 1);
const turn = (o: Matrix4, x: number, y: number, z: number, px: number, py: number, pz: number, order: 'XYZ' | 'YXZ' | 'XZY' = 'YXZ') =>
  o.compose(V.set(px, py, pz), Q.setFromEuler(E.set(x, y, z, order)), ONE);

export class Cast {
  readonly group = new Group();
  readonly all: Actor[] = [];
  private mesh: Record<string, InstancedMesh> = {};
  private hairs: Partial<Record<Hair, InstancedMesh>> = {};
  /** Which of its kind each head of hair is. */
  private slot: number[] = [];
  private blob: InstancedMesh;
  private hidden = new Matrix4().makeScale(0, 0, 0);

  constructor(look: Look, wears: Wear[]) {
    const N = wears.length,
      body = toon({ color: 0xffffff }, { rim: look.dark ? 0.5 : 0.8 }),
      face = toon({ vertexColors: true }, { rim: 0.2 });
    const part = (name: string, g: ReturnType<typeof limb>, n: number, mat = body, shadow = true) => {
      const m = new InstancedMesh(g, mat, n);
      m.castShadow = shadow;
      m.receiveShadow = shadow;
      m.frustumCulled = false;
      this.mesh[name] = m;
      this.group.add(m);
      return m;
    };
    const white = paint(look.paper),
      dark = new Color(0.012, 0.008, 0.01);

    part(
      'head',
      merge(
        [
          { g: this.skull() },
          { g: limb(0.12, 0.052, 0.056, 10).translate(0, 0.075, -0.006) },
          ...[-1, 1].map((s) => ({ g: ball(0.034, s * 0.151, 0.158, -0.012, 0.55, 1.15, 0.85, 10, 8).computeOut() })),
          { g: ball(0.021, 0, 0.143, 0.161, 1.15, 0.8, 0.8, 10, 8) },
        ],
        false,
      ),
      N,
    );
    part(
      'torso',
      loft(
        [
          [-0.05, 0.166, 0.128],
          [-0.038, 0.167, 0.128],
          [-0.005, 0.154, 0.115],
          [0.05, 0.138, 0.101],
          [0.09, 0.133, 0.098],
          [0.17, 0.139, 0.1],
          [0.27, 0.156, 0.103],
          [0.33, 0.155, 0.095],
          [0.372, 0.128, 0.08],
          [0.398, 0.068, 0.06],
          [0.402, 0.05, 0.048],
        ],
        20,
        0.86,
      ),
      N,
    );
    part(
      'hips',
      loft(
        [
          [-0.118, 0.092, 0.09],
          [-0.1, 0.12, 0.106],
          [-0.055, 0.143, 0.114],
          [-0.005, 0.146, 0.11],
          [0.045, 0.12, 0.088],
        ],
        18,
        0.92,
      ),
      N,
    );
    part(
      'trunk',
      loft(
        [
          [-0.235, 0.097, 0.103],
          [-0.2, 0.095, 0.1],
          [-0.1, 0.088, 0.096],
          [-0.05, 0.082, 0.092],
          [0, 0.068, 0.08],
          [0.03, 0.04, 0.05],
        ],
        16,
        1,
      ),
      2 * N,
    );
    part('thigh', limb(B.thigh, 0.07, 0.05, 10), 2 * N);
    part('shin', limb(B.shin, 0.05, 0.034, 10, 0.17), 2 * N);
    part(
      'shoe',
      loft(
        [
          [-0.07, 0.044, 0.112, 0.042],
          [-0.056, 0.05, 0.12, 0.042],
          [-0.034, 0.048, 0.115, 0.04],
          [-0.006, 0.043, 0.082, 0.014],
          [0.028, 0.041, 0.05, -0.008],
          [0.05, 0.034, 0.04, -0.008],
        ],
        14,
        0.92,
      ),
      2 * N,
    );
    part(
      'sleeve',
      loft(
        [
          [-0.135, 0.062, 0.066],
          [-0.12, 0.062, 0.065],
          [-0.03, 0.057, 0.061],
          [0.02, 0.052, 0.058],
          [0.05, 0.03, 0.034],
        ],
        12,
        1,
      ),
      2 * N,
    );
    part('upper', limb(B.upper, 0.043, 0.036, 9), 2 * N);
    part(
      'fore',
      merge(
        [
          { g: limb(B.fore, 0.036, 0.026, 9) },
          { g: ball(0.044, 0, -B.fore - 0.035, 0.004, 0.72, 1.15, 0.9, 10, 8) },
          {
            g: limb(0.036, 0.014, 0.011, 6)
              .rotateZ(0)
              .rotateX(-0.7)
              .translate(0, -B.fore - 0.01, 0.026),
          },
        ],
        false,
      ),
      2 * N,
    );

    // The face lies on the head: each stroke of it is a row of points of the skin.
    const skin = (x: number, y: number, out = 0) => {
      const h = y - 0.172,
        low = smooth(0.02, -0.16, h / 1.07),
        rx = 0.165 * (0.93 - 0.13 * low),
        rz = 0.165 * (0.99 - 0.032 * low);
      return new Vector3(x, y, rz * Math.sqrt(Math.max(0.02, 1 - (x / rx) ** 2 - (h / 0.1766) ** 2)) + out);
    };
    const stroke = (pts: [number, number][], w: number, c: Color, out = 0.001) =>
      pts.slice(1).map((q, i) => {
        const a = skin(...pts[i], out),
          v = skin(...q, out).sub(a),
          l = v.length();
        return {
          g: limb(l, w * (i ? 1 : 0.7), w * (i === pts.length - 2 ? 0.6 : 1), 6),
          m: new Matrix4().compose(a, new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), v.normalize()), new Vector3(1, 1, 1)),
          c,
        };
      });
    const bend = (n: number, f: (u: number) => [number, number]) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
    const ex = 0.055,
      ey = 0.178,
      eye = (s: number) => {
        const z = skin(ex, ey).z,
          m = (dx: number, dy: number, dz: number) => new Matrix4().makeRotationY(s * 0.3).setPosition(s * ex + dx, ey + dy, z + dz);
        return [
          { g: ball(0.03, 0, 0, 0, 0.95, 1.12, 0.3, 14, 10), m: m(0, 0, -0.0015), c: white },
          { g: ball(0.0195, 0, 0, 0, 1, 1.12, 0.24, 12, 8), m: m(-s * 0.003, -0.002, 0.0052), c: dark },
          { g: ball(0.0062, 0, 0, 0, 1, 1, 0.4, 6, 5), m: m(0.005, 0.009, 0.0088), c: white },
        ];
      };
    part('eyes', merge([...eye(1), ...eye(-1)]), N, face, false);
    const brow = (s: number) =>
      stroke(
        bend(5, (u) => [s * (0.026 + 0.058 * u), ey + 0.05 + 0.011 * Math.sin(u * 2.6)]),
        0.0068,
        dark,
        0,
      );
    part('brows', merge([...brow(1), ...brow(-1)]), N, face, false);
    part(
      'smile',
      merge(
        stroke(
          bend(9, (u) => {
            const x = (u - 0.5) * 0.074;
            return [x, 0.086 + 0.42 * Math.abs(x) ** 1.0 * Math.abs(x) * 26 * 0.5];
          }),
          0.0056,
          dark,
          0.0005,
        ),
      ),
      N,
      face,
      false,
    );
    const mz = skin(0, 0.09).z;
    part(
      'shout',
      merge([
        { g: ball(0.036, 0, 0.084, mz - 0.002, 1.06, 0.98, 0.3, 16, 10), c: dark },
        { g: ball(0.03, 0, 0.104, mz + 0.0035, 0.98, 0.3, 0.3, 12, 8), c: white },
        { g: ball(0.023, 0, 0.066, mz + 0.0008, 1.0, 0.5, 0.36, 10, 8), c: paint([0.62, 0.13, 0.05]) },
      ]),
      N,
      face,
      false,
    );
    part(
      'frown',
      merge(
        stroke(
          bend(7, (u) => {
            const x = (u - 0.5) * 0.05;
            return [x, 0.094 - 11 * x * x];
          }),
          0.0056,
          dark,
          0.0005,
        ),
      ),
      N,
      face,
      false,
    );

    // Numbers, painted by hand on the back.
    const tex = canvasTexture(1024, 256, (g) => {
      g.fillStyle = '#fff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '900 104px system-ui, sans-serif';
      for (let i = 0; i < 12; i++) {
        g.save();
        g.translate((i % 8) * 128 + 64, Math.floor(i / 8) * 128 + 68);
        g.scale(i > 9 ? 0.78 : 1, 1);
        g.fillText(String(i), 0, 0);
        g.restore();
      }
    });
    const plate = new PlaneGeometry(0.2, 0.2, 6, 1),
      pp = plate.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, -(pp.getX(i) ** 2) * 2.1);
    plate.computeVertexNormals();
    plate.rotateY(Math.PI).translate(0, 0.2, -0.1055);
    plate.setAttribute('cell', new InstancedBufferAttribute(new Float32Array(wears.map((w) => w.number)), 1));
    part(
      'number',
      plate,
      N,
      toon(
        { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 },
        { rim: 0.4, vertexHead: 'attribute float cell;', vertex: 'vMapUv=vec2((uv.x+mod(cell,8.))/8.,1.-(1.-uv.y+floor(cell/8.))/2.);' },
      ),
      false,
    );

    const hairOf: Record<Hair, () => ReturnType<typeof limb>> = {
      short: () => merge([{ g: this.cap(1.035, 0.52) }], false),
      shaved: () => merge([{ g: this.cap(1.012, 0.55) }], false),
      afro: () => {
        const g = new IcosahedronGeometry(0.232, 2),
          p = g.getAttribute('position') as BufferAttribute,
          v = new Vector3();
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i);
          const n = v.clone().normalize(),
            k = 1 + 0.045 * Math.sin(n.x * 17 + 1) * Math.sin(n.y * 19) * Math.sin(n.z * 18 + 2);
          v.multiplyScalar(k);
          if (v.y < -0.02) v.y *= 0.62;
          p.setXYZ(i, v.x * 1.02, v.y, v.z);
        }
        const nn = g.getAttribute('normal') as BufferAttribute;
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).normalize();
          nn.setXYZ(i, v.x, v.y, v.z);
        }
        return merge([{ g: g.translate(0, 0.235, -0.052) }], false);
      },
      puffs: () =>
        merge([{ g: this.cap(1.03, 0.52) }, ...[-1, 1].flatMap((s) => [{ g: ball(0.098, s * 0.142, 0.318, -0.05, 1, 0.95, 0.95, 14, 12) }])], false),
      high: () =>
        merge(
          [
            { g: this.cap(1.022, 0.5) },
            {
              g: loft(
                [
                  [0.2, 0.146, 0.142, -0.022],
                  [0.3, 0.152, 0.15, -0.024],
                  [0.4, 0.15, 0.15, -0.026],
                  [0.43, 0.132, 0.132, -0.026],
                ],
                18,
                0.78,
              ),
            },
          ],
          false,
        ),
      braids: () =>
        merge(
          [
            { g: this.cap(1.035, 0.53) },
            ...Array.from({ length: 11 }, (_, i) => {
              const a = Math.PI * (0.02 + (i / 10) * 0.96);
              return {
                g: limb(0.2 + 0.03 * Math.sin(i * 2), 0.021, 0.015, 7)
                  .rotateX(0.1)
                  .translate(Math.cos(a) * 0.148, 0.19, -0.02 - Math.sin(a) * 0.14),
              };
            }),
          ],
          false,
        ),
      cap: () =>
        merge(
          [
            { g: this.cap(1.06, 0.5) },
            {
              g: new CylinderGeometry(0.115, 0.12, 0.014, 18, 1, false, -Math.PI / 2, Math.PI)
                .rotateX(-0.16)
                .scale(1, 1, 1.05)
                .translate(0, 0.222, -0.1)
                .rotateY(0),
            },
          ],
          false,
        ),
    };
    for (const h of new Set(wears.map((w) => w.hair))) {
      let n = 0;
      wears.forEach((w, i) => {
        if (w.hair === h) this.slot[i] = n++;
      });
      this.hairs[h] = part('hair-' + h, hairOf[h](), n);
    }

    this.blob = new InstancedMesh(
      new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        color: paint(mix(look.ink, look.earth[1], 0.25)),
        map: canvasTexture(64, 64, (g) => {
          const l = g.createRadialGradient(32, 32, 2, 32, 32, 31);
          l.addColorStop(0, 'rgba(255,255,255,.62)');
          l.addColorStop(0.5, 'rgba(255,255,255,.26)');
          l.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = l;
          g.fillRect(0, 0, 64, 64);
        }),
        polygonOffset: true,
        polygonOffsetFactor: -3,
      }),
      N * 2 + 1,
    );
    this.blob.frustumCulled = false;
    this.blob.renderOrder = 2;
    this.group.add(this.blob);

    wears.forEach((w, i) => {
      this.all.push(new Actor(i, w));
      this.dress(i, w);
    });
  }

  /** A child's head: round, the jaw a little narrower. */
  private skull() {
    const g = new SphereGeometry(0.165, 20, 15),
      p = g.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const low = smooth(0.02, -0.16, y);
      x *= 0.93 - 0.13 * low;
      z *= 0.99 - 0.08 * low * (z > 0 ? 0.4 : 1);
      y *= 1.07;
      p.setXYZ(i, x, y + 0.172, z);
    }
    g.computeVertexNormals();
    return g;
  }
  private cap(k: number, cover: number) {
    const g = new SphereGeometry(0.165 * k, 20, 10, 0, Math.PI * 2, 0, Math.PI * cover),
      p = g.getAttribute('position') as BufferAttribute;
    g.rotateX(-0.52); // turned first and shaped after, so that it follows the head all round
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 0.94, p.getY(i) * 1.075, p.getZ(i));
    g.translate(0, 0.173, -0.004);
    g.computeVertexNormals();
    return g;
  }

  dress(i: number, w: Wear) {
    const c = (name: string, l: Lab, n = i) => this.mesh[name].setColorAt(n, paint(l)),
      skin = SKIN[w.skin % SKIN.length];
    c('head', skin);
    c('torso', w.shirt);
    c('hips', w.shorts);
    for (const s of [0, 1]) {
      const k = i * 2 + s;
      c('trunk', w.shorts, k);
      c('thigh', skin, k);
      c('shin', skin, k);
      c('shoe', w.shoe ?? mix(skin, [0.2, 0, 0], 0.12), k);
      c('sleeve', w.shirt, k);
      c('upper', skin, k);
      c('fore', skin, k);
    }
    c('number', w.digits);
    this.hairs[w.hair]!.setColorAt(
      this.slot[i],
      paint(w.hair === 'cap' ? w.digits : w.hair === 'shaved' ? mix(skin, HAIR[0], 0.72) : HAIR[(i * 7) % 3]),
    );
  }

  private m = Array.from({ length: 12 }, () => new Matrix4());
  /** Writes every bone of every body. */
  update(ballAt?: Vector3, ballR = 0) {
    const [root, hips, spine, a, b, c, d, e] = this.m,
      M = this.mesh;
    for (const k of this.all) {
      const p = k.pose,
        i = k.n,
        s = k.size;
      root.compose(V.set(k.at.x, k.at.y + B.hip * s, k.at.z), Q.setFromEuler(E.set(0, k.yaw, 0)), ONE);
      if (k.roll || k.flip) root.multiply(turn(e, k.flip, 0, k.roll, 0, 0, 0));
      root.multiply(e.makeScale(s, s, s));
      hips.multiplyMatrices(root, turn(a, p[J.hp], p[J.ht], p[J.hr], 0, p[J.hy], 0));
      M.hips.setMatrixAt(i, hips);
      k.hips.setFromMatrixPosition(hips);
      spine.multiplyMatrices(hips, turn(a, p[J.sp], p[J.sy], p[J.sr], 0, B.spine, 0));
      M.torso.setMatrixAt(i, spine);
      M.number.setMatrixAt(i, k.wear.number ? spine : this.hidden);
      k.chest.set(0, 0.22, 0).applyMatrix4(spine);
      b.multiplyMatrices(spine, turn(a, p[J.np], p[J.ny], 0, 0, B.neck, 0));
      M.head.setMatrixAt(i, b);
      k.head.set(0, 0.17, 0).applyMatrix4(b);
      this.hairs[k.wear.hair]!.setMatrixAt(this.slot[i], b);
      const shut = k.blink < 0 ? 0.12 : k.mood === 'sad' ? 0.72 : k.mood === 'happy' ? 0.86 : 1;
      M.eyes.setMatrixAt(i, c.multiplyMatrices(b, a.makeScale(1, shut, 1).setPosition(0, 0.178 * (1 - shut), 0)));
      M.brows.setMatrixAt(
        i,
        c.multiplyMatrices(b, a.makeTranslation(0, k.mood === 'shout' ? 0.012 : k.mood === 'sad' ? 0.003 : 0, k.mood === 'shout' ? -0.004 : 0)),
      );
      M.smile.setMatrixAt(i, k.mood === 'calm' || k.mood === 'happy' ? b : this.hidden);
      M.shout.setMatrixAt(i, k.mood === 'shout' ? b : this.hidden);
      M.frown.setMatrixAt(i, k.mood === 'sad' ? b : this.hidden);
      for (const side of [0, 1]) {
        const n = i * 2 + side,
          x = side ? -1 : 1,
          A = side ? J.rap : J.lap,
          L = side ? J.rlp : J.llp;
        // Arm
        c.multiplyMatrices(spine, turn(a, -p[A], 0, x * p[A + 1], x * B.armX, B.shoulder - 0.025, 0, 'XZY'));
        if (p[A + 3]) c.multiply(a.makeRotationY(-x * p[A + 3]));
        M.upper.setMatrixAt(n, c);
        M.sleeve.setMatrixAt(n, c);
        d.multiplyMatrices(c, turn(a, -p[A + 2], 0, 0, 0, -B.upper, 0));
        M.fore.setMatrixAt(n, d);
        if (side) k.hand.set(0, -B.fore - 0.04, 0).applyMatrix4(d);
        // Leg
        c.multiplyMatrices(hips, turn(a, -p[L], 0, x * p[L + 1], x * B.legX, -0.03, 0, 'XZY'));
        M.thigh.setMatrixAt(n, c);
        M.trunk.setMatrixAt(n, c);
        d.multiplyMatrices(c, turn(a, p[L + 2], 0, 0, 0, -B.thigh, 0));
        M.shin.setMatrixAt(n, d);
        c.multiplyMatrices(d, turn(a, -p[L + 3], x * 0.14, 0, 0, -B.shin, 0));
        M.shoe.setMatrixAt(n, c);
        V.set(0, -0.06, 0.03).applyMatrix4(c);
        if (side) k.foot.copy(V);
        const up = Math.max(0, V.y),
          z = 0.5 * s * (1 + up * 0.8);
        this.blob.setMatrixAt(
          n,
          k.at.y > 0.9 || k.at.y < -2
            ? this.hidden
            : a.makeScale(z * Math.max(0.1, 1 - up * 0.7), 1, z * Math.max(0.1, 1 - up * 0.7)).setPosition(V.x, 0.012 + 0.001 * side, V.z),
        );
      }
    }
    const n = this.all.length * 2;
    if (ballAt) {
      const y = Math.max(0, ballAt.y - ballR),
        z = ballR * 3.4 * (1 + y * 0.5) * Math.max(0, 1 - y * 0.35);
      this.blob.setMatrixAt(n, this.m[3].makeScale(z, 1, z).setPosition(ballAt.x, 0.015, ballAt.z));
    } else this.blob.setMatrixAt(n, this.hidden);
    for (const o of this.group.children) (o as InstancedMesh).instanceMatrix.needsUpdate = true;
  }
  tick(dt: number) {
    for (const a of this.all) a.tick(dt);
  }
}
void BoxGeometry;
void damp;
