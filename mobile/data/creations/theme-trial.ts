import { useSyncExternalStore } from 'react';

import { haveCreation } from '@/data/creations/flow';
import type { ThemePack } from '@/data/theme-model';
import { applyTheme, endThemeTrial, tryTheme } from '@/data/theme-store';

/**
 * A theme of the gallery put on for a minute, over the whole app, before it is
 * kept. Nothing is written down: when the minute is over, or the app is closed,
 * everything is as it was.
 */
export const TRIAL_MS = 60_000;

type Trial = { pack: ThemePack; ends: number };
let trial: Trial | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const set = (next: Trial | null) => {
  trial = next;
  listeners.forEach((l) => l());
};

export function tryDesign(pack: ThemePack): void {
  clearTimeout(timer);
  tryTheme(pack);
  set({ pack, ends: Date.now() + TRIAL_MS });
  timer = setTimeout(stopTrial, TRIAL_MS);
}

export function stopTrial(): void {
  clearTimeout(timer);
  endThemeTrial();
  set(null);
}

/** They like it: it comes to the phone and stays on. */
export async function keepTrial(): Promise<void> {
  const now = trial;
  if (!now) return;
  clearTimeout(timer);
  const it = await haveCreation(now.pack.id, now.pack.name);
  // They went on to try another one, or somebody else is here: it is that one that is worn.
  if (trial !== now) return;
  if (it) applyTheme(it.id);
  else endThemeTrial();
  set(null);
}

const read = () => trial;
export const useTrial = (): Trial | null =>
  useSyncExternalStore((l) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  }, read, read);
