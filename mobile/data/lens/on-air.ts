import { useSyncExternalStore } from 'react';

import { BARE, sameWear, type Wear } from '@/data/lens/look';

/**
 * The filter that somebody wears in a call or in a live. Kept here and not on a
 * page, since both go on when their page is left. There is only one of them at a
 * time, and it goes with it.
 */
let wear: Wear = BARE;
const listeners = new Set<() => void>();

export function wearOnAir(next: Wear): void {
  if (sameWear(wear, next)) return;
  wear = next;
  listeners.forEach((l) => l());
}

export const useOnAir = (): Wear =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    () => wear,
    () => wear,
  );
