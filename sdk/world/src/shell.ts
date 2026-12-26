import type { Made, V3 } from './piece.ts';

/**
 * What is seen of a piece, as a shape that one can be in or out of: for whoever goes through a ring, into a house or against a
 * lantern, whatever there is or is not to stop them. A shape with no hollows, cut by planes in 26 directions, is near enough
 * to what one sees, and costs nothing to ask.
 */
const WAYS: readonly V3[] = (() => {
  const all: V3[] = [];
  for (const x of [-1, 0, 1])
    for (const y of [-1, 0, 1])
      for (const z of [-1, 0, 1]) {
        const long = Math.hypot(x, y, z);
        if (long) all.push([x / long, y / long, z / long]);
      }
  return all;
})();

export type Shell = {
  box: [V3, V3];
  /** How far it goes in each of the directions. */
  far: readonly number[];
};

/** Every point that is drawn of it. `size` is for a piece that came from a file, whose shapes are not known here. */
function* pointsOf(made: Made, size: V3): Generator<V3> {
  let any = false;
  for (const { shape } of made.parts) {
    const p = shape.getAttribute('position').array;
    for (let i = 0; i + 2 < p.length; i += 3) {
      any = true;
      yield [p[i], p[i + 1], p[i + 2]];
    }
  }
  if (!any) for (const x of [-0.5, 0.5]) for (const y of [0, 1]) for (const z of [-0.5, 0.5]) yield [x * size[0], y * size[1], z * size[2]];
}

export function boxOf(made: Made, size: V3): [V3, V3] {
  const [lo, hi]: [V3, V3] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const p of pointsOf(made, size)) for (const k of [0, 1, 2]) [lo[k], hi[k]] = [Math.min(lo[k], p[k]), Math.max(hi[k], p[k])];
  return [lo, hi];
}

/** Once for each piece and size: a wood has a thousand trees of the same. */
const KNOWN = new WeakMap<Made, Map<string, Shell>>();
/** As it is in the world, before it is turned: `scale` is how large it was made. */
export function shellOf(made: Made, size: V3, scale: V3): Shell {
  const all = KNOWN.get(made) ?? new Map<string, Shell>();
  KNOWN.set(made, all);
  const key = scale.join();
  let it = all.get(key);
  if (!it) all.set(key, (it = shell(made, size, scale)));
  return it;
}
function shell(made: Made, size: V3, scale: V3): Shell {
  const far = WAYS.map(() => -Infinity);
  const [lo, hi]: [V3, V3] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  for (const q of pointsOf(made, size)) {
    const p: V3 = [q[0] * scale[0], q[1] * scale[1], q[2] * scale[2]];
    for (const k of [0, 1, 2]) [lo[k], hi[k]] = [Math.min(lo[k], p[k]), Math.max(hi[k], p[k])];
    WAYS.forEach(([x, y, z], i) => (far[i] = Math.max(far[i], p[0] * x + p[1] * y + p[2] * z)));
  }
  return { box: [lo, hi], far };
}

/** Whether any of a line from `a` to `b` is in it. `more`: how much larger it is taken to be, all around. */
export function within({ far }: Shell, a: V3, b: V3, more: number): boolean {
  let [from, to] = [0, 1];
  for (let i = 0; i < WAYS.length; i++) {
    const [x, y, z] = WAYS[i];
    const [da, db] = [a[0] * x + a[1] * y + a[2] * z - far[i] - more, b[0] * x + b[1] * y + b[2] * z - far[i] - more];
    if (da > 0 && db > 0) return false;
    if (da > 0) from = Math.max(from, da / (da - db));
    else if (db > 0) to = Math.min(to, da / (da - db));
    if (from > to) return false;
  }
  return true;
}
