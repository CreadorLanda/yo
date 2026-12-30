// Everything that is brought before the race: the models, the pictures and the road.
import { bytes } from '../../sdk/load';
import { TextureLoader, type Mesh, type Object3D, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { WayFile } from './way';

export type Skin = { c: Texture; n: Texture };
/** Sixteen bytes for each point: where it is, how it faces, and what is known of the light there. */
export type Land = { point: ArrayBuffer; index: Uint32Array; things: Float32Array };
export type Files = {
  way: WayFile;
  land: Land;
  skins: Record<string, Skin>;
  marks: Texture;
  plants: Texture;
  sky: Texture;
  air: Texture;
  liveries: Texture[];
  models: Mesh[];
  car: Record<string, Object3D>;
};
const SKINS = ['rock', 'earth', 'sand', 'road', 'bark', 'cliff-a', 'cliff-b', 'boulder-a', 'boulder-b', 'boulder-c'];
export const WHO = ['zwo', 'bengo', 'cunene', 'namibe', 'bengo'];

/** The land as blender/pack.mjs made it small: how many points, corners and things there are, how long each is packed, and then the three. */
async function opened(b: ArrayBuffer): Promise<Land> {
  await MeshoptDecoder.ready;
  const [points, corners, count, ...long] = new Uint32Array(b, 0, 6);
  let at = 24;
  const part = (k: number) => new Uint8Array(b, (at += k ? long[k - 1] : 0), long[k]);
  const point = new Uint8Array(points * 16),
    index = new Uint8Array(corners * 4),
    things = new Uint8Array(count * 32);
  MeshoptDecoder.decodeVertexBuffer(point, points, 16, part(0));
  MeshoptDecoder.decodeIndexBuffer(index, corners, 4, part(1));
  MeshoptDecoder.decodeVertexBuffer(things, count, 32, part(2));
  return { point: point.buffer, index: new Uint32Array(index.buffer), things: new Float32Array(things.buffer) };
}

// Where WebAssembly may not run it cannot be got ready, and page.ts says so: nobody waits for it here.
void MeshoptDecoder.ready.catch(() => {});
/** Pictures at half the size, a quarter of the memory: for a small phone, said before anything is brought. */
let half = false;
export const halved = () => void (half = true);
/** The road and the plants stay whole: they are what is looked at, and what is cut out. */
async function picture(name: string, small = half): Promise<Texture> {
  const t = await pictures.loadAsync(`${name}.webp`),
    { width, height } = t.image as HTMLImageElement;
  if (!small || width < 1024 || /^(road|plants|marks)/.test(name)) return t;
  const c = document.createElement('canvas');
  c.width = width / 2;
  c.height = height / 2;
  c.getContext('2d')!.drawImage(t.image as HTMLImageElement, 0, 0, c.width, c.height);
  (t as Texture<unknown>).image = c;
  return t;
}
const pictures = new TextureLoader(),
  gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
async function raw(name: string): Promise<Response> {
  const r = await fetch(name);
  if (!r.ok) throw new Error(`${name}: ${r.status}`);
  return r;
}
const scene = async (b: ArrayBuffer) => (await gltf.parseAsync(b, '')).scene;
const model = async (name: string) => scene(await (await raw(name)).arrayBuffer());

/** The parts of a car, by name: whole, light, its wheels, and what turns with a handlebar if it has one. */
export const parts = async (id: string) => partsOf(id, await model(`${id}.glb`));
function partsOf(id: string, from: Object3D): Record<string, Object3D> {
  const out: Record<string, Object3D> = {};
  from.updateMatrixWorld(true);
  for (const name of ['car', 'far', 'wheel', 'wheel-far', 'fork']) {
    const o = from.getObjectByName(name);
    if (o) out[name] = o;
    else if (name !== 'fork') throw new Error(`${id}: no ${name}`);
  }
  return out;
}
/** One car of the garage and its paint. Only the one that is chosen is brought. */
export async function fetched(id: string): Promise<{ parts: Record<string, Object3D>; livery: Texture }> {
  const [p, livery] = await Promise.all([parts(id), picture(`car-${id}`)]);
  return { parts: p, livery };
}

/** `rivals`: the cars of the others are seen from some way off, and theirs are at half the size. */
export async function bring(tell: (part: number) => void, rivals = false): Promise<Files> {
  let got = 0,
    all = 0;
  const count = <T>(p: Promise<T>, weight = 1): Promise<T> => {
    all += weight;
    return p.then((v) => {
      got += weight;
      tell(got / all);
      return v;
    });
  };
  /** One that is large, and says how much of it is here. */
  const large = <T>(name: string, size: number, weight: number, open: (b: ArrayBuffer) => T | Promise<T>): Promise<T> => {
    let mine = 0;
    all += weight;
    const some = (part: number) => {
      got += part * weight - mine;
      mine = part * weight;
      tell(got / all);
    };
    return bytes(name, size, some)
      .then(open)
      .then((v) => (some(1), v));
  };
  const pic = (name: string, small = half) => count(picture(name, small));
  const skins: Record<string, Skin> = {};
  const [way, land, marks, plants, sky, air, grown, car, ...liveries] = await Promise.all([
    count(raw('way.json').then((r) => r.json() as Promise<WayFile>)),
    large('land.bin', 2_690_000, 4, opened),
    pic('marks'),
    pic('plants'),
    pic('sky'),
    pic('air'),
    large('grow.glb', 1_190_000, 3, scene),
    large('car.glb', 1_500_000, 6, async (b) => partsOf('car', await scene(b))),
    ...[...new Set(WHO)].map((w, i) => pic(`car-${w}`, half || (rivals && i > 0))),
    ...SKINS.map(async (s) => {
      const [c, n] = await Promise.all([pic(`${s}-c`), pic(`${s}-n`)]);
      skins[s] = { c, n };
      return c;
    }),
  ]);
  const models: Mesh[] = [];
  grown.updateMatrixWorld(true);
  grown.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh) return;
    // Packed models carry their size in the node: here it goes into the points.
    m.geometry.applyMatrix4(m.matrixWorld);
    m.name = m.name || m.parent!.name;
    models.push(m);
  });
  return { way, land, skins, marks, plants, sky, air, liveries: liveries.slice(0, new Set(WHO).size), models, car };
}
