import { useEffect, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { clamp, FadeIn, FadeOut, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Springs } from '@/constants/motion';
import { Spacing } from '@/constants/theme';

const EDGE = Spacing.md;
/** How far a throw carries it, in seconds of its speed. */
const CARRIES = 0.12;

/**
 * Something small that lies over any page and goes where the finger puts it, so
 * that it is never on top of what somebody wants to reach. `start` is where its
 * middle is at first, in parts of the screen.
 */
export function Movable({ start, children, label }: { start: { x: number; y: number }; children: ReactNode; label?: string }) {
  const { width: W, height: H } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const size = useSharedValue({ w: 0, h: 0 });
  const at = useSharedValue({ x: start.x, y: start.y });
  const x = useSharedValue(start.x * W);
  const y = useSharedValue(start.y * H);
  const from = useSharedValue({ x: 0, y: 0 });
  const [top, bottom] = [insets.top + EDGE, H - insets.bottom - EDGE];

  const holdX = (v: number) => {
    'worklet';
    const half = size.value.w / 2;
    return clamp(v, EDGE + half, Math.max(EDGE + half, W - EDGE - half));
  };
  const holdY = (v: number) => {
    'worklet';
    const half = size.value.h / 2;
    return clamp(v, top + half, Math.max(top + half, bottom - half));
  };
  // The phone was turned, or it changed its size: it keeps its place on the page, and all of itself on the glass.
  useEffect(() => {
    x.value = holdX(at.value.x * W);
    y.value = holdY(at.value.y * H);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when there is another screen to be held in
  }, [W, H, top, bottom]);

  const pan = Gesture.Pan()
    .minDistance(6)
    .onStart(() => {
      from.value = { x: x.value, y: y.value };
    })
    .onUpdate((e) => {
      x.value = holdX(from.value.x + e.translationX);
      y.value = holdY(from.value.y + e.translationY);
    })
    .onEnd((e) => {
      const to = { x: holdX(x.value + e.velocityX * CARRIES), y: holdY(y.value + e.velocityY * CARRIES) };
      at.value = { x: to.x / W, y: to.y / H };
      x.value = withSpring(to.x, Springs.settle);
      y.value = withSpring(to.y, Springs.settle);
    });
  const lies = useAnimatedStyle(() => ({ transform: [{ translateX: x.value - size.value.w / 2 }, { translateY: y.value - size.value.h / 2 }] }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[styles.lies, lies]}
        accessibilityLabel={label}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          const was = size.value.w;
          const [left, right] = [x.value - was / 2 <= EDGE + 1, x.value + was / 2 >= W - EDGE - 1];
          size.value = { w: width, h: height };
          // Against an edge it stays against it, however wide it gets.
          x.value = was && left ? EDGE + width / 2 : was && right ? W - EDGE - width / 2 : holdX(x.value);
          y.value = holdY(y.value);
        }}
      >
        <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)}>{children}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({ lies: { position: 'absolute', left: 0, top: 0 } });
