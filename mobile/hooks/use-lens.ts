import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { holdOpen } from '@/data/creations/updates';
import { engineFell } from '@/data/lens/engine';
import { BARE, isBare, placed, type Wear } from '@/data/lens/look';
import type { Trial } from '@/data/lens/ledger';
import { tryOn } from '@/data/lens/trying';
import { CannotWear, madeNow, nameOf, ready, type Made } from '@/data/lens/wardrobe';
import { showToast } from '@/data/toast-store';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { FINE_MS } from '@/hooks/use-trial';
import { t } from '@/i18n';
import type { Engine, Lens } from '@/modules/zwo-lens';

/** Why one that was chosen is not on, for whoever chose it. */
export const whyNot = (e: unknown): string => t(e instanceof CannotWear && e.why === 'closed' ? 'lens.closed_app' : 'lens.cannot');

/**
 * A lens of our module that wears what somebody chose. When the filter has to
 * come off by itself it says why, and `turnedOff` hears the same words: whoever
 * chose it takes it off as well, so that what is chosen, what is seen and what is
 * sent stay the same thing.
 */
export function useLens(engine: Engine | null, wear: Wear, turnedOff: (said: string) => void): Lens | null {
  // Another one after the card was lost: the old one has nothing left to draw with.
  const [turn, setTurn] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lens = useMemo(() => engine?.makeLens() ?? null, [engine, turn]);
  const off = useStableCallback(turnedOff);
  const now = useRef(wear);
  now.current = wear;

  const say = useCallback(
    (said: string) => {
      showToast(said, 'info', 3600);
      off(said);
    },
    [off],
  );

  const heard = useCallback(
    (what: string) => {
      switch (what) {
        case 'slow':
          return say(t('lens.slow'));
        case 'bad':
        case 'stuck':
          // Nothing was on: what is wrong is not for the person to hear of.
          return isBare(now.current) ? undefined : say(t('lens.cannot'));
        case 'hot':
          // On a smaller picture first. It comes off only if that was not enough.
          return isBare(now.current) ? undefined : showToast(t('lens.hot'), 'info', 3600);
        case 'burning':
          return say(t('lens.too_hot'));
        case 'broken':
          engineFell();
          return setTurn((n) => n + 1);
        default:
          return undefined;
      }
    },
    [say],
  );
  useEffect(() => {
    lens?.hear(heard);
  }, [lens, heard]);

  useWorn(lens, wear, say);
  return lens;
}

/** Puts what was chosen on a lens, and takes it off again. */
function useWorn(lens: Lens | null, wear: Wear, cannot: (said: string) => void): void {
  const on = useRef<{ lens: Lens; made: Made | null } | null>(null);
  const { id, controls, seed } = wear;

  useEffect(() => {
    if (!lens) return;
    let wanted = true;
    let trial: Trial | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const put = (made: Made | null) => {
      if (!wanted) return;
      const had = on.current;
      on.current = { lens, made };
      if (had?.lens === lens && had.made === made) return;
      // One of ours was tried by us. One of somebody else is written down first.
      if (made?.look.by) {
        trial = tryOn(nameOf(made.look));
        timer = setTimeout(trial.fine, FINE_MS);
      }
      lens.wear(made?.text ?? '', made ? [...made.files] : [], made ? placed(made.controls, controls) : []);
    };
    if (id === BARE.id) put(null);
    else {
      const now = madeNow(id);
      if (now) put(now);
      else {
        ready(id).then(put, (e) => {
          if (wanted) cannot(whyNot(e));
        });
      }
    }
    return () => {
      wanted = false;
      if (timer) clearTimeout(timer);
      // Taken off by hand, which nobody can do in an app that closed. It says nothing of how it would have gone on.
      trial?.over();
    };
    // The controls go by themselves, below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lens, id, cannot]);

  useEffect(() => {
    const it = on.current;
    if (lens && it?.lens === lens && it.made && it.made.look.id === id) lens.turn(placed(it.made.controls, controls));
  }, [lens, id, controls]);

  useEffect(() => {
    if (lens) lens.seed = seed;
  }, [lens, seed]);
}

/** What is chosen, made ready: what its controls are, and what an editor draws and writes. Null while it is not, and when there is none. */
export function useMade(wear: Wear): Made | null {
  const { id } = wear;
  const [made, setMade] = useState<{ id: string; made: Made } | null>(null);
  useEffect(() => {
    if (id === BARE.id) return;
    let on = true;
    ready(id).then(
      (m) => on && setMade({ id, made: m }),
      () => {},
    );
    return () => {
      on = false;
    };
  }, [id]);
  // A new version waits while this one is on somebody's face.
  const theirs = made?.id === id && !!made.made.look.by;
  useEffect(() => (theirs ? holdOpen(id) : undefined), [theirs, id]);
  if (isBare(wear)) return null;
  return made?.id === id ? made.made : madeNow(id);
}
