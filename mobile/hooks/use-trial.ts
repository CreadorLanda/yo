import { useEffect } from 'react';

import { tryOn } from '@/data/lens/trying';
import { nameOf, type Made } from '@/data/lens/wardrobe';

/** Worn this long, a filter is not one that closes the app. */
export const FINE_MS = 2500;

/** Writes down who made what is about to be worn, in a browser, and that it went well. Called before the effect that puts it on. */
export function useTrial(made: Made | null): void {
  const name = made?.look.by ? nameOf(made.look) : null;
  useEffect(() => {
    if (!name) return;
    const trial = tryOn(name);
    const timer = setTimeout(trial.fine, FINE_MS);
    return () => {
      clearTimeout(timer);
      trial.over();
    };
  }, [name]);
}
