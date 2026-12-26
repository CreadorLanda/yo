import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat } from 'three';

/** The same luck for the same seed. */
export function luck(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Waves of many sizes that meet themselves at the edges, 0 to 1. */
function clouds(size: number, first: number, octaves: number, seed: number): Float32Array {
  const out = new Float32Array(size * size);
  const next = luck(seed);
  let loud = 1;
  for (let o = 0, n = first; o < octaves; o++, n *= 2, loud *= 0.5) {
    // Slopes at the crossings of a net, and what lies between them.
    const g = Float32Array.from({ length: n * n * 2 }, () => 0);
    for (let i = 0; i < n * n; i++) {
      const a = next() * Math.PI * 2;
      g[i * 2] = Math.cos(a);
      g[i * 2 + 1] = Math.sin(a);
    }
    const cell = size / n;
    for (let y = 0; y < size; y++) {
      const j = Math.floor(y / cell);
      const v = (y + 0.5) / cell - j;
      const sv = v * v * v * (v * (v * 6 - 15) + 10);
      for (let x = 0; x < size; x++) {
        const i = Math.floor(x / cell);
        const u = (x + 0.5) / cell - i;
        const su = u * u * u * (u * (u * 6 - 15) + 10);
        const at = (a: number, b: number) => {
          const k = (((j + b) % n) * n + ((i + a) % n)) * 2;
          return g[k] * (u - a) + g[k + 1] * (v - b);
        };
        const [p, q] = [at(0, 0) + (at(1, 0) - at(0, 0)) * su, at(0, 1) + (at(1, 1) - at(0, 1)) * su];
        out[y * size + x] += (p + (q - p) * sv) * loud;
      }
    }
  }
  return spread(out);
}

/** From 0 to 1, with as much of it dark as light. */
function spread(v: Float32Array): Float32Array {
  let sum = 0;
  for (const x of v) sum += x * x;
  const k = 0.21 / (Math.sqrt(sum / v.length) || 1);
  for (let i = 0; i < v.length; i++) v[i] = Math.min(1, Math.max(0, 0.5 + v[i] * k));
  return v;
}

/** How far it is to the nearest of some points thrown about, and how much nearer than to the next: stones, cells. */
function cells(size: number, n: number, seed: number): [near: Float32Array, gap: Float32Array] {
  const next = luck(seed);
  const p = Float32Array.from({ length: n * n * 2 }, () => 0.12 + next() * 0.76);
  const [near, gap] = [new Float32Array(size * size), new Float32Array(size * size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [fx, fy] = [((x + 0.5) / size) * n, ((y + 0.5) / size) * n];
      const [i, j] = [Math.floor(fx), Math.floor(fy)];
      let [a, b] = [9, 9];
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const k = (((j + dj + n) % n) * n + ((i + di + n) % n)) * 2;
          const d = Math.hypot(i + di + p[k] - fx, j + dj + p[k + 1] - fy);
          if (d < a) [a, b] = [d, a];
          else if (d < b) b = d;
        }
      near[y * size + x] = Math.min(1, a);
      gap[y * size + x] = Math.min(1, (b - a) * 1.6);
    }
  return [near, gap];
}

/**
 * The one picture that every surface looks at: red is broad and soft, green is fine, blue is how
 * far it is to the edge of a stone, and alpha is broad again and has nothing to do with red.
 */
export function noiseTexture(size = 256): DataTexture {
  const [soft, fine, other] = [clouds(size, 4, 5, 11), clouds(size, 32, 3, 23), clouds(size, 5, 4, 37)];
  const [, gap] = cells(size, 16, 5);
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = soft[i] * 255;
    data[i * 4 + 1] = fine[i] * 255;
    data[i * 4 + 2] = gap[i] * 255;
    data[i * 4 + 3] = other[i] * 255;
  }
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
