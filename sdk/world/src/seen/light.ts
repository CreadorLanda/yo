import {
  AdditiveBlending,
  Color,
  DataTexture,
  DirectionalLight,
  DynamicDrawUsage,
  FrontSide,
  Group,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PCFShadowMap,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import type { Sky, SkyLook } from '../format.ts';
import type { Surface, V3 } from '../piece.ts';
import type { Detail, Lamp, Light, Theme } from '../seen.ts';
import { hexToLab, KIT, linear, mix, type KitColor, type Lab } from './color.ts';
import { END, LIGHT, LIT, OUT, SKY } from './glsl.ts';
import { lookOf, type Look } from './looks.ts';
import { leafTexture } from './leaves.ts';
import { noiseTexture } from './noise.ts';
import { bodySurface, depthSurface, fallsSurface, ghostSurface, glassSurface, leafSurface, type Uniforms } from './surface.ts';

/** What stands still is on this layer: its shadow is made once, and not with that of what moves. */
export const STILL = 1;
const MOVES = 2;

/** How wide the field of the lamps is, and how many points it has. */
const FIELD = 112;
const POINTS = 128;

/** For each detail: the shadow map of what moves and how wide it is, and the one of what stands still. */
const SHADOWS = [
  { near: 0, wide: 16, far: 1024 },
  { near: 512, wide: 18, far: 1024 },
  { near: 1024, wide: 26, far: 2048 },
  { near: 1024, wide: 30, far: 2048 },
] as const;
/** How wide the shadows of what stands still go. */
const REACH = 150;

type Lit = { at: Vector3; color: Color; reach: number; much: number };

const [A, B, UP] = [new Vector3(), new Vector3(), new Vector3(0, 1, 0)];

export class WorldLight implements Light {
  readonly node = new Group();
  readonly sun = new Vector3();
  /** Where the sun or the moon is seen. */
  readonly disc = new Vector3();
  readonly is: Look;
  readonly shared: Uniforms;
  readonly calm: boolean;
  /** Whether each point of the picture is looked at several times, which is what the edge of a leaf needs. */
  readonly smooth: boolean;
  private readonly kinds: Partial<Record<Surface | 'ghost' | 'depth' | 'swaying', ShaderMaterial>> = {};
  private readonly dressed: Material[] = [];
  private readonly near: DirectionalLight;
  private readonly far: DirectionalLight;
  private readonly lit = new Set<Lit>();
  private readonly fields: [DataTexture, DataTexture];
  private readonly sum = new Float32Array(POINTS * POINTS * 7);
  private readonly middle = new Vector2(1e9, 0);
  private stale = true;
  private readonly shown = new Vector3(1e9, 0, 0);
  private still = true;
  private wait = 0;
  private how: (typeof SHADOWS)[number] = SHADOWS[3];
  private readonly halos: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private last = 0;

  constructor(
    readonly gl: WebGLRenderer,
    readonly look: SkyLook,
    private readonly theme: Theme,
    sky: Sky,
    calm: boolean,
  ) {
    const is = (this.is = lookOf(look, theme, sky));
    this.calm = calm;
    this.smooth = !!gl.getContextAttributes().antialias;
    gl.shadowMap.enabled = true;
    gl.shadowMap.type = PCFShadowMap;
    const point = (to: Vector3, high: number) => {
      const [a, h] = [(is.way * Math.PI) / 180, (high * Math.PI) / 180];
      to.set(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
    };
    point(this.sun, is.from);
    point(this.disc, is.high);
    const c = (lab: Lab, k = 1) => new Color(...linear(lab)).multiplyScalar(k);
    const field = () => {
      const t = new DataTexture(new Uint8Array(POINTS * POINTS * 4), POINTS, POINTS, RGBAFormat);
      t.magFilter = t.minFilter = LinearFilter;
      t.needsUpdate = true;
      return t;
    };
    this.fields = [field(), field()];
    const wind = 0.62;
    this.shared = {
      // How high the water of the land is, for what floats over it.
      uFlood: { value: -1e4 },
      uTime: { value: 0 },
      uWho: { value: new Vector4() },
      uWind: { value: new Vector4(Math.cos(wind), Math.sin(wind), 0.25 + sky.wind * 1.9 * (calm ? 0.45 : 1) + (look === 'storm' ? 0.7 : 0), 0) },
      uTop: { value: c(is.top) },
      uMid: { value: c(is.mid) },
      uLow: { value: c(is.low) },
      uUnder: { value: c(is.under) },
      uGlow: { value: c(is.glow, is.shine) },
      uDisc: { value: this.disc },
      uSun: { value: this.sun },
      uSunCol: { value: c(is.sun, is.power) },
      uAbove: { value: c(is.above, is.air[0]) },
      uAround: { value: c(is.around, is.air[1]) },
      uBelow: { value: c(is.below, is.air[2]) },
      uRim: { value: c(is.rim, 1) },
      uEdge: { value: is.edge },
      uHaze: { value: new Vector4(...is.haze, 0) },
      uMood: { value: new Vector4(is.dark || look === 'sunset' || look === 'storm' ? 1 : 0, is.lamps, is.shade, is.through) },
      uNoise: { value: noiseTexture() },
      uLeaves: { value: leafTexture() },
      uNear: { value: null },
      uFar: { value: null },
      uNearAt: { value: new Matrix4() },
      uFarAt: { value: new Matrix4() },
      uGrid: { value: new Vector4() },
      uShades: { value: new Vector2() },
      uLampA: { value: this.fields[0] },
      uLampB: { value: this.fields[1] },
      uLampAt: { value: new Vector3(0, 0, 1 / FIELD) },
    };

    const cast = (layer: number, wide: number) => {
      const l = new DirectionalLight(c(is.sun), 0);
      l.castShadow = true;
      l.shadow.camera.layers.set(layer);
      Object.assign(l.shadow.camera, { left: -wide / 2, right: wide / 2, top: wide / 2, bottom: -wide / 2, near: 1, far: 420 });
      l.shadow.camera.updateProjectionMatrix();
      this.node.add(l, l.target);
      return l;
    };
    this.near = cast(MOVES, this.how.wide);
    // What a game puts in the scene by itself is on the first layer, and moves or not: it is drawn here too.
    this.near.shadow.camera.layers.enable(0);
    this.near.intensity = is.power * Math.PI;
    this.far = cast(STILL, REACH);
    this.far.shadow.autoUpdate = false;
    const air = new HemisphereLight(c(is.above), c(is.below), is.air[0] * Math.PI);
    this.node.add(air);

    this.halos = new Mesh(haloShape(), haloSurface(this.shared));
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 41;
    this.halos.visible = is.lamps > 0;
    this.node.add(this.halos);
    this.detail(3);
  }

  get dark() {
    return this.is.dark;
  }

  /** The colour itself, before any light falls on it. */
  lab(name: string): Lab {
    if (name === 'main' || name === 'pop') {
      const [L, a, b] = hexToLab(this.theme[name]);
      // A theme may be nearly black or nearly white, and a thing with no light and no shade on it has no shape.
      const l = Math.min(0.88, Math.max(0.4, L));
      const k = Math.min(1, 0.175 / (Math.hypot(a, b) || 1));
      return [l, a * k, b * k];
    }
    return name in KIT ? KIT[name as KitColor] : hexToLab(name);
  }
  color(name: string): V3 {
    const lab = this.lab(name);
    // At night a colour keeps a little of the night in it.
    return linear(this.dark ? mix(lab, this.is.above, 0.07) : lab);
  }

  surface(kind: Surface | 'ghost'): ShaderMaterial {
    // Metal and lamps are the same material as walls: how much something shines and glows is in its points.
    const k = kind === 'metal' || kind === 'glow' ? 'body' : kind;
    const was = this.kinds[k];
    if (was) return was;
    const m = (this.kinds[k] = k === 'leaf' ? leafSurface(this.shared, this.smooth) : (k === 'falls' ? fallsSurface : k === 'glass' ? glassSurface : k === 'ghost' ? ghostSurface : bodySurface)(this.shared));
    this.shorter(m);
    return m;
  }
  /** What draws the shadow of a surface. */
  shade(kind: Surface): ShaderMaterial {
    const sways = kind === 'leaf';
    return (this.kinds[sways ? 'swaying' : 'depth'] ??= depthSurface(this.shared, sways));
  }

  lamp(at: V3, color: string, reach: number): Lamp {
    const it: Lit = { at: new Vector3(...at), color: new Color(...this.color(color)), reach, much: 1 };
    this.lit.add(it);
    this.stale = true;
    return {
      move: (to) => {
        if (it.at.x === to[0] && it.at.y === to[1] && it.at.z === to[2]) return;
        it.at.set(...to);
        this.stale = true;
      },
      dim: (much) => {
        if (Math.abs(it.much - much) < 0.02) return;
        it.much = much;
        this.stale = true;
      },
      drop: () => {
        this.lit.delete(it);
        this.stale = true;
      },
    };
  }

  moved() {
    this.still = true;
  }

  private lite = false;
  /** Whether each point is painted the short way: see LITE in glsl.ts. What is made from now on is too. */
  short(yes: boolean) {
    if (yes === this.lite) return;
    this.lite = yes;
    for (const m of [...Object.values(this.kinds), ...this.dressed]) this.shorter(m);
  }
  private shorter(m: Material) {
    const defines = (m.defines ??= {});
    if ('LITE' in defines === this.lite) return;
    if (this.lite) defines.LITE = '';
    else delete defines.LITE;
    m.needsUpdate = true;
  }
  /** The same for what others made in this light. */
  shorten(node: Object3D) {
    node.traverse((o) => {
      const { material } = o as Mesh;
      for (const m of Array.isArray(material) ? material : material ? [material] : []) if ((m as ShaderMaterial).isShaderMaterial) this.shorter(m);
    });
  }

  detail(is: Detail) {
    this.how = SHADOWS[is];
    const { near, far, how } = this;
    const [n, f] = [near.shadow, far.shadow];
    near.castShadow = how.near > 0;
    if (how.near && n.mapSize.x !== how.near) {
      n.mapSize.set(how.near, how.near);
    }
    Object.assign(n.camera, { left: -how.wide / 2, right: how.wide / 2, top: how.wide / 2, bottom: -how.wide / 2 });
    n.camera.updateProjectionMatrix();
    if (f.mapSize.x !== how.far) {
      f.mapSize.set(how.far, how.far);
      this.still = true;
    }
    const [a, b] = [how.near ? how.wide / how.near : 0, REACH / how.far];
    (this.shared.uGrid.value as Vector4).set(a * 1.1, how.near ? 1.15 / how.near : 0, b * 0.85, 1 / how.far);
  }

  /** Stands a light over a place, moved by whole points of its map, so that no edge of a shadow swims. */
  private stand(l: DirectionalLight, over: Vector3, point: number) {
    const [x, y] = [A.crossVectors(UP, this.sun).normalize(), B.crossVectors(this.sun, A).normalize()];
    const [i, j] = [over.dot(x), over.dot(y)];
    l.target.position
      .copy(over)
      .addScaledVector(x, Math.round(i / point) * point - i)
      .addScaledVector(y, Math.round(j / point) * point - j);
    l.position.copy(l.target.position).addScaledVector(this.sun, 200);
    l.updateMatrixWorld();
    l.target.updateMatrixWorld();
  }

  update(t: number, around: Vector3, camera: PerspectiveCamera, who: Vector3 | null = null) {
    const { shared: s, near, far, how } = this;
    const dt = Math.min(0.2, Math.max(0, t - this.last));
    this.last = t;
    s.uTime.value = t;
    if (who) s.uWho.value.set(who.x, who.y, who.z, 1);
    else s.uWho.value.w = 0;
    camera.layers.enable(STILL);
    camera.layers.enable(MOVES);
    if (how.near) this.stand(near, around, how.wide / how.near);
    this.wait -= dt;
    const away = Math.hypot(around.x - this.shown.x, around.z - this.shown.z) > REACH * 0.2;
    if ((this.still && this.wait <= 0) || away) {
      this.still = false;
      // What is being built or falls apart changes in each picture, and this one is allowed to come a little later.
      this.wait = 0.2;
      this.shown.copy(around);
      this.stand(far, around, REACH / how.far);
      far.shadow.needsUpdate = true;
    }
    const [n, f] = [near.shadow.map?.depthTexture ?? null, far.shadow.map?.depthTexture ?? null];
    s.uNear.value = n;
    s.uFar.value = f;
    s.uNearAt.value = near.shadow.matrix;
    s.uFarAt.value = far.shadow.matrix;
    (s.uShades.value as Vector2).set(n && how.near ? 1 : 0, f ? 1 : 0);
    if (this.is.lamps > 0) this.glow(around, camera);
  }

  /** Paints the field of light of all the lamps that are near. */
  private glow(around: Vector3, camera: PerspectiveCamera) {
    const { middle, sum, lit } = this;
    if (Math.hypot(around.x - middle.x, around.z - middle.y) > 14) {
      const step = FIELD / POINTS;
      middle.set(Math.round(around.x / step) * step, Math.round(around.z / step) * step);
      this.stale = true;
    }
    if (this.stale) {
      this.stale = false;
      sum.fill(0);
      const step = FIELD / POINTS;
      const [x0, z0] = [middle.x - FIELD / 2, middle.y - FIELD / 2];
      for (const l of lit) {
        const r = l.reach;
        if (l.much <= 0 || Math.abs(l.at.x - middle.x) > FIELD / 2 + r || Math.abs(l.at.z - middle.y) > FIELD / 2 + r) continue;
        const [i0, i1] = [Math.max(0, Math.floor((l.at.x - r - x0) / step)), Math.min(POINTS - 1, Math.ceil((l.at.x + r - x0) / step))];
        const [j0, j1] = [Math.max(0, Math.floor((l.at.z - r - z0) / step)), Math.min(POINTS - 1, Math.ceil((l.at.z + r - z0) / step))];
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const [dx, dz] = [l.at.x - (x0 + (i + 0.5) * step), l.at.z - (z0 + (j + 0.5) * step)];
            const q = 1 - (dx * dx + dz * dz) / (r * r);
            if (q <= 0) continue;
            const w = q * q * l.much;
            const k = (j * POINTS + i) * 7;
            sum[k] += l.color.r * w;
            sum[k + 1] += l.color.g * w;
            sum[k + 2] += l.color.b * w;
            const d = Math.hypot(dx, dz) + 0.7;
            sum[k + 3] += (dx / d) * w;
            sum[k + 4] += (dz / d) * w;
            sum[k + 5] += l.at.y * w;
            sum[k + 6] += w;
          }
      }
      const [a, b] = this.fields.map((f) => f.image.data as Uint8Array);
      for (let i = 0; i < POINTS * POINTS; i++) {
        const [k, o] = [i * 7, i * 4];
        const w = sum[k + 6];
        const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v * 255)));
        a[o] = byte(Math.sqrt(sum[k] / 1.6));
        a[o + 1] = byte(Math.sqrt(sum[k + 1] / 1.6));
        a[o + 2] = byte(Math.sqrt(sum[k + 2] / 1.6));
        a[o + 3] = byte(Math.min(1, w * 6));
        b[o] = byte(0.502 + (w ? sum[k + 3] / w : 0) * 0.5);
        b[o + 1] = byte(0.502 + (w ? sum[k + 4] / w : 0) * 0.5);
        b[o + 2] = byte(((w ? sum[k + 5] / w : 0) + 16) / 64);
        b[o + 3] = 255;
      }
      for (const f of this.fields) f.needsUpdate = true;
      (this.shared.uLampAt.value as Vector3).set(middle.x, middle.y, 1 / FIELD);
    }
    const g = this.halos.geometry;
    const [at, col] = [g.getAttribute('at') as InstancedBufferAttribute, g.getAttribute('glow') as InstancedBufferAttribute];
    let n = 0;
    for (const l of lit) {
      if (n >= at.count) break;
      if (l.much <= 0 || l.at.distanceTo(camera.position) > 140) continue;
      at.setXYZW(n, l.at.x, l.at.y, l.at.z, l.reach);
      col.setXYZ(n++, l.color.r * l.much, l.color.g * l.much, l.color.b * l.much);
    }
    g.instanceCount = n;
    at.needsUpdate = col.needsUpdate = true;
  }

  dress(model: Object3D) {
    model.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      const one = (from: Material) => {
        const it = guest(from as MeshLambertMaterial, this.shared);
        this.dressed.push(it);
        return it;
      };
      m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material);
      m.castShadow = true;
    });
  }

  drop() {
    for (const m of [...Object.values(this.kinds), ...this.dressed]) m?.dispose();
    for (const t of ['uNoise', 'uLeaves']) (this.shared[t].value as DataTexture).dispose();
    for (const f of this.fields) f.dispose();
    for (const l of [this.near, this.far]) l.shadow.dispose();
    this.halos.geometry.dispose();
    this.halos.material.dispose();
    this.node.removeFromParent();
  }
}

