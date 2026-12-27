// Dust from the wheels, smoke from tyres, sparks from the rail, and the marks that stay on the road.
import { BufferAttribute, BufferGeometry, CanvasTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3, type Camera } from 'three';
import { GOLD, HAZE, SUN } from './air';
import type { Car } from './drive';
import { AXLES } from './shape';

const MOST = 420;

/** Soft puffs that always look at the eye, lit from where the sun is. */
export class Dust {
  readonly mesh: Mesh;
  private at = new Float32Array(MOST * 4);
  private look = new Float32Array(MOST * 4);
  private v = new Float32Array(MOST * 3);
  private life = new Float32Array(MOST);
  private lasts = new Float32Array(MOST);
  private next = 0;
  private a1: InstancedBufferAttribute;
  private a2: InstancedBufferAttribute;

  constructor() {
    const g = new InstancedBufferGeometry(),
      q = new PlaneGeometry(1, 1);
    g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('uv', q.getAttribute('uv'));
    g.setIndex(q.getIndex());
    this.a1 = new InstancedBufferAttribute(this.at, 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.a2 = new InstancedBufferAttribute(this.look, 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    g.setAttribute('at', this.a1);
    g.setAttribute('look', this.a2);
    const puff = document.createElement('canvas');
    puff.width = puff.height = 128;
    const c = puff.getContext('2d')!;
    // A cloud of many small ones, so that it has a rough edge.
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      const a = r() * 6.283,
        d = Math.pow(r(), 0.7) * 36,
        s = 10 + r() * 18,
        x = 64 + Math.cos(a) * d,
        y = 64 + Math.sin(a) * d,
        l = c.createRadialGradient(x, y, 0, x, y, s),
        k = 130 + r() * 125;
      l.addColorStop(0, `rgba(${k},${k},${k},.17)`);
      l.addColorStop(1, `rgba(${k},${k},${k},0)`);
      c.fillStyle = l;
      c.fillRect(0, 0, 128, 128);
    }
    this.mesh = new Mesh(
      g,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
        uniforms: { map: { value: new CanvasTexture(puff) } },
        vertexShader: `attribute vec4 at; attribute vec4 look; varying vec2 vUv; varying vec4 vLook; varying float vNear; varying vec3 vDir;
void main() { vUv = uv; vLook = look;
  vec4 p = viewMatrix * vec4(at.xyz, 1.0); float c = cos(look.y), s = sin(look.y);
  p.xy += mat2(c, s, -s, c) * position.xy * at.w; vNear = smoothstep(0.6, 3.0, -p.z);
  vDir = (vec4(p.xyz, 0.0) * viewMatrix).xyz;
  gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec4 vLook; varying float vNear; varying vec3 vDir;
void main() { vec4 t = texture2D(map, vUv);
  if (vLook.w > 0.5) { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.55, 0.16) * 14.0, smoothstep(1.0, 0.2, d) * vLook.x); return; }
  float m = max(dot(normalize(vDir), vec3(${SUN.x.toFixed(4)}, ${SUN.y.toFixed(4)}, ${SUN.z.toFixed(4)})), 0.0);
  vec3 earth = mix(vec3(0.62, 0.62, 0.64), vec3(0.62, 0.43, 0.27), vLook.z);
  vec3 lit = earth * (vec3(0.62, 0.66, 0.76) * 0.85 + vec3(1.5, 1.08, 0.70) * (0.45 + 2.2 * pow(m, 4.0)) * (0.35 + t.r));
  gl_FragColor = vec4(lit, t.a * vLook.x * vNear); }`,
      }),
    );
    void HAZE;
    void GOLD;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
  }

  private add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, thick: number, lasts: number, earth: number, spark = 0) {
    const i = this.next;
    this.next = (i + 1) % MOST;
    this.at.set([x, y, z, size], i * 4);
    this.look.set([thick, Math.random() * 6.28, earth, spark], i * 4);
    this.v.set([vx, vy, vz], i * 3);
    this.life[i] = this.lasts[i] = lasts;
  }

  private owed = new Map<Car, number>();
  /** What a car throws up in this time. */
  from(c: Car, dt: number, near: boolean) {
    const smoke = c.slide > 0.28 ? (c.slide - 0.28) * 55 : 0,
      earth = c.rough * Math.min(c.fwd / 10, 1) * 60 + Math.max(0, c.fwd - 14) * 0.45;
    let n = (this.owed.get(c) ?? 0) + (smoke + earth) * dt * (near ? 1 : 0.5);
    const sin = Math.sin(c.yaw),
      cos = Math.cos(c.yaw),
      vx = sin * c.fwd + cos * c.side,
      vz = -cos * c.fwd + sin * c.side;
    while (n >= 1) {
      n--;
      const s = Math.random() < 0.5 ? 1 : -1,
        back = -AXLES.rear + 0.25,
        x = c.x + cos * s * AXLES.wide - sin * back,
        z = c.z + sin * s * AXLES.wide + cos * back,
        dirt = Math.random() * (smoke + earth) < earth ? 1 : 0,
        k = 0.22 + Math.random() * 0.25,
        much = dirt ? 0.055 + 0.42 * c.rough : 0.10 + 0.22 * c.slide;
      this.add(x, c.y + 0.12, z, vx * k + (Math.random() - 0.5) * 1.6, 0.4 + Math.random() * (0.9 + c.rough), vz * k + (Math.random() - 0.5) * 1.6, 0.7 + Math.random() * 0.6, much, 1.1 + Math.random() * 1.3, dirt * (0.75 + 0.25 * Math.random()));
    }
    this.owed.set(c, n);
  }

  sparks(c: Car, side: number, hard: number) {
    const sin = Math.sin(c.yaw),
      cos = Math.cos(c.yaw);
    for (let i = 0; i < 10 + hard * 26; i++) {
      const f = 1.6 - Math.random() * 3;
      this.add(c.x + cos * side * 0.95 + sin * f, c.y + 0.35 + Math.random() * 0.3, c.z + sin * side * 0.95 - cos * f, sin * c.fwd * (0.5 + Math.random() * 0.5) - cos * side * Math.random() * 4, 1 + Math.random() * 3.6, -cos * c.fwd * (0.5 + Math.random() * 0.5) - sin * side * Math.random() * 4, 0.035 + Math.random() * 0.03, 1, 0.25 + Math.random() * 0.4, 0, 1);
    }
  }

  tick(dt: number) {
    for (let i = 0; i < MOST; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const q = i * 4,
        w = i * 3,
        spark = this.look[q + 3] > 0.5,
        drag = Math.exp(-(spark ? 0.8 : 2.1) * dt);
      if (this.life[i] <= 0) {
        this.at[q + 3] = 0;
        continue;
      }
      this.v[w] *= drag;
      this.v[w + 2] *= drag;
      this.v[w + 1] = spark ? this.v[w + 1] - 9.8 * dt : this.v[w + 1] * drag + 0.25 * dt;
      for (let k = 0; k < 3; k++) this.at[q + k] += this.v[w + k] * dt;
      if (!spark) {
        this.at[q + 3] += (1.9 + this.look[q + 2] * 0.9) * dt;
        const t = this.life[i] / this.lasts[i];
        this.look[q] *= t < 0.7 ? Math.exp(-2.6 * dt) : 1;
        this.look[q + 1] += dt * 0.25;
      } else this.look[q] = Math.min(1, this.life[i] * 6);
    }
    this.a1.needsUpdate = this.a2.needsUpdate = true;
  }
}

