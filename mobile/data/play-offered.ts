import { useEffect, useSyncExternalStore } from 'react';

import { offeredGames, type GameId } from '@/data/api/play';
import { GAME_IDS, RELEASED } from '@/data/play-model';

/**
 * Which games may be started. The app can draw one before the server lets it
 * out: an older app that is sent a game it does not know fails to draw the
 * chat it is in, so a server holds new ones back until enough phones have them.
 */

let offered: readonly GameId[] = RELEASED;
let asked: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: readonly GameId[]): void {
  offered = next;
  listeners.forEach((l) => l());
}

export const getOffered = (): readonly GameId[] => offered;
export function resetOffered(): void {
  asked = null;
  set(RELEASED);
}

/** Asked once; after a failure, by the next list that opens. */
export function askOffered(): Promise<void> {
  asked ??= offeredGames().then(
    ({ games }) => set(GAME_IDS.filter((id) => games.includes(id))),
    () => {
      asked = null;
    },
  );
  return asked;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The games to offer here and now, in their order. */
export function useOffered(): readonly GameId[] {
  useEffect(() => void askOffered(), []);
  return useSyncExternalStore(subscribe, getOffered, getOffered);
}
