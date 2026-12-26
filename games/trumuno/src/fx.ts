// Everything light: the line that is drawn, the tail of the ball, dust, paper
// diamonds in the air and the specks that float in the sun.
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  Quaternion,
  RingGeometry,
  ShaderMaterial,
  Shape,
  ShapeGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import { mix } from '../../sdk/color';
import { paint, type Look } from './look';
import { at, type Path } from './path';
import { clamp, lerp, random, smooth } from './shape';
import { shared } from './toon';

const END = '\n#include <colorspace_fragment>\n}';
const A = new Vector3(),
  B = new Vector3(),
  S = new Vector3();

/** A ribbon that always turns its face to the eye. */
class Strip {
  readonly mesh: Mesh;
  private p: Float32Array;
  private g = new BufferGeometry();
  constructor(
    private n: number,
    mat: ShaderMaterial,
    private flat = false,
  ) {
    this.p = new Float32Array(n * 6);
    const u = new Float32Array(n * 4),
      idx: number[] = [];
    for (let i = 0; i < n; i++) {
      u.set([i / (n - 1), -1, i / (n - 1), 1], i * 4);
      if (i + 1 < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    this.g.setAttribute('position', new BufferAttribute(this.p, 3));
    this.g.setAttribute('uv', new BufferAttribute(u, 2));
    this.g.setIndex(idx);
    this.mesh = new Mesh(this.g, mat);
    this.mesh.frustumCulled = false;
  }
  set(point: (i: number, o: Vector3) => Vector3, width: (u: number) => number, eye: Vector3) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      point(i, A);
      point(Math.min(n - 1, i + 1), B);
      point(Math.max(0, i - 1), S);
      B.sub(S);
      if (this.flat) S.set(-B.z, 0, B.x);
      else S.copy(A).sub(eye).cross(B);
      S.setLength(width(i / (n - 1)) / 2 || 1e-5);
      this.p[i * 6] = A.x - S.x;
      this.p[i * 6 + 1] = A.y - S.y;
      this.p[i * 6 + 2] = A.z - S.z;
      this.p[i * 6 + 3] = A.x + S.x;
      this.p[i * 6 + 4] = A.y + S.y;
      this.p[i * 6 + 5] = A.z + S.z;
    }
    (this.g.getAttribute('position') as BufferAttribute).needsUpdate = true;
  }
}
const ribbon = (frag: string, uniforms: Record<string, { value: unknown }>, depthTest = false) =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest,
    side: DoubleSide,
    uniforms: { ...uniforms, uTime: shared.uTime },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float uTime;${frag}${END}`,
  });

type Speck = { p: Vector3; v: Vector3; t: number; T: number; s: number; grow: number; a: number };

export class Fx {
  readonly group = new Group();
  private line: Strip;
  private under: Strip;
  private ring: Mesh;
  private lineU: Record<string, { value: unknown }>;
  private ringU: Record<string, { value: unknown }>;
  private tail: Strip;
  private tailU = { c: { value: new Color() }, d: { value: new Color() }, a: { value: 0 } };
  private past: Vector3[] = Array.from({ length: 26 }, () => new Vector3());
  private dust: Speck[] = [];
  private dustG = new BufferGeometry();
  private dustP = new Float32Array(140 * 3);
  private dustA = new Float32Array(140 * 2);
  private next = 0;
  private bits: InstancedMesh;
  private paper: { p: Vector3; v: Vector3; q: Vector3; w: Vector3; t: number; s: number }[] = [];
  private o = new Object3D();
  private shown = 0;
  private real = 0;
  clock = { value: 0 };
  private scale = { value: 800 };

  constructor(look: Look) {
    const paper = paint(look.paper),
      main = paint(look.main),
      gold = paint(look.gold);
    // The line: paper outside, the colour of the theme inside, and arrows that run to the end.
    this.lineU = { c: { value: main }, p: { value: paper }, g: { value: gold }, a: { value: 0 }, len: { value: 10 }, clock: this.clock };
    this.line = new Strip(
      54,
      ribbon(
        'uniform vec3 c,p,g;uniform float a,len,clock;void main(){float s=abs(u.y);float w=fwidth(s)+.02;float out0=smoothstep(1.,1.-w*1.5,s);float in0=smoothstep(.62+w,.62-w,s);float k=fract(u.x*len*.62+s*.32-clock*1.7);float arrow=smoothstep(.0,.08,k)*smoothstep(.46,.38,k);vec3 col=mix(p,mix(c,p,arrow*.9),in0);float al=out0*a*smoothstep(0.,.09,u.x);gl_FragColor=vec4(col,al);',
        this.lineU,
      ),
    );
    this.line.mesh.renderOrder = 70;
    this.under = new Strip(
      54,
      ribbon(
        'uniform float a;void main(){float s=abs(u.y);gl_FragColor=vec4(.05,.02,.03,a*.26*smoothstep(1.,.3,s)*smoothstep(0.,.12,u.x));',
        { a: this.lineU.a },
        true,
      ),
      true,
    );
    this.under.mesh.renderOrder = 4;
    this.ringU = { c: { value: main }, p: { value: paper }, a: this.lineU.a, clock: this.clock };
    this.ring = new Mesh(
      new PlaneGeometry(1, 1),
      ribbon(
        'uniform vec3 c,p;uniform float a,clock;void main(){vec2 q=u*2.-1.;float r=length(q);float w=fwidth(r)*1.4;float k=.62+.05*sin(clock*7.);float r1=smoothstep(.17+w,.17,abs(r-k));float r2=smoothstep(.085+w,.085,abs(r-k));float d=smoothstep(.2+w,.2,r);float d2=smoothstep(.12+w,.12,r);vec3 col=mix(p,c,max(r2,d2));gl_FragColor=vec4(col,max(r1,d)*a);',
        this.ringU,
      ),
    );
    this.ring.renderOrder = 71;
    this.tailU.c.value.copy(paper);
    this.tailU.d.value.copy(look.dark ? gold : main);
    this.tail = new Strip(
      26,
      ribbon(
        'uniform vec3 c,d;uniform float a;void main(){float s=abs(u.y);float f=u.x*u.x;gl_FragColor=vec4(mix(d,c,smoothstep(.35,1.,u.x)*.85),a*f*smoothstep(1.,.25,s)*.82);',
        this.tailU,
        true,
      ),
    );
    this.tail.mesh.renderOrder = 30;

    this.dustG.setAttribute('position', new BufferAttribute(this.dustP, 3));
    this.dustG.setAttribute('of', new BufferAttribute(this.dustA, 2));
    const dust = new Points(
      this.dustG,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { c: { value: paint(mix(look.earth[2], look.dark ? look.haze : look.paper, look.dark ? 0.15 : 0.32)) }, scale: this.scale },
        vertexShader:
          'attribute vec2 of;varying float a;uniform float scale;void main(){a=of.y;vec4 e=modelViewMatrix*vec4(position,1.);gl_PointSize=min(of.x*scale/max(-e.z,.2),420.);gl_Position=projectionMatrix*e;}',
        fragmentShader: `varying float a;uniform vec3 c;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);float k=smoothstep(1.,.1,r)*(.8+.2*sin(q.x*5.+a*30.)*sin(q.y*6.));gl_FragColor=vec4(c*(1.+.12*-q.y),k*a);${END}`,
      }),
    );
    dust.frustumCulled = false;
    dust.renderOrder = 28;
    for (let i = 0; i < 140; i++) this.dust.push({ p: new Vector3(0, -9, 0), v: new Vector3(), t: 9, T: 1, s: 0, grow: 1, a: 0 });

    // Paper cut in diamonds, the shape painted on the wall.
    const d = new Shape();
    d.moveTo(0, 0.062);
    d.lineTo(0.042, 0);
    d.lineTo(0, -0.062);
    d.lineTo(-0.042, 0);
    this.bits = new InstancedMesh(new ShapeGeometry(d), new MeshBasicMaterial({ side: DoubleSide }), 190);
    this.bits.frustumCulled = false;
    this.bits.count = 0;
    const cs = [look.gold, look.main, look.paper, mix(look.gold, look.main, 0.5)];
    for (let i = 0; i < 190; i++) {
      this.bits.setColorAt(i, paint(cs[i % 4]));
      this.paper.push({ p: new Vector3(0, -9, 0), v: new Vector3(), q: new Vector3(), w: new Vector3(), t: 99, s: 1 });
    }

    // Specks of dust in the sun, or fireflies at night.
    const r = random(3),
      n = look.dark ? 46 : 90,
      mp = new Float32Array(n * 3),
      ms = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      mp.set([(r() - 0.5) * 13, 0.3 + r() * r() * 4.6, -1 + r() * 26], i * 3);
      ms.set([0.4 + r(), r() * 40], i * 2);
    }
    const mg = new BufferGeometry();
    mg.setAttribute('position', new BufferAttribute(mp, 3));
    mg.setAttribute('of', new BufferAttribute(ms, 2));
    const motes = new Points(
      mg,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { c: { value: paint(look.dark ? look.gold : look.disc) }, uTime: shared.uTime, scale: this.scale },
        vertexShader:
          'attribute vec2 of;varying float a;uniform float uTime,scale;void main(){vec3 p=position;float t=uTime*.35+of.y;p+=vec3(sin(t*1.3)*.5,sin(t*.9+2.)*.3,cos(t*1.1)*.5);vec4 e=modelViewMatrix*vec4(p,1.);a=(.35+.65*pow(.5+.5*sin(t*3.),2.))*smoothstep(.6,2.2,-e.z)*smoothstep(24.,9.,-e.z);gl_PointSize=min(.032*of.x*scale/max(-e.z,.3),26.);gl_Position=projectionMatrix*e;}',
        fragmentShader: `varying float a;uniform vec3 c;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(c,smoothstep(1.,.0,r)*a*${look.dark ? '.8' : '.62'});${END}`,
      }),
    );
    motes.frustumCulled = false;
    motes.renderOrder = 50;
    this.group.add(this.under.mesh, this.line.mesh, this.ring, this.tail.mesh, dust, this.bits, motes);
  }

  size(h: number, fov: number) {
    this.scale.value = h / (2 * Math.tan((fov * Math.PI) / 360));
  }

  /** Shows the way the ball will take, up to `u` of it, or takes it away. */
  draw(p: Path | null, cam: PerspectiveCamera, u = 1) {
    this.shown = p ? 1 : 0;
    if (!p) return;
    const eye = A.setFromMatrixPosition(cam.matrixWorld).clone(),
      L = Math.hypot(p.b.x - p.a.x, p.b.z - p.a.z);
    this.lineU.len.value = L;
    const to = Math.min(u, 1 - (p.kind === 'shot' ? Math.min(0.12, 0.2 / L) : 0));
    this.line.set(
      (i, o) => at(p, (i / 53) * to, o),
      (u) => {
        const d = at(p, u, B).distanceTo(eye);
        return (0.052 + 0.0175 * d) * lerp(1, 0.8, u);
      },
      eye,
    );
    this.under.set(
      (i, o) => at(p, (i / 53) * u, o).setY(0.03),
      () => 0.2,
      eye,
    );
    this.ring.position.copy(p.b);
    const d = p.b.distanceTo(eye);
    if (p.kind === 'shot') {
      this.ring.quaternion.copy(cam.quaternion);
      this.ring.position.z += 0.06;
      this.ring.scale.setScalar(0.28 + d * 0.021);
    } else {
      this.ring.quaternion.setFromAxisAngle(A.set(1, 0, 0), -Math.PI / 2);
      this.ring.position.y = 0.05;
      this.ring.scale.setScalar(p.kind === 'pass' ? 1.7 : 0.9);
    }
    this.ring.scale.multiplyScalar(Math.max(0.001, smooth(0.86, 1, u)));
  }

  puff(at0: Vector3, n: number, k: number, along?: Vector3) {
    for (let i = 0; i < n; i++) {
      const s = this.dust[this.next++ % this.dust.length],
        a = Math.random() * 6.28,
        v = Math.random() * k;
      s.p.set(at0.x + (Math.random() - 0.5) * 0.16, 0.05 + Math.random() * 0.08, at0.z + (Math.random() - 0.5) * 0.16);
      s.v.set(Math.cos(a) * v, 0.35 + Math.random() * 0.8 * k, Math.sin(a) * v);
      if (along) s.v.addScaledVector(along, 0.6 + Math.random());
      s.t = 0;
      s.T = 0.55 + Math.random() * 0.75;
      s.s = 0.12 + Math.random() * 0.2 * k;
      s.grow = 1.5 + Math.random() * 1.7;
      s.a = 0.32 + Math.random() * 0.22;
    }
  }
  /** Paper thrown in the air from both sides of a place. */
  party(x: number, y: number, z: number) {
    this.paper.forEach((b, i) => {
      const s = i % 2 ? 1 : -1;
      b.p.set(x + s * (2.4 + Math.random() * 1.2), y + Math.random() * 0.6, z + (Math.random() - 0.5) * 2.4);
      b.v.set(-s * (0.6 + Math.random() * 2.6), 3.4 + Math.random() * 4.2, (Math.random() - 0.3) * 2.4);
      b.q.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      b.w.set(4 + Math.random() * 9, 3 + Math.random() * 7, 2 + Math.random() * 5);
      b.t = -Math.random() * 0.25;
      b.s = 0.75 + Math.random() * 0.75;
    });
    this.bits.count = this.paper.length;
  }
  /** Everything in the air is gone, for a new try. */
  clear(ball: Vector3) {
    this.past.forEach((p) => p.copy(ball));
    this.tailU.a.value = 0;
    this.dust.forEach((s) => {
      s.t = 9;
    });
    this.bits.count = 0;
  }

  tick(dt: number, real: number, ball: Vector3, fast: number, eye: Vector3) {
    this.real += real;
    this.clock.value = this.real;
    const a = this.lineU.a as { value: number };
    a.value += (this.shown - a.value) * (1 - Math.exp(-real * (this.shown ? 26 : 12)));
    this.line.mesh.visible = this.under.mesh.visible = this.ring.visible = a.value > 0.01;
    // The tail keeps its length in metres, whatever the pace of time.
    const p = this.past;
    if (ball.distanceTo(p[25]) > 0.001) {
      p[25].copy(ball);
      for (let i = 24; i >= 0; i--) {
        const far = 0.17,
          d = p[i].distanceTo(p[i + 1]);
        if (d > far) p[i].lerp(p[i + 1], 1 - far / d);
      }
    }
    const t = this.tailU.a;
    t.value += (smooth(7, 15, fast) - t.value) * (1 - Math.exp(-real * 9));
    this.tail.mesh.visible = t.value > 0.02;
    if (this.tail.mesh.visible)
      this.tail.set(
        (i, o) => o.copy(p[i]),
        (u) => 0.03 + 0.2 * u,
        eye,
      );
    let live = false;
    this.dust.forEach((s, i) => {
      s.t += dt;
      const u = s.t / s.T;
      if (u < 1) {
        live = true;
        s.v.multiplyScalar(Math.exp(-dt * 3.4));
        s.p.addScaledVector(s.v, dt);
        s.p.x += 0.25 * dt;
        this.dustP.set([s.p.x, s.p.y, s.p.z], i * 3);
        this.dustA[i * 2] = s.s * (1 + s.grow * Math.sqrt(u)) * 2;
        this.dustA[i * 2 + 1] = s.a * smooth(0, 0.08, u) * (1 - u) ** 1.4;
      } else this.dustA[i * 2 + 1] = 0;
    });
    this.dustG.getAttribute('position').needsUpdate = this.dustG.getAttribute('of').needsUpdate = true;
    void live;
    if (this.bits.count) {
      let up = 0;
      this.paper.forEach((b, i) => {
        b.t += dt;
        if (b.t > 0 && b.p.y > 0.015) {
          up++;
          b.v.y -= 6.4 * dt;
          const f = Math.exp(-dt * 2.1);
          b.v.multiplyScalar(f);
          b.p.addScaledVector(b.v, dt);
          b.p.x += Math.sin(b.t * 5 + i) * 0.5 * dt;
          b.q.addScaledVector(b.w, dt);
          if (b.p.y <= 0.015) {
            b.p.y = 0.015;
            b.q.set(-Math.PI / 2, 0, b.q.z);
          }
        }
        const o = this.o;
        o.position.copy(b.p);
        o.rotation.set(b.q.x, b.q.y, b.q.z);
        o.scale.setScalar(b.t > 0 ? b.s : 0);
        o.updateMatrix();
        this.bits.setMatrixAt(i, o.matrix);
      });
      this.bits.instanceMatrix.needsUpdate = true;
      void up;
    }
  }
}
void Quaternion;
void Matrix4;
void RingGeometry;
void clamp;
