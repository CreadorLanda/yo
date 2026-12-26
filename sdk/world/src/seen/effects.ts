import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import type { Effects, Puff } from '../seen.ts';
import { LIGHT, OUT, SKY, WIND } from './glsl.ts';
import type { WorldLight } from './light.ts';

/** How many small things there can be in the air at once. The oldest gives way. */
const MOST = 720;
const TRAILS = 10;
const POINTS = 22;
const WORDS = 14;
const DROPS = 26;

/** The forms that the graphics card draws. */
const FORM = { puff: 0, drop: 1, spark: 2, paper: 3, leaf: 4, petal: 5, ring: 6, burst: 7, bubble: 8, bird: 9, streak: 10 } as const;

type One = {
  form: keyof typeof FORM;
  many: number;
  /** How long each lasts, in seconds, and how large it is in metres: from and to. */
  lasts: [number, number];
  size: [number, number];
  /** How fast it goes off: outwards, and up. */
  out: [number, number];
  up: [number, number];
  /** What pulls it down (or up, below nothing), and how soon the air stops it. */
  falls: number;
  drag: number;
  /** How much it grows while it lasts. */
  grows: number;
  /** Where it begins, around the place. */
  wide: number;
  colors: (string | null)[];
  bright?: number;
};
/** `null` among the colours is the one that was asked for. */
const KINDS: Record<Puff, One[]> = {
  dust: [{ form: 'puff', many: 9, lasts: [0.5, 1.05], size: [0.14, 0.3], out: [0.6, 2.2], up: [0.25, 0.9], falls: 0.5, drag: 4.2, grows: 1.7, wide: 0.1, colors: [null] }],
  splash: [
    { form: 'drop', many: 17, lasts: [0.4, 0.8], size: [0.035, 0.08], out: [0.5, 2.1], up: [1.8, 4.4], falls: 9.8, drag: 0.6, grows: -0.3, wide: 0.12, colors: [null] },
    { form: 'puff', many: 5, lasts: [0.3, 0.6], size: [0.1, 0.22], out: [0.2, 0.9], up: [0.4, 1.4], falls: 2, drag: 3, grows: 1.2, wide: 0.1, colors: ['snow'] },
    { form: 'ring', many: 2, lasts: [0.6, 1.0], size: [0.3, 0.5], out: [0, 0], up: [0, 0], falls: 0, drag: 0, grows: 2.4, wide: 0, colors: ['snow'] },
  ],
  sparkle: [
    { form: 'spark', many: 13, lasts: [0.45, 0.95], size: [0.08, 0.2], out: [0.5, 2.2], up: [0.6, 2.6], falls: 1.8, drag: 3.2, grows: -0.6, wide: 0.18, colors: [null, null, 'snow'], bright: 1.5 },
    { form: 'ring', many: 1, lasts: [0.45, 0.45], size: [0.35, 0.35], out: [0, 0], up: [0, 0], falls: 0, drag: 0, grows: 2.2, wide: 0, colors: [null], bright: 1.2 },
  ],
  confetti: [{ form: 'paper', many: 54, lasts: [2.2, 4.2], size: [0.05, 0.1], out: [0.6, 3.4], up: [3.4, 7.2], falls: 4.6, drag: 1.9, grows: 0, wide: 0.3, colors: ['main', 'pop', 'bone', 'coral', 'mint', 'sun', 'rose'] }],
  smoke: [{ form: 'puff', many: 6, lasts: [1.6, 3], size: [0.18, 0.34], out: [0.1, 0.5], up: [0.6, 1.2], falls: -0.35, drag: 0.8, grows: 2.6, wide: 0.12, colors: [null] }],
  leaves: [{ form: 'leaf', many: 14, lasts: [1.6, 3.0], size: [0.08, 0.15], out: [0.5, 1.9], up: [1.0, 3.0], falls: 2.2, drag: 2.4, grows: 0, wide: 0.4, colors: ['leaf', 'olive', 'leaf', null] }],
  ring: [{ form: 'ring', many: 1, lasts: [0.55, 0.55], size: [0.45, 0.45], out: [0, 0], up: [0, 0], falls: 0, drag: 0, grows: 2.6, wide: 0, colors: [null], bright: 1.15 }],
  hit: [
    { form: 'burst', many: 1, lasts: [0.24, 0.24], size: [0.7, 0.7], out: [0, 0], up: [0, 0], falls: 0, drag: 0, grows: 0.5, wide: 0, colors: ['snow'], bright: 1.4 },
    { form: 'spark', many: 7, lasts: [0.25, 0.5], size: [0.08, 0.16], out: [1.6, 4], up: [0.4, 2.4], falls: 3, drag: 4, grows: -0.7, wide: 0.05, colors: [null, 'sun'], bright: 1.5 },
    { form: 'puff', many: 4, lasts: [0.3, 0.55], size: [0.14, 0.24], out: [0.6, 1.8], up: [0.2, 1], falls: 0, drag: 5, grows: 1.4, wide: 0.05, colors: ['bone'] },
  ],
  petals: [{ form: 'petal', many: 18, lasts: [2.4, 4.4], size: [0.055, 0.1], out: [0.3, 1.5], up: [0.6, 2.2], falls: 1.3, drag: 2.6, grows: 0, wide: 0.6, colors: ['rose', 'snow', null] }],
  wind: [
    { form: 'streak', many: 2, lasts: [0.45, 0.8], size: [0.035, 0.06], out: [0, 0.2], up: [-0.1, 0.1], falls: 0, drag: 0.6, grows: 0, wide: 0.7, colors: [null] },
    { form: 'leaf', many: 1, lasts: [0.7, 1.2], size: [0.05, 0.09], out: [0, 0.6], up: [0, 0.5], falls: 0.6, drag: 0.8, grows: 0, wide: 0.7, colors: ['leaf'] },
  ],
  birds: [{ form: 'bird', many: 9, lasts: [2.6, 4.6], size: [0.3, 0.46], out: [1.6, 4.2], up: [2.6, 5.2], falls: -2.2, drag: 0.5, grows: 0, wide: 1.1, colors: ['snow', 'bone', null] }],
  bubbles: [{ form: 'bubble', many: 12, lasts: [1.2, 2.6], size: [0.05, 0.15], out: [0.3, 1.1], up: [0.4, 1.1], falls: -0.9, drag: 1.6, grows: 0.15, wide: 0.3, colors: ['snow'] }],
};
/** The colour of a kind when nobody asked for one. */
const USUAL: Record<Puff, string> = { dust: 'sand', splash: 'sky', sparkle: 'sun', confetti: 'main', smoke: 'bone', leaves: 'sun', ring: 'snow', hit: 'sun', petals: 'rose', bubbles: 'snow', birds: 'stone', wind: 'snow' };

