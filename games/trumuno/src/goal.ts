// The goal: two posts, a bar and a net that takes the ball. The net is a cloth of
// points held at the edges, so it swells where the ball hits it.
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Matrix4, Mesh, RepeatWrapping, Vector3 } from 'three';
import { mix } from '../../sdk/color';
import { paint, type Look } from './look';
import { merge, type Part } from './shape';
import { toon } from './toon';
import { canvasTexture, GOAL, NOISE } from './world';

type Panel = {
  out: Vector3;
  cols: number;
  rows: number;
  p: Float32Array;
  old: Float32Array;
  pin: Uint8Array;
  rest: { a: number; b: number; l: number }[];
  g: BufferGeometry;
};

export class Goal {
  readonly group = new Group();
  readonly frame: Mesh;
  private panels: Panel[] = [];
  private stir = 0;

  constructor(look: Look) {
    const wood = paint(look.dark ? mix(look.paper, look.ink, 0.12) : look.paper),
      { w, h, d, r } = GOAL,
      parts: Part[] = [];
    const rod = (a: Vector3, b: Vector3, rad: number) => {
      const v = b.clone().sub(a),
        l = v.length();
      const m = new Matrix4().makeTranslation(0, 0, 0);
      const g = new CylinderGeometry(rad, rad, l, 10);
      g.translate(0, l / 2, 0);
      const up = new Vector3(0, 1, 0),
        q = v.normalize();
      const ax = new Vector3().crossVectors(up, q),
        an = Math.acos(up.dot(q));
      if (ax.length() > 1e-5) m.makeRotationAxis(ax.normalize(), an);
      m.setPosition(a);
      parts.push({ g, m, c: wood });
    };
    const x = w / 2,
      L = Math.hypot(h, d);
    // Made by hand, so not quite straight.
    rod(new Vector3(-x, 0, 0), new Vector3(-x - 0.015, h + r, 0), r);
    rod(new Vector3(x, 0, 0), new Vector3(x + 0.02, h + r, 0.01), r);
    rod(new Vector3(-x - 0.12, h, 0), new Vector3(x + 0.14, h + 0.02, 0.005), r * 0.96);
    for (const s of [-1, 1]) {
      rod(new Vector3(s * x, h - 0.02, 0), new Vector3(s * x, 0.02, -d), r * 0.5);
      rod(new Vector3(s * x, 0.02, 0), new Vector3(s * x, 0.02, -d), r * 0.4);
    }
    rod(new Vector3(-x, 0.02, -d), new Vector3(x, 0.02, -d), r * 0.4);
    this.frame = new Mesh(merge(parts), toon({ vertexColors: true }, { rim: 0.4, uniforms: { rust: { value: paint(mix(look.earth[1], look.ink, 0.3)) } }, head: `uniform vec3 rust;${NOISE}`, color: `float w=n2(vec2(vAt.x*4.+vAt.z*3.,vAt.y*2.6))*.6+n2(vec2(vAt.x*17.+vAt.z*13.,vAt.y*11.))*.4;float m=smoothstep(.60,.70,w+.16*smoothstep(.7,.0,vAt.y));diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.2*w),rust*(.7+.6*n2(vAt.xy*40.)),m);diffuseColor.rgb=mix(diffuseColor.rgb,rust,smoothstep(.35,.0,vAt.y)*.45);` }));
    this.group.add(this.frame);

    const tex = canvasTexture(128, 128, (g) => {
      g.clearRect(0, 0, 128, 128);
      g.strokeStyle = '#fff';
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (const [a, b, c, e] of [
        [-8, -8, 136, 136],
        [136, -8, -8, 136],
      ]) {
        g.beginPath();
        g.moveTo(a, b);
        g.lineTo(c, e);
        g.stroke();
      }
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(64, 64, 8, 0, 7);
      g.fill();
    });
    tex.wrapS = tex.wrapT = RepeatWrapping;
    const mat = toon(
      { map: tex, transparent: true, side: DoubleSide, depthWrite: false, color: paint(look.paper), opacity: look.dark ? 0.8 : 0.92 },
      { rim: 0.2 },
    );
    // The slope at the back, then the two sides.
    this.panels.push(
      this.panel(
        new Vector3(0, d / L, -h / L),
        21,
        11,
        (u, v, o) => o.set((u * 2 - 1) * x, h * (1 - v), -d * v),
        (i, j) => j === 0 || j === 10 || i === 0 || i === 20,
        w,
        Math.hypot(h, d),
      ),
    );
    for (const s of [-1, 1])
      this.panels.push(
        this.panel(
          new Vector3(s, 0, 0),
          8,
          11,
          (u, v, o) => o.set(s * x, h * (1 - v), -d * v * u),
          (i, j) => i === 0 || j === 0 || j === 10 || i === 7,
          d,
          h,
        ),
      );
    for (const p of this.panels) {
      const m = new Mesh(p.g, mat);
      m.renderOrder = 20;
      m.frustumCulled = false;
      this.group.add(m);
    }
    for (let i = 0; i < 90; i++) this.tick(1 / 60);
  }

