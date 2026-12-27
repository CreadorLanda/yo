// The camera, and what a lens and a film do to a picture: glow, the smear of speed, colour.
import { GRADES, type Grade } from './grade';
import {
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  NoToneMapping,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  UnsignedIntType,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type WebGLRenderer,
} from 'three';
import { SUN } from './air';
import type { Car } from './drive';
import { clamp, damp, lerp, smooth, type Place, type Way } from './way';

export type Shot = 'chase' | 'show' | 'low' | 'end' | 'cover';

export class Eye {
  readonly cam = new PerspectiveCamera(58, 1, 0.12, 6000);
  shot: Shot = 'show';
  t = 0;
  calm = false;
  private yaw = 0;
  private at = new Vector3();
  private to = new Vector3();
  private shake = 0;
  private clock = 0;
  private p = {} as Place;
  private fresh = true;

  go(shot: Shot) {
    this.shot = shot;
    this.t = 0;
    this.fresh = true;
  }
  bump(k: number) {
    if (!this.calm) this.shake = Math.max(this.shake, k);
  }

  tick(dt: number, c: Car, way: Way) {
    this.t += dt;
    this.clock += dt;
    const { cam } = this,
      tall = clamp(1.25 - cam.aspect, 0, 0.8) / 0.8,
      fast = clamp(c.fwd / 52);
    // It looks to where the car goes, more than to where it points: in a slide one sees its side.
    const goes = Math.atan2(Math.sin(c.yaw) * c.fwd + Math.cos(c.yaw) * c.side, Math.cos(c.yaw) * c.fwd - Math.sin(c.yaw) * c.side),
      dir = c.fwd > 3 ? goes : c.yaw;
    let fov = lerp(50, 60, tall);
    if (this.shot === 'chase' || this.shot === 'low') {
      if (this.fresh) this.yaw = dir;
      const d = Math.atan2(Math.sin(dir - this.yaw), Math.cos(dir - this.yaw));
      this.yaw += d * (1 - Math.exp(-dt * 5.2));
      const m = c.make,
        back = lerp(5.5, 6.7, tall) + fast * 0.7 + (m.long - 2.05) * 1.6,
        high = lerp(1.72, 2.45, tall) + (m.tall - 1.35) * 0.85,
        s = Math.sin(this.yaw),
        k = Math.cos(this.yaw),
        r = way.at(c.s - back * 0.9, this.p);
      this.at.set(c.x - s * back, Math.max(c.y, lerp(c.y, r.y, 0.85)) + high, c.z + k * back);
      const ahead = way.at(c.s + 11, this.p);
      this.to.set(c.x + s * 6, lerp(c.y, ahead.y, 0.5) + lerp(0.75, 0.80, tall) + (m.tall - 1.35) * 0.55, c.z - k * 6);
      fov += fast * fast * 11;
    } else if (this.shot === 'cover') {
      this.near(c, -0.62, 9.4, 1.05, 2.0);
      fov = 46;
    } else {
      // Round the car, near the ground, slowly.
      const end = this.shot === 'end',
        a = end ? 2.5 + this.t * 0.16 : -0.62 + Math.sin(this.t * 0.13) * 0.5;
      const m = c.make,
        big = Math.max(m.long / 2.05, m.tall / 1.45);
      this.near(c, a, lerp(5.0, 7.2, tall) * lerp(1, big, 0.85), end ? 1.5 : 0.95 + 0.25 * Math.sin(this.t * 0.2), 0.68 + (m.tall - 1.35) * 0.4);
      // What is written is on the left: the car keeps to the right of it.
      if (!end && tall < 0.2) {
        const y = c.yaw + a + Math.PI;
        this.to.x -= Math.cos(y) * 1.45 * big;
        this.to.z -= Math.sin(y) * 1.45 * big;
      }
      fov = lerp(40, 48, tall);
    }
    this.fresh = false;
    this.shake *= Math.exp(-dt * 5.5);
    const road = this.calm ? 0 : (0.006 * fast + 0.030 * c.rough * fast) * (this.shot === 'chase' ? 1 : 0),
      q = this.clock,
      sh = this.shake;
    cam.position.copy(this.at);
    cam.position.y += Math.sin(q * 47) * road + Math.sin(q * 71) * sh * 0.06;
    cam.position.x += Math.sin(q * 39 + 2) * road * 0.6 + Math.sin(q * 63) * sh * 0.06;
    cam.lookAt(this.to);
    cam.rotateZ(clamp(-c.spin * 0.02 * fast, -0.03, 0.03));
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = this.shot === 'chase' ? damp(cam.fov, fov, 5, dt) : fov;
      cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld();
  }
  private near(c: Car, a: number, far: number, high: number, look: number) {
    const y = c.yaw + a + Math.PI;
    this.at.set(c.x - Math.sin(y) * far, c.y + high, c.z + Math.cos(y) * far);
    this.to.set(c.x, c.y + look, c.z);
  }
}

