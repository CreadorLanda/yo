import { Box3, Matrix4, Texture, TextureLoader, Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ModelHow } from './api.ts';
import type { Piece, Solid } from './piece.ts';

/**
 * A model from somewhere else, as a piece like any other: glTF in one file (`.glb`), also made small with meshopt. It stands on
 * its feet, in the middle of where it is put.
 */
const MOST = 60000;

/** The name of a piece, out of the name of its file. */
export const nameOf = (file: string) => `my.${file.split('/').pop()!.replace(/\.(glb|gltf)$/i, '').toLowerCase().replace(/[^a-z0-9_-]/g, '-')}`;

export async function pieceOf(file: string, bytes: ArrayBuffer, how: ModelHow = {}): Promise<Piece> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  loader.register((parser) => {
    // The usual reader of pictures fetches them from the memory of the page, and the closed page of a game fetches nothing but its
    // own files. As the picture of an element it may. With no screen there are no pictures to read.
    if (typeof document === 'undefined') return { name: 'zwo', loadTexture: async () => new Texture() };
    parser.textureLoader = new TextureLoader(loader.manager);
    return { name: 'zwo' };
  });
  const { scene, animations } = await loader.parseAsync(bytes, '');
  scene.updateMatrixWorld(true);
  const box = new Box3().setFromObject(scene);
  if (box.isEmpty()) throw new Error(`${file} has nothing in it.`);
  const size = box.getSize(new Vector3());
  const scale = how.high ? how.high / Math.max(1e-6, size.y) : 1;
  const middle = box.getCenter(new Vector3());
  // On its feet: the lowest of it is where it is put.
  scene.applyMatrix4(new Matrix4().makeScale(scale, scale, scale).multiply(new Matrix4().makeTranslation(-middle.x, -box.min.y, -middle.z)));
  scene.updateMatrixWorld(true);
  size.multiplyScalar(scale);
  const solid = solidOf(scene, size, how.touch ?? (how.kilos ? 'hull' : 'all'));
  const plays = how.plays ? animations.find((a) => a.name === how.plays) : animations[0];
  if (how.plays && !plays) console.warn(`[world] ${file} has no animation "${how.plays}". It has ${animations.map((a) => a.name).join(', ') || 'none'}.`);
  const id = nameOf(file);
  return {
    id,
    group: 'things',
    name: { pt: id.slice(3), en: id.slice(3) },
    size: [size.x, size.y, size.z],
    does: how.does as Record<string, unknown> | undefined,
    body: how.kilos ? { kilos: how.kilos } : undefined,
    model: { scene, plays: plays ?? null },
    make: () => ({ parts: [], solid }),
  };
}

function solidOf(scene: Object3D, size: Vector3, touch: NonNullable<ModelHow['touch']>): Solid[] {
  if (touch === 'none') return [];
  if (touch === 'box') return [{ kind: 'box', half: [size.x / 2, size.y / 2, size.z / 2], at: [0, size.y / 2, 0] }];
  const [points, corners]: [number[], number[]] = [[], []];
  const v = new Vector3();
  scene.traverse((o) => {
    const mesh = o as Mesh<BufferGeometry>;
    if (!mesh.isMesh) return;
    const at = mesh.geometry.getAttribute('position');
    const from = points.length / 3;
    for (let i = 0; i < at.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
      points.push(v.x, v.y, v.z);
    }
    const index = mesh.geometry.getIndex();
    const many = index ? index.count : at.count;
    for (let i = 0; i < many - (many % 3); i++) corners.push(from + (index ? index.getX(i) : i));
  });
  if (!points.length) return [];
  if (touch === 'hull' || corners.length / 3 > MOST) {
    if (touch !== 'hull') console.warn(`[world] A model has ${corners.length / 3} triangles, and what can be touched of it is an egg around it. Up to ${MOST} it can be touched as it is.`);
    return [{ kind: 'hull', points: new Float32Array(points) }];
  }
  return [{ kind: 'mesh', points: new Float32Array(points), corners: new Uint32Array(corners) }];
}
