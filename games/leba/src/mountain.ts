// The mountain, the road and what stands beside it.
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  Sphere,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from 'three';
import { patch, put, shaded, SUN } from './air';
import type { Files } from './files';
import { clamp, lerp, type Way } from './way';

const tiled = (t: Texture, colour = false, aniso = 8) => {
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = aniso;
  if (colour) t.colorSpace = SRGBColorSpace;
  return t;
};

/** The sky as it was photographed. Its bright parts are kept: a pixel is (light / 12) ^ (1 / 2.2). */
export const LIGHT = 'vec3 light(vec4 c) { return pow(c.rgb, vec3(2.2)) * 12.0; }';
export function makeSky(t: Texture): Mesh {
  t.wrapS = RepeatWrapping;
  const m = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    uniforms: { map: { value: t } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.999999; }',
    fragmentShader: `uniform sampler2D map; varying vec3 d; ${LIGHT}
void main() {
  vec3 w = normalize(d);
  vec2 uv = vec2(atan(w.x, -w.z) / 6.2831853 + 0.5, 1.0 - (0.5 - asin(clamp(w.y, -1.0, 1.0)) / 3.14159265) / 0.54);
  // Across the seam the picture must not be read from far away.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
  vec3 c = light(textureGrad(map, vec2(uv.x, max(uv.y, 0.002)), dx, dy));
  float m = max(dot(w, vec3(${SUN.x.toFixed(5)}, ${SUN.y.toFixed(5)}, ${SUN.z.toFixed(5)})), 0.0);
  c += vec3(1.0, 0.80, 0.50) * (smoothstep(0.99955, 0.99985, m) * 60.0 + pow(m, 900.0) * 6.0 + pow(m, 60.0) * 0.7);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const o = new Mesh(new SphereGeometry(10, 40, 20), m);
  o.frustumCulled = false;
  o.renderOrder = 9;
  return o;
}

let NOISE = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return vnoise(p) * 0.55 + vnoise(p * 2.1 + 7.3) * 0.28 + vnoise(p * 4.3 + 1.7) * 0.17; }`;
/** Said before anything is made: stains with less in them, for a phone that counts every point. */
export function lighter() {
  NOISE = NOISE.replace(/float fbm.*/, 'float fbm(vec2 p) { return vnoise(p) * 0.64 + vnoise(p * 2.1 + 7.3) * 0.36; }');
}

type Lot = { mesh: Mesh; at: Vector3; r: number; from: number; to: number; many?: number[] };
/** So far one goes before it is looked at again what is near. */
const STRIDE = 40;
/** Thousands of pieces that never move. Only what is near is in the picture at all: three.js asks each one in it where it is, every time. */
class Near {
  readonly group = new Group();
  private near: Lot[] = [];
  private seen = new Vector3(1e9, 0, 0);
  private reach = 0;
  private many = -1;

  constructor(private lots: Lot[]) {
    this.group.matrixAutoUpdate = false;
    for (const { mesh } of lots) {
      mesh.matrixAutoUpdate = false;
      mesh.parent = this.group;
    }
  }
  look(eye: Vector3, reach: number, many: number) {
    if (many !== this.many) {
      this.many = many;
      // Those that stay with fewer come first in a lot.
      for (const l of this.lots) if (l.many) (l.mesh as InstancedMesh).count = l.many.filter((v) => v <= many).length;
    }
    if (reach !== this.reach || eye.distanceTo(this.seen) > STRIDE) {
      this.reach = reach;
      this.seen.copy(eye);
      this.near = this.lots.filter((l) => l.at.distanceTo(eye) - l.r * 0.8 < l.to * reach + STRIDE);
      this.group.children = this.near.map((l) => l.mesh);
    }
    for (const l of this.near) {
      // To the nearest side of the lot, or a large one would change in front of the eye.
      const d = l.at.distanceTo(eye) - l.r * 0.8;
      l.mesh.visible = d >= l.from * reach && d < l.to * reach && (l.mesh as InstancedMesh).count !== 0;
    }
  }
}

export function makeLand(f: Files, way: Way): Group {
  const { points: n, lo, hi, chunks } = way.f,
    { point, index } = f.land,
    where = new Uint16Array(point),
    P = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) {
    const k = i % 3;
    const at = ((i / 3) | 0) * 8;
    P[i] = lo[k] + ((where[at + k] * 32 + ((where[at + 3] >> (5 * k)) & 31)) / 2097151) * (hi[k] - lo[k]);
  }
  const position = new BufferAttribute(P, 3),
    normal = new InterleavedBufferAttribute(new InterleavedBuffer(new Int8Array(point), 16), 3, 8, true),
    about = new InterleavedBufferAttribute(new InterleavedBuffer(new Uint8Array(point), 16), 4, 12, true);
  const { rock, earth, sand } = f.skins;
  for (const s of [rock, earth, sand]) {
    tiled(s.c, true);
    tiled(s.n);
  }
  const m = patch(new MeshStandardMaterial({ name: 'land', roughness: 1 }), {
    key: 'land',
    uniforms: { rockC: { value: rock.c }, rockN: { value: rock.n }, earthC: { value: earth.c }, earthN: { value: earth.n }, sandC: { value: sand.c }, sandN: { value: sand.n } },
    vertex: (s) => put(put(s, '#include <common>', '#include <common>\nattribute vec4 about; varying vec4 vAbout; varying vec3 vAt; varying vec3 vUp;'), '#include <begin_vertex>', '#include <begin_vertex>\nvAbout = about; vAt = position; vUp = normal;'),
    fragment: (s) => {
      s = put(s, '#include <common>', `#include <common>
uniform sampler2D rockC, rockN, earthC, earthN, sandC, sandN;
varying vec4 vAbout; varying vec3 vAt; varying vec3 vUp;
float rough_; vec3 bump_; ${NOISE}`);
      s = put(s, '#include <map_fragment>', `
vec3 up = normalize(vUp);
float broad = fbm(vAt.xz * 0.045), mid = fbm(vAt.xz * 0.31);
float stone = smoothstep(0.86, 0.70, up.y + (mid - 0.5) * 0.16);
stone = max(stone, smoothstep(0.62, 0.86, broad) * 0.55 * (1.0 - vAbout.z));
// Rock is seen from the two sides, so that its layers lie flat. The second time much larger, for the far.
vec3 w = pow(abs(up), vec3(5.0)); w.y = 0.0; w /= max(w.x + w.z, 1e-4);
vec2 ux = vAt.zy * 0.30, uz = vAt.xy * 0.30;
vec3 rc = texture2D(rockC, ux).rgb * w.x + texture2D(rockC, uz).rgb * w.z;
vec3 rb = texture2D(rockC, ux * 0.21 + 0.37).rgb * w.x + texture2D(rockC, uz * 0.21 + 0.37).rgb * w.z;
rc *= 0.45 + dot(rb, vec3(0.33)) * 1.55;
// The stone of the picture is redder than that of Chela.
rc = mix(vec3(dot(rc, vec3(0.30, 0.55, 0.15))), rc, 0.58) * vec3(1.16, 1.04, 0.95) * 1.12;
// Far off no single stone is seen, and a picture that comes again and again would be: there it is one colour, in layers.
float away = smoothstep(45.0, 420.0, length(vViewPosition));
float layers = fbm(vec2(vAt.y * 0.16 + broad * 2.6, (vAt.x + vAt.z) * 0.011));
vec3 plain = (texture2D(rockC, ux, 7.0).rgb * w.x + texture2D(rockC, uz, 7.0).rgb * w.z) * (0.52 + 0.98 * layers);
plain = mix(vec3(dot(plain, vec3(0.30, 0.55, 0.15))), plain, 0.62) * vec3(1.18, 1.03, 0.93);
rc = mix(rc, plain, away * 0.92);
vec3 nx = texture2D(rockN, ux).xyz, nz = texture2D(rockN, uz).xyz;
vec2 bx = nx.xy * 2.0 - 1.0, bz = nz.xy * 2.0 - 1.0;
vec2 bx2 = texture2D(rockN, ux * 0.21 + 0.37).xy * 2.0 - 1.0, bz2 = texture2D(rockN, uz * 0.21 + 0.37).xy * 2.0 - 1.0;
bx += bx2 * 1.3; bz += bz2 * 1.3;
vec3 rn = vec3(bz.x * w.z, bz.y * w.z + bx.y * w.x, bx.x * w.x) * 1.25;
// Ground: two photographs, each where the other is not, and turned the second time.
vec2 g = vAt.xz * 0.23;
vec2 g2 = mat2(0.80, -0.60, 0.60, 0.80) * vAt.xz * 0.071;
vec3 e1 = texture2D(earthC, g).rgb, s1 = texture2D(sandC, g * 1.35).rgb;
float k = smoothstep(0.40, 0.60, mid * 0.6 + broad * 0.4 + (e1.g - 0.3) * 0.5);
vec3 gc = mix(s1 * 0.92, e1, k) * (0.62 + 0.95 * texture2D(earthC, g2).g);
vec3 en = texture2D(earthN, g).xyz, sn = texture2D(sandN, g * 1.35).xyz;
vec3 gn3 = mix(sn, en, k);
vec2 gb = gn3.xy * 2.0 - 1.0;
gc = mix(gc, gc * vec3(1.12, 0.90, 0.74), smoothstep(0.45, 0.75, broad) * 0.7);
float h = stone + (rc.r - gc.r) * 0.5 * step(0.02, stone) * step(stone, 0.98);
stone = smoothstep(0.35, 0.65, h);
rough_ = mix(gn3.z, w.x * nx.z + w.z * nz.z, stone);
gc = mix(gc, texture2D(earthC, g, 7.0).rgb * (0.70 + 0.75 * mid), away * 0.75);
bump_ = mix(vec3(gb.x, 0.0, -gb.y) * 1.1, rn, stone) * (1.0 - 0.8 * away);
diffuseColor.rgb = mix(gc, rc, stone);`);
      s = put(s, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough_, 0.35, 1.0);');
      s = put(s, '#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(normalize(up + bump_), 0.0)).xyz);');
      return shaded(s, 'vAbout.y', 'vAbout.x');
    },
  });
  const all = new Group();
  const I = new BufferAttribute(new Uint32Array(index), 1);
  for (const [from, count] of chunks) {
    const g = new BufferGeometry();
    g.setAttribute('position', position);
    g.setAttribute('normal', normal);
    g.setAttribute('about', about);
    g.setIndex(I);
    g.setDrawRange(from, count);
    // Its own bounds, or every piece would be thought to be everywhere.
    const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let i = from; i < from + count; i++)
      for (let k = 0; k < 3; k++) {
        const v = P[index[i] * 3 + k];
        box[k] = Math.min(box[k], v);
        box[k + 3] = Math.max(box[k + 3], v);
      }
    g.computeBoundingSphere = () => {};
    const c = new Vector3((box[0] + box[3]) / 2, (box[1] + box[4]) / 2, (box[2] + box[5]) / 2);
    g.boundingSphere = new Sphere(c, Math.hypot(box[3] - c.x, box[4] - c.y, box[5] - c.z));
    const o = new Mesh(g, m);
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    all.add(o);
  }
  return all;
}

