import type { Line } from '@/data/web-games/model';

/** The same number for the same words, on every phone. */
export function numberOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Numbers from 0 to 1 that follow from a first one, always the same. */
export function series(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const known = new Map<string, Line>();

/**
 * The thread of a creation that did not bring one of its own: from the bottom
 * to somewhere near the top, never the same for two of them and always the same
 * for one. In thousandths, over a tall picture, as the line of a game is. Pure.
 */
export function threadOf(id: string): Line {
  const had = known.get(id);
  if (had) return had;
  const next = series(numberOf(id));
  const turned = next() < 0.5 ? 1 : -1;
  const [from, to] = [500 + turned * (120 + 180 * next()), 500 - turned * (60 + 240 * next())];
  const [low, high] = [910 - 60 * next(), 430 + 90 * next()];
  const waves = 1.1 + 0.8 * next();
  const wide = 95 + 95 * next();
  const line = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12;
    // Still at both ends, where it is held.
    const sway = Math.sin(t * Math.PI) * Math.sin(t * Math.PI * 2 * waves + turned) * wide;
    const x = from + (to - from) * t + sway * turned;
    return [Math.round(Math.min(900, Math.max(100, x))), Math.round(low + (high - low) * t)] as const;
  });
  if (known.size > 400) known.clear();
  known.set(id, line);
  return line;
}
