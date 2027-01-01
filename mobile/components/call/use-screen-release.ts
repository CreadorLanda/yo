import { Track, type LocalParticipant } from 'livekit-client';
import { useEffect, useRef } from 'react';

/**
 * Stopping a screen track ends the capture but leaves the native projection
 * service (and its "ongoing" notification) up until the track is released,
 * which LiveKit never does. Release it once sharing stops or the room closes;
 * on unmount, a beat later so the room has unpublished it first.
 */
export function useScreenRelease(localParticipant: LocalParticipant, sharing: boolean): void {
  const screenTrack = useRef<{ release?: () => void } | null>(null);
  useEffect(() => {
    if (sharing) {
      const mst = localParticipant.getTrackPublication(Track.Source.ScreenShare)?.track?.mediaStreamTrack;
      screenTrack.current = (mst as { release?: () => void } | undefined) ?? null;
    } else {
      screenTrack.current?.release?.();
      screenTrack.current = null;
    }
  }, [sharing, localParticipant]);
  useEffect(
    () => () => {
      const mst = screenTrack.current;
      if (mst) setTimeout(() => mst.release?.(), 1000);
    },
    [],
  );
}
