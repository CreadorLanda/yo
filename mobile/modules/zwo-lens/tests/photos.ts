/**
 * Six pictures to try filters on, made by numbers so that they are the same
 * everywhere and belong to nobody: skin from the darkest to the lightest, a sky,
 * lights at night, a page, grain, and colours at their strongest.
 */
export type Photo = { name: string; width: number; height: number; points: Uint8Array };

type At = (x: number, y: number) => readonly [number, number, number];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number];

/** The ten tones of the scale of Ellis Monk (CC BY 4.0), which goes from very light to very dark. */
export const SKIN = ['#f6ede4', '#f3e7db', '#f7ead0', '#eadaba', '#d7bd96', '#a07e56', '#825c43', '#604134', '#3a312a', '#292420'].map(hex);

/** Always the same noise, from 0 to 1. */
function noise(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function made(name: string, width: number, height: number, at: At): Photo {
  const points = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const c = at(x / (width - 1), y / (height - 1));
      const i = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) points[i + k] = Math.min(255, Math.max(0, Math.round(c[k])));
      points[i + 3] = 255;
    }
  return { name, width, height, points };
}

export function photos(): Photo[] {
  const grain = noise(7);
  return [
    // Round cheeks: each tone with its light and its shadow.
    made('skin', 240, 320, (x, y) => {
      const n = Math.min(9, Math.floor(y * 5) * 2 + Math.floor(x * 2));
      const [u, v] = [((x * 2) % 1) * 2 - 1, ((y * 5) % 1) * 2 - 1];
      const light = Math.max(0.25, 1.12 - 0.55 * ((u + 0.4) ** 2 + (v + 0.4) ** 2) * 0.6);
      return SKIN[n].map((c) => c * light) as unknown as [number, number, number];
    }),
    made('sky', 320, 180, (x, y) => [mix(70, 250, y ** 1.6), mix(120, 190, y), mix(215, 150, y * (0.8 + 0.2 * x))]),
    made('night', 256, 256, (x, y) => {
      let [r, g, b] = [6, 7, 14];
      for (const [cx, cy, s, lr, lg, lb] of [[0.3, 0.4, 0.05, 255, 190, 90], [0.7, 0.55, 0.03, 120, 200, 255], [0.55, 0.2, 0.02, 255, 80, 90]]) {
        const d = Math.hypot(x - cx, y - cy);
        const glow = Math.min(1, (s / Math.max(d, 1e-3)) ** 2);
        r += lr * glow;
        g += lg * glow;
        b += lb * glow;
      }
      return [r, g, b];
    }),
    made('page', 200, 260, (x, y) => {
      const line = Math.floor(y * 26);
      const ink = line % 2 === 1 && x > 0.1 && x < 0.9 && Math.sin(x * 190 + line * 7) > -0.1;
      return ink ? [34, 32, 40] : [244, 241, 233];
    }),
    made('grain', 180, 240, (x, y) => {
      const v = mix(30, 225, (x + y) / 2) + (grain() - 0.5) * 70;
      return [v, v * 0.97, v * 0.92];
    }),
    made('strong', 252, 252, (x, y) => {
      const h = x * 6;
      const c = [Math.abs(h - 3) - 1, 2 - Math.abs(h - 2), 2 - Math.abs(h - 4)].map((v) => Math.min(1, Math.max(0, v)));
      return c.map((v) => 255 * (y < 0.5 ? mix(1, v, y * 2) : v * (2 - 2 * y))) as unknown as [number, number, number];
    }),
  ];
}
