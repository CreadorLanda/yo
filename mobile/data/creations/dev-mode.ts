import { useSyncExternalStore } from 'react';

import { getCurrentUser } from '@/data/auth-store';
import { isRaw } from '@/data/creations/model';
import { readNote, writeNote } from '@/data/creations/notes';

/**
 * Developer mode (#754), a switch of this phone. `mode`: the tools of whoever
 * creates are there, and what they are making opens from their computer.
 * `tests`: what nobody reviewed may run at all. Whoever accepts to test
 * something turns on only the second, and turning developer mode off turns off
 * both: from then on nothing that is under test runs.
 */
export type DevMode = { mode: boolean; tests: boolean };

const OFF: DevMode = { mode: false, tests: false };
const listeners = new Set<() => void>();
let held: { of: string; now: DevMode } | null = null;

const place = () => `dev:${getCurrentUser()?.id ?? ''}`;

export function devMode(): DevMode {
  const of = place();
  if (held?.of !== of) {
    const kept = readNote(of);
    held = { of, now: isRaw(kept) ? { mode: kept.mode === true, tests: kept.tests === true } : OFF };
  }
  return held.now;
}

function set(now: DevMode): void {
  const of = place();
  held = { of, now };
  writeNote(of, now);
  listeners.forEach((l) => l());
}

export const turnDevMode = (on: boolean): void => set({ mode: on, tests: on });
export const allowTests = (on: boolean): void => set({ mode: on && devMode().mode, tests: on });

export function forgetDevMode(): void {
  held = null;
  listeners.forEach((l) => l());
}

export const onDevMode = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useDevMode = (): DevMode => useSyncExternalStore(onDevMode, devMode, devMode);