const V = new Vector3();
const [A, B, C] = [new Vector3(), new Vector3(), new Vector3()];

export class WorldEffects implements Effects {
  readonly node = new Group();
  private readonly bits: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly from: InstancedBufferAttribute;
  private readonly way: InstancedBufferAttribute;
  private readonly how: InstancedBufferAttribute;
  private readonly dye: InstancedBufferAttribute;
  private next = 0;
  private ends = 0;
  private t = 0;
  private readonly tails: { of: Object3D; color: [number, number, number]; wide: number; lasts: number; past: Vector3[]; age: number[]; on: boolean }[] = [];
  private readonly tail: Mesh<BufferGeometry, ShaderMaterial>;
  private paper: CanvasTexture | null = null;
  private pen: CanvasRenderingContext2D | null = null;
  private readonly said: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private word = 0;
  private readonly glass: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private wants = 0;

  constructor(private readonly light: WorldLight) {
    const quad = () => {
      const g = new InstancedBufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      return g;
    };
    const own = (g: InstancedBufferGeometry, name: string, n: number, many: number) => {
      const a = new InstancedBufferAttribute(new Float32Array(many * n), n);
      a.setUsage(DynamicDrawUsage);
      g.setAttribute(name, a);
      return a;
    };
    const g = quad();
    this.from = own(g, 'from', 4, MOST);
    this.way = own(g, 'way', 4, MOST);
    this.how = own(g, 'how', 4, MOST);
    this.dye = own(g, 'dye', 4, MOST);
    this.how.array.fill(0);
    g.instanceCount = MOST;
    const blend = { transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, side: DoubleSide } as const;
    this.bits = new Mesh(g, new ShaderMaterial({ ...blend, uniforms: { ...light.shared }, vertexShader: BITS_POINTS, fragmentShader: BITS_LOOK }));
    this.bits.frustumCulled = false;
    this.bits.renderOrder = 35;
    this.bits.visible = false;

    const n = TRAILS * POINTS * 2;
    const tg = new BufferGeometry();
    for (const [name, k] of [
      ['position', 3],
      ['dye', 4],
      ['side', 1],
    ] as const) {
      const a = new BufferAttribute(new Float32Array(n * k), k);
      a.setUsage(DynamicDrawUsage);
      tg.setAttribute(name, a);
    }
    const i: number[] = [];
    for (let t = 0; t < TRAILS; t++)
      for (let k = 0; k + 1 < POINTS; k++) {
        const a = (t * POINTS + k) * 2;
        i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    tg.setIndex(i);
    this.tail = new Mesh(
      tg,
      new ShaderMaterial({
        ...blend,
        vertexShader: 'attribute vec4 dye;attribute float side;varying vec4 c;varying float s;void main(){c=dye;s=side;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec4 c;varying float s;${OUT}void main(){float k=1.-s*s;float a=c.a*smoothstep(0.,.55,k);gl_FragColor=vec4(c.rgb*(.9+.5*k*c.a),1.);\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,a*.8);}`,
      }),
    );
    this.tail.frustumCulled = false;
    this.tail.renderOrder = 34;
    this.tail.visible = false;

    const wg = quad();
    own(wg, 'from', 4, WORDS);
    own(wg, 'how', 4, WORDS);
    wg.instanceCount = WORDS;
    this.said = new Mesh(
      wg,
      new ShaderMaterial({
        ...blend,
        depthTest: false,
        uniforms: { uTime: light.shared.uTime, map: { value: null } },
        vertexShader: /* glsl */ `attribute vec4 from,how;uniform float uTime;varying vec2 u;varying float a;
          void main(){float t=(uTime-from.w)/1.25;a=t<0.||t>1.||how.x<=0.?0.:smoothstep(1.,.68,t);
          vec3 p=from.xyz;p.y+=.95*(1.-pow(1.-clamp(t,0.,1.),2.6));
          // It jumps out, a little too large, and settles.
          float s=t<0.?0.:1.-exp(-t*17.)*cos(t*24.);
          vec4 e=viewMatrix*vec4(p,1.);float d=max(-e.z,1.);
          e.xy+=position.xy*vec2(4.,1.)*how.x*s*(.13+.024*d);
          u=vec2((position.x*.5+.5)*.5+how.z,(position.y*.5+.5)/7.+how.w);gl_Position=a>0.?projectionMatrix*e:vec4(2.);}`,
        fragmentShader: 'varying vec2 u;varying float a;uniform sampler2D map;void main(){vec4 c=texture2D(map,u);gl_FragColor=vec4(c.rgb*c.a,1.);\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*a,c.a*a);}',
      }),
    );
    this.said.frustumCulled = false;
    this.said.renderOrder = 60;
    this.said.visible = false;
    const dg = quad();
    const drops = own(dg, 'drop', 4, DROPS);
    for (let k = 0; k < DROPS; k++) drops.setXYZW(k, ((k * 0.618) % 1) * 2 - 1, ((k * 0.3819 + 0.13) % 1) * 2 - 0.7, 0.025 + 0.06 * ((k * 0.271) % 1) ** 2, (k + 0.5) / DROPS);
    dg.instanceCount = DROPS;
    this.glass = new Mesh(dg, new ShaderMaterial({ ...blend, depthTest: false, uniforms: { ...light.shared, uWet: { value: 0 }, uAspect: { value: 1 } }, vertexShader: DROP_POINTS, fragmentShader: DROP_LOOK }));
    this.glass.frustumCulled = false;
    this.glass.renderOrder = 70;
    this.glass.visible = false;
    this.node.add(this.bits, this.tail, this.said, this.glass);
  }

  puff(kind: Puff, at: Vector3, how: { color?: string; much?: number; way?: Vector3 } = {}) {
    const much = Math.min(4, Math.max(0.1, how.much ?? 1));
    const asked = how.color ?? USUAL[kind];
    const { calm } = this.light;
    const between = ([a, b]: [number, number]) => a + (b - a) * Math.random();
    for (const one of KINDS[kind]) {
      const flat = one.form === 'ring' || one.form === 'burst';
      const many = flat ? one.many : Math.max(1, Math.round(one.many * much * (calm ? 0.45 : 1)));
      const size = Math.min(1.5, Math.sqrt(much));
      for (let k = 0; k < many; k++) {
        const i = this.next++ % MOST;
        const a = Math.random() * Math.PI * 2;
        const [out, up] = [between(one.out) * size, between(one.up) * size];
        const r = one.wide * Math.sqrt(Math.random()) * size;
        const lasts = between(one.lasts);
        this.from.setXYZW(i, at.x + Math.cos(a) * r, at.y + (flat ? 0.03 : Math.random() * one.wide * 0.6), at.z + Math.sin(a) * r, this.t + (flat ? k * 0.16 : Math.random() * 0.05));
        this.way.setXYZW(i, Math.cos(a) * out + (how.way?.x ?? 0) * (0.5 + Math.random() * 0.6), up + (how.way?.y ?? 0) * 0.8, Math.sin(a) * out + (how.way?.z ?? 0) * (0.5 + Math.random() * 0.6), lasts);
        this.how.setXYZW(i, between(one.size) * (flat ? size : 1), one.grows, FORM[one.form] + Math.random() * 0.99, Math.round(one.falls * 10) * 10 + Math.min(9.9, one.drag));
        const [cr, cg, cb] = this.light.color(one.colors[k % one.colors.length] ?? asked);
        this.dye.setXYZW(i, cr, cg, cb, one.bright ?? 0);
        this.ends = Math.max(this.ends, this.t + lasts + 0.4);
      }
    }
    for (const a of [this.from, this.way, this.how, this.dye]) a.needsUpdate = true;
  }

  trail(of: Object3D, how: { color?: string; wide?: number; lasts?: number } = {}) {
    const p = of.getWorldPosition(new Vector3());
    const it = { of, color: this.light.color(how.color ?? 'snow'), wide: how.wide ?? 0.16, lasts: how.lasts ?? 0.5, past: Array.from({ length: POINTS }, () => p.clone()), age: Array(POINTS).fill(9) as number[], on: true };
    if (this.tails.length >= TRAILS) this.tails.shift();
    this.tails.push(it);
    return () => {
      it.on = false;
    };
  }

  words(text: string, at: Vector3, how: { color?: string; big?: number } = {}) {
    if (!this.pen) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 896;
      this.pen = canvas.getContext('2d');
      const t = (this.paper = new CanvasTexture(canvas));
      t.colorSpace = SRGBColorSpace;
      t.magFilter = LinearFilter;
      t.minFilter = LinearMipmapLinearFilter;
      this.said.material.uniforms.map.value = t;
    }
    const pen = this.pen;
    if (!pen || !this.paper) return;
    const i = this.word++ % WORDS;
    const [x, y] = [(i % 2) * 512, Math.floor(i / 2) * 128];
    const [r, g, b] = this.light.color(how.color ?? 'snow').map((v) => Math.round(255 * v ** (1 / 2.2)));
    const say = [...text].slice(0, 24).join('');
    pen.clearRect(x, y, 512, 128);
    pen.save();
    pen.beginPath();
    pen.rect(x, y, 512, 128);
    pen.clip();
    pen.font = '800 88px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const k = Math.min(1, 460 / Math.max(1, pen.measureText(say).width));
    pen.translate(x + 256, y + 66);
    pen.scale(k, k);
    pen.lineWidth = 20;
    pen.strokeStyle = 'rgba(24,16,34,.88)';
    pen.strokeText(say, 0, 0);
    pen.fillStyle = `rgb(${r},${g},${b})`;
    pen.fillText(say, 0, 0);
    pen.restore();
    this.paper.needsUpdate = true;
    const gm = this.said.geometry;
    const [from, own] = [gm.getAttribute('from') as InstancedBufferAttribute, gm.getAttribute('how') as InstancedBufferAttribute];
    from.setXYZW(i, at.x, at.y, at.z, this.t);
    own.setXYZW(i, how.big ?? 1, 0, (i % 2) * 0.5, 1 - (Math.floor(i / 2) + 1) / 7);
    from.needsUpdate = own.needsUpdate = true;
    this.said.visible = true;
    this.ends = Math.max(this.ends, this.t + 1.4);
  }