const VERT = 'varying vec2 uv_; void main() { uv_ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Film {
  private main!: WebGLRenderTarget;
  private small: WebGLRenderTarget[] = [];
  private flat = new Scene();
  private eye = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private sheet: Mesh;
  private pick: ShaderMaterial;
  private blur: ShaderMaterial;
  private last: ShaderMaterial;
  private was = new Matrix4();
  private now = new Matrix4();
  private first = true;
  private size = new Vector2();
  /** What is done of it (grade.ts). */
  grade: Pick<Grade, 'edges' | 'smear' | 'rays'> = GRADES[3];
  time = 0;

  constructor(private gl: WebGLRenderer) {
    gl.toneMapping = NoToneMapping;
    const make = (fragmentShader: string, uniforms: Record<string, { value: unknown }>, defines = {}) => new ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false });
    this.pick = make(
      `uniform sampler2D map; uniform vec2 px; varying vec2 uv_;
void main() { vec3 c = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, (i == 0 || i == 2) ? -1.0 : 1.0);
    vec3 s = min(texture2D(map, uv_ + o * px).rgb, vec3(24.0)); float l = max(s.r, max(s.g, s.b)); float k = 1.0 / (1.0 + l); c += s * max(l - 1.35, 0.0) / max(l, 1e-3) * k; w += k; }
  gl_FragColor = vec4(c / w, 1.0); }`,
      { map: { value: null }, px: { value: new Vector2() } },
    );
    this.blur = make(
      `uniform sampler2D map; uniform vec2 dir; varying vec2 uv_;
void main() { vec3 c = texture2D(map, uv_).rgb * 0.227; 
  c += (texture2D(map, uv_ + dir * 1.385).rgb + texture2D(map, uv_ - dir * 1.385).rgb) * 0.316;
  c += (texture2D(map, uv_ + dir * 3.231).rgb + texture2D(map, uv_ - dir * 3.231).rgb) * 0.070;
  gl_FragColor = vec4(c, 1.0); }`,
      { map: { value: null }, dir: { value: new Vector2() } },
    );
    this.last = make(
      `uniform sampler2D map, deep, g0, g1, g2; uniform mat4 back; uniform vec2 sun; uniform float seen, time, much, ratio, dark; varying vec2 uv_;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 film(vec3 x) {
  // The curve of AgX by Troy Sobotka, as fitted by Benjamin Wrensch (MIT).
  const mat3 a = mat3(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  const mat3 b = mat3(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  x = a * max(x, 1e-6); x = clamp((log2(x) + 12.47393) / 16.5, 0.0, 1.0);
  vec3 x2 = x * x, x4 = x2 * x2;
  x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  // A little more weight, and warm lights over cool shadows.
  float l = dot(x, vec3(0.2126, 0.7152, 0.0722));
  x = pow(max(x, 0.0), vec3(1.22)) * mix(vec3(0.985, 1.0, 1.045), vec3(1.045, 1.0, 0.955), smoothstep(0.10, 0.75, l));
  l = dot(x, vec3(0.2126, 0.7152, 0.0722)); x = l + (x - l) * 1.24;
  return clamp(b * x, 0.0, 1.0);
}
void main() {
  vec4 here = texture2D(map, uv_);
  vec3 c = here.rgb;
#ifdef SMEAR
  if (much > 0.0 && here.a > 0.5) {
    float z = texture2D(deep, uv_).r;
    vec4 p = back * vec4(vec3(uv_, z) * 2.0 - 1.0, 1.0);
    vec2 v = (uv_ - (p.xy / p.w * 0.5 + 0.5)) * much;
    float l = length(v * vec2(ratio, 1.0)); v *= min(1.0, 0.055 / max(l, 1e-5));
    float j = hash(gl_FragCoord.xy + time) - 0.5; float w = 1.0;
    for (int i = 1; i < 8; i++) { vec2 q = uv_ + v * ((float(i) + j) / 7.0 - 0.5); vec4 s = texture2D(map, q); float k = s.a > 0.5 ? 1.0 : 0.0; c += min(s.rgb, vec3(20.0)) * k; w += k; }
    c /= w;
  }
#endif
  vec3 glow = texture2D(g0, uv_).rgb * 0.45 + texture2D(g1, uv_).rgb * 0.75 + texture2D(g2, uv_).rgb * 1.1;
#ifdef RAYS
  // Light that comes in between things, from the sun.
  if (seen > 0.0) { vec3 r = vec3(0.0); vec2 q = uv_, d = (sun - uv_) / 14.0; float k = 1.0; q += d * hash(gl_FragCoord.xy + time);
    for (int i = 0; i < 12; i++) { r += texture2D(g1, q).rgb * k; k *= 0.90; q += d; }
    glow += r * 0.085 * seen; }
#endif
  c += glow * 0.24;
  c *= 1.0 - dark;
  vec2 e = (uv_ - 0.5) * vec2(min(ratio, 1.0) * 1.1 + 0.25, 1.0); c *= 1.0 - dot(e, e) * 0.62;
  c = film(c * 1.06);
  c += (hash(gl_FragCoord.xy * 1.31 + fract(time) * 97.0) - 0.5) * 0.020;
  gl_FragColor = vec4(c, 1.0);
}`,
      { map: { value: null }, deep: { value: null }, g0: { value: null }, g1: { value: null }, g2: { value: null }, back: { value: new Matrix4() }, sun: { value: new Vector2() }, seen: { value: 0 }, time: { value: 0 }, much: { value: 0 }, ratio: { value: 1 }, dark: { value: 0 } },
      { SMEAR: '', RAYS: '' },
    );
    this.sheet = new Mesh(new PlaneGeometry(2, 2), this.last);
    this.sheet.frustumCulled = false;
    this.flat.add(this.sheet);
  }

  /** In points of the picture. */
  setSize(w: number, h: number, dpr: number) {
    this.gl.setPixelRatio(dpr);
    this.gl.setSize(w, h, false);
    this.gl.getDrawingBufferSize(this.size);
    this.main?.depthTexture?.dispose();
    this.main?.dispose();
    this.small.forEach((t) => t.dispose());
    const { x, y } = this.size;
    this.main = new WebGLRenderTarget(x, y, { type: HalfFloatType, samples: this.grade.edges, depthTexture: new DepthTexture(x, y, UnsignedIntType) });
    this.small = [4, 4, 8, 8, 24, 24].map((k) => new WebGLRenderTarget(Math.max(1, x / k) | 0, Math.max(1, y / k) | 0, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter }));
    const { smear, rays } = this.grade,
      had = this.last.defines!;
    if (smear !== 'SMEAR' in had || rays !== 'RAYS' in had) {
      this.last.defines = { ...(smear && { SMEAR: '' }), ...(rays && { RAYS: '' }) };
      this.last.needsUpdate = true;
    }
    this.first = true;
  }

  private run(m: ShaderMaterial, to: WebGLRenderTarget | null) {
    this.sheet.material = m;
    this.gl.setRenderTarget(to);
    this.gl.render(this.flat, this.eye);
  }

  draw(scene: Scene, cam: PerspectiveCamera, dt: number, dark = 0, still = false) {
    const { gl, last, blur, pick, small, main } = this,
      u = last.uniforms;
    gl.setRenderTarget(main);
    gl.render(scene, cam);
    const x = this.size.x,
      y = this.size.y;
    pick.uniforms.map.value = main.texture;
    pick.uniforms.px.value.set(1.2 / x, 1.2 / y);
    this.run(pick, small[0]);
    for (let i = 0; i < 6; i += 2) {
      const from = small[Math.max(0, i - 2)],
        [a, b] = [small[i], small[i + 1]];
      blur.uniforms.map.value = i ? from.texture : small[0].texture;
      blur.uniforms.dir.value.set(1 / a.width, 0);
      this.run(blur, b);
      blur.uniforms.map.value = b.texture;
      blur.uniforms.dir.value.set(0, 1 / a.height);
      this.run(blur, a);
    }
    this.now.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (this.first) this.was.copy(this.now);
    this.first = false;
    u.back.value.copy(this.now).invert().premultiply(this.was);
    // As a shutter that is open for half of a sixtieth, whatever the frames are.
    u.much.value = still || dt <= 0 ? 0 : clamp(0.0105 / dt, 0, 1.2);
    this.was.copy(this.now);
    const s = new Vector3().copy(SUN).multiplyScalar(1000).add(cam.position).project(cam);
    u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5);
    u.seen.value = s.z < 1 ? smooth(1.7, 0.7, Math.max(Math.abs(s.x), Math.abs(s.y))) : 0;
    this.time = (this.time + dt) % 61;
    Object.assign(u.time, { value: this.time });
    u.ratio.value = x / y;
    u.dark.value = dark;
    u.map.value = main.texture;
    u.deep.value = main.depthTexture;
    u.g0.value = small[0].texture;
    u.g1.value = small[2].texture;
    u.g2.value = small[4].texture;
    this.run(last, null);
  }
}
