import { useEffect, useMemo } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Text } from '@/components/ui/text';
import { Palette } from '@/constants/theme';
import { WINK_DURATION_MS, winkById, type WinkId } from '@/data/msn-fun';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { t } from '@/i18n';

const PARTICLES = 10;

/**
 * A wink playing over the conversation (#126).
 *
 * The wink's emoji springs up in the middle on a soft glow of its accent and
 * throws a ring of smaller ones outwards, then everything settles and fades —
 * about two seconds, on the UI thread. It never takes a touch: the thread
 * underneath stays usable while it plays.
 *
 * Under reduced motion it is the emoji fading in and out, nothing flying.
 *
 * `playKey` restarts it, so the same wink can be played twice in a row.
 */
export function WinkOverlay({
  wink,
  playKey,
  announce,
  onDone,
}: {
  wink: WinkId | null;
  playKey: number;
  /** Read out to screen readers, e.g. "Ana sent you a wink". */
  announce?: string;
  onDone: () => void;
}) {
  const reduceMotion = useReduceMotion();
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!wink) return;
    progress.value = 0;
    progress.value = withTiming(
      1,
      { duration: WINK_DURATION_MS, easing: Easing.linear },
      (finished) => {
        if (finished) runOnJS(onDone)();
      },
    );
    if (announce) AccessibilityInfo.announceForAccessibility(`${announce}: ${t(`chat.wink_${wink}`)}`);
  }, [wink, playKey, announce, onDone, progress]);

  const centre = useAnimatedStyle(() => {
    const p = progress.value;
    const opacity = interpolate(p, [0, 0.08, 0.8, 1], [0, 1, 1, 0], 'clamp');
    if (reduceMotion) return { opacity };
    const scale = interpolate(p, [0, 0.12, 0.2, 0.8, 1], [0.3, 1.18, 1, 1, 0.85], 'clamp');
    const rotate = interpolate(p, [0.2, 0.3, 0.4, 0.5], [0, -8, 6, 0], 'clamp');
    return { opacity, transform: [{ scale }, { rotate: `${rotate}deg` }] };
  });

  const glow = useAnimatedStyle(() => {
    const p = progress.value;
    return {
      opacity: interpolate(p, [0, 0.12, 0.75, 1], [0, 0.3, 0.2, 0], 'clamp'),
      transform: [{ scale: reduceMotion ? 1 : interpolate(p, [0, 0.2, 1], [0.4, 1, 1.25], 'clamp') }],
    };
  });

  if (!wink) return null;
  const spec = winkById(wink);
  const accent = Palette.accent[spec.accent];

  return (
    <View pointerEvents="none" style={styles.layer} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[styles.glow, { backgroundColor: accent }, glow]} />
      {reduceMotion
        ? null
        : Array.from({ length: PARTICLES }, (_, i) => (
            <Particle key={`${playKey}-${i}`} index={i} emoji={spec.particle} progress={progress} />
          ))}
      <Animated.View style={centre}>
        <Text style={styles.emoji}>{spec.emoji}</Text>
      </Animated.View>
    </View>
  );
}

function Particle({ index, emoji, progress }: { index: number; emoji: string; progress: SharedValue<number> }) {
  // Spread round the circle, each a little off the even spacing so the ring
  // does not look stamped out.
  const { angle, reach, size, delay } = useMemo(() => {
    const jitter = ((index * 37) % 11) / 11 - 0.5;
    return {
      angle: (index / PARTICLES) * Math.PI * 2 + jitter * 0.5,
      reach: 120 + ((index * 53) % 70),
      size: 22 + ((index * 29) % 14),
      delay: 0.1 + ((index * 17) % 7) * 0.012,
    };
  }, [index]);

  const style = useAnimatedStyle(() => {
    const p = progress.value;
    const t0 = interpolate(p, [delay, 0.75], [0, 1], 'clamp');
    const eased = 1 - (1 - t0) * (1 - t0);
    const x = Math.cos(angle) * reach * eased;
    // They drift up as they go, like something released rather than thrown.
    const y = Math.sin(angle) * reach * eased - 40 * t0;
    return {
      opacity: interpolate(p, [delay, delay + 0.05, 0.6, 0.8], [0, 1, 1, 0], 'clamp'),
      transform: [{ translateX: x }, { translateY: y }, { scale: interpolate(t0, [0, 0.3, 1], [0.4, 1, 0.8]) }],
    };
  });

  return (
    <Animated.View style={[styles.particle, style]}>
      <Text style={{ fontSize: size, lineHeight: size * 1.25 }}>{emoji}</Text>
    </Animated.View>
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
    width: 220,
    height: 220,
    borderRadius: 110,
  },
  emoji: {
    fontSize: 112,
    lineHeight: 136,
    textAlign: 'center',
  },
  particle: {
    position: 'absolute',
  },
});
