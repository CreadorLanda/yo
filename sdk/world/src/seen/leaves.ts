import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from 'three';
import { luck } from './noise.ts';

/** The bunches of leaves that are painted once, and then grow on everything. */
export const BUNCHES = ['round', 'long', 'fine', 'needle', 'petal', 'fern', 'drop', 'grass'] as const;
export type Bunch = (typeof BUNCHES)[number];

const SIZE = 128;
/** A leaf in its bunch: where it begins, which way it goes, how long and wide it is, where it is widest, and how light. */
type Leaf = { x: number; y: number; a: number; long: number; wide: number; full: number; tone: number };

function bunch(kind: Bunch): Leaf[] {
  const next = luck(kind.length * 977 + kind.charCodeAt(0) * 31 + kind.charCodeAt(1));
  const all: Leaf[] = [];
  const leaf = (x: number, y: number, a: number, long: number, wide: number, full = 0.5) => all.push({ x, y, a, long, wide, full, tone: next() });
  const TAU = Math.PI * 2;
  if (kind === 'round')
    // Three rings of them, the outer ones first, each over the one before.
    for (const [n, from, long, wide] of [
      [11, 0.2, 0.27, 0.19],
      [8, 0.08, 0.26, 0.19],
      [5, 0.0, 0.22, 0.17],
    ])
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + next() * 0.5 + n;
        leaf(0.5 + Math.cos(a) * from, 0.5 + Math.sin(a) * from, a + (next() - 0.5) * 0.7, long * (0.85 + next() * 0.25), wide * (0.85 + next() * 0.3), 0.56);
      }
  else if (kind === 'long')
    for (let k = 0; k < 17; k++) {
      const a = (k / 17) * TAU * 1.618 * 3 + next() * 0.4;
      leaf(0.5 + Math.cos(a) * 0.03, 0.5 + Math.sin(a) * 0.03, a, 0.3 + next() * 0.15, 0.085 + next() * 0.02, 0.45);
    }
  else if (kind === 'fine')
    // Hundreds of tiny ones, in a round that is loose at its edge.
    for (let k = 0; k < 170; k++) {
      const [d, a] = [0.44 * Math.sqrt((k + 0.5) / 170), k * 2.399963];
      leaf(0.5 + Math.cos(a) * d + (next() - 0.5) * 0.03, 0.5 + Math.sin(a) * d + (next() - 0.5) * 0.03, a + (next() - 0.5) * 1.6, 0.075 + next() * 0.025, 0.042, 0.55);
    }
  else if (kind === 'needle') for (let k = 0; k < 44; k++) leaf(0.5 + (next() - 0.5) * 0.06, 0.5 + (next() - 0.5) * 0.06, (k / 44) * TAU + next() * 0.12, 0.3 + next() * 0.16, 0.03, 0.3);
  else if (kind === 'petal')
    for (let f = 0; f < 9; f++) {
      const [r, b] = [f ? 0.22 + next() * 0.09 : 0, f * 0.79 + next() * 0.3];
      const [x, y, turn] = [0.5 + Math.cos(b) * r, 0.5 + Math.sin(b) * r, next() * TAU];
      for (let k = 0; k < 4; k++) leaf(x, y, turn + (k / 4) * TAU, 0.13, 0.105, 0.62);
    }
  else if (kind === 'fern')
    for (let k = 0; k < 15; k++) {
      const y = 0.06 + k * 0.057;
      const w = Math.sin(Math.min(1, (k + 2) / 14) * Math.PI * 0.92) * 0.38 + 0.06;
      for (const side of [-1, 1]) leaf(0.5, y, Math.PI / 2 + side * (1.2 - k * 0.035), w, 0.062, 0.4);
    }
  else if (kind === 'drop') leaf(0.5, 0.04, Math.PI / 2, 0.92, 0.62, 0.46);
  else
    // Blades that stand beside each other, the high ones in the middle.
    for (let k = 0; k < 19; k++) {
      const x = ((k * 7) % 19) / 18;
      leaf(0.1 + 0.8 * x, -0.12, Math.PI / 2 - (x - 0.5) * 0.75 + (next() - 0.5) * 0.3, (0.72 + 0.32 * next()) * (1 - 0.7 * (x - 0.5) ** 2), 0.072, 0.3);
    }
  return all;
}

/**
 * Red is how far inside a leaf a point is (half is its edge), green how light it is there, and blue which leaf it is,
 * so that no two have the same green. Two rows of four.
 */
export function leafTexture(): DataTexture {
  const [w, h] = [SIZE * 4, SIZE * 2];
  const data = new Uint8Array(w * h * 4);
  BUNCHES.forEach((kind, t) => {
    const leaves = bunch(kind).map((l) => ({ ...l, c: Math.cos(l.a), s: Math.sin(l.a), full: Math.log(0.5) / Math.log(l.full) }));
    const [ox, oy] = [(t % 4) * SIZE, Math.floor(t / 4) * SIZE];
    for (let j = 0; j < SIZE; j++)
      for (let i = 0; i < SIZE; i++) {
        const x = (i + 0.5) / SIZE;
        const y = (j + 0.5) / SIZE;
        // So far from every leaf there is nothing to tell apart.
        let best = -0.08;
        let light = 0.5;
        let which = 0.5;
        let over = 0;
        for (const l of leaves) {
          const dx = x - l.x;
          const dy = y - l.y;
          const u = (dx * l.c + dy * l.s) / l.long;
          const v = -dx * l.s + dy * l.c;
          const out = Math.max(0, -u, u - 1) * l.long;
          // Most points are far from most leaves, also at their widest.
          if (l.wide / 2 - Math.abs(v) - out * 1.5 <= Math.min(best, -0.004)) continue;
          const k = Math.min(1, Math.max(0, u));
          // As wide as half a wave, moved so that it is widest where `full` says.
          const wave = Math.sin(Math.PI * k ** l.full) ** 0.8;
          const d = (l.wide / 2) * wave - Math.abs(v) - out * 1.5;
          if (d > best) best = d;
          if (d > -0.004) {
            // The one that is on top is seen, with its rib, and the ones under it are in its shade.
            over = 1;
            const rib = Math.max(0, 1 - Math.abs(v) / (l.wide * 0.09));
            light = 0.34 + 0.3 * l.tone + 0.3 * k + 0.1 * (v > 0 ? 1 : -1) - 0.16 * rib * (1 - k);
            which = l.tone;
            // Its edge is a little darker, so that one is told from the next.
            light -= 0.24 * Math.max(0, 1 - d / (l.wide * 0.14));
          }
        }
        if (!over) light = 0.45;
        const o = ((oy + j) * w + ox + i) * 4;
        data[o] = Math.min(255, Math.max(0, 127.5 + best * 127.5 * 14));
        data[o + 1] = Math.min(1, Math.max(0, light)) * 255;
        data[o + 2] = which * 255;
        data[o + 3] = 255;
      }
  });
  const tex = new DataTexture(data, w, h, RGBAFormat);
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
