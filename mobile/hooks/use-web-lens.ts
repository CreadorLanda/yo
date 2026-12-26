import { useEffect, useRef, useState } from 'react';

import { canvasKit } from '@/data/lens/canvas-kit';
import { isBare, placed, type Wear } from '@/data/lens/look';
import { openWebLens, type WebLens } from '@/data/lens/run-web';
import type { Made } from '@/data/lens/wardrobe';
import { showToast } from '@/data/toast-store';
import { useStableCallback } from '@/hooks/use-stable-callback';
import { useTrial } from '@/hooks/use-trial';
import { t } from '@/i18n';

const bytesOf = new Map<string, Promise<Uint8Array>>();
/** The pictures of a filter, brought once for as long as the page is open. */
export const bytesAt = (address: string): Promise<Uint8Array> => {
  const had = bytesOf.get(address);
  if (had) return had;
  const coming = fetch(address).then(async (r) => new Uint8Array(await r.arrayBuffer()));
  coming.catch(() => bytesOf.delete(address));
  bytesOf.set(address, coming);
  return coming;
};

/**
 * What `useLens` is on a phone, for a canvas in a browser: it wears what was
 * chosen, and takes it off and says why when the computer cannot. `'none'` where
 * there is no card to draw with.
 */
export function useWebLens(canvas: HTMLCanvasElement | null, wear: Wear, made: Made | null, turnedOff: (said: string) => void): WebLens | 'none' | null {
  const [lens, setLens] = useState<WebLens | 'none' | null>(null);
  const [turn, setTurn] = useState(0);
  const now = useRef(wear);
  now.current = wear;
  const say = useStableCallback((said: string) => {
    showToast(said, 'info', 3600);
    turnedOff(said);
  });

  useEffect(() => {
    if (!canvas) return;
    let on = true;
    let open: WebLens | null = null;
    canvasKit().then(
      (ck) => {
        if (!on) return;
        open = openWebLens(ck, canvas);
        open?.hear((what) => {
          if (what === 'slow') say(t('lens.slow'));
          // The card went to something else for a moment. A new one is asked for once.
          if (what !== 'lost') return;
          if (turn < 1) return setTurn(turn + 1);
          setLens('none');
          if (!isBare(now.current)) say(t('lens.cannot'));
        });
        setLens(open ?? 'none');
      },
      () => on && setLens('none'),
    );
    return () => {
      on = false;
      setLens(null);
      open?.drop();
    };
  }, [canvas, turn, say]);

  const bare = isBare(wear);
  useTrial(bare || !lens || lens === 'none' ? null : made);
  useEffect(() => {
    if (!lens || lens === 'none') return;
    if (bare || !made) {
      if (bare) lens.wear(null);
      return;
    }
    let on = true;
    Promise.all(made.files.map(bytesAt)).then(
      (pictures) => {
        if (!on) return;
        try {
          lens.wear({ program: made.program, pictures, controls: placed(made.controls, wear.controls) });
        } catch {
          say(t('lens.cannot'));
        }
      },
      () => on && say(t('lens.cannot')),
    );
    return () => {
      on = false;
    };
    // The controls go by themselves, below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lens, bare, made, say]);

  useEffect(() => {
    if (!lens || lens === 'none' || !made) return;
    lens.turn(placed(made.controls, wear.controls));
    lens.seed(wear.seed);
  }, [lens, made, wear]);

  return lens;
}
