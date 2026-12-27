import type { LocalVideoTrack } from 'livekit-client';
import { useEffect, useState } from 'react';

import { BARE, isBare, placed } from '@/data/lens/look';
import { useOnAir, wearOnAir } from '@/data/lens/on-air';
import { lensProcessor } from '@/data/lens/processor-web';
import type { WebLens } from '@/data/lens/run-web';
import { showToast } from '@/data/toast-store';
import { useMade } from '@/hooks/use-lens';
import { useTrial } from '@/hooks/use-trial';
import { bytesAt } from '@/hooks/use-web-lens';
import { t } from '@/i18n';

/** The same as `use-track-lens.ts`, in a browser. A page that is not seen is not drawn, so there the camera goes out as it is. */
export function useTrackLens(track: LocalVideoTrack | null): void {
  const wear = useOnAir();
  const made = useMade(wear);
  const [lens, setLens] = useState<WebLens | null>(null);
  const [seen, setSeen] = useState(true);
  useEffect(() => () => wearOnAir(BARE), []);
  useEffect(() => {
    const look = () => setSeen(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  }, []);

  const on = !isBare(wear) && seen;
  useEffect(() => {
    if (!track || !on) return;
    let open = true;
    const off = (said: string) => {
      showToast(said, 'info', 4000);
      wearOnAir(BARE);
    };
    const processor = lensProcessor(
      (it) => open && setLens(it),
      (what) => {
        if (what !== 'smaller') off(t('lens.for_phone'));
      },
    );
    track.setProcessor(processor).catch(() => open && off(t('lens.for_phone')));
    return () => {
      open = false;
      setLens(null);
      void track.stopProcessor().catch(() => {});
    };
  }, [track, on]);

  useTrial(lens ? made : null);
  useEffect(() => {
    if (!lens || !made) return;
    let current = true;
    void Promise.all(made.files.map(bytesAt)).then(
      (pictures) => current && lens.wear({ program: made.program, pictures, controls: placed(made.controls, wear.controls) }),
    ).catch(() => {
      if (!current) return;
      showToast(t('lens.cannot'), 'info', 4000);
      wearOnAir(BARE);
    });
    return () => {
      current = false;
    };
    // The controls go by themselves, below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lens, made]);
  useEffect(() => {
    if (!lens || !made) return;
    lens.turn(placed(made.controls, wear.controls));
    lens.seed(wear.seed);
  }, [lens, made, wear]);
}