/** A long sheet along the road, `across` points wide, in pieces of some 220 m. */
function strip(way: Way, across: number[], high: (u: number) => number, piece: number, each: (i: number, u: number) => number[]): BufferGeometry[] {
  const { x, y, z, bank } = way.f,
    out: BufferGeometry[] = [],
    w = across.length;
  for (let from = 0; from < way.n - 1; from += piece) {
    const to = Math.min(from + piece, way.n - 1),
      pos: number[] = [],
      nor: number[] = [],
      uv: number[] = [],
      lit: number[] = [],
      index: number[] = [];
    for (let i = from; i <= to; i++) {
      const p = way.at(i * way.f.step);
      across.forEach((o) => {
        pos.push(x[i] - p.tz * o, y[i] + bank[i] * o + high(o), z[i] + p.tx * o);
        const r = new Vector3(-p.tz, bank[i], p.tx),
          t = new Vector3(p.tx, p.ty, p.tz),
          nn = r.cross(t).normalize();
        nor.push(nn.x, nn.y, nn.z);
        uv.push(o, i * way.f.step);
        lit.push(...each(i, o));
      });
    }
    for (let i = 0; i < to - from; i++)
      for (let k = 0; k < w - 1; k++) {
        const a = i * w + k;
        index.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
      }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setAttribute('lit', new BufferAttribute(new Float32Array(lit), 3));
    g.setIndex(index);
    out.push(g);
  }
  return out;
}