  private panel(
    out: Vector3,
    cols: number,
    rows: number,
    put: (u: number, v: number, o: Vector3) => Vector3,
    pinned: (i: number, j: number) => boolean,
    across: number,
    down: number,
  ): Panel {
    const n = cols * rows,
      p = new Float32Array(n * 3),
      uv = new Float32Array(n * 2),
      pin = new Uint8Array(n),
      idx: number[] = [],
      rest: Panel['rest'] = [],
      o = new Vector3();
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        put(i / (cols - 1), j / (rows - 1), o).toArray(p, k * 3);
        uv[k * 2] = (i / (cols - 1)) * across * 5.6;
        uv[k * 2 + 1] = (j / (rows - 1)) * down * 5.6;
        pin[k] = pinned(i, j) ? 1 : 0;
        if (i + 1 < cols && j + 1 < rows) idx.push(k, k + 1, k + cols, k + 1, k + cols + 1, k + cols);
      }
    const tie = (a: number, b: number) =>
      rest.push({ a, b, l: Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]) * 1.07 });
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const k = j * cols + i;
        if (i + 1 < cols) tie(k, k + 1);
        if (j + 1 < rows) tie(k, k + cols);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return { out, cols, rows, p, old: p.slice(), pin, rest, g };
  }

  /** Moves the net. The ball that is in it carries it along, and the points around follow. */
  tick(dt: number, ball?: { p: Vector3; r: number }) {
    const near = ball && ball.p.z < 0.3 && ball.p.z > -GOAL.d - 1.4 && Math.abs(ball.p.x) < GOAL.w / 2 + 1.2 && ball.p.y < GOAL.h + 0.9;
    if (near) this.stir = 2.6;
    this.stir -= dt;
    if (this.stir < 0 && !near) return;
    // As long for each small step at 30 pictures a second as at 60, or the net would hang otherwise.
    const all = Math.min(dt, 1 / 20),
      steps = Math.max(2, Math.ceil(all * 120 - 1e-6)),
      h = all / steps,
      R = ball ? ball.r * 1.35 : 0;
    for (let s = 0; s < steps; s++)
      for (const n of this.panels) {
        const { p, old, pin, rest, out } = n,
          slow = 0.965 ** (h * 120);
        for (let k = 0; k < pin.length; k++) {
          if (pin[k]) continue;
          const i = k * 3;
          for (let a = 0; a < 3; a++) {
            const v = (p[i + a] - old[i + a]) * slow;
            old[i + a] = p[i + a];
            p[i + a] += v + (a === 1 ? -4.5 * h * h : 0);
          }
        }
        if (near)
          for (let k = 0; k < pin.length; k++) {
            if (pin[k]) continue;
            const i = k * 3,
              dx = p[i] - ball.p.x,
              dy = p[i + 1] - ball.p.y,
              dz = p[i + 2] - ball.p.z,
              deep = dx * out.x + dy * out.y + dz * out.z,
              side = Math.hypot(dx - deep * out.x, dy - deep * out.y, dz - deep * out.z);
            if (side < R + 0.12) {
              const need = Math.sqrt(Math.max(0, (R + 0.12) ** 2 - side * side)) * 0.9 - 0.05 - deep;
              if (need > 0) {
                p[i] += out.x * need;
                p[i + 1] += out.y * need;
                p[i + 2] += out.z * need;
              }
            }
          }
        for (let it = 0; it < 4; it++)
          for (const { a, b, l } of rest) {
            const i = a * 3,
              j = b * 3,
              dx = p[j] - p[i],
              dy = p[j + 1] - p[i + 1],
              dz = p[j + 2] - p[i + 2],
              d = Math.hypot(dx, dy, dz);
            if (d <= l) continue;
            const f = (d - l) / d,
              wa = pin[a] ? 0 : pin[b] ? 1 : 0.5,
              wb = pin[b] ? 0 : pin[a] ? 1 : 0.5;
            p[i] += dx * f * wa;
            p[i + 1] += dy * f * wa;
            p[i + 2] += dz * f * wa;
            p[j] -= dx * f * wb;
            p[j + 1] -= dy * f * wb;
            p[j + 2] -= dz * f * wb;
          }
        for (let k = 0; k < pin.length; k++) if (p[k * 3 + 1] < 0.02) p[k * 3 + 1] = 0.02;
        (n.g.getAttribute('position') as BufferAttribute).needsUpdate = true;
      }
    for (const n of this.panels) n.g.computeVertexNormals();
  }
}
