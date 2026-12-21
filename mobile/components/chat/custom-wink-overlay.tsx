import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Palette, Radii } from '@/constants/theme';
import { customWinkPlayMs, fitInBox, isVideoWink, type CustomWinkMime } from '@/data/custom-wink';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

/** What the overlay needs of a made wink: its file on this phone and its shape. */
export type LocalWink = {
  uri: string;
  mime: CustomWinkMime;
  w: number;
  h: number;
  ms: number;
};

/**
 * A wink someone made, playing over the conversation (#680).
 *
 * It enters the way the built-in winks do (#126): it springs up in the middle
 * on a soft glow, plays once, and fades. A photo gets a little turn; a GIF or
 * a video plays through, never longer than six seconds whatever its file
 * says. It never takes a touch: the thread underneath stays usable.
 *
 * Under reduced motion nothing moves: the first frame fades in and out, and a
 * GIF or a video stays still. A video's sound is on only when `soundOn` says
 * so, which the screen decides from the phone's silent switch.
 *
 * `playKey` restarts it, so the same wink can be played twice in a row.
 */
export function CustomWinkOverlay({
  wink,
  playKey,
  soundOn,
  announce,
  onDone,
}: {
  wink: LocalWink | null;
  playKey: number;
  soundOn: boolean;
  /** Read out to screen readers, e.g. "Ana, Wink". */
  announce?: string;
  onDone: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const progress = useSharedValue(0);
  const { width } = useWindowDimensions();
  const video = !!wink && isVideoWink(wink.mime);
  const player = useVideoPlayer(video && wink ? wink.uri : null, (p) => {
    p.loop = false;
    p.muted = true;
  });

  const duration = wink ? customWinkPlayMs(wink) : 0;

  useEffect(() => {
    if (!wink) return;
    progress.value = 0;
    progress.value = withTiming(1, { duration, easing: Easing.linear }, (finished) => {
      if (finished) runOnJS(onDone)();
    });
    if (announce) AccessibilityInfo.announceForAccessibility(announce);
  }, [wink, playKey, duration, announce, onDone, progress]);

  useEffect(() => {
    if (!video || !wink) return;
    try {
      player.muted = !soundOn;
      player.currentTime = 0;
      if (!reduceMotion) player.play();
    } catch {
      /* a player that cannot start leaves the first frame on screen */
    }
    return () => {
      try {
        player.pause();
      } catch {
        /* released */
      }
    };
  }, [video, wink, playKey, soundOn, reduceMotion, player]);

  const centre = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = interpolate(p, [0, 0.08, 0.88, 1], [0, 1, 1, 0], 'clamp');
    if (reduceMotion) return { opacity };
    const scale = interpolate(p, [0, 0.1, 0.18, 0.88, 1], [0.4, 1.08, 1, 1, 0.9], 'clamp');
    return { opacity, transform: [{ scale }] };
  });

  const glow = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.1, 0.8, 1], [0, 0.28, 0.18, 0], 'clamp'),
    transform: [{ scale: reduceMotion ? 1 : interpolate(progress.value, [0, 0.2, 1], [0.5, 1, 1.2], 'clamp') }],
  }));

  if (!wink) return null;
  const box = Math.min(width * 0.72, 320);
  const size = fitInBox(wink.w, wink.h, box);

  return (
    <View pointerEvents="none" style={styles.layer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.glow, { width: box * 1.15, height: box * 1.15, borderRadius: box }, glow]} />
      <Animated.View style={[styles.frame, size, centre]}>
        {video ? (
          <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} />
        ) : (
          <Image
            key={playKey}
            source={{ uri: wink.uri }}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            autoplay={!reduceMotion}
          />
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 50,
    elevation: 50,
  },
  glow: {
    position: 'absolute',
    backgroundColor: Palette.accent.purple,
  },
  frame: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
});