export function makeRoad(f: Files, way: Way): Group {
  const { road, earth } = f.skins;
  tiled(road.c, true, 16);
  tiled(road.n, false, 16);
  tiled(f.marks, false, 8);
  const across = [-4.75, -4.2, -3.6, -2.4, -1.2, 0, 1.2, 2.4, 3.6, 4.2, 4.75];
  const lit = way.f.lit,
    turn = way.f.turn;
  const pieces = strip(way, across, (o) => 0.012 * (1 - (o / 4.4) ** 2) + (Math.abs(o) > 4.3 ? -0.10 : 0), 110, (i, o) => {
    const u = clamp((o / way.f.wide + 1) * 2, 0, 3.999),
      k = Math.floor(u);
    return [way.f.sky[i] / 99, lerp(+lit[i][k], +lit[i][k + 1], u - k) / 9, clamp(Math.abs(turn[i]) * 26)];
  });
  const m = patch(new MeshStandardMaterial({ name: 'road', roughness: 1 }), {
    key: 'road',
    uniforms: { roadC: { value: road.c }, roadN: { value: road.n }, earthC: { value: earth.c }, earthN: { value: earth.n }, marks: { value: f.marks } },
    vertex: (s) => put(put(s, '#include <common>', '#include <common>\nattribute vec3 lit; varying vec3 vLit; varying vec2 vOn; varying vec3 vAlong; varying vec3 vAt;'), '#include <begin_vertex>', '#include <begin_vertex>\nvLit = lit; vOn = uv; vAt = position; vAlong = normal;'),
    fragment: (s) => {
      s = put(s, '#include <common>', `#include <common>
uniform sampler2D roadC, roadN, earthC, earthN, marks;
varying vec3 vLit; varying vec2 vOn; varying vec3 vAlong; varying vec3 vAt;
float rough_; vec2 bump_; vec2 dir_; ${NOISE}`);
      s = put(s, '#include <map_fragment>', `
vec2 on = vOn;
float side = abs(on.x);
vec2 a = on / 3.0, b = mat2(0.94, 0.34, -0.34, 0.94) * on / 7.7 + 0.31;
vec3 c = texture2D(roadC, a).rgb, c2 = texture2D(roadC, b).rgb;
c = c * (0.55 + c2 * 1.5);
vec3 nn = texture2D(roadN, a).xyz;
vec2 bump = (nn.xy * 2.0 - 1.0) * 1.0 + (texture2D(roadN, b).xy * 2.0 - 1.0) * 0.5;
float r = nn.z * 0.92;
float broad = fbm(vec2(on.x * 0.25, on.y * 0.055)), fine = fbm(on * 1.7);
// Seen from the air: the marks that tyres left over the years. More of them, and darker, in the bends.
float old = texture2D(marks, vec2(on.x, on.y) / 21.0).r * 2.0;
c *= mix(1.0, clamp(old, 0.45, 1.25), 0.85);
float lane = min(abs(side - 1.05), abs(side - 2.75));
float worn = exp(-lane * lane * 3.6);
c *= 1.0 - worn * (0.13 + 0.10 * broad);
r -= worn * 0.10;
float burnt = 0.0;
for (int i = 0; i < 3; i++) {
  float f = float(i);
  float path = (vnoise(vec2(on.y * 0.021 + f * 9.1, f * 3.7)) - 0.5) * 5.4;
  float seen = smoothstep(0.60 - 0.42 * vLit.z, 0.86, vnoise(vec2(on.y * 0.035 + f * 31.0, f * 11.0)));
  float d1 = abs(on.x - path), d2 = abs(on.x - path - 1.56);
  burnt += seen * (smoothstep(0.15, 0.08, d1) + smoothstep(0.15, 0.08, d2)) * (0.65 + 0.35 * sin(on.x * 190.0));
}
burnt = min(burnt, 1.0) * (0.55 + 0.45 * fine);
c *= 1.0 - burnt * 0.62; r -= burnt * 0.12;
// Patches of newer tar, with their edge.
vec2 cell = floor(vec2((on.x + 4.4) / 2.2, on.y / 5.5));
float has = step(0.945, hash(cell + 3.1));
vec2 q = fract(vec2((on.x + 4.4) / 2.2, on.y / 5.5));
float in_ = min(min(q.x, 1.0 - q.x) * 2.2, min(q.y, 1.0 - q.y) * 5.5) + (fine - 0.5) * 0.10;
float mend = has * smoothstep(0.10, 0.14, in_);
c = mix(c, c * 0.50 + 0.004, mend); r = mix(r, r - 0.06, mend);
c *= 1.0 - has * smoothstep(0.05, 0.0, abs(in_ - 0.12)) * 0.55;
// Paint: white at the edges, yellow in the middle, eaten by the years.
float eat = smoothstep(0.30, 0.58, fine * 0.7 + broad * 0.45 + (c2.g - 0.3) * 0.5);
float aw = fwidth(on.x) * 0.75 + 0.004;
float edge = smoothstep(0.065 + aw, 0.065 - aw, abs(side - 3.62));
float dash = step(fract(on.y / 9.0), 0.44);
float yellow = smoothstep(0.060 + aw, 0.060 - aw, abs(on.x)) * mix(dash, 1.0, step(0.32, vLit.z));
float grain = 0.62 + 0.75 * c.r / max(c.r + 0.12, 0.01);
c = mix(c, vec3(0.60, 0.585, 0.54) * grain, edge * eat * 0.86);
c = mix(c, vec3(0.62, 0.36, 0.045) * grain, yellow * eat * 0.90);
r = mix(r, 0.62, max(edge, yellow) * eat * 0.8);
// Earth that the wind and the cars bring, and the ragged edge where the road ends.
vec3 e = texture2D(earthC, vAt.xz * 0.23).rgb * 0.95;
vec3 en = texture2D(earthN, vAt.xz * 0.23).xyz;
float rag = fbm(on * vec2(1.3, 0.8) + 4.0) * 0.75 + fine * 0.35;
float off = smoothstep(-0.10, 0.10, side - 4.02 + (rag - 0.55) * 0.95 + (e.r - 0.42) * 0.35);
float dust = smoothstep(2.6, 4.2, side + (rag - 0.5) * 1.7) * 0.52 + smoothstep(0.58, 0.80, broad) * 0.24;
c = mix(c, vec3(0.42, 0.275, 0.165), dust * (0.55 + 0.45 * fine) * (1.0 - worn * 0.6));
r = mix(r, 0.96, dust * 0.7);
c = mix(c, e, off); r = mix(r, en.z, off);
bump = mix(bump * (1.0 - 0.5 * max(edge, yellow) * eat), (en.xy * 2.0 - 1.0) * 1.3, off);
rough_ = r; bump_ = bump; diffuseColor.rgb = c;`);
      s = put(s, '#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(rough_, 0.24, 1.0);');
      s = put(s, '#include <normal_fragment_maps>', `
vec3 px = dFdx(vAt), py = dFdy(vAt); vec2 dx = dFdx(vOn), dy = dFdy(vOn);
float det = dx.x * dy.y - dx.y * dy.x;
vec3 T = normalize((px * dy.y - py * dx.y) * sign(det)), B = normalize((py * dx.x - px * dy.x) * sign(det));
normal = normalize((viewMatrix * vec4(normalize(normalize(vAlong) + T * bump_.x + B * bump_.y), 0.0)).xyz);`);
      return shaded(s, 'vLit.y', 'vLit.x');
    },
  });
  const all = new Group();
  for (const g of pieces) {
    const o = new Mesh(g, m);
    o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    all.add(o);
  }
  return all;
}

