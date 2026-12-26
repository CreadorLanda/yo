import type { Age } from '@/data/creations/model';

/**
 * How old somebody says they are, which decides what they are shown (Apple
 * 4.7.5). Only the year is asked, it stays on the phone, and nobody checks it.
 * What holds is that it cannot be changed on the spot to open something. Pure.
 */
export type Declared = {
  year: number;
  /** When it was said. */
  at: number;
  /** An older age that was asked for, and from when it holds. */
  next?: { year: number; from: number };
};

export const WAITS = 24 * 3_600_000;
const OLDEST = 120;

export const isYear = (year: number, now: number): boolean => {
  const today = new Date(now).getFullYear();
  return Number.isInteger(year) && year <= today && year > today - OLDEST;
};

/** What holds now: an older age that has waited long enough has taken its place. */
export function settled(d: Declared, now: number): Declared {
  return d.next && now >= d.next.from ? { year: d.next.year, at: d.at } : d;
}

/** The first time, and to a younger age, it holds at once. To an older one, a day later. */
export function declare(was: Declared | null, year: number, now: number): Declared {
  if (!was) return { year, at: now };
  const holds = settled(was, now);
  if (year === holds.year) return { year, at: holds.at };
  if (year > holds.year) return { year, at: now };
  // Asking again for the same does not begin the wait anew.
  return { ...holds, next: holds.next?.year === year ? holds.next : { year, from: now + WAITS } };
}

/** The year that holds, for telling it back to them. */
export const yearOf = (d: Declared, now: number): number => settled(d, now).year;

/** The age they have for certain, since of the birthday nothing is known. */
export const leastAge = (d: Declared, now: number): number => Math.max(0, new Date(now).getFullYear() - settled(d, now).year - 1);

/** `ask`: nobody said an age yet, and this is not for everybody. */
export function ageDoor(needs: Age, d: Declared | null, now: number): 'open' | 'ask' | 'closed' {
  if (needs <= 4) return 'open';
  if (!d) return 'ask';
  return leastAge(d, now) >= needs ? 'open' : 'closed';
}

export function readDeclared(raw: unknown): Declared | null {
  const d = raw as Partial<Declared> | null | undefined;
  if (typeof d?.year !== 'number' || typeof d.at !== 'number' || !Number.isInteger(d.year)) return null;
  const next = d.next;
  const waits = next && Number.isInteger(next.year) && Number.isFinite(next.from) ? { next: { year: next.year, from: next.from } } : {};
  return { year: d.year, at: d.at, ...waits };
}
