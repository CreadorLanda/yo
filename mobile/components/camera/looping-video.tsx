import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { CLIP_TELLS, useClipClock } from '@/hooks/use-clip-clock';

/**
 * A clip of what is being made, looping behind the tools so the person sees
 * what they picked. It has its own sound unless a song was put on it: then the
 * song is what the story sounds like, as in the viewer. Quiet on the share
 * step and while the app is behind something else.
 */
export function LoopingVideo({
  uri,
  playing,
  muted,
  clock,
}: {
  uri: string;
  playing: boolean;
  muted: boolean;
  /** Told where the clip is, in milliseconds, for what is drawn over it. */
  clock?: SharedValue<number>;
}) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = true;
    p.muted = muted;
  });
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setForeground(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    player.muted = muted;
  }, [muted, player]);

  useEffect(() => {
    if (playing && foreground) player.play();
    else player.pause();
  }, [playing, foreground, player]);

  useClock(player, clock);

  return (
    <VideoView
      player={player}
      // The size is said out loud: in a browser a video left to its edges is
      // drawn as large as its file.
      style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
      contentFit="cover"
      nativeControls={false}
      allowsFullscreen={false}
      allowsPictureInPicture={false}
      // A surface of its own cannot be turned or rounded on Android.
      surfaceType="textureView"
      pointerEvents="none"
    />
  );
}

/** What the player says of its time goes to the clock of what is drawn over it. */
function useClock(player: VideoPlayer, clock?: SharedValue<number>) {
  const tell = useClipClock(clock);
  const wanted = !!clock;
  useEffect(() => {
    if (!wanted) return;
    player.timeUpdateEventInterval = CLIP_TELLS;
    const say = (seconds: number, playing: boolean) => tell({ at: seconds * 1000, end: player.duration * 1000, playing });
    const told = player.addListener('timeUpdate', ({ currentTime }) => say(currentTime, player.playing));
    const turned = player.addListener('playingChange', ({ isPlaying }) => say(player.currentTime, isPlaying));
    return () => {
      told.remove();
      turned.remove();
    };
  }, [player, tell, wanted]);
}
