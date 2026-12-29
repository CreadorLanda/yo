// What a car looks like: its paint, its glass, the dust on it, its wheels and its lamps.
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  Vector2,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { patch, put, shaded } from './air';
import type { Car } from './drive';
import type { Make } from './shape';

/** Cloth of carbon: threads over and under each other. */
function weave(): { map: CanvasTexture; bump: CanvasTexture } {
  const S = 64,
    make = (paint: (g: CanvasRenderingContext2D) => void) => {
      const c = document.createElement('canvas');
      c.width = c.height = S;
      paint(c.getContext('2d')!);
      const t = new CanvasTexture(c);
      t.wrapS = t.wrapT = RepeatWrapping;
      t.anisotropy = 8;
      return t;
    };
  const twill = (g: CanvasRenderingContext2D, up: [number, number], over: [number, number]) => {
    const q = S / 4;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const warp = (i + j) % 4 < 2,
          l = warp ? g.createLinearGradient(i * q, 0, i * q + q, 0) : g.createLinearGradient(0, j * q, 0, j * q + q),
          [a, b] = warp ? up : over;
        l.addColorStop(0, `rgb(${a},${a},${a})`);
        l.addColorStop(0.5, `rgb(${b},${b},${b})`);
        l.addColorStop(1, `rgb(${a},${a},${a})`);
        g.fillStyle = l;
        g.fillRect(i * q, j * q, q, q);
      }
  };
  const map = make((g) => twill(g, [22, 46], [12, 30])),
    bump = make((g) => twill(g, [60, 220], [20, 130]));
  map.colorSpace = SRGBColorSpace;
  return { map, bump };
}

const DUST = `
float hash3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
/** Dust lies low, behind the wheels and on what looks back or up. */
float dusty(vec3 p, vec3 n, float much) {
  float a = n3(p * 3.1) * 0.6 + n3(p * 11.0) * 0.28 + n3(p * 37.0) * 0.12;
  float low = smoothstep(0.85, 0.12, p.y);
  float behind = max(exp(-pow((p.z + 0.62) * 2.6, 2.0)), exp(-pow((p.z - 1.80) * 2.0, 2.0))) * smoothstep(1.0, 0.25, p.y);
  float tail = smoothstep(1.55, 2.0, p.z) * smoothstep(1.35, 0.35, p.y);
  float d = (low * 0.60 + behind * 0.75 + tail * 0.75 + max(n.y, 0.0) * 0.10) * much;
  return clamp(smoothstep(0.30, 0.95, a * 0.75 + d) * min(d * 1.7, 1.0), 0.0, 0.92);
}`;

type Shared = { dust: { value: number }; sun: { value: number }; sky: { value: number }; brake: { value: number } };
const cloth: { made: ReturnType<typeof weave> | null } = { made: null };