function haloShape() {
  const g = new InstancedBufferGeometry();
  const p = new PlaneGeometry(2, 2);
  g.index = p.index;
  g.setAttribute('position', p.getAttribute('position'));
  for (const [name, n] of [
    ['at', 4],
    ['glow', 3],
  ] as const) {
    const a = new InstancedBufferAttribute(new Float32Array(96 * n), n);
    a.setUsage(DynamicDrawUsage);
    g.setAttribute(name, a);
  }
  g.instanceCount = 0;
  return g;
}
/** The glow that the eye sees around a lamp in the dark. */
const haloSurface = (shared: Uniforms) =>
  new ShaderMaterial({
    uniforms: { ...shared },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: FrontSide,
    vertexShader: /* glsl */ `
      attribute vec4 at;attribute vec3 glow;varying vec2 q;varying vec3 c;uniform vec4 uHaze,uMood;
      void main(){q=position.xy;vec4 e=viewMatrix*vec4(at.xyz,1.);float d=-e.z;
      c=glow*uMood.y*exp(-max(d-uHaze.x,0.)/uHaze.y*.6)*smoothstep(.3,1.6,d);
      e.xyz*=1.-min(.45,d*.3)/max(d,.01);
      e.xy+=position.xy*(.32+at.w*.26);gl_Position=projectionMatrix*e;}`,
    fragmentShader: /* glsl */ `
      varying vec2 q;varying vec3 c;
      void main(){float r=length(q);float k=max(1.-r,0.);gl_FragColor=vec4(c*(k*k*k*.34+exp(-r*r*46.)*.5),1.);}`,
  });

