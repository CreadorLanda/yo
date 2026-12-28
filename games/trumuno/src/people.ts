// The shapes of everybody: `people.bin`, made in Blender (blender/build.py) from bodies that are free for all. A body in its kit
// for boys and one for girls, and ten heads, each in two sizes: one for near and one for far.
import { loose, signed } from './tight';
import { BufferAttribute, BufferGeometry, LinearMipmapLinearFilter, TextureLoader, type Texture } from 'three';

export type Spot3 = readonly [number, number, number];
export type Sex = 'm' | 'f';
export type HeadInfo = { name: string; sex: Sex; hair: string; eye: Spot3 };
export type People = {
  bones: string[];
  sexes: Record<Sex, { joints: Record<string, Spot3>; shapes: BufferGeometry[] }>;
  heads: (HeadInfo & { shapes: BufferGeometry[] })[];
  /** The folds of the cloth: which way it looks, for whoever stands as they were made. Boys on the left. */
  cloth: Texture | null;
  /** Shade, lips and beard, and hair, of every face. */
  face: Texture | null;
};
/** Who they are, in the order of the file. */
export const NAMES = ['kiame', 'zeca', 'nayma', 'edson', 'beto', 'luena', 'nelo', 'tito', 'dito', 'manel'] as const;
export type Name = (typeof NAMES)[number];

type Sizes = [points: number, corners3: number, moods: number];
type Info = { bones: string[]; sexes: Record<Sex, { joints: Record<string, Spot3>; shapes: Sizes[] }>; heads: (HeadInfo & { shapes: Sizes[] })[] };

export function opened(b: ArrayBuffer): Omit<People, 'cloth' | 'face'> {
  const long = new Uint32Array(b, 0, 1)[0],
    info = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as Info;
  let at = 4 + long;
  const raw = new Uint8Array(b),
    take = (n: number, k: number, wide: number) => {
      const r = loose(raw, at, n, k, wide);
      at = r.at;
      return r.got;
    };
  const shape = ([n, t, m]: Sizes) => {
    const g = new BufferGeometry(),
      p = signed(take(n, 3, 2), 2),
      uv = new Uint16Array(take(n, 2, 2)),
      tri = new Uint16Array(take(t * 3, 1, 2)),
      nor = signed(take(n, 3, 1), 1),
      bone = new Uint8Array(take(n, 4, 1)),
      weigh = new Uint8Array(take(n, 4, 1)),
      part = take(n, 1, 1),
      alt = take(n, 1, 1),
      sky = take(n, 1, 1),
      hem = take(n, 3, 1),
      moods = m ? Array.from({ length: 4 }, () => signed(take(m, 3, 1), 1)) : [];
    // Graphics chips want four bytes at a time.
    const P = new Float32Array(n * 3),
      N = new Int8Array(n * 4),
      M = new Uint8Array(n * 4),
      H = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) [P[i * 3 + k], N[i * 4 + k]] = [p[i * 3 + k] / 16000, nor[i * 3 + k]];
      M.set([part[i], alt[i], sky[i], 0], i * 4);
      for (let k = 0; k < 3; k++) H[i * 4 + k] = hem[i * 3 + k];
    }
    g.setAttribute('position', new BufferAttribute(P, 3));
    g.setAttribute('normal', new BufferAttribute(N, 4, true));
    g.setAttribute('uv', new BufferAttribute(uv, 2, true));
    g.setAttribute('bone', new BufferAttribute(bone, 4));
    g.setAttribute('weigh', new BufferAttribute(weigh, 4, true));
    g.setAttribute('is', new BufferAttribute(M, 4));
    g.setAttribute('hem', new BufferAttribute(H, 4, true));
    if (m)
      moods.forEach((d, k) => {
        const D = new Int8Array(n * 4);
        for (let i = 0; i < m; i++) for (let c = 0; c < 3; c++) D[i * 4 + c] = d[i * 3 + c];
        g.setAttribute(`mood${k}`, new BufferAttribute(D, 4, true));
      });
    g.setIndex(new BufferAttribute(tri, 1));
    return g;
  };
  const sexes = Object.fromEntries(Object.entries(info.sexes).map(([k, s]) => [k, { joints: s.joints, shapes: s.shapes.map(shape) }])) as unknown as People['sexes'];
  return { bones: info.bones, sexes, heads: info.heads.map((h) => ({ ...h, shapes: h.shapes.map(shape) })) };
}

/** Everything that they need, brought once. `tell`: how much of it is here, from 0 to 1. */
export async function bring(tell: (part: number) => void = () => {}): Promise<People> {
  const pictures = new TextureLoader();
  let got = 0;
  const count = <T>(p: Promise<T>, weight: number) => p.then((v) => (tell((got += weight)), v));
  const [bytes, cloth, face] = await Promise.all([
    count(
      fetch('people.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`people.bin: ${r.status}`)))),
      0.8,
    ),
    count(pictures.loadAsync('cloth.webp'), 0.1),
    count(pictures.loadAsync('face.webp'), 0.1),
  ]);
  for (const t of [cloth, face]) {
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
  }
  return { ...opened(bytes), cloth, face };
}