/** The rail over a fall: a beam of folded steel on posts, with what cars and years did to it. */
export function makeRail(way: Way): Near {
  const all: Lot[] = [],
    lot_ = (mesh: Mesh, { center, radius }: Sphere) => all.push({ mesh, at: center.clone(), r: radius, from: 0, to: 700 }),
    { fall, x, y, z, bank } = way.f;
  // The section of the beam: up, and towards the road.
  const W = [
    [0.42, 0.0],
    [0.445, 0.03],
    [0.49, 0.082],
    [0.52, 0.082],
    [0.555, 0.02],
    [0.585, 0.02],
    [0.62, 0.082],
    [0.65, 0.082],
    [0.695, 0.03],
    [0.72, 0.0],
  ];
  const steel = patch(new MeshStandardMaterial({ name: 'rail', color: 0x9a9a98, metalness: 0.82, roughness: 0.46, side: DoubleSide }), {
    key: 'rail',
    vertex: (s) => put(put(s, '#include <common>', '#include <common>\nvarying vec3 vAt;'), '#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;'),
    fragment: (s) =>
      put(put(put(s, '#include <common>', `#include <common>\nvarying vec3 vAt; float rust_; ${NOISE}`), '#include <map_fragment>', `
float n1 = fbm(vec2(vAt.x + vAt.z, vAt.y * 3.0) * 1.9), n2 = fbm(vec2(vAt.x - vAt.z, vAt.y * 9.0) * 7.0);
rust_ = smoothstep(0.56, 0.72, n1 * 0.7 + n2 * 0.4);
diffuseColor.rgb = mix(diffuseColor.rgb * (0.70 + 0.5 * n2), vec3(0.23, 0.095, 0.04) * (0.6 + n2), rust_);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.27, 0.17), smoothstep(0.35, 0.9, n1) * 0.30);`), '#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * (1.0 - rust_ * 0.9); roughnessFactor = mix(roughnessFactor + n2 * 0.22, 0.95, rust_);'),
  });
  const post = new BufferGeometry(),
    b = (w: number, h: number, d: number) => {
      const p: number[] = [],
        n: number[] = [];
      for (const [ax, s] of [0, 1, 2].flatMap((a) => [
        [a, 1],
        [a, -1],
      ])) {
        const u = (ax + 1) % 3,
          v = (ax + 2) % 3,
          c = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, -1],
            [1, 1],
            [-1, 1],
          ];
        for (const [i, k] of s > 0 ? c : c.map((q) => [q[1], q[0]])) {
          const q = [0, 0, 0];
          q[ax] = s;
          q[u] = i;
          q[v] = k;
          p.push((q[0] * w) / 2, (q[1] * h) / 2 + h / 2 - 0.4, (q[2] * d) / 2);
          n.push(+(ax === 0) * s, +(ax === 1) * s, +(ax === 2) * s);
        }
      }
      post.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
      post.setAttribute('normal', new BufferAttribute(new Float32Array(n), 3));
    };
  b(0.09, 1.10, 0.15);
  const posts: Matrix4[] = [];
  for (const s of [-1, 1] as const) {
    const bit = s < 0 ? 1 : 2;
    let i = 0;
    while (i < way.n - 1) {
      while (i < way.n - 1 && !(+fall[i] & bit)) i++;
      let to = i;
      // A gap of a few metres is no gap.
      while (to < way.n - 1 && (+fall[to] & bit || +fall[Math.min(to + 4, way.n - 1)] & bit)) to++;
      if (to - i > 5)
        for (let a = i; a < to; a += 120) {
          const e = Math.min(a + 120, to),
            pos: number[] = [],
            idx: number[] = [];
          for (let k = a; k <= e; k++) {
            const p = way.at(k * 2),
              end = Math.min(k - i, to - k) < 2 ? 0.5 * (2 - Math.min(k - i, to - k)) : 0;
            for (const [h, o] of W) {
              const off = s * (5.02 + end * 0.6 - o);
              pos.push(x[k] - p.tz * off, y[k] + bank[k] * off + h - end * 0.55, z[k] + p.tx * off);
            }
            if (k % 2 === 0 && end === 0) {
              const off = s * 5.12;
              posts.push(new Matrix4().compose(new Vector3(x[k] - p.tz * off, y[k] + bank[k] * off, z[k] + p.tx * off), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(p.tx, p.tz)), new Vector3(1, 1, 1)));
            }
          }
          const w = W.length;
          for (let k = 0; k < e - a; k++)
            for (let j = 0; j < w - 1; j++) {
              const q = k * w + j;
              idx.push(q, q + 1, q + w, q + 1, q + w + 1, q + w);
            }
          const g = new BufferGeometry();
          g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
          g.setIndex(idx);
          g.computeVertexNormals();
          g.computeBoundingSphere();
          const o = new Mesh(g, steel);
          o.castShadow = o.receiveShadow = true;
          lot_(o, g.boundingSphere!);
        }
      i = to + 1;
    }
  }
  // Posts in a few lots, for those behind to be left out.
  for (let a = 0; a < posts.length; a += 90) {
    const lot = posts.slice(a, a + 90),
      o = new InstancedMesh(post, steel, lot.length);
    lot.forEach((m, k) => o.setMatrixAt(k, m));
    o.castShadow = true;
    o.computeBoundingSphere();
    lot_(o, o.boundingSphere!);
  }
  return new Near(all);
}

