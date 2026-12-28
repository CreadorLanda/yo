import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import { getCurrentUser } from './auth-store';
import { readGuide, type GuideKept, type Step } from './guide-model';

/** What this phone has explained to each account, and the first steps that they took (#816). */
const keyOf = (userId: string) => `zwo.guide.v1.${userId}`;

let of: string | null = null;
/** Null until it is read, and when it cannot be: nothing is explained then. */
let kept: GuideKept | null = null;
let reading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function loadGuide(): Promise<void> {
  const id = getCurrentUser()?.id;
  if (!id) return Promise.resolve();
  if (of === id) return reading ?? Promise.resolve();
  of = id;
  kept = null;
  reading = SecureStore.getItemAsync(keyOf(id))
    .then(readGuide, () => null)
    .then((read) => {
      if (of !== id) return;
      kept = read;
      emit();
    });
  return reading;
}

/** Changes are made one after another, on what was read. */
async function change(how: (was: GuideKept) => GuideKept): Promise<void> {
  await loadGuide();
  const id = getCurrentUser()?.id;
  if (!id || of !== id || !kept) return;
  const next = how(kept);
  if (next === kept) return;
  kept = next;
  emit();
  await SecureStore.setItemAsync(keyOf(id), JSON.stringify(next)).catch(() => {});
}

export const tipShown = (id: string, now = Date.now()): Promise<void> => change((k) => ({ ...k, seen: k.seen.includes(id) ? k.seen : [...k.seen, id], last: now }));
/** They did it by themselves: nobody has to tell them. */
export const guideUsed = (id: string): void => void change((k) => (k.seen.includes(id) ? k : { ...k, seen: [...k.seen, id] }));
export const stepTaken = (step: Step): void => void change((k) => (k.steps.includes(step) ? k : { ...k, steps: [...k.steps, step] }));
export const closeSteps = (): void => void change((k) => ({ ...k, closed: true }));
export const setTips = (on: boolean): void => void change((k) => ({ ...k, off: !on }));
/** All of them again, from the Help. */
export const tipsAgain = (): Promise<void> => change((k) => ({ ...k, seen: [], last: 0, off: false, closed: false }));

export const guideNow = (): GuideKept | null => (of && of === getCurrentUser()?.id ? kept : null);
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
export const useGuide = (): GuideKept | null => useSyncExternalStore(subscribe, guideNow, () => null);
