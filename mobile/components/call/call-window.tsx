import { RTCView } from '@livekit/react-native-webrtc';
import { RemoteVideoTrack, type Room, Track } from 'livekit-client';
import { RoomContext, useTracks } from '@livekit/react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { CallFace } from '@/components/call/call-ui';
import { Text } from '@/components/ui/text';
import { CameraColors, Spacing, Typography } from '@/constants/theme';
import type { ActiveCall } from '@/data/active-call';
import { windowOf } from '@/data/call-window';
import { onCallWindow } from '@/modules/call-keepalive';

/**
 * What is seen of a call when the app is a small window over others (Android).
 * The app is still whole behind it, and this covers it: nothing of a chat is to be
 * read in a window that anybody beside the person sees.
 */
export function CallWindow({ call }: { call: ActiveCall }) {
  const [on, setOn] = useState(false);
  useEffect(() => onCallWindow(setOn), []);
  if (!on || !call.room) return null;
  return (
    <RoomContext.Provider value={call.room as Room}>
      <Small title={call.peerName} />
    </RoomContext.Provider>
  );
}

function Small({ title }: { title: string }) {
  const tracks = useTracks([{ source: Track.Source.Camera, withPlaceholder: true }]);
  const who = windowOf(tracks.filter((t) => t.publication && !t.publication.isMuted)) ?? tracks.find((t) => !t.participant.isLocal);
  const track = who?.publication && !who.publication.isMuted ? who.publication.track : undefined;
  // The library stops asking for the pictures of an app that is not in front. This one is seen.
  const seen = useMemo(() => {
    const element = {};
    return { element, width: () => 480, height: () => 854, visible: true, pictureInPicture: true, visibilityChangedAt: 0, observe() {}, stopObserving() {} };
  }, []);
  useEffect(() => {
    if (!(track instanceof RemoteVideoTrack) || !track.isAdaptiveStream) return;
    track.observeElementInfo(seen);
    return () => track.stopObservingElementInfo(seen);
  }, [track, seen]);
  const stream = track?.mediaStream as unknown as { toURL(): string } | undefined;
  const name = who?.participant.name || title;
  return (
    <View style={styles.all}>
      {stream ? (
        // Over the picture of the screen behind it, which is still there.
        <RTCView streamURL={stream.toURL()} style={StyleSheet.absoluteFillObject} objectFit="cover" zOrder={1} />
      ) : (
        <View style={styles.middle}>
          <CallFace person={{ id: who?.participant.identity, name }} size={72} />
          <Text style={styles.name} numberOfLines={1}>{name}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  all: { ...StyleSheet.absoluteFillObject, backgroundColor: CameraColors.stage, zIndex: 10_000, elevation: 100 },
  middle: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.sm },
  name: { ...Typography.caption, color: CameraColors.onStage },
});