/** From how far each is still drawn, and from how far on with fewer pieces. */
const FAR: Record<string, number> = { grass: 78, bush: 170, boulder: 260, cliff: 520, acacia: 620, baobab: 900 };
const LESS: Record<string, number> = { cliff: 24, boulder: 34, baobab: 58 };

/** Rocks, trees and straw, many of each at once, in lots along the way. */
export function makeStanding(f: Files, way: Way): Near {
  const out: Lot[] = [];
  {
    const { things } = way.f,
      all = f.land.things;
    const plants = f.plants;
    // Models from Blender count their pictures from the top.
    plants.flipY = false;
    plants.colorSpace = SRGBColorSpace;
    plants.anisotropy = 4;
    const stuff = new Map<string, MeshStandardMaterial>();
    const skin = (name: string) => {
      const kind = name.split('-')[0],
        leafy = /leaf|bush|grass/.test(name),
        id = leafy ? 'plants' : kind === 'baobab' || kind === 'acacia' ? 'bark' : name.replace('~far', '');
      let m = stuff.get(id);
      if (m) return m;
      if (leafy) {
        m = new MeshStandardMaterial({ name: 'plants', map: plants, alphaTest: 0.42, side: DoubleSide, roughness: 0.88 });
      } else {
        const s = f.skins[id];
        s.c.flipY = s.n.flipY = false;
        tiled(s.c, true, 4);
        tiled(s.n, false, 4);
        m = new MeshStandardMaterial({ name: id, map: s.c, normalMap: s.n, roughness: 0.92, color: id === 'bark' ? 0xd8c6b6 : 0xffffff });
        if (id !== 'bark') m.color.setRGB(1.16, 1.0, 0.88);
      }
      patch(m, {
        key: leafy ? 'plants' : 'stood',
        vertex: (s) =>
          put(
            put(s, '#include <common>', `#include <common>
attribute vec2 lit; attribute vec3 color; varying vec2 vLit; varying float vAO; varying float vThin;`),
            '#include <begin_vertex>',
            leafy
              ? `#include <begin_vertex>
vLit = lit; vAO = 0.42 + 0.58 * smoothstep(0.0, 0.8, position.y); vThin = 1.0;`
              : `#include <begin_vertex>
vLit = lit; vAO = color.r; vThin = 0.0;`,
          ),
        fragment: (s) => {
          s = put(s, '#include <common>', '#include <common>\nvarying vec2 vLit; varying float vAO; varying float vThin;');
          if (leafy) {
            // A leaf has no side that is dark: light comes through it. Its edge stays as thick when it is small.
            s = put(s, '#include <alphatest_fragment>', 'diffuseColor.a *= 1.0 + max(0.0, textureQueryLod_(vMapUv)) * 0.28; if (diffuseColor.a < 0.42) discard;');
            s = put(s, '#include <common>', `#include <common>
float textureQueryLod_(vec2 uv) { vec2 d = uv * vec2(2048.0, 1024.0); vec2 a = dFdx(d), b = dFdy(d); return 0.5 * log2(max(dot(a, a), dot(b, b))); }`);
            s = put(s, '#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, 0.62));');
            s = put(s, '#include <aomap_fragment>', `#include <aomap_fragment>
{ vec3 toSun = (viewMatrix * vec4(${SUN.toArray().map((v) => v.toFixed(4)).join()}, 0.0)).xyz;
float through = pow(max(dot(normalize(-vViewPosition), toSun), 0.0), 2.0) * 0.9 + 0.16;
reflectedLight.directDiffuse += diffuseColor.rgb * diffuseColor.rgb * vec3(2.2, 1.6, 0.8) * through * vLit.y; }`);
          }
          return s.includes('#include <aomap_fragment>\n{') ? shaded(s, 'vLit.y', 'vLit.x * vAO') : shaded(s, 'vLit.y', 'vLit.x * vAO');
        },
      });
      stuff.set(id, m);
      return m;
    };
    const M = new Matrix4(),
      Q = new Quaternion(),
      Y = new Vector3(0, 1, 0);
    things.forEach((name, k) => {
      const mine: number[] = [];
      for (let i = 0; i < all.length; i += 8) if (all[i] === k) mine.push(i);
      const kind = name.split('-')[0],
        lots = new Map<string, number[]>();
      const thin = /grass|bush/.test(kind),
        rank = (c: number) => (thin ? (c * 0.618034) % 1 : 0),
        order = mine.map((i, c) => [i, rank(c)]).sort((a, b) => a[1] - b[1]),
        ranks = new Map(order.map(([i, r]) => [i, r]));
      order.forEach(([i]) => {
        const size = { cliff: 30, baobab: 60, acacia: 150, grass: 62, bush: 95, boulder: 70 }[kind]!,
          key = `${Math.floor(all[i + 1] / size)} ${Math.floor(all[i + 3] / size)}`;
        lots.set(key, [...(lots.get(key) ?? []), i]);
      });
      for (const lot of lots.values())
        for (const part of f.models.filter((m) => m.name.replace('~far', '') === name || m.name.startsWith(`${name}-`))) {
          // Its own light for each lot, and the points of the one model for all: copied for each, they would fill a phone.
          const g = new BufferGeometry();
          for (const [name_, a] of Object.entries(part.geometry.attributes)) g.setAttribute(name_, a);
          g.setIndex(part.geometry.index);
          g.boundingSphere = part.geometry.boundingSphere;
          const o = new InstancedMesh(g, skin(part.name), lot.length),
            lit = new Float32Array(lot.length * 2);
          lot.forEach((i, c) => {
            Q.setFromAxisAngle(Y, all[i + 4]);
            const s = all[i + 5];
            M.compose(new Vector3(all[i + 1], all[i + 2], all[i + 3]), Q, new Vector3(s, s * (kind === 'grass' ? 0.8 : 1), s));
            o.setMatrixAt(c, M);
            lit[c * 2] = all[i + 6];
            lit[c * 2 + 1] = all[i + 7];
          });
          g.setAttribute('lit', new InstancedBufferAttribute(lit, 2));
          o.receiveShadow = true;
          // A rock against the mountain throws its shadow on what is dark already.
          o.castShadow = !/grass|cliff/.test(kind);
          o.computeBoundingSphere();
          const light = part.name.endsWith('~far'),
            two = light || f.models.some((m) => m.name === `${part.name}~far`);
          if (light) o.castShadow = false;
          out.push({ mesh: o, at: o.boundingSphere!.center.clone(), r: o.boundingSphere!.radius, from: light ? LESS[kind] : 0, to: two && !light ? LESS[kind] : FAR[kind], many: thin ? lot.map((i) => ranks.get(i)!) : undefined });
        }
    });
  }
  return new Near(out);
}

