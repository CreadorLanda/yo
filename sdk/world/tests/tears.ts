import type { BufferGeometry } from 'three';

/** The separate parts that a body is made of, by triangle: a shirt, a leg, a hat. */
function partsOf(g: BufferGeometry): Int32Array {
  const [p, i] = [g.getAttribute('position').array, g.getIndex()!.array];
  const up = Int32Array.from({ length: p.length / 3 }, (_, k) => k);
  const root = (k: number) => {
    while (up[k] !== k) k = up[k] = up[up[k]];
    return k;
  };
  // Where a cloth meets itself its points are there twice. They only count as one within the same run of points.
  const same = new Map<string, number>();
  for (let k = 0; k < up.length; k++) {
    const key = [0, 1, 2].map((o) => Math.round(p[k * 3 + o] * 5000)).join();
    const had = same.get(key);
    if (had !== undefined) up[root(k)] = root(had);
    else same.set(key, k);
  }
  for (let k = 0; k < i.length; k += 3) for (const o of [1, 2]) up[root(i[k + o])] = root(i[k]);
  return Int32Array.from({ length: i.length / 3 }, (_, t) => root(i[t * 3]));
}

/**
 * Where two things that somebody has on go through each other. Around a body, at one height, one of them is outside; where
 * they take turns many times, both are torn. Answers with how many times that is, for each height.
 * `x`, `z`: around which line one goes.
 */
export function torn(g: BufferGeometry, heights: readonly number[], { x = 0, z = 0, around = 90, from = 0, to = 360, reach = 0.6 } = {}): number[] {
  const [p, i] = [g.getAttribute('position').array, g.getIndex()!.array];
  const part = partsOf(g);
  const [color, more] = [g.getAttribute('color'), g.getAttribute('more')];
  /** Two pieces of the same cloth, or of the same skin: nobody sees which of them is outside. */
  const alike = (a: number, b: number) => {
    const [k, l] = [i[a * 3], i[b * 3]];
    return more.getX(k) === more.getX(l) && more.getY(k) === more.getY(l) && [0, 1, 2].every((o) => Math.abs(color.getComponent(k, o) - color.getComponent(l, o)) < 0.05);
  };
  return heights.map((y) => {
    const near: number[] = [];
    for (let t = 0; t < part.length; t++) {
      const ys = [0, 1, 2].map((o) => p[i[t * 3 + o] * 3 + 1]);
      if (Math.min(...ys) <= y && Math.max(...ys) >= y && Math.abs(p[i[t * 3] * 3] - x) < reach) near.push(t);
    }
    const rings = Array.from({ length: around }, (_, k) => {
      const a = ((from + (k / around) * (to - from)) * Math.PI) / 180;
      const [dx, dz] = [Math.sin(a), Math.cos(a)];
      // The farthest of each part, and then the two farthest parts.
      const best = new Map<number, { r: number; t: number }>();
      for (const t of near) {
        const v = [0, 1, 2].map((o) => i[t * 3 + o] * 3);
        const cross: [number, number][] = [];
        for (let e = 0; e < 3; e++) {
          const [q, w] = [v[e], v[(e + 1) % 3]];
          const [h0, h1] = [p[q + 1] - y, p[w + 1] - y];
          if (h0 * h1 > 0 || h0 === h1) continue;
          const u = h0 / (h0 - h1);
          cross.push([p[q] + (p[w] - p[q]) * u - x, p[q + 2] + (p[w + 2] - p[q + 2]) * u - z]);
        }
        if (cross.length < 2) continue;
        const [[ax, az], [bx, bz]] = cross;
        const [sa, sb] = [ax * dz - az * dx, bx * dz - bz * dx];
        if (sa * sb > 0 || sa === sb) continue;
        const u = sa / (sa - sb);
        const r = (ax + (bx - ax) * u) * dx + (az + (bz - az) * u) * dz;
        if (r > (best.get(part[t])?.r ?? 0)) best.set(part[t], { r, t });
      }
      return best;
    });
    let changes = 0;
    const outer = rings.map((all) => [...all].reduce<{ id: number; r: number; t: number } | null>((b, [id, h]) => (!b || h.r > b.r ? { id, ...h } : b), null));
    for (let k = 0; k < outer.length; k++) {
      const [a, b] = [outer[k], outer[(k + 1) % outer.length]];
      if (!a || !b || a.id === b.id) continue;
      // An edge that begins or ends there is no tear: both are there on both sides, and close to each other.
      const [other, mine] = [rings[k].get(b.id), rings[(k + 1) % outer.length].get(a.id)];
      if (other && mine && a.r - other.r < 0.02 && b.r - mine.r < 0.02 && !alike(a.t, b.t)) changes++;
    }
    return changes;
  });
}