  wet(much: number) {
    this.wants = this.light.calm ? 0 : Math.min(1, Math.max(0, much));
  }
  update(t: number, dt: number, camera: PerspectiveCamera) {
    const { uWet, uAspect } = this.glass.material.uniforms;
    // Drops come soon and go slowly.
    uWet.value += (this.wants - uWet.value) * Math.min(1, dt * (this.wants > uWet.value ? 2.5 : 0.8));
    uAspect.value = camera.aspect;
    this.glass.visible = uWet.value > 0.02;
    // A clock that went back is another world: nothing of the old one stays in the air.
    if (t < this.t - 1) this.how.array.fill(0);
    this.t = t;
    const busy = t < this.ends;
    this.bits.visible = busy;
    if (!busy) this.said.visible = false;
    this.tail.visible = this.tails.length > 0;
    if (!this.tails.length) return;
    const g = this.tail.geometry;
    const [p, dye, side] = [g.getAttribute('position') as BufferAttribute, g.getAttribute('dye') as BufferAttribute, g.getAttribute('side') as BufferAttribute];
    const eye = V.setFromMatrixPosition(camera.matrixWorld);
    for (let k = this.tails.length - 1; k >= 0; k--) {
      const it = this.tails[k];
      for (let i = 0; i < POINTS; i++) it.age[i] += dt;
      it.of.getWorldPosition(A);
      // A point stays behind for each bit of the way, and not for each picture.
      const step = it.lasts / POINTS;
      if (it.on) {
        if (it.age[1] - it.age[0] > step || it.age[0] > 5) {
          it.past.unshift(it.past.pop()!.copy(A));
          it.age.unshift(0);
          it.age.length = POINTS;
        }
        it.past[0].copy(A);
        it.age[0] = 0;
      } else if (it.age[0] > it.lasts) {
        this.tails.splice(k, 1);
        continue;
      }
    }
    for (let k = 0; k < TRAILS; k++) {
      const it = this.tails[k];
      for (let i = 0; i < POINTS; i++) {
        const o = (k * POINTS + i) * 2;
        if (!it) {
          for (const s of [0, 1]) {
            p.setXYZ(o + s, 0, -999, 0);
            dye.setXYZW(o + s, 0, 0, 0, 0);
          }
          continue;
        }
        const at = it.past[i];
        const left = Math.max(0, 1 - it.age[i] / it.lasts);
        B.subVectors(it.past[Math.max(0, i - 1)], it.past[Math.min(POINTS - 1, i + 1)]);
        C.subVectors(eye, at).cross(B);
        const l = C.length();
        C.multiplyScalar(l > 1e-6 ? (it.wide * 0.5 * Math.sqrt(left)) / l : 0);
        for (const s of [0, 1]) {
          const m = s ? 1 : -1;
          p.setXYZ(o + s, at.x + C.x * m, at.y + C.y * m, at.z + C.z * m);
          dye.setXYZW(o + s, ...it.color, left * left * 0.75);
          side.setX(o + s, m);
        }
      }
    }
    p.needsUpdate = dye.needsUpdate = side.needsUpdate = true;
  }

