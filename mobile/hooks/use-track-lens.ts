import { TrackEvent, type LocalVideoTrack } from 'livekit-client';
import { useEffect } from 'react';

import { useEngine } from '@/data/lens/engine';
import { BARE, isBare } from '@/data/lens/look';
import { useOnAir, wearOnAir } from '@/data/lens/on-air';
import { useLens } from '@/hooks/use-lens';

/** What the camera of WebRTC takes beyond what a browser has. */
type Effected = { _setVideoEffects?: (names: string[]) => void };

/** Nobody is on the air any more, and the next call begins with the face that one has. */
function useTakenOff(): void {
  useEffect(() => () => wearOnAir(BARE), []);
}

/**
 * Puts what is worn on the air on the frames of a camera before they are sent. It
 * is held by whatever goes on for as long as the call or the live does. A camera
 * that was turned, or off and on again, is another one and is told again.
 */
export function useTrackLens(track: LocalVideoTrack | null): void {
  useTakenOff();
  const wear = useOnAir();
  const engine = useEngine();
  const able = typeof engine === 'object' && !isBare(wear) && track ? engine : null;
  const lens = useLens(able, wear, () => wearOnAir(BARE));

  useEffect(() => {
    if (!able || !lens || !track) return;
    able.beginLive(lens);
    const put = (names: string[]) => (track.mediaStreamTrack as unknown as Effected | undefined)?._setVideoEffects?.(names);
    const again = () => put([lens.key]);
    again();
    track.on(TrackEvent.Restarted, again);
    return () => {
      track.off(TrackEvent.Restarted, again);
      put([]);
      able.endLive(lens);
    };
  }, [able, lens, track]);
}
