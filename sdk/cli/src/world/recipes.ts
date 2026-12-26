import { GROUNDS, type Ground, type Land, type Sky, type Thing } from '../../../world/src/format.ts';
import { drift, heightOf, surface } from '../../../world/src/land.ts';
import type { Both, V3 } from '../../../world/src/piece.ts';
import type { Doc } from './doc.ts';
import { luckOf } from './luck.ts';
import { throwOver, type Mix, MIXES } from './nature.ts';

/** Places to begin from. The same number gives the same place, and another one gives a sister of it. */

export const RECIPES = ['island', 'hills', 'canyon', 'flat', 'sky'] as const;
export type Recipe = (typeof RECIPES)[number];
export const RECIPE_NAMES: Record<Recipe, Both> = {
  island: { pt: 'Ilha', en: 'Island' },
  hills: { pt: 'Colinas', en: 'Hills' },
  canyon: { pt: 'Desfiladeiro', en: 'Canyon' },
  flat: { pt: 'Plano', en: 'Flat' },
  sky: { pt: 'No céu', en: 'In the sky' },
};
export type Place = { land: Land | null; start: V3; turn: number; things: Omit<Thing, 'id'>[]; sky?: Partial<Sky> };

const { abs, cos, exp, hypot, max, min, PI, sin, atan2 } = Math;
const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v));
const soft = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Lumps of three sizes in one, from -1 to 1. */
const lumps = (x: number, z: number, size: number, seed: number) => drift(x / size, z / size, seed) * 0.62 + drift(x / size / 0.46, z / size / 0.46, seed + 7) * 0.27 + drift(x / size / 0.2, z / size / 0.2, seed + 13) * 0.11;

type Point = { high: number; kind: (slope: number) => Ground };
function landOf(side: number, water: number | null, beyond: Land['beyond'], at: (x: number, z: number) => Point): Land {
  const cells = Math.round(side / 1.25);
  const n = cells + 1;
  const [heights, paint] = [new Float32Array(n * n), new Uint8Array(n * n)];
  const kinds: Point['kind'][] = [];
  for (let k = 0; k < n * n; k++) {
    const it = at(((k % n) / cells - 0.5) * side, (Math.floor(k / n) / cells - 0.5) * side);
    heights[k] = Math.round(it.high * 100) / 100;
    kinds.push(it.kind);
  }
  const unit = side / cells;
  const h = (i: number, j: number) => heights[clamp(j, 0, cells) * n + clamp(i, 0, cells)];
  for (let k = 0; k < n * n; k++) {
    const [i, j] = [k % n, Math.floor(k / n)];
    const slope = hypot(h(i + 1, j) - h(i - 1, j), h(i, j + 1) - h(i, j - 1)) / (2 * unit);
    paint[k] = GROUNDS.indexOf(kinds[k](slope));
  }
  return { side, cells, heights, paint, water, beyond };
}

/** How far a place is from a way that winds from one place to another. */
function wayTo(from: readonly [number, number], to: readonly [number, number], bends: number, seed: number) {
  const steps = 26;
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]];
  const long = hypot(dx, dz) || 1;
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const off = sin(t * PI) * drift(t * 3, 0.5, seed) * bends + sin(t * PI * 2) * bends * 0.45;
    return [from[0] + dx * t - (dz / long) * off, from[1] + dz * t + (dx / long) * off] as const;
  });
  return (x: number, z: number) => {
    let best = Infinity;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [points[i], points[i + 1]];
      const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
      const t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1));
      best = min(best, hypot(x - a[0] - ux * t, z - a[1] - uz * t));
    }
    return best;
  };
}

