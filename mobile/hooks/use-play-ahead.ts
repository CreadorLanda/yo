import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { PlayMove, PlayTable } from '@/data/api/play';
import { foresee, plyOf } from '@/data/play-ahead';
import { MAKA } from '@/data/play-model';

type Going = { move: PlayMove & { ply: number }; at: number };

/**
 * The table with my own moves already made on it, while they are on their way
 * to the server. They are made again on top of whatever it sends meanwhile, and
 * leave when it has them, or when it says no.
 */
export function usePlayAhead(table: PlayTable, me: string, skew: number, onMove: (move: PlayMove) => Promise<boolean>) {
  const [going, setGoing] = useState<readonly Going[]>([]);
  const { shown, left } = useMemo(() => {
    let on = table;
    const still: Going[] = [];
    for (const g of going) {
      const next = plyOf(on) === g.move.ply || on.game === MAKA ? foresee(on, me, g.move, g.at) : null;
      if (!next) continue;
      on = next;
      still.push(g);
    }
    return { shown: on, left: still };
  }, [table, me, going]);
  if (left.length !== going.length) setGoing(left);

  // A finger may be let go before the page is drawn again: what is current, not what was.
  const now = useRef({ shown, skew, onMove });
  useEffect(() => {
    now.current = { shown, skew, onMove };
  });
  const move = useCallback(async (m: PlayMove): Promise<boolean> => {
    const { shown: on, skew: off, onMove: send } = now.current;
    const at = Date.now() + off;
    const ply = plyOf(on);
    const next = ply === null ? null : foresee(on, me, m, at);
    if (!next || ply === null) return send(m);
    const made = { move: { ...m, ply }, at };
    now.current = { ...now.current, shown: next };
    setGoing((list) => [...list, made]);
    const ok = await send(made.move);
    // It takes with it what was made on top of it. One the table already has is
    // not here any more, and what came later has nothing to do with it.
    if (!ok) setGoing((list) => (list.includes(made) ? list.slice(0, list.indexOf(made)) : list));
    return ok;
  }, [me]);
  return { table: shown, move };
}
