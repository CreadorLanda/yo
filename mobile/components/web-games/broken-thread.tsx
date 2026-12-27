import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { Thread } from '@/components/web-games/thread';
import type { Line } from '@/data/web-games/model';
import { useReduceMotion } from '@/hooks/use-reduce-motion';

/** The thread of a game that did not open, or stopped: it gives in the middle, and one half falls. */
export function BrokenThread({ line, w, h }: { line: Line; w: number; h: number }) {
  const still = useReduceMotion();
  const [held, loose] = useMemo(() => {
    const middle = Math.max(2, Math.round(line.length * 0.54));
    return [line.slice(0, middle), line.slice(Math.min(line.length - 2, middle))];
  }, [line]);
  const gave = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) gave.value = withDelay(120, withSpring(1, { damping: 7, stiffness: 70, mass: 0.9 }));
  }, [still, gave]);
  // Each half swings from the end that is still held by something.
  const [hx, hy] = held[0];
  const [lx, ly] = loose[loose.length - 1];
  const near = useAnimatedStyle(() => ({ transform: [{ rotate: `${-5 * gave.value}deg` }] }));
  const far = useAnimatedStyle(() => ({ opacity: 1 - 0.35 * gave.value, transform: [{ translateY: h * 0.018 * gave.value }, { rotate: `${9 * gave.value}deg` }] }));
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [(hx / 1000) * w, (hy / 1000) * h, 0] }, near]}>
        <Thread line={held} w={w} h={h} knot={false} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [(lx / 1000) * w, (ly / 1000) * h, 0] }, far]}>
        <Thread line={loose} w={w} h={h} />
      </Animated.View>
    </>
  );
}
