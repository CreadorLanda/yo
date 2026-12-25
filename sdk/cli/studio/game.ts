import type { Lang, Manifest } from '../src/types.ts';
import { host } from './host.ts';
import { MOST } from './phones/people.ts';

/**
 * What the Studio reads in the manifest of a game. It is being written while
 * this runs, so every field may be missing, or be something else.
 */
const listOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((it): it is string => typeof it === 'string') : []);
const now = () => host.get().manifest;

export const asksFor = (permission: string, m: Manifest | null = now()): boolean => listOf(m?.permissions).includes(permission);
/** How many may sit in a room of this game. */
export function seatsOf(m: Manifest | null = now()): number {
  const max = Number((m?.players as { max?: unknown } | undefined)?.max);
  return asksFor('rooms', m) ? Math.min(MOST, Math.max(1, Math.floor(max) || 1)) : 1;
}

/** The permission that each thing a game asks about takes (contract, 5.2). */
const TAKES = { player: 'profile.basic', share: 'share', invite: 'rooms', score: 'leaderboard', scores: 'leaderboard', join: 'rooms', leave: 'rooms' } as const;
export type What = keyof typeof TAKES;
export const capsOf = (m: Manifest | null = now()): What[] => (Object.keys(TAKES) as What[]).filter((it) => asksFor(TAKES[it], m));

export type Board = { id: string; name: Record<Lang, string>; order: 'asc' | 'desc'; min: number; max: number };
export function boardsOf(m: Manifest | null = now()): Board[] {
  if (!Array.isArray(m?.leaderboards)) return [];
  return (m.leaderboards as unknown[]).flatMap((it): Board[] => {
    const { id, name, order, min, max } = (typeof it === 'object' && it !== null ? it : {}) as Record<string, unknown>;
    if (typeof id !== 'string') return [];
    const { pt, en } = (typeof name === 'object' && name !== null ? name : {}) as Record<string, unknown>;
    const called = (v: unknown) => (typeof v === 'string' && v ? v : id);
    return [{ id, name: { pt: called(pt), en: called(en) }, order: order === 'asc' ? 'asc' : 'desc', min: typeof min === 'number' ? min : -Infinity, max: typeof max === 'number' ? max : Infinity }];
  });
}