  drop() {
    for (const m of [this.bits, this.tail, this.said, this.glass]) {
      m.geometry.dispose();
      m.material.dispose();
    }
    this.paper?.dispose();
    this.tails.length = 0;
    this.node.removeFromParent();
  }
}

const DROP_POINTS = /* glsl */ `
attribute vec4 drop;
uniform float uTime,uWet,uAspect;
varying vec2 q;
varying float a;
void main(){
  float t=fract(uTime*(.16+.1*fract(drop.w*7.7))+drop.w*3.7),n=floor(uTime*(.16+.1*fract(drop.w*7.7))+drop.w*3.7);
  float there=step(fract(drop.w+n*.618),uWet*.9);
  q=position.xy;
  // It holds on for a while, and then it runs.
  vec2 p=vec2(fract(drop.x*.5+.5+n*.37)*2.-1.,drop.y+fract(n*.53)*.4-smoothstep(.45,1.,t)*(.25+drop.z*4.));
  a=there*smoothstep(0.,.05,t)*smoothstep(1.,.8,t);
  float s=drop.z*(.7+.3*smoothstep(0.,.1,t));
  gl_Position=a>0.?vec4(p+q*s*vec2(1./max(uAspect,.001),1.15)*min(1.,uAspect*1.4),0.,1.):vec4(2.);
}`;
const DROP_LOOK = /* glsl */ `
varying vec2 q;
varying float a;
${SKY}${OUT}
void main(){
  float r=length(q*vec2(1.,.92+.1*q.y));
  float k=smoothstep(1.,.86,r)*a;
  if(k<.01)discard;
  // In a drop the world is upside down: the sky is below, and it is dark above.
  vec3 c=mix(uTop*.35,uLow*1.05,smoothstep(.75,-.75,q.y));
  c+=vec3(1.)*smoothstep(.22,.05,length(q-vec2(-.32,.38)))*.9;
  float rim=smoothstep(.55,1.,r);
  k*=.2+.6*rim+.5*smoothstep(.25,.05,length(q-vec2(-.32,.38)));
  gl_FragColor=vec4(soften(c),1.);
#include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*k,k);
}`;
const BITS_POINTS = /* glsl */ `
attribute vec4 from,way,how,dye;
${WIND}
varying vec2 q;
varying vec4 c;
varying vec3 vAt,vN;
varying vec2 is;
varying float u;
void main(){
  float t=uTime-from.w;
  u=t/way.w;
  if(how.x<=0.||u<0.||u>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
  float form=floor(how.z),luck=fract(how.z);
  float falls=floor(how.w*.1);
  float drag=max(how.w-falls*10.,.01);
  falls*=.1;
  float k=(1.-exp(-drag*t))/drag;
  vec3 at=from.xyz+way.xyz*k;
  at.y-=falls*(t-k)/drag;
  if(form<.5||(form>2.5&&form<5.5)||form>7.5)at+=vec3(uWind.x,0.,uWind.y)*uWind.z*(t*t*.16+.02*t);
  float size=how.x*(1.+how.y*(1.-pow(1.-u,2.2)));
  q=position.xy;is=vec2(form,luck);c=dye;
  vec3 toEye=normalize(cameraPosition-at);
  vec3 side=normalize(cross(vec3(0.,1.,0.),toEye)),up=cross(toEye,side);
  vN=toEye;
  vec3 p=at;
  if(form>5.5&&form<6.5){
    // Rings lie on the ground.
    p+=vec3(position.x,.0,position.y)*size;
    vN=vec3(0.,1.,0.);
  }else if(form>2.5&&form<5.5){
    // Paper, leaves and petals turn over as they fall, each in its own way.
    float a=t*(4.+luck*7.)*(.35+.65*exp(-t*.6))+luck*40.,b=t*(2.6+luck*3.)+luck*17.;
    vec3 x=vec3(cos(b),0.,sin(b)),y=vec3(-sin(b)*sin(a),cos(a),cos(b)*sin(a));
    at.x+=sin(t*3.1+luck*30.)*.09*t;at.z+=cos(t*2.7+luck*50.)*.09*t;
    float bow=position.x*position.x*.35;
    vN=cross(x,y);
    p=at+(x*position.x*(form>4.5?.8:form>3.5?.55:.5+.5*luck)+y*position.y+vN*bow)*size;
  }else if((form>.5&&form<1.5)||form>9.5){
    // Drops are long the way they fly, and wind is nothing else.
    vec3 v=way.xyz*exp(-drag*t);v.y-=falls*(1.-exp(-drag*t))/drag;
    float fast=length(v);
    vec3 y=normalize(v+.001),x=normalize(cross(y,toEye));
    p=at+(x*position.x+y*position.y*(form>9.5?16.:1.+min(fast*.22,1.6)))*size;
  }else{
    float a=form<.5?luck*6.28+t*(luck-.5):form<2.5?luck*.8+t*1.5*(luck-.5):0.;
    float cs=cos(a),sn=sin(a);
    vec2 r=vec2(position.x*cs-position.y*sn,position.x*sn+position.y*cs);
    p=at+(side*r.x+up*r.y)*size;
  }
  vAt=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;

const BITS_LOOK = /* glsl */ `
uniform float uTime;
varying vec2 q;
varying vec4 c;
varying vec3 vAt,vN;
varying vec2 is;
varying float u;
${SKY}${OUT}${LIGHT}
void main(){
  float form=is.x,luck=is.y,r=length(q),a=0.;
  vec3 col=c.rgb,n=normalize(vN);
  float add=0.;
  if(form>9.5){
    a=smoothstep(1.,.2,abs(q.x))*smoothstep(1.,.1,abs(q.y))*sin(3.1416*u)*.75;
    col*=ambient(vec3(0.,1.,0.))*1.1+uSunCol*.6;
  }else if(form<.5){
    // A small cloud: round, eaten away from its edge, with light from above.
    vec4 t=texture(uNoise,q*.11+luck*7.+u*.05);
    float d=r+(t.r-.5)*.75;
    a=smoothstep(.95,.35,d+u*.35)*(1.-u)*smoothstep(0.,.08,u)*.62;
    n=normalize(vec3(q.x*.7,.75+q.y*.7,.5));
    col*=ambient(n)*1.1+uSunCol*(.35+.4*clamp(q.y+.3,0.,1.));
  }else if(form<1.5){
    a=smoothstep(1.,.72,length(vec2(q.x*(1.35+.5*q.y),q.y)))*smoothstep(1.,.7,u);
    col=mix(col,vec3(1.),.35+.5*smoothstep(.35,.0,length(q-vec2(-.25,.3))))*(ambient(vec3(0.,1.,0.))+uSunCol*.5);
    a*=.85;
  }else if(form<2.5){
    // Four points of light, the upright ones longer.
    vec2 p=abs(q);
    float s=max(0.,1.-pow(pow(p.x*1.15,.52)+pow(p.y,.52),1.92));
    a=smoothstep(0.,.12,s)*(1.-u*u);add=1.;
    col=mix(col,vec3(1.),smoothstep(.25,.8,s)*.8)*c.a;
  }else if(form<3.5){
    // Rounds, petals and bows: nothing with corners.
    vec2 p=q;
    float d=luck<.4?length(p)-.82:luck<.72?length(vec2(p.x*1.25,p.y))-.92*(1.-.25*p.y):abs(p.x-.55*sin(p.y*3.))-.26+smoothstep(.75,1.,abs(p.y))*.4;
    float w=fwidth(d);
    a=clamp(.5-d/max(w,.001),0.,1.)*smoothstep(1.,.86,u);
    if(!gl_FrontFacing)col*=.72;
    col*=ambient(vec3(0.,1.,0.))*.9+uSunCol*(.35+.65*abs(dot(n,uSun)));
    col+=uSunCol*pow(abs(dot(reflect(-normalize(cameraPosition-vAt),n),uSun)),12.)*.4;
  }else if(form<4.5){
    float y=q.y*.5+.5;
    float d=abs(q.x)-sin(3.1416*pow(y,.85))*.92;
    float w=fwidth(d);
    a=clamp(.5-d/max(w,.001),0.,1.)*smoothstep(1.,.85,u);
    col*=(1.-.25*smoothstep(.09,.0,abs(q.x)))*(ambient(vec3(0.,1.,0.))+uSunCol*(.35+.65*abs(dot(n,uSun))));
  }else if(form<5.5){
    float y=q.y*.5+.5;
    float d=abs(q.x)-sin(3.1416*pow(y,.6))*.95+smoothstep(.86,1.,y)*(1.-smoothstep(.0,.35,abs(q.x)))*.5;
    float w=fwidth(d);
    a=clamp(.5-d/max(w,.001),0.,1.)*smoothstep(1.,.85,u);
    col*=(.86+.2*y)*(ambient(vec3(0.,1.,0.))+uSunCol*(.4+.6*abs(dot(n,uSun))));
  }else if(form<6.5){
    float w=.24*(1.-u)+.03;
    float d=abs(r-(1.-w-.02));
    a=smoothstep(w,.0,d)*(1.-u)*.9;
    if(c.a>.1){col*=c.a;add=.55;}else col*=ambient(vec3(0.,1.,0.))+uSunCol*.6;
  }else if(form>8.5){
    // Two wings that beat, and a body between them.
    float beat=sin(uTime*(17.+luck*6.)+luck*40.),x=abs(q.x);
    float wing=(x*(.55+.5*beat)-x*x*(.5+.45*beat))*1.1;
    float d=abs(q.y-wing+.08)-.13*(1.-x)*(1.-.3*x);
    d=min(d,length(q*vec2(1.,.8)+vec2(0.,.06))-.17);
    float w=max(fwidth(d),.01);
    a=clamp(.5-d/w,0.,1.)*smoothstep(1.,.8,x)*smoothstep(1.,.75,u)*smoothstep(0.,.05,u);
    col=mix(col,col*.25,smoothstep(.62,.8,x))*(ambient(vec3(0.,1.,0.))+uSunCol*.6);
  }else if(form<7.5){
    float an=atan(q.y,q.x);
    float k=.62+.3*sin(an*9.+luck*20.)+.12*sin(an*4.+luck*9.);
    a=smoothstep(k,k-.18,r*(.7+.5*u))*(1.-u);
    a*=smoothstep(.0,.35,r+.35-u*1.1);
    col*=c.a;add=.4;
  }else{
    float pop=smoothstep(.93,1.,u);
    a=smoothstep(1.,.93,r)*(.12+.75*smoothstep(.6,.97,r))*(1.-pop);
    a=max(a,smoothstep(.2,.1,length(q-vec2(-.4,.42)))*.95*(1.-pop));
    col=mix(col,sky(reflect(-normalize(cameraPosition-vAt),n)),.3);
  }
  // Nobody has their eyes in a cloud of dust, nor in a drop.
  float off=length(cameraPosition-vAt);
  a*=form<.5?smoothstep(1.6,4.5,off)*.8:smoothstep(.5,1.8,off);
  if(a<=.004)discard;
  col=air(col,vAt);
  gl_FragColor=vec4(soften(col),1.);
#include <colorspace_fragment>
  // What gives light is added to what is behind it, and what does not is in front of it.
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add*.85));
}`;

/** Everything that is there for a moment: dust, water, paper, a word that goes up. */
export const makeEffects = (light: WorldLight) => new WorldEffects(light);