function island(seed: number, side: number): Place {
  const next = luckOf(seed);
  const s = Math.floor(next() * 9000);
  const half = side / 2;
  const a = next() * 2 * PI;
  const hill = [sin(a) * half * 0.3, cos(a) * half * 0.3] as const;
  const other = a + 1.7 + next() * 1.6;
  const mound = [sin(other) * half * 0.38, cos(other) * half * 0.38] as const;
  const tall = 8 + next() * 5;
  // One begins on the beach across from the hill, and sees it.
  const shore = (b: number) => half * (0.66 + 0.13 * lumps(sin(b) * 60, cos(b) * 60, 42, s));
  const b = a + PI + (next() - 0.5) * 0.9;
  const start = [sin(b) * (shore(b) - 7), cos(b) * (shore(b) - 7)] as const;
  const far = wayTo(start, [hill[0] * 0.75, hill[1] * 0.75], 9, s + 3);
  const land = landOf(side, 0, 'sea', (x, z) => {
    const d = hypot(x, z);
    const edge = shore(atan2(x, z)) - d;
    const inner = soft(6, 26, edge);
    const roll = 1.9 + 1.1 * lumps(x, z, 30, s + 1);
    const dry = mix(0.05 + clamp(edge, 0, 8) * 0.13, roll, inner);
    const up = (at: readonly [number, number], high: number, wide: number) => high * exp(-(((x - at[0]) ** 2 + (z - at[1]) ** 2) / (wide * wide))) * (1 + 0.16 * lumps(x, z, 11, s + 5));
    let high = edge > 0 ? dry + (up(hill, tall, half * 0.2) + up(mound, tall * 0.34, half * 0.15)) * soft(4, 20, edge) : -4.5 * soft(0, 16, -edge);
    const way = far(x, z);
    // The way is worn into the ground, and as smooth as feet made it.
    if (edge > 2) high -= 0.16 * (1 - soft(0.6, 2.2, way));
    return {
      high,
      kind: (slope) =>
        high < 0.95 + 0.25 * lumps(x, z, 6, s + 2) ? 'sand' : way < 1.35 ? 'path' : slope > 0.95 ? 'stone' : lumps(x, z, 13, s + 8) > 0.42 ? 'flowers' : lumps(x, z, 17, s + 9) < -0.44 ? 'dry' : high > tall * 0.62 ? 'moss' : 'grass',
    };
  });
  return { land, start: [start[0], 0, start[1]], turn: (a * 180) / PI, things: [] };
}

function hills(seed: number, side: number): Place {
  const next = luckOf(seed);
  const s = Math.floor(next() * 9000);
  const half = side / 2;
  const b = next() * 2 * PI;
  const from = [sin(b) * half * 0.55, cos(b) * half * 0.55] as const;
  const far = wayTo(from, [-from[0] * 0.9, -from[1] * 0.9], 16, s + 3);
  const pond = [cos(b) * half * 0.34, -sin(b) * half * 0.34] as const;
  const land = landOf(side, 0, 'hills', (x, z) => {
    const way = far(x, z);
    const calm = min(soft(2, 17, way), soft(4, 22, hypot(x - from[0], z - from[1])));
    const wet = hypot(x - pond[0], z - pond[1]) / (11 + 3 * lumps(x, z, 9, s + 6));
    let high = 2.2 + (3.4 + 4.6 * lumps(x, z, 34, s)) * calm;
    high = mix(-1.4, high, soft(0.55, 1.5, wet));
    return {
      high,
      kind: (slope) => (wet < 1.12 && high < 0.8 ? 'mud' : way < 1.4 ? 'path' : slope > 0.9 ? 'stone' : lumps(x, z, 12, s + 8) > 0.36 ? 'flowers' : lumps(x, z, 15, s + 9) < -0.4 ? 'dry' : 'grass'),
    };
  });
  return { land, start: [from[0], 0, from[1]], turn: (b * 180) / PI + 180, things: [] };
}

function canyon(seed: number, side: number): Place {
  const next = luckOf(seed);
  const s = Math.floor(next() * 9000);
  const half = side / 2;
  const far = wayTo([-half * 1.1, (next() - 0.5) * half * 0.7], [half * 1.1, (next() - 0.5) * half * 0.7], 26, s + 3);
  const land = landOf(side, 0, 'sand', (x, z) => {
    const river = far(x, z) + lumps(x, z, 9, s + 1) * 2.4;
    const top = 11 + 2.4 * lumps(x, z, 40, s + 2);
    // Up in three steps, each with room to stand and to build on.
    const step = (a: number, b: number) => soft(a, b, river);
    const high = -1 + step(2.2, 4.4) * 1.9 + step(13, 15.4) * top * 0.34 + step(20.5, 23) * top * 0.32 + step(29, 32) * top * 0.3 + lumps(x, z, 7, s + 4) * 0.35 * step(4, 8);
    return {
      high,
      kind: (slope) => (river < 4.2 ? 'sand' : slope > 1 ? 'stone' : river > 32 ? (lumps(x, z, 14, s + 8) > 0.2 ? 'dry' : 'red') : lumps(x, z, 11, s + 9) > 0.38 ? 'dry' : 'red'),
    };
  });
  let start: V3 = [0, 0, 0];
  for (let z = -half * 0.8; z < half * 0.8; z += 1) if (abs(far(0, z) - 8) < 0.8) start = [0, 0, z];
  return { land, start, turn: 90, things: [], sky: { haze: 0.35 } };
}

function plain(seed: number, side: number): Place {
  const s = Math.floor(luckOf(seed)() * 9000);
  const land = landOf(side, null, 'hills', (x, z) => ({
    high: 0.4 + 0.5 * lumps(x, z, 26, s) * soft(side * 0.12, side * 0.4, hypot(x, z)),
    kind: () => (lumps(x, z, 13, s + 8) > 0.45 ? 'flowers' : lumps(x, z, 18, s + 9) < -0.5 ? 'dry' : 'grass'),
  }));
  return { land, start: [0, 0, side * 0.14], turn: 180, things: [] };
}

