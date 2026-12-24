import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';

import type { BowlingCloth } from '@/constants/theme';
import type { Ball } from './match';
import { CLOTHS } from './scene';

/** Best score and chosen cloth, on this device only. */
const KEY = 'zwo.bowling.v1';

interface Prefs {
  best: number;
  cloth: BowlingCloth;
}

const INITIAL: Prefs = { best: 0, cloth: 'samakaka' };
let prefs = INITIAL;
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function update(next: Partial<Prefs>) {
  prefs = { ...prefs, ...next };
  listeners.forEach((l) => l());
}

export function bootstrapBowling(): Promise<void> {
  loaded ??= (async () => {
    try {
      const raw = JSON.parse((await SecureStore.getItemAsync(KEY)) ?? '{}') as Partial<Prefs>;
      const cloth = CLOTHS.find((c) => c === raw.cloth);
      // Math.max: a game may already have ended while this was loading.
      update({
        best: Math.max(prefs.best, typeof raw.best === 'number' ? raw.best : 0),
        ...(cloth ? { cloth } : {}),
      });
    } catch {
      // Unreadable storage: the record starts again.
    }
  })();
  return loaded;
}

export function useBowlingPrefs(): Prefs {
  return useSyncExternalStore(subscribe, () => prefs);
}

export function saveBowling(next: Partial<Prefs>): void {
  update(next);
  SecureStore.setItemAsync(KEY, JSON.stringify(prefs)).catch(() => {});
}

/**
 * The balls of a frame that is not over, or not sent yet. Kept so that closing
 * the app after a bad first ball is not a way to throw it again.
 */
export interface PendingTurn {
  gameId: string;
  turn: number;
  balls: Ball[];
}

const PENDING_TURN = 'zwo.bowling.turn.v1';

export async function loadPendingTurn(): Promise<PendingTurn | null> {
  try {
    const v = JSON.parse((await SecureStore.getItemAsync(PENDING_TURN)) ?? 'null') as PendingTurn | null;
    return v && Array.isArray(v.balls) ? v : null;
  } catch {
    return null;
  }
}

export function savePendingTurn(pending: PendingTurn): void {
  SecureStore.setItemAsync(PENDING_TURN, JSON.stringify(pending)).catch(() => {});
}

/** Sign-out: another account on this phone starts with its own record. */
export async function resetBowling(): Promise<void> {
  update(INITIAL);
  loaded = null;
  await SecureStore.deleteItemAsync(KEY).catch(() => {});
  await SecureStore.deleteItemAsync(PENDING_TURN).catch(() => {});
}
