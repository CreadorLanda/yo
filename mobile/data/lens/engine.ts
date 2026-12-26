import { useEffect, useSyncExternalStore } from 'react';

import { lensEngine, type Engine } from '@/modules/zwo-lens';

/**
 * Whether filters move on this phone. The first time in each version of the app a
 * small picture goes the way that a frame of the camera will go, and only if it
 * comes out right is the camera handed over.
 */
export type EngineState = 'asking' | 'none' | Engine;

let state: EngineState = 'asking';
let asked: Promise<Engine | null> | null = null;
/** How many times the card was lost since the app opened. */
let falls = 0;
const listeners = new Set<() => void>();

function set(next: EngineState): void {
  state = next;
  listeners.forEach((l) => l());
}

export function askEngine(): Promise<Engine | null> {
  asked ??= (async () => {
    const engine = lensEngine();
    const wrong = engine ? await engine.tryOut().catch((e: Error) => e.message) : 'not in this app';
    if (engine && wrong) console.warn('[lens] this phone goes on without filters on what moves:', wrong);
    const able = engine && !wrong ? engine : null;
    set(able ?? 'none');
    return able;
  })();
  return asked;
}

/** A card that is lost once may come back, and one that is lost again is left alone. */
export function engineFell(): void {
  if (++falls >= 2) set('none');
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export function useEngine(): EngineState {
  useEffect(() => void askEngine(), []);
  return useSyncExternalStore(subscribe, () => state, () => state);
}