/** A material of a model that came from somewhere else, with its picture and its bones, in the light of this world. */
function guest(from: MeshLambertMaterial, shared: Uniforms): MeshLambertMaterial {
  const { map, vertexColors, transparent, opacity, alphaTest, side } = from;
  const m = new MeshLambertMaterial({ map, vertexColors, transparent, opacity, alphaTest, side });
  if (from.color) m.color.copy(from.color);
  if (from.emissive) {
    m.emissive.copy(from.emissive);
    m.emissiveMap = from.emissiveMap;
    m.emissiveIntensity = from.emissiveIntensity;
  }
  const gloss = Math.min(0.7, Math.max(0, 0.75 - ((from as unknown as { roughness?: number }).roughness ?? 1)));
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = `varying vec3 vAt;\n${s.vertexShader}`.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 atW=vec4(transformed,1.);
      #ifdef USE_BATCHING
        atW=batchingMatrix*atW;
      #endif
      #ifdef USE_INSTANCING
        atW=instanceMatrix*atW;
      #endif
      vAt=(modelMatrix*atW).xyz;`,
    );
    s.fragmentShader = `varying vec3 vAt;uniform float uEdge;\n${s.fragmentShader}`
      .replace('#include <common>', `#include <common>\n${SKY}${OUT}${LIGHT}${LIT}`)
      .replace(
        '#include <opaque_fragment>',
        `vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);float got;
        outgoingLight=air(lit(diffuseColor.rgb,wn,normalize(cameraPosition-vAt),vAt,1.,${gloss.toFixed(2)},uEdge,got)+totalEmissiveRadiance,vAt);
        #include <opaque_fragment>
        gl_FragColor.rgb=soften(gl_FragColor.rgb);`,
      );
  };
  m.customProgramCacheKey = () => `zwo-guest-${gloss.toFixed(2)}`;
  return m;
}
void END;

/** The light of a world, at one hour of the day and in the theme of whoever plays. */
export const makeLight = (gl: WebGLRenderer, look: SkyLook, theme: Theme, sky: Sky, calm: boolean) => new WorldLight(gl, look, theme, sky, calm);
