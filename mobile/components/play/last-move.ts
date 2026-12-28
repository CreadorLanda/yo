import { useEffect, useState } from 'react';

import type { IrritesView, LudoView, PlayTable } from '@/data/api/play';
import { irritesLasts } from '@/data/play-irrites';
import { ludoLasts } from '@/data/play-ludo';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

/** What the last move leaves to be read, before the result takes its place. */
const BEAT = 500;

/**
 * The table as it is shown. The throw that ends a game arrives with its
 * result: until it has been played out here, the game is still going on.
 * Opened when it was over already, there is nothing to wait for.
 */
export function useLastMove<T extends PlayTable | null | undefined>(table: T): T {
  const still = useReduceMotion();
  /** A game was seen going on here, and its end has not been shown. */
  const [live, setLive] = useState(false);
  const match = table?.match;
  const lasts = !match?.over || still ? 0 : table?.game === 'ludo' ? ludoLasts((match.view as LudoView).event) : table?.game === 'irrites' ? irritesLasts((match.view as IrritesView).event) : 0;
  const goes = !!match && (match.over ? live && lasts > 0 : true);
  if (goes !== live) setLive(goes);
  const holds = goes && !!match?.over;
  useEffect(() => {
    if (!holds) return;
    const id = setTimeout(() => setLive(false), lasts + BEAT);
    return () => clearTimeout(id);
  }, [holds, lasts]);
  return holds ? { ...table, status: 'playing', match: { ...match, over: false } } : table;
}
