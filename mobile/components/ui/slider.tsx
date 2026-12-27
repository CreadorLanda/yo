import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Springs } from '@/constants/motion';
import { Sizes } from '@/constants/theme';
import { useStableCallback } from '@/hooks/use-stable-callback';

const THUMB = 22;
const TRACK = 4;
/** This close to where it began, it stays there: nobody finds the middle again by hand. */
const HOME = 0.02;

/**
 * A line that a finger moves along. The thumb is on the screen's own thread, so
 * it never lags behind; `onChange` hears of it as fast as JavaScript can take it.
 *
 * `home`: where it begins. What was added or taken is coloured from there, and two
 * quick touches go back to it.
 */
export function Slider({
  value,
  min,
  max,
  home = min,
  label,
  said,
  tint,
  track,
  thumb = '#FFFFFF',
  onChange,
  onEnd,
  style,
}: {
  value: number;
  min: number;
  max: number;
  home?: number;
  label: string;
  /** What a screen reader says of where it is. */
  said?: string;
  tint: string;
  track: string;
  thumb?: string;
  onChange: (value: number) => void;
  onEnd?: (value: number) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const span = Math.max(1e-6, max - min);
  const share = (v: number) => Math.min(1, Math.max(0, (v - min) / span));
  const at = useSharedValue(share(value));
  const width = useSharedValue(0);
  const held = useSharedValue(false);
  const from = useSharedValue(0);
  const size = useSharedValue(1);
  const start = share(home);

  // Put somewhere by something else, and not by the finger that is on it.
  const now = share(value);
  useEffect(() => {
    if (!held.value) at.value = now;
  }, [now, at, held]);

  const change = useStableCallback((v: number) => onChange(min + v * span));
  const end = useStableCallback((v: number) => onEnd?.(min + v * span));
  const tick = () => void Haptics.selectionAsync().catch(() => {});

  useAnimatedReaction(
    () => at.value,
    (v, was) => {
      if (was === null || v === was || !held.value) return;
      runOnJS(change)(v);
      if (v === start && was !== start) runOnJS(tick)();
    },
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-4, 4])
    .failOffsetY([-14, 14])
    .hitSlop({ top: 6, bottom: 6 })
    .onStart((e) => {
      held.value = true;
      from.value = at.value - e.translationX / Math.max(1, width.value - THUMB);
      size.value = withSpring(1.25, Springs.pop);
    })
    .onUpdate((e) => {
      const v = Math.min(1, Math.max(0, from.value + e.translationX / Math.max(1, width.value - THUMB)));
      at.value = Math.abs(v - start) < HOME ? start : v;
    })
    .onEnd(() => runOnJS(end)(at.value))
    .onFinalize(() => {
      held.value = false;
      size.value = withSpring(1, Springs.pop);
    });
  const back = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd(() => {
      at.value = start;
      runOnJS(change)(start);
      runOnJS(end)(start);
      runOnJS(tick)();
    });

  const place = useAnimatedStyle(() => ({ transform: [{ translateX: at.value * Math.max(0, width.value - THUMB) }, { scale: size.value }] }));
  const filled = useAnimatedStyle(() => {
    const room = Math.max(0, width.value - THUMB);
    const [low, high] = [Math.min(at.value, start), Math.max(at.value, start)];
    return { left: THUMB / 2 + low * room, width: (high - low) * room };
  });

  const nudge = (by: number) => {
    const v = Math.min(max, Math.max(min, value + (by * span) / 20));
    onChange(v);
    onEnd?.(v);
  };

  return (
    <GestureDetector gesture={Gesture.Race(pan, back)}>
      <View
        style={[styles.room, style]}
        onLayout={(e) => {
          width.value = e.nativeEvent.layout.width;
        }}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={said ? { text: said } : { min: 0, max: 100, now: Math.round(share(value) * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      >
        <View style={[styles.track, { backgroundColor: track }]} />
        <Animated.View style={[styles.track, styles.filled, { backgroundColor: tint }, filled]} />
        <Animated.View style={[styles.thumb, { backgroundColor: thumb }, place]} />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  room: { height: Sizes.hitTarget, justifyContent: 'center' },
  track: { position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: TRACK, borderRadius: TRACK / 2 },
  filled: { right: undefined },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 3,
  },
});
