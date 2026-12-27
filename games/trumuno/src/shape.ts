// Small tools to model with numbers: every shape of the game is made here, no file is loaded.
import { BufferAttribute, BufferGeometry, Color, LatheGeometry, Matrix4, SphereGeometry, Vector2, Vector3 } from 'three';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const damp = (a: number, b: number, k: number, dt: number) => lerp(a, b, 1 - Math.exp(-k * dt));
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A limb that hangs from its joint: thick at the top, thin at the end, round at both. */
export function limb(len: number, r0: number, r1: number, sides = 10, belly = 0) {
  const p: Vector2[] = [];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    p.push(new Vector2(Math.cos(Math.PI / 2 - a) * r0, Math.sin(Math.PI / 2 - a) * r0));
  }
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    p.push(new Vector2(lerp(r0, r1, t) * (1 + belly * Math.sin(Math.PI * Math.min(1, t * 1.35))), -len * t));
  }
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    p.push(new Vector2(Math.max(0.0001, Math.cos(a) * r1), -len - Math.sin(a) * r1));
  }
  return new LatheGeometry(p.reverse(), sides).toNonIndexed().computeOut();
}

/** Cross-sections stacked on top of each other: [height, half width, half depth, forward]. */
export function loft(rows: [number, number, number, number?][], sides = 16, square = 0.82, caps = true) {
  const pos: number[] = [],
    idx: number[] = [],
    pw = (v: number) => Math.sign(v) * Math.abs(v) ** square;
  for (const [y, w, d, f = 0] of rows)
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      pos.push(pw(Math.sin(a)) * w, y, pw(Math.cos(a)) * d + f);
    }
  const n = sides + 1;
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < sides; i++) {
      const a = j * n + i,
        b = a + 1,
        c = a + n,
        e = c + 1;
      idx.push(a, b, c, b, e, c);
    }
  if (caps)
    for (const [j, up] of [
      [0, false],
      [rows.length - 1, true],
    ] as const) {
      const c = pos.length / 3;
      pos.push(0, rows[j][0], rows[j][3] ?? 0);
      for (let i = 0; i < sides; i++) idx.push(c, ...(up ? [j * n + i, j * n + i + 1] : [j * n + i + 1, j * n + i]));
    }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // The seam shares its normal, so that no line shows down the side.
  const N = g.getAttribute('normal') as BufferAttribute;
  for (let j = 0; j < rows.length; j++) {
    const a = j * n,
      b = a + sides,
      x = N.getX(a) + N.getX(b),
      y = N.getY(a) + N.getY(b),
      z = N.getZ(a) + N.getZ(b),
      l = Math.hypot(x, y, z) || 1;
    for (const i of [a, b]) N.setXYZ(i, x / l, y / l, z / l);
  }
  return g;
}

export const ball = (r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, a = 16, b = 12) =>
  new SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z);

/** Many shapes in one, each with its own colour. `shade` darkens a point by where it is. */
export type Part = { g: BufferGeometry; c?: Color; m?: Matrix4; shade?: (p: Vector3, n: Vector3) => number };
export function merge(parts: Part[], colors = true) {
  let n = 0;
  const flat = parts.map((p) => {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    if (p.m) g.applyMatrix4(p.m);
    n += g.getAttribute('position').count;
    return g;
  });
  const P = new Float32Array(n * 3),
    N = new Float32Array(n * 3),
    C = new Float32Array(n * 3),
    v = new Vector3(),
    w = new Vector3();
  let at = 0;
  flat.forEach((g, i) => {
    const gp = g.getAttribute('position'),
      gn = g.getAttribute('normal'),
      c = parts[i].c ?? new Color(1, 1, 1),
      sh = parts[i].shade;
    P.set(gp.array as Float32Array, at * 3);
    N.set(gn.array as Float32Array, at * 3);
    for (let j = 0; j < gp.count; j++) {
      const k = sh ? sh(v.fromBufferAttribute(gp, j), w.fromBufferAttribute(gn, j)) : 1;
      C[(at + j) * 3] = c.r * k;
      C[(at + j) * 3 + 1] = c.g * k;
      C[(at + j) * 3 + 2] = c.b * k;
    }
    at += gp.count;
    g.dispose();
  });
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(P, 3));
  out.setAttribute('normal', new BufferAttribute(N, 3));
  if (colors) out.setAttribute('color', new BufferAttribute(C, 3));
  return out;
}

declare module 'three' {
  interface BufferGeometry {
    computeOut(): this;
  }
}
/** Makes sure the normals of a turned shape look outwards. */
BufferGeometry.prototype.computeOut = function () {
  const p = this.getAttribute('position') as BufferAttribute,
    n = this.getAttribute('normal') as BufferAttribute;
  let s = 0;
  for (let i = 0; i < p.count; i++) s += p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i);
  if (s < 0) {
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
    for (let i = 0; i < p.count; i += 3) {
      const a = [p.getX(i), p.getY(i), p.getZ(i)],
        b = [n.getX(i), n.getY(i), n.getZ(i)];
      p.setXYZ(i, p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1));
      p.setXYZ(i + 1, a[0], a[1], a[2]);
      n.setXYZ(i, n.getX(i + 1), n.getY(i + 1), n.getZ(i + 1));
      n.setXYZ(i + 1, b[0], b[1], b[2]);
    }
  }
  return this;
};