/** A gate of cloth over the road, at the start and at the end. */
export function makeGate(way: Way, s: number, picture: Texture): Group {
  const g = new Group(),
    p = way.at(s);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 8;
  const cloth = new MeshStandardMaterial({ map: picture, roughness: 0.85, side: DoubleSide }),
    pole = new MeshStandardMaterial({ color: 0x26242c, roughness: 0.5, metalness: 0.4 });
  const quad = (w: number, h: number, y: number, z: number, m: MeshStandardMaterial, uv = [0, 0, 1, 1]) => {
    const q = new BufferGeometry(),
      n = 16,
      pos: number[] = [],
      t: number[] = [],
      ix: number[] = [];
    for (let i = 0; i <= n; i++)
      for (const k of [0, 1]) {
        const u = i / n;
        pos.push((u - 0.5) * w, y + k * h - 0.10 * Math.sin(u * Math.PI) * (1 - k * 0.5), z + 0.06 * Math.sin(u * 9 + k * 1.3));
        t.push(lerp(uv[0], uv[2], u), lerp(uv[1], uv[3], k));
      }
    for (let i = 0; i < n; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    q.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    q.setAttribute('uv', new BufferAttribute(new Float32Array(t), 2));
    q.setIndex(ix);
    q.computeVertexNormals();
    const o = new Mesh(q, m);
    o.castShadow = true;
    g.add(o);
  };
  quad(11.4, 1.5, 4.7, 0, cloth);
  for (const x of [-5.75, 5.75]) {
    const c = new Mesh(new SphereGeometry(1, 12, 6), pole);
    c.scale.set(0.11, 3.4, 0.11);
    c.position.set(x, 3.1, 0);
    c.castShadow = true;
    g.add(c);
  }
  g.position.set(p.x, p.y, p.z);
  g.rotation.y = Math.atan2(p.tx, p.tz) + Math.PI;
  return g;
}

export const GLOW = new MeshBasicMaterial({ color: new Color(9, 7.4, 5), blending: AdditiveBlending, transparent: true, depthWrite: false });