/** Rubber left on the road by who slides or brakes. */
export class Marks {
  readonly mesh: Mesh;
  private n = 1200;
  private next = 0;
  private pos: BufferAttribute;
  private dark: BufferAttribute;
  private last = new Map<string, [Vector3, Vector3]>();

  constructor() {
    const g = new BufferGeometry();
    this.pos = new BufferAttribute(new Float32Array(this.n * 12), 3).setUsage(DynamicDrawUsage) as BufferAttribute;
    this.dark = new BufferAttribute(new Float32Array(this.n * 16), 4).setUsage(DynamicDrawUsage) as BufferAttribute;
    const ix: number[] = [];
    for (let i = 0; i < this.n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.dark);
    g.setIndex(ix);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, side: 2, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    this.mesh.frustumCulled = false;
  }

  from(c: Car) {
    const much = Math.min(1, c.slide * 1.3) * (1 - c.rough * 0.7),
      sin = Math.sin(c.yaw),
      cos = Math.cos(c.yaw);
    for (const s of [1, -1]) {
      const key = `${c.who} ${s}`,
        was = this.last.get(key);
      if (much < 0.12) {
        this.last.delete(key);
        continue;
      }
      const x = c.x + cos * s * AXLES.wide + sin * AXLES.rear,
        z = c.z + sin * s * AXLES.wide - cos * AXLES.rear,
        p = c.at,
        lift = (dx: number, dz: number) => c.y + 0.022 + (dx * -p.tz + dz * p.tx) * p.bank + (dx * p.tx + dz * p.tz) * p.ty,
        a = new Vector3(x - cos * 0.11, lift(x - cos * 0.11 - c.x, z - sin * 0.11 - c.z), z - sin * 0.11),
        b = new Vector3(x + cos * 0.11, lift(x + cos * 0.11 - c.x, z + sin * 0.11 - c.z), z + sin * 0.11);
      if (was) {
        if (a.distanceToSquared(was[0]) < 0.09) continue;
        const i = this.next;
        this.next = (i + 1) % this.n;
        [was[0], was[1], a, b].forEach((v, k) => {
          this.pos.setXYZ(i * 4 + k, v.x, v.y, v.z);
          this.dark.setXYZW(i * 4 + k, 0.012, 0.011, 0.011, much * 0.62);
        });
        this.pos.needsUpdate = this.dark.needsUpdate = true;
      }
      this.last.set(key, [a, b]);
    }
  }
}
export type Eye = Camera;
