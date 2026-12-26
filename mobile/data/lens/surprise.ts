import { UNTOUCHED, type Develop } from '@/data/lens/develop';

/**
 * Somewhere to begin for whoever has no idea yet: one of a few looks that hold
 * together, moved a little each time, so that no two are the same. Pure.
 */
const IDEAS: readonly Partial<Develop>[] = [
  // The end of the afternoon.
  { light: 0.12, contrast: 0.18, highlights: -0.35, shadows: 0.25, warmth: 0.45, tint: 0.08, colour: 0.18, fade: 0.15, grain: 0.15 },
  // A morning by the sea.
  { light: 0.2, contrast: -0.08, highlights: -0.2, shadows: 0.3, warmth: -0.28, colour: 0.1, fade: 0.2 },
  // A film that was kept in a drawer.
  { contrast: 0.22, highlights: -0.45, shadows: 0.15, warmth: 0.2, tint: -0.14, colour: -0.22, fade: 0.45, grain: 0.4, edge: 0.3 },
  // The city at night.
  { light: -0.1, contrast: 0.35, highlights: 0.15, shadows: -0.2, warmth: -0.2, tint: 0.2, colour: 0.25, grain: 0.2, edge: 0.35 },
  // Almost no colour.
  { contrast: 0.3, highlights: -0.15, shadows: 0.2, warmth: 0.1, colour: -0.7, fade: 0.2, grain: 0.3, edge: 0.2 },
  // Earth.
  { light: 0.05, contrast: 0.12, highlights: -0.3, shadows: 0.1, warmth: 0.6, tint: 0.12, colour: -0.12, fade: 0.25, grain: 0.2, edge: 0.15 },
  // Black and white, with weight.
  { light: 0.05, contrast: 0.45, highlights: -0.2, shadows: 0.1, colour: -1, grain: 0.4, edge: 0.3 },
  // A day of party.
  { light: 0.1, contrast: 0.25, highlights: -0.1, shadows: 0.2, warmth: 0.12, tint: 0.1, colour: 0.55 },
];
const FREE = ['light', 'contrast', 'highlights', 'shadows', 'warmth', 'tint', 'fade'] as const;

/** `chance`: from 0 to 1, a new one each time. `was`: the number of the one before, which is not given twice in a row. */
export function surprise(chance: () => number, was = -1): { develop: Develop; idea: number } {
  let idea = Math.floor(chance() * (IDEAS.length - (was >= 0 ? 1 : 0)));
  if (was >= 0 && idea >= was) idea++;
  const from = IDEAS[idea];
  const develop: Record<string, unknown> = { ...UNTOUCHED, ...from };
  for (const id of FREE) {
    const v = from[id];
    if (v) develop[id] = Math.round(Math.max(id === 'fade' ? 0 : -1, Math.min(1, v + (chance() - 0.5) * 0.16)) * 100) / 100;
  }
  return { develop: develop as Develop, idea };
}
