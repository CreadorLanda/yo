// The goat, as it was modelled in blender/goat.py: four pieces, each with its joint at the origin.
import { BufferAttribute, BufferGeometry } from 'three';
import { loose, signed } from './tight';

export type GoatPiece = 'body' | 'head' | 'fore' | 'hind';
export type Goat = Record<GoatPiece, BufferGeometry>;

export function openedGoat(b: ArrayBuffer): Goat {
  const long = new Uint32Array(b, 0, 1)[0],
    sizes = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, long))) as Record<GoatPiece, [points: number, triangles: number]>,
    raw = new Uint8Array(b);
  let at = 4 + long;
  const take = (n: number, k: number, wide: number) => {
    const r = loose(raw, at, n, k, wide);
    at = r.at;
    return r.got;
  };
  return Object.fromEntries(
    Object.entries(sizes).map(([name, [n, t]]) => {
      const index = new Uint16Array(take(t * 3, 1, 2)),
        p = signed(take(n, 3, 2), 2),
        nor = signed(take(n, 3, 1), 1),
        kind = take(n, 1, 1),
        sky = take(n, 1, 1),
        N = new Int8Array(n * 4),
        K = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 3; k++) N[i * 4 + k] = nor[i * 3 + k];
        K.set([kind[i], sky[i]], i * 4);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(Float32Array.from(p, (v) => v / 40000), 3));
      g.setAttribute('normal', new BufferAttribute(N, 4, true));
      g.setAttribute('kind', new BufferAttribute(K, 4, true));
      g.setIndex(new BufferAttribute(index, 1));
      return [name, g];
    }),
  ) as Goat;
}
