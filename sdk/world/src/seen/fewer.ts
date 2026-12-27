import { BufferAttribute, BufferGeometry } from 'three';

/**
 * The same shape with few triangles, for when it is small in the picture. Points that are in the same cell of a grid
 * become one of them. Each part of the shape is done alone, with cells as large as it stands: what is thin would
 * otherwise be the first thing to go, and a lamp without its post is not a lamp.
 *
 * `cell` is how large the cells are, and nothing smaller than one is kept. `holds` is how much of its skin a part has to
 * have left, and with less it is done again with smaller cells. Cards of leaves are not joined: there are
 * fewer of them, and they are larger.
 */
export function fewer(g: BufferGeometry, cell: number, holds: number | ((point: number) => number) = 0.62): BufferGeometry {
  const [p, i] = [g.getAttribute('position') as BufferAttribute, g.getIndex()!];
  const cut = g.getAttribute('cut') as BufferAttribute | undefined;
  const n = p.count;
  const at = p.array as Float32Array;

  // Which part each point belongs to. Points at the same place are together, also where an edge is hard.
  const up = Uint32Array.from({ length: n }, (_, k) => k);
  const root = (k: number) => {
    while (up[k] !== k) k = up[k] = up[up[k]];
    return k;
  };
  const same = new Map<string, number>();
  for (let k = 0; k < n; k++) {
    if (cut && cut.getW(k) > 0.5) continue;
    const key = `${Math.round(at[k * 3] * 2000)},${Math.round(at[k * 3 + 1] * 2000)},${Math.round(at[k * 3 + 2] * 2000)}`;
    const had = same.get(key);
    if (had === undefined) same.set(key, k);
    else up[root(k)] = root(had);
  }
  for (let k = 0; k < i.count; k += 3) {
    const a = root(i.getX(k));
    up[root(i.getX(k + 1))] = a;
    up[root(i.getX(k + 2))] = a;
  }
  const parts = new Map<number, number[]>();
  for (let k = 0; k < i.count; k += 3) {
    const r = root(i.getX(k));
    const l = parts.get(r);
    if (l) l.push(k);
    else parts.set(r, [k]);
  }

  const kept: number[] = [];
  const corners: number[] = [];
  const grown: number[] = [];
  const own = new Map<number, number>();
  const places = new Map<number, number>();
  const looks = g.getAttribute('normal') as BufferAttribute;
  const side = (k: number) => (looks.getY(k) > 0.25 ? 0 : looks.getY(k) < -0.25 ? 1 : 2);
  const print = g.getAttribute('uv') as BufferAttribute | undefined;
  /**
   * Whose colours stand for those of a point, among some of its cell: one that looks the same way, and that is at the same place
   * of a print. Where a print ends and begins again two points are in one place, and a triangle with one of each would have all
   * of the print in it, from end to end.
   */
  const like = (k: number, among: readonly number[], cell: number) =>
    among.find((o) => side(o) === side(k) && (!print || Math.hypot(print.getX(o) - print.getX(k), print.getY(o) - print.getY(k)) < Math.min(0.17, Math.max(0.05, cell * 2.5))));
  const keep = (k: number, x: number, y: number, z: number) => {
    kept.push(k);
    grown.push(x, y, z);
    return kept.length - 1;
  };
  const area = (a: number, b: number, c: number) => {
    const [ux, uy, uz] = [at[b * 3] - at[a * 3], at[b * 3 + 1] - at[a * 3 + 1], at[b * 3 + 2] - at[a * 3 + 2]];
    const [vx, vy, vz] = [at[c * 3] - at[a * 3], at[c * 3 + 1] - at[a * 3 + 1], at[c * 3 + 2] - at[a * 3 + 2]];
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
  };

  let cards = 0;
  for (const tris of parts.values()) {
    const first = i.getX(tris[0]);
    if (cut && cut.getW(first) > 0.5) {
      if (cards++ % 2) continue;
      const mine = new Set<number>();
      for (const t of tris) for (let c = 0; c < 3; c++) mine.add(i.getX(t + c));
      let [x, y, z] = [0, 0, 0];
      for (const k of mine) [x, y, z] = [x + at[k * 3], y + at[k * 3 + 1], z + at[k * 3 + 2]];
      [x, y, z] = [x / mine.size, y / mine.size, z / mine.size];
      own.clear();
      for (const k of mine) own.set(k, keep(k, x + (at[k * 3] - x) * 1.38, y + (at[k * 3 + 1] - y) * 1.38, z + (at[k * 3 + 2] - z) * 1.38));
      for (const t of tris) for (let c = 0; c < 3; c++) corners.push(own.get(i.getX(t + c))!);
      continue;
    }
    let [all, x0, y0, z0, x1, y1, z1] = [0, 1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const t of tris) {
      all += area(i.getX(t), i.getX(t + 1), i.getX(t + 2));
      for (let c = 0; c < 3; c++) {
        const k = i.getX(t + c) * 3;
        [x0, y0, z0, x1, y1, z1] = [Math.min(x0, at[k]), Math.min(y0, at[k + 1]), Math.min(z0, at[k + 2]), Math.max(x1, at[k]), Math.max(y1, at[k + 1]), Math.max(z1, at[k + 2])];
      }
    }
    if (Math.hypot(x1 - x0, y1 - y0, z1 - z0) < cell) continue;
    const least = typeof holds === 'number' ? holds : holds(first);
    let done: number[] | null = null;
    for (let e = cell; e > cell / 12 && !done; e *= 0.6) {
      // The place that stays is that of the point nearest to the middle of those that were in the cell. Those that look up
      // and those that look down keep their own colours there: a cloth has another one on its other side.
      const cells = new Map<string, { x: number; y: number; z: number; many: number; best: number; d: number; sides: number[] }>();
      const of = new Map<number, string>();
      for (const t of tris)
        for (let c = 0; c < 3; c++) {
          const k = i.getX(t + c);
          if (of.has(k)) continue;
          const [x, y, z] = [at[k * 3], at[k * 3 + 1], at[k * 3 + 2]];
          const key = `${Math.floor((x - x0) / e + 0.25)},${Math.floor((y - y0) / e + 0.25)},${Math.floor((z - z0) / e + 0.25)}`;
          of.set(k, key);
          const it = cells.get(key);
          if (it) {
            it.x += x;
            it.y += y;
            it.z += z;
            it.many++;
          } else cells.set(key, { x, y, z, many: 1, best: k, d: 1e9, sides: [] });
        }
      for (const [k, key] of of) {
        const it = cells.get(key)!;
        const d = Math.hypot(at[k * 3] - it.x / it.many, at[k * 3 + 1] - it.y / it.many, at[k * 3 + 2] - it.z / it.many);
        if (d < it.d) [it.d, it.best] = [d, k];
        if (like(k, it.sides, e) === undefined) it.sides.push(k);
      }
      const out: number[] = [];
      const seen = new Set<string>();
      places.clear();
      let left = 0;
      for (const t of tris) {
        const k = [0, 1, 2].map((q) => i.getX(t + q));
        const its = k.map((q) => cells.get(of.get(q)!)!);
        const [a, b, c] = its.map((q) => q.best);
        if (a === b || b === c || a === c) continue;
        const first = a < b && a < c ? [a, b, c] : b < c ? [b, c, a] : [c, a, b];
        const key = first.join();
        if (seen.has(key)) continue;
        seen.add(key);
        left += area(a, b, c);
        its.forEach((q, j) => {
          const from = like(k[j], q.sides, e)!;
          out.push(from);
          places.set(from, q.best);
        });
      }
      if (left > all * least) done = out;
    }
    if (!done) {
      places.clear();
      done = tris.flatMap((t) => [i.getX(t), i.getX(t + 1), i.getX(t + 2)]);
    }
    own.clear();
    for (const k of done) {
      let to = own.get(k);
      const p = (places.get(k) ?? k) * 3;
      if (to === undefined) own.set(k, (to = keep(k, at[p], at[p + 1], at[p + 2])));
      corners.push(to);
    }
  }
  const o = new BufferGeometry();
  for (const [name, a] of Object.entries(g.attributes) as [string, BufferAttribute][]) {
    const Kind = a.array.constructor as Float32ArrayConstructor;
    const v = name === 'position' ? new Kind(grown) : new Kind(kept.length * a.itemSize);
    if (name !== 'position') kept.forEach((k, j) => v.set(a.array.subarray(k * a.itemSize, (k + 1) * a.itemSize) as Float32Array, j * a.itemSize));
    o.setAttribute(name, new BufferAttribute(v, a.itemSize, a.normalized));
  }
  o.setIndex(corners);
  return o;
}
