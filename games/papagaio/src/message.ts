// A flight small enough to travel in a message: a byte for every 20 metres of it.
import type { Flight } from './flight';
import type { Rival } from './game';
import { WIDE } from './wind';

export type Flown = { v: 1; seed: number; m: number; bows: number; path: string };

/** The way the kite went, one point every 20 metres, 600 of them at most. */
export const pack = (f: Pick<Flight, 'bows' | 'path'>, top: number, seed: number): Flown => ({
  v: 1,
  seed,
  m: Math.round(top),
  bows: f.bows,
  path: btoa(
    String.fromCharCode(
      ...f.path
        .filter((_, i) => i % 2 === 0)
        .slice(0, 600)
        .map((x) => Math.round((x / WIDE) * 255)),
    ),
  ),
});

/** What came with the message that opened the game. Anyone can write one, so nothing in it is taken for granted. */
export function unpack(d: unknown, name: string): { rival: Rival; seed: number } | null {
  const f = d as Partial<Flown> | null | undefined;
  if (!f || f.v !== 1 || !Number.isFinite(f.seed) || !Number.isFinite(f.m) || typeof f.path !== 'string' || f.path.length > 900) return null;
  let raw: string;
  try {
    raw = atob(f.path);
  } catch {
    return null;
  }
  const at = [...raw].map((c) => (c.charCodeAt(0) / 255) * WIDE);
  if (at.length < 2) return null;
  // No higher than the way that came with it.
  const m = Math.min(Math.max(20, f.m!), at.length * 20);
  const path: number[] = [];
  for (let i = 0; i < at.length; i++) {
    path.push(at[i]);
    if (i + 1 < at.length) path.push((at[i] + at[i + 1]) / 2);
  }
  return {
    rival: { name, m, bows: Math.max(0, Math.min(999, Math.floor(Number(f.bows)) || 0)), path },
    seed: Math.abs(Math.floor(f.seed!)) % 2147483647,
  };
}
