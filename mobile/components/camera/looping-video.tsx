import { useVideoPlayer, VideoView, type VideoPlayer } from 'expo-video';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet } from 'react-native';
import { cancelAnimation, Easing, ReduceMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';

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

/** How often the player says where it is, in seconds. */
const TELLS = 0.2;
/** Further off than this, the clip has started over or been moved. */
const JUMP_MS = 150;

/**
 * The player's time, frame by frame. It is told a few times a second and runs
 * on its own in between, each time towards where the clip will be at its end,
 * so a small difference is made up without a step.
 */
function useClock(player: VideoPlayer, clock?: SharedValue<number>) {
  // Hooks cannot be left out, so without a clock this one ticks for nobody.
  const idle = useSharedValue(0);
  const time = clock ?? idle;
  const wanted = !!clock;
  useEffect(() => {
    if (!wanted) return;
    player.timeUpdateEventInterval = TELLS;
    const run = (seconds: number) => {
      const now = seconds * 1000;
      const end = player.duration * 1000;
      if (Math.abs(time.value - now) > JUMP_MS) time.value = now;
      if (!player.playing || !(end > now)) return;
      time.value = withTiming(end, { duration: end - now, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    };
    const told = player.addListener('timeUpdate', ({ currentTime }) => run(currentTime));
    const turned = player.addListener('playingChange', ({ isPlaying }) => {
      if (isPlaying) run(player.currentTime);
      else cancelAnimation(time);
    });
    return () => {
      told.remove();
      turned.remove();
      cancelAnimation(time);
    };
  }, [player, time, wanted]);
}
