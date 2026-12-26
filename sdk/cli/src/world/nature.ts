import { type Ground, type Land, type Thing } from '../../../world/src/format.ts';
import { groundOf, heightOf, surface } from '../../../world/src/land.ts';
import type { Both, V3 } from '../../../world/src/piece.ts';
import { leaning } from './space.ts';
import { luckOf } from './luck.ts';

/** The brush that sows: things that grow together, thrown over a place, no two of them the same. */

/** `r` is how much room each one wants around it, and `much` how often it comes. */
type Seed = { piece: string; much: number; r: number; size: [least: number, most: number]; leans?: boolean; colors?: readonly string[] };
export type Mix = 'wood' | 'palms' | 'dry' | 'pines' | 'meadow' | 'stones';
export const MIX_NAMES: Record<Mix, Both> = {
  wood: { pt: 'Mata', en: 'Wood' },
  palms: { pt: 'Palmeiras', en: 'Palms' },
  dry: { pt: 'Savana', en: 'Savanna' },
  pines: { pt: 'Pinhal', en: 'Pines' },
  meadow: { pt: 'Prado', en: 'Meadow' },
  stones: { pt: 'Pedras', en: 'Stones' },
};
export const MIXES: Record<Mix, readonly Seed[]> = {
  wood: [
    { piece: 'tree.round', much: 5, r: 2.6, size: [0.75, 1.25] },
    { piece: 'tree.mango', much: 2, r: 3.2, size: [0.8, 1.15] },
    { piece: 'bush.round', much: 5, r: 1.1, size: [0.7, 1.3] },
    { piece: 'mushroom.big', much: 0.5, r: 1.4, size: [0.25, 0.5] },
    { piece: 'stump', much: 0.5, r: 0.8, size: [0.8, 1.1] },
  ],
  palms: [
    { piece: 'tree.palm', much: 5, r: 2.4, size: [0.8, 1.2] },
    { piece: 'plant.agave', much: 2, r: 1, size: [0.7, 1.1] },
    { piece: 'bush.flower', much: 1, r: 1.2, size: [0.8, 1.1] },
  ],
  dry: [
    { piece: 'tree.acacia', much: 3, r: 3.6, size: [0.8, 1.2] },
    { piece: 'tree.baobab', much: 0.6, r: 5.5, size: [0.8, 1.1] },
    { piece: 'grass.tall', much: 7, r: 0.8, size: [0.7, 1.3] },
    { piece: 'plant.welwitschia', much: 1, r: 1.5, size: [0.8, 1.2] },
    { piece: 'plant.agave', much: 1.4, r: 1, size: [0.7, 1.2] },
  ],
  pines: [
    { piece: 'tree.pine', much: 7, r: 2, size: [0.7, 1.3] },
    { piece: 'bush.round', much: 2, r: 1.1, size: [0.6, 1] },
    { piece: 'log', much: 0.4, r: 1.8, size: [0.8, 1.1], leans: true },
  ],
  meadow: [
    { piece: 'flower.tall', much: 5, r: 0.6, size: [0.5, 1], colors: ['sun', 'coral', 'rose', 'plum'] },
    { piece: 'grass.tall', much: 4, r: 0.8, size: [0.6, 1] },
    { piece: 'bush.flower', much: 1.6, r: 1.2, size: [0.7, 1.1], colors: ['rose', 'coral', 'plum'] },
    { piece: 'bush.round', much: 1, r: 1.1, size: [0.6, 1] },
  ],
  stones: [
    { piece: 'rock.round', much: 5, r: 1.3, size: [0.4, 1.3], leans: true },
    { piece: 'rock.flat', much: 3, r: 1.5, size: [0.5, 1.2], leans: true },
    { piece: 'rock.tall', much: 0.7, r: 1.5, size: [0.6, 1.1] },
  ],
};
/** One piece alone, sown as the ones of a mix are. */
export const only = (piece: string, size: V3): readonly Seed[] => [{ piece, much: 1, r: Math.max(0.5, Math.min(size[0], size[2]) * 0.45), size: [0.8, 1.2] }];

type Taken = { x: number; z: number; r: number }[];
export type Throw = {
  at: readonly [x: number, z: number];
  r: number;
  many: number;
  seed: number;
  /** Only on these kinds of ground. */
  on?: readonly Ground[];
  /** Where there is something already. What is sown is written here too. */
  taken: Taken;
};
/** Throws so many over a place. What finds no room, or falls in the water or on a cliff, is not there. */
export function throwOver(land: Land, seeds: readonly Seed[], { at, r, many, seed, on, taken }: Throw): Omit<Thing, 'id'>[] {
  const next = luckOf(seed);
  const s = surface(land);
  const half = land.side / 2 - 0.5;
  const all = seeds.reduce((n, it) => n + it.much, 0);
  const out: Omit<Thing, 'id'>[] = [];
  for (let tries = 0; tries < many * 9 && out.length < many; tries++) {
    const [a, d] = [next() * 2 * Math.PI, Math.sqrt(next()) * r];
    const [x, z] = [at[0] + Math.sin(a) * d, at[1] + Math.cos(a) * d];
    let left = next() * all;
    const it = seeds.find((q) => (left -= q.much) < 0) ?? seeds[0];
    const [luck, turn, which] = [next(), next(), next()];
    if (Math.abs(x) > half || Math.abs(z) > half) continue;
    const y = heightOf(s, x, z);
    if (land.water !== null && y < land.water + 0.35) continue;
    if (on && !on.includes(groundOf(land, x, z))) continue;
    const slope: V3 = [heightOf(s, x - 0.6, z) - heightOf(s, x + 0.6, z), 1.2, heightOf(s, x, z - 0.6) - heightOf(s, x, z + 0.6)];
    if (Math.hypot(slope[0], slope[2]) / 1.2 > (it.leans ? 1.1 : 0.75)) continue;
    // Most are of a middling size, and a few are large.
    const size = it.size[0] + (it.size[1] - it.size[0]) * (0.25 * luck + 0.75 * luck ** 2);
    const wants = it.r * size;
    if (taken.some((o) => Math.hypot(o.x - x, o.z - z) < (o.r + wants) * 0.85)) continue;
    taken.push({ x, z, r: wants });
    const deg = Math.round(turn * 359);
    out.push({
      piece: it.piece,
      at: [x, y, z],
      turn: deg,
      size: Math.round(size * 100) / 100,
      ...(it.leans ? { tilt: leaning(slope, deg) } : {}),
      ...(it.colors ? { color: it.colors[Math.floor(which * it.colors.length)] } : {}),
    });
  }
  return out;
}