/** Turns the stuff of the model, which Blender only named, into what is drawn here. */
export function dress(name: string, livery: Texture, shared: Shared, near: boolean): Material {
  const std = (o: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial(o),
    phy = (o: ConstructorParameters<typeof MeshPhysicalMaterial>[0]) => {
      if (near) return new MeshPhysicalMaterial(o);
      const { clearcoat: _c, clearcoatRoughness: _r, ...plain } = o!;
      return new MeshStandardMaterial({ ...plain, roughness: 0.28 });
    };
  let m: MeshStandardMaterial;
  switch (name) {
    case 'paint':
      m = phy({ map: livery, roughness: 0.42, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1 });
      break;
    case 'carbon': {
      const w = (cloth.made ??= weave());
      m = phy({ map: w.map, color: 0xb8bcc4, roughness: 0.42, metalness: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.08 });
      break;
    }
    case 'amber':
    case 'alloy':
      m = phy({ color: new Color(0.93, 0.155, 0.008), roughness: 0.34, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.06 });
      break;
    case 'glass':
      m = std({ color: 0x07090c, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.62, envMapIntensity: 1.25, depthWrite: false });
      break;
    case 'lens':
      m = std({ color: 0xffffff, roughness: 0.04, transparent: true, opacity: 0.16, envMapIntensity: 1.4, depthWrite: false });
      break;
    case 'lamp':
      m = std({ color: 0xffffff, emissive: new Color(1, 0.93, 0.82), emissiveIntensity: 7 });
      break;
    case 'tail':
      m = std({ color: 0x550000, roughness: 0.2, emissive: new Color(1, 0.015, 0.01), emissiveIntensity: 1.6 });
      break;
    case 'turn':
      m = std({ color: 0xd04a04, roughness: 0.15 });
      break;
    case 'rubber':
      m = std({ color: 0x141312, roughness: 0.9 });
      break;
    case 'steel':
      m = std({ color: 0x9a9a9c, roughness: 0.32, metalness: 1 });
      break;
    case 'chrome':
      m = std({ color: 0xf2f2f4, roughness: 0.07, metalness: 1 });
      break;
    case 'plate':
      m = std({ color: 0xe9e7df, roughness: 0.42 });
      break;
    case 'suit':
      m = std({ color: 0xc4c1b8, roughness: 0.85 });
      break;
    case 'seat':
      m = std({ color: 0x2b2926, roughness: 0.9 });
      break;
    case 'cloth':
      m = std({ color: 0x8c1a08, roughness: 0.9 });
      break;
    case 'plastic':
      m = std({ color: 0x0c0c0e, roughness: 0.6 });
      break;
    default:
      m = std({ color: 0x07070a, roughness: 0.8 });
  }
  m.name = `car-${name}`;
  // Sheets that were cut and mended do not all look the same way.
  m.side = DoubleSide;
  m.shadowSide = DoubleSide;
  // Glass that is drawn once for each side costs twice, and nobody sees the other one.
  m.forceSinglePass = true;
  const lies = /paint|carbon|alloy|rubber|glass|plastic|amber|plate|seal|lens/.test(name),
    wheel = /alloy|rubber/.test(name);
  if (name === 'paint' && near) (m as MeshPhysicalMaterial).clearcoatNormalScale = new Vector2(0.03, 0.03);
  return patch(m, {
    key: `car ${name} ${near}`,
    uniforms: { uDust: shared.dust, uSun: shared.sun, uSky: shared.sky, uBrake: shared.brake },
    vertex: (s) =>
      put(put(s, '#include <common>', '#include <common>\nattribute vec3 color; varying float vAO; varying vec3 vOn; varying vec3 vNor;'), '#include <begin_vertex>', `#include <begin_vertex>
vAO = color.r; vOn = position; vNor = normal;`),
    fragment: (s) => {
      s = put(s, '#include <common>', `#include <common>\nuniform float uDust, uSun, uSky, uBrake; varying float vAO; varying vec3 vOn; varying vec3 vNor; ${DUST}`);
      if (name === 'carbon')
        // The model has no drawing laid on this: the cloth is laid from three sides.
        s = put(s, '#include <map_fragment>', `
vec3 an = abs(normalize(vNor)); vec3 cp = vOn * 34.0;
vec4 cc = an.y > max(an.x, an.z) ? texture2D(map, cp.xz) : an.x > an.z ? texture2D(map, cp.zy) : texture2D(map, cp.xy);
diffuseColor *= cc;`);
      if (lies)
        s = put(s, '#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float dirt = ${wheel ? 'clamp(n3(vOn * 21.0) * 0.5 + 0.25, 0.0, 1.0) * uDust * 0.75' : 'dusty(vOn, vNor, uDust)'}${name === 'glass' ? ' * 0.5' : ''};
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.235, 0.145), dirt * 0.88);
roughnessFactor = mix(roughnessFactor, 0.95, dirt);${name === 'glass' || name === 'lens' ? 'diffuseColor.a = mix(diffuseColor.a, 0.85, dirt);' : ''}`);
      if (name === 'paint' && near) {
        // Flakes of metal under the varnish: each looks its own way, and they are only seen near.
        s = put(s, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 fp = floor(vOn * 900.0); float seen = 1.0 - smoothstep(1.6, 4.2, length(vViewPosition));
normal = normalize(normal + (vec3(hash3(fp), hash3(fp + 5.1), hash3(fp + 9.7)) - 0.5) * 0.09 * seen); }`);
      }
      if (/paint|carbon|alloy|amber/.test(name) && near) s = put(s, '#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
material_dirt = dirt;`).replace('#include <common>', '#include <common>\nfloat material_dirt = 0.0;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - material_dirt * 0.95;\n#endif');
      if (name === 'tail') s = put(s, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 + uBrake * 7.0;');
      s = shaded(s, 'uSun', 'uSky * mix(vAO, 1.0, 0.12)');
      // What is a car is known by its alpha: it does not smear when the world does.
      return /glass|lens/.test(name) ? s : put(s, '#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;');
    },
  });
}

const SHADE = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export class Body {
  readonly root = new Group();
  private body = new Group();
  private livery: Texture;
  private dark!: Mesh;
  private wheels: { hub: Group; spin: Group; front: boolean; side: number; z: number }[] = [];
  readonly shared: Shared = { dust: { value: 0.12 }, sun: { value: 1 }, sky: { value: 1 }, brake: { value: 0 } };

  constructor(
    parts: Record<string, Object3D>,
    private make: Make,
    livery: Texture,
    near: boolean,
    /** The paint was brought for this one alone, and goes with it. */
    private paint = false,
  ) {
    this.livery = livery;
    livery.colorSpace = SRGBColorSpace;
    livery.anisotropy = near ? 16 : 6;
    livery.flipY = false;
    livery.needsUpdate = true;
    const stuff = new Map<string, Material>(),
      take = (from: Object3D, only = false): Object3D => {
        const o = from.clone(true);
        from.updateWorldMatrix(true, false);
        from.matrixWorld.decompose(o.position, o.quaternion, o.scale);
        o.traverse((it) => {
          const m = it as Mesh;
          if (!m.isMesh) return;
          const name = (m.material as Material).name;
          if (!stuff.has(name)) stuff.set(name, dress(name, livery, this.shared, near));
          m.material = stuff.get(name)!;
          if (only) {
            // Only its shadow: made by the light one, and nobody can tell.
            m.material = SHADE;
            m.castShadow = /paint|carbon|rubber|alloy/.test(name);
            m.visible = m.castShadow;
            return;
          }
          m.castShadow = !near && /paint|carbon|rubber/.test(name);
          m.receiveShadow = near && !/glass|lens/.test(name);
          if (/glass|lens/.test(name)) m.renderOrder = 5;
        });
        return o;
      };
    this.body.add(take(parts[near ? 'car' : 'far']));
    if (near) this.body.add(take(parts.far, true));
    this.root.add(this.body);
    const one = take(parts[near ? 'wheel' : 'wheel-far']);
    for (const front of [true, false])
      for (const side of front && make.three ? [0] : [1, -1]) {
        const hub = new Group(),
          spin = new Group();
        spin.add(one.clone(true));
        if (near) spin.add(take(parts['wheel-far'], true));
        spin.children[0].rotation.y += side >= 0 ? 0 : Math.PI;
        hub.add(spin);
        if (front && parts.fork) {
          // Written as seen from the ground under the wheel.
          const fork = take(parts.fork);
          fork.position.y -= make.wheel;
          fork.traverse((o) => ((o as Mesh).castShadow = !/glass|lens/.test(((o as Mesh).material as Material)?.name ?? '')));
          hub.add(fork);
        }
        const z = -(front ? make.front : make.rear);
        hub.position.set(side * make.wide, make.wheel, z);
        this.root.add(hub);
        this.wheels.push({ hub, spin, front, side, z });
      }
    this.dark = under(make);
    this.root.add(this.dark);
  }

  /** Gives back what it took of the graphics. */
  drop() {
    this.root.removeFromParent();
    this.root.traverse((o) => {
      const m = o as Mesh;
      if (!m.isMesh) return;
      m.geometry.dispose();
      (m.material as Material).dispose();
    });
    (this.dark.material as MeshBasicMaterial).map?.dispose();
    if (this.paint) this.livery.dispose();
  }

  /** `t` is between the last two steps, so that nothing trembles. */
  pose(c: Car, sun: number, sky: number, dt: number) {
    const p = c.at,
      { root, body } = this;
    root.position.set(c.x, c.y, c.z);
    // On the slope of the road, and turned to where it looks.
    root.rotation.set(0, 0, 0, 'YXZ');
    const along = Math.sin(c.yaw) * p.tx - Math.cos(c.yaw) * p.tz;
    root.rotation.y = -c.yaw;
    root.rotation.x = Math.asin(p.ty) * along;
    root.rotation.z = p.bank * along;
    const shake = c.rough * Math.min(c.fwd / 18, 1),
      n = c.s * 1.7 + c.who * 31;
    body.rotation.z = c.roll + shake * 0.012 * Math.sin(n * 2.3);
    body.rotation.x = -c.pitch + shake * 0.009 * Math.sin(n * 3.1 + 1);
    body.position.y = -0.012 + (shake * 0.018 + Math.min(c.fwd / 60, 1) * 0.0025) * Math.sin(n * 2.9);
    for (const w of this.wheels) {
      w.hub.rotation.y = w.front ? -c.steer * 0.42 * Math.max(0.35, 1 - c.fwd / 70) - (c.side / Math.max(c.fwd, 8)) * 0.9 : 0;
      w.spin.rotation.x = -c.wheel;
      w.hub.position.y = this.make.wheel + shake * 0.02 * Math.sin(n * 4.1 + w.side + w.z);
    }
    const s = this.shared;
    s.sun.value += (sun - s.sun.value) * Math.min(1, dt * 12);
    s.sky.value += (sky - s.sky.value) * Math.min(1, dt * 8);
    s.brake.value += ((c.braking ? 1 : 0) - s.brake.value) * Math.min(1, dt * 20);
  }
}

/** The dark under a car, softer than any shadow of the sun. */
function under(make: Make): Mesh {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!,
    d = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 64; x++) {
      const u = Math.abs(x - 31.5) / 32,
        v = Math.abs(y - 63.5) / 64,
        e = Math.max(0, 1 - Math.pow(Math.pow(u, 3.2) + Math.pow(v, 4.5), 1 / 2.4));
      d.data[(y * 64 + x) * 4 + 3] = 235 * Math.min(1, Math.pow(e, 0.85) * 1.35);
    }
  g.putImageData(d, 0, 0);
  const m = new Mesh(new PlaneGeometry(make.half * 2 + 0.64, make.long * 2 + 0.9), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false, color: 0x000000, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.035;
  m.renderOrder = 1;
  return m;
}
