import { VideoTrack, type TrackReference } from '@livekit/react-native';
import { Track } from 'livekit-client';
import { StyleSheet } from 'react-native';

import type { FaceMedia } from '@/data/play-media';

/** Someone's camera, filling its tile. `.web.tsx` is the browser's. */
export function FaceVideo({ face, mirror }: { face: FaceMedia; mirror: boolean }) {
  const publication = face.participant?.getTrackPublication(Track.Source.Camera);
  if (!face.participant || !publication) return null;
  const ref = { participant: face.participant, publication, source: Track.Source.Camera } as TrackReference;
  return <VideoTrack trackRef={ref} style={StyleSheet.absoluteFillObject} objectFit="cover" mirror={mirror} />;
}
