// Everything that is brought before the race: the models, the pictures and the road.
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

export async function bring(tell: (part: number) => void): Promise<Files> {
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
  const pictures = new TextureLoader(),
    pic = (name: string, weight = 1) => count(pictures.loadAsync(`${name}.webp`), weight),
    raw = async (name: string) => {
      const r = await fetch(name);
      if (!r.ok) throw new Error(`${name}: ${r.status}`);
      return r;
    };
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
    model = async (name: string) => (await gltf.parseAsync(await (await raw(name)).arrayBuffer(), '')).scene;
  const skins: Record<string, Skin> = {};
  const [way, land, marks, plants, sky, air, grown, car, ...liveries] = await Promise.all([
    count(raw('way.json').then((r) => r.json() as Promise<WayFile>)),
    count(raw('land.bin').then((r) => r.arrayBuffer()).then(opened), 4),
    pic('marks'),
    pic('plants', 2),
    pic('sky'),
    pic('air'),
    count(model('grow.glb'), 3),
    count(model('car.glb'), 6),
    ...[...new Set(WHO)].map((w) => pic(`car-${w}`)),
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
  const parts: Record<string, Object3D> = {};
  car.updateMatrixWorld(true);
  for (const name of ['car', 'far', 'wheel', 'wheel-far']) {
    const o = car.getObjectByName(name);
    if (!o) throw new Error(`car: no ${name}`);
    parts[name] = o;
  }
  return { way, land, skins, marks, plants, sky, air, liveries: liveries.slice(0, new Set(WHO).size), models, car: parts };
}
