import { useSyncExternalStore } from 'react';

import { ageDoor, type Declared } from '@/data/creations/age';
import { declaredAge, onAge } from '@/data/creations/age-store';
import { devMode, onDevMode, type DevMode } from '@/data/creations/dev-mode';
import { installed, onInstalled, type Installed } from '@/data/creations/installed';
import { isHouse } from '@/data/creations/model';
import { offList, onOffList } from '@/data/creations/off-list';
import { offReason, TAKEN_BACK, type OffList } from '@/data/creations/seal';

/**
 * Whether something that is installed may run at all, before anything it may do
 * is looked at. What answers no here is stopped if it is running.
 */
export type Stop =
  /** Switched off everywhere, and why. */
  | { why: 'off'; reason: string }
  /** A test that its creator took back. */
  | { why: 'withdrawn' }
  /** For testing, and its time is over. */
  | { why: 'ended'; at: number }
  /** For testing, and tests are off on this phone. */
  | { why: 'tests' }
  /** Above the age that somebody said. */
  | { why: 'age' };

export type World = { off: OffList | null; age: Declared | null; dev: DevMode; now: number };

/** Pure: the same, given all there is to know. */
export function stopOf(it: Pick<Installed, 'id' | 'build' | 'channel' | 'ends' | 'age'>, { off, age, dev, now }: World): Stop | null {
  const reason = offReason(off, it.id, it.build);
  if (reason !== null) return reason === TAKEN_BACK ? { why: 'withdrawn' } : { why: 'off', reason };
  if (it.ends !== null && now >= it.ends) return { why: 'ended', at: it.ends };
  if (it.channel !== 'public' && !(it.channel === 'dev' ? dev.mode && dev.tests : dev.tests)) return { why: 'tests' };
  // Somebody who never said an age is asked in the gallery. What is already here does not stop for that.
  return ageDoor(it.age, age, now) === 'closed' ? { why: 'age' } : null;
}

const world = (): World => ({ off: offList(), age: declaredAge(), dev: devMode(), now: Date.now() });

export const stopped = (it: Installed): Stop | null => stopOf(it, world());

/** What is off for everybody and for this person: `undefined` when it is not installed. */
export function stopOfId(id: string): Stop | null | undefined {
  if (isHouse(id)) return null;
  const it = installed(id);
  return it ? stopped(it) : undefined;
}

/** Tells when any of it may have changed. */
export function onRunning(listener: () => void): () => void {
  const all = [onInstalled(listener), onOffList(listener), onAge(listener), onDevMode(listener)];
  return () => all.forEach((off) => off());
}

/** Kept the same while it says the same, since each look makes a new one. */
const lasts = new Map<string, { said: string; stop: Stop | null }>();
function steady(id: string): Stop | null {
  const stop = stopOfId(id) ?? null;
  const text = JSON.stringify(stop);
  const last = lasts.get(id);
  if (last?.said === text) return last.stop;
  lasts.set(id, { said: text, stop });
  return stop;
}

/** Why this one does not run, or null. For something that is installed. */
export const useStop = (id: string): Stop | null => useSyncExternalStore(onRunning, () => steady(id), () => steady(id));