/** No ground: islands in the air, each within a jump or a bridge of the one before. */
function sky(seed: number): Place {
  const next = luckOf(seed);
  const things: Omit<Thing, 'id'>[] = [{ piece: 'island.wide', at: [0, 0, 0], size: 1.9 }];
  let [x, y, z, a, r] = [0, 0.8, 0, next() * 2 * PI, 8.2];
  for (let i = 0; i < 7; i++) {
    a += (next() - 0.5) * 1.5;
    const small = i % 3 !== 2;
    const own = small ? 2 : 5.2;
    const gap = 2.2 + next() * 1.1;
    const d = r + gap + own;
    [x, z] = [x + sin(a) * d, z + cos(a) * d];
    y += (next() - 0.25) * 1.3;
    things.push({ piece: small ? 'island.small' : 'island.wide', at: [x, y - 0.42, z], turn: Math.round(next() * 360), size: small ? 1.15 : 1.15 });
    r = own;
  }
  return { land: null, start: [0, 0.8, 3], turn: (a * 180) / PI, things, sky: { clouds: 0.6, haze: 0.4 } };
}

export function place(recipe: Recipe, seed: number, side = 160): Place {
  const it = { island, hills, canyon, flat: plain, sky }[recipe](seed, side);
  const s = it.land && surface(it.land);
  if (s) it.start = [it.start[0], heightOf(s, it.start[0], it.start[2]), it.start[2]];
  it.start = it.start.map((v) => Math.round(v * 100) / 100) as V3;
  it.turn = Math.round(((it.turn % 360) + 360) % 360);
  return it;
}

const GROWS: Record<Recipe, readonly { mix: Mix; many: number; on?: readonly Ground[] }[]> = {
  island: [
    { mix: 'palms', many: 26, on: ['sand'] },
    { mix: 'wood', many: 46, on: ['grass', 'moss'] },
    { mix: 'meadow', many: 60, on: ['flowers', 'grass', 'dry'] },
    { mix: 'stones', many: 26, on: ['stone', 'grass', 'sand', 'moss'] },
  ],
  hills: [
    { mix: 'wood', many: 70, on: ['grass', 'flowers'] },
    { mix: 'meadow', many: 90, on: ['flowers', 'grass', 'dry'] },
    { mix: 'stones', many: 26 },
  ],
  canyon: [
    { mix: 'dry', many: 44, on: ['red', 'dry'] },
    { mix: 'stones', many: 44, on: ['red', 'dry', 'sand'] },
  ],
  flat: [{ mix: 'meadow', many: 50 }],
  sky: [],
};

/**
 * Another ground for a world, with what grows on it when that is wanted. What was already built keeps its place above the
 * ground, wherever the ground went.
 */
export function begin(doc: Doc, recipe: Recipe, seed: number, { side = 160, grows = true }: { side?: number; grows?: boolean } = {}): void {
  const it = place(recipe, seed, side);
  doc.step('land', () => {
    const [was, is] = [doc.land && surface(doc.land), it.land && surface(it.land)];
    const old = doc.things;
    // What the last throw of the die put there goes away with it.
    doc.remove(old.filter((t) => t.tags?.includes(GROWN)).map((t) => t.id));
    const built = doc.things;
    if (is)
      doc.putAll(
        built.map((t) => ({ ...t, at: [t.at[0], t.at[1] + heightOf(is, t.at[0], t.at[2]) - (was ? heightOf(was, t.at[0], t.at[2]) : 0), t.at[2]] as V3 })),
        'land',
      );
    doc.setLand(it.land);
    // People begin where the new place has room for them, and not where the old one had.
    doc.set({ starts: [{ at: it.start, turn: it.turn }], ...(it.sky ? { sky: { ...doc.sky, ...it.sky } } : {}) }, 'land');
    const tags = [GROWN];
    doc.putAll(
      it.things.map((t) => ({ ...t, id: doc.fresh(), tags })),
      'land',
    );
    if (!grows || !it.land) return;
    const taken: { x: number; z: number; r: number }[] = [{ x: it.start[0], z: it.start[2], r: 5 }, ...built.map((t) => ({ x: t.at[0], z: t.at[2], r: 3 }))];
    GROWS[recipe].forEach((g, i) =>
      doc.putAll(
        throwOver(it.land!, MIXES[g.mix], { at: [0, 0], r: side * 0.48, many: Math.round(g.many * (side / 160) ** 2), seed: seed + i * 101, on: g.on, taken }).map((t) => ({ ...t, id: doc.fresh(), tags })),
        'land',
      ),
    );
  });
}
/** What a recipe put there by itself, until somebody touches it. */
export const GROWN = 'grown';
