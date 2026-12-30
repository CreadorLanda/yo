// The shapes of everybody: `people.bin`, made in Blender (blender/build.py) from bodies that are free for all. A body in its kit
// for men and one for women, seventeen faces, and what goes on a head: hair, hats, glasses and earrings. Each in two sizes, one
// for near and one for far. What goes on a head is made for one skull, and each face says how it goes on theirs.
import { bytes, counted } from '../../sdk/load';
import { loose, signed } from './tight';
import { BufferAttribute, BufferGeometry, LinearMipmapLinearFilter, TextureLoader, type Texture } from 'three';

export type Spot3 = readonly [number, number, number];
export type Sex = 'm' | 'f';
export type HeadInfo = { name: string; sex: Sex; hair: string; eye: Spot3; size: Spot3; move: Spot3; lobe: Spot3 };
/** `up` and `side`: how far hair goes over the head, for what is worn on it. */
export type ThingInfo = { name: string; up?: number; side?: number };
/** Shapes that go with a head: none when there is nothing to draw, and one when it is not drawn from far. */
export type Thing = ThingInfo & { shapes: BufferGeometry[] };
/** The skull that they were made on: its middle, its size, its left eye, and how high it is. */
export type Skull = { at: Spot3; k: number; eye: Spot3; top: number };
const THINGS = ['hairs', 'wears', 'glasses', 'earrings'] as const;
type Things<T> = Record<(typeof THINGS)[number], T[]>;
export type People = {
  bones: string[];
  sexes: Record<Sex, { joints: Record<string, Spot3>; shapes: BufferGeometry[] }>;
  heads: (HeadInfo & { shapes: BufferGeometry[] })[];
  skull: Skull;
  /** The folds of the cloth: which way it looks, for whoever stands as they were made. Boys on the left. */
  cloth: Texture | null;
  /** Shade, lips and beard, and hair, of every face. */
  face: Texture | null;
} & Things<Thing>;
/** Who they are, and what they can have on, in the order of the file. */
export const NAMES = ['kiame', 'zeca', 'nayma', 'edson', 'beto', 'luena', 'nelo', 'tito', 'dito', 'manel', 'ngueve', 'zola', 'mila', 'rosa', 'bela', 'teta', 'rui'] as const;
export type Face = (typeof NAMES)[number];
export type Hair = 'bald' | 'buzz' | 'top' | 'afro' | 'cloud' | 'puffs' | 'puff' | 'braids' | 'rows' | 'beads' | 'knots' | 'twists' | 'locks' | 'wrap' | 'long' | 'bob' | 'curls' | 'short' | 'tail' | 'hawk';
export type Hat = 'cap' | 'back' | 'straw' | 'beanie' | 'phones' | 'crown' | 'flower' | 'band' | 'goggles' | 'cat' | 'helmet' | 'bow' | 'party' | 'hijab';
export type Glass = 'round' | 'sun' | 'square';
export type Ear = 'hoops' | 'studs' | 'beads';
/** How each kind of thing goes on another head than the one it was made for. The shader knows them by these numbers. */
const GOES = { hairs: 1, wears: 2, glasses: 3, earrings: 4 } as const;

type Sizes = [points: number, corners3: number, moods: number];
type Info = { bones: string[]; sexes: Record<Sex, { joints: Record<string, Spot3>; shapes: Sizes[] }>; heads: (HeadInfo & { shapes: Sizes[] })[]; skull: Skull } & Things<ThingInfo & { shapes: Sizes[] }>;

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
  const shape = ([n, t, m]: Sizes, goes = 0) => {
    const g = new BufferGeometry(),
      p = signed(take(n, 3, 2), 2),
      // What goes on a head goes with that bone, whole, and is painted by where it is.
      uv = goes ? new Uint16Array(n * 2) : new Uint16Array(take(n, 2, 2)),
      tri = new Uint16Array(take(t * 3, 1, 2)),
      nor = signed(take(n, 3, 1), 1),
      bone = goes ? new Uint8Array(n * 4).fill(info.bones.indexOf('head')) : new Uint8Array(take(n, 4, 1)),
      weigh = goes ? new Uint8Array(n * 4).map((_, i) => (i % 4 ? 0 : 255)) : new Uint8Array(take(n, 4, 1)),
      part = take(n, 1, 1),
      alt = goes ? part.map(() => 0) : take(n, 1, 1),
      sky = take(n, 1, 1),
      hem = goes ? new Int32Array(n * 3) : take(n, 3, 1),
      moods = m ? Array.from({ length: 4 }, () => signed(take(m, 3, 1), 1)) : [];
    // Graphics chips want four bytes at a time.
    const P = new Float32Array(n * 3),
      N = new Int8Array(n * 4),
      M = new Uint8Array(n * 4),
      H = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) [P[i * 3 + k], N[i * 4 + k]] = [p[i * 3 + k] / 16000, nor[i * 3 + k]];
      M.set([part[i], alt[i], sky[i], goes], i * 4);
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
  const sexes = Object.fromEntries(Object.entries(info.sexes).map(([k, s]) => [k, { joints: s.joints, shapes: s.shapes.map((x) => shape(x)) }])) as unknown as People['sexes'];
  const heads = info.heads.map((h) => ({ ...h, shapes: h.shapes.map((x) => shape(x)) })),
    things = Object.fromEntries(THINGS.map((k) => [k, info[k].map((it) => ({ ...it, shapes: it.shapes.map((x) => shape(x, GOES[k])) }))])) as Things<Thing>;
  return { bones: info.bones, sexes, heads, skull: info.skull, ...things };
}

/** Everything that they need, brought once. `tell`: how much of it is here, from 0 to 1. */
export async function bring(tell: (part: number) => void = () => {}): Promise<People> {
  const pictures = new TextureLoader();
  const next = counted(tell),
    count = <T>(p: Promise<T>, weight: number, some = next(weight)) => p.then((v) => (some(1), v)),
    shapes = next(0.8);
  const [all, cloth, face] = await Promise.all([
    count(bytes('people.bin', 4_300_000, shapes), 0, shapes),
    count(pictures.loadAsync('cloth.webp'), 0.1),
    count(pictures.loadAsync('face.webp'), 0.1),
  ]);
  for (const t of [cloth, face]) {
    t.minFilter = LinearMipmapLinearFilter;
    t.anisotropy = 4;
  }
  return { ...opened(all), cloth, face };
}
