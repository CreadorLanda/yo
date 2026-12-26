import { useCallback, useEffect, useState } from 'react';

import { modJob, wake } from '@/data/mods/crew';
import type { Mod, View, What } from '@/data/mods/host';

/** `off`: it may not run here, or is not installed. `broken`: it stopped, or has nothing to show. */
export type Seen = { state: 'coming' | 'off' | 'broken' } | { state: 'on'; mod: Mod; view: View; file: (src: string) => string | undefined };

const COMING: Seen = { state: 'coming' };

/**
 * Something that a mod draws, for as long as it is on the screen. Its engine is
 * woken for it, and starts again by itself when the app stopped it, as after a
 * permission was taken back. One that broke waits for the person to ask.
 */
export function useModView(id: string, what: What): { seen: Seen; again: () => void } {
  const [turn, setTurn] = useState(0);
  const [seen, setSeen] = useState<Seen>(COMING);
  // Each drawing of a row makes another object that says the same.
  const said = JSON.stringify(what);
  useEffect(() => {
    let on = true;
    let view: View | null = null;
    let deaf = () => {};
    void wake(id).then((job) => {
      if (!on) return;
      if (!job) return setSeen({ state: 'off' });
      const { mod } = job;
      const now = (view = mod.open(JSON.parse(said) as What));
      deaf = mod.listen(() => {
        const over = mod.over();
        if (over?.why === 'stopped') setTurn((n) => n + 1);
        else if (over || now.broken()) setSeen({ state: 'broken' });
      });
      setSeen({ state: 'on', mod, view: now, file: (src) => modJob(id)?.address(src) });
    });
    return () => {
      on = false;
      deaf();
      view?.close();
    };
  }, [id, said, turn]);
  const again = useCallback(() => {
    setSeen(COMING);
    setTurn((n) => n + 1);
  }, []);
  return { seen, again };
}
