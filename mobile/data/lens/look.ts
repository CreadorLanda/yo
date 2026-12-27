import type { Control } from '@/data/creations/filter';
import type { Maker, Words } from '@/data/creations/model';

/**
 * What a person chose for their picture: which filter, and where its controls
 * are. It is what the camera, the editors and whoever publishes hand to one
 * another. Pure.
 */
export type Wear = {
  id: string;
  /** In the order of the filter's own controls. Empty while nobody has touched them. */
  controls: readonly number[];
  /** From 0 to 1, one for each photo or video: where the light comes in, and how the grain lies. */
  seed: number;
};

export const NO_FILTER = 'none';
export const BARE: Wear = { id: NO_FILTER, controls: [], seed: 0 };
export const isBare = (wear: Wear): boolean => wear.id === NO_FILTER;
export const sameWear = (a: Wear, b: Wear): boolean => a.id === b.id && a.seed === b.seed && a.controls.length === b.controls.length && a.controls.every((v, i) => v === b.controls[i]);

/** One of the filters that this phone has. */
export type Look = {
  id: string;
  name: Words;
  /** Who made it, when it is of the gallery. */
  by?: Pick<Maker, 'handle' | 'name'>;
  /** Made on this phone, and not in the gallery yet or not from there. */
  mine?: true;
  /** Another one when its files change: what was made ready of the old ones is no longer good. */
  version: string;
};

/** Where its controls are: where they were put, or where they begin. */
export const placed = (controls: readonly Control[], at: readonly number[]): number[] =>
  controls.map((c, i) => {
    const v = at[i];
    return typeof v === 'number' && Number.isFinite(v) ? Math.min(c.max, Math.max(c.min, v)) : c.start;
  });

/** The one beside another in a row that goes round. `none` is one of them, and comes first. */
export function beside(row: readonly string[], id: string, by: 1 | -1): string {
  const all = [NO_FILTER, ...row];
  const at = Math.max(0, all.indexOf(id));
  return all[(at + by + all.length) % all.length];
}

/** What came with a draft or from another version of the app. */
export function readWear(raw: unknown): Wear | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, controls, seed } = raw as Record<string, unknown>;
  if (typeof id !== 'string' || !id || id.length > 80) return null;
  const at = Array.isArray(controls) && controls.length <= 8 && controls.every((v) => typeof v === 'number' && Number.isFinite(v)) ? (controls as number[]) : [];
  return { id, controls: at, seed: typeof seed === 'number' && seed >= 0 && seed <= 1 ? seed : 0 };
}
