import { useLocalParticipant } from '@livekit/react-native';
import type { LocalVideoTrack } from 'livekit-client';

import { useTrackLens } from '@/hooks/use-track-lens';

/** What is worn on the air, on the camera of the room that this is in. Beside the rules of a call or of a live, which last as long as they do. */
export function TrackLens() {
  const { cameraTrack } = useLocalParticipant();
  useTrackLens((cameraTrack?.track as LocalVideoTrack | undefined) ?? null);
  return null;
}
