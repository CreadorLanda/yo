import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Springs, Times } from '@/constants/motion';

/** How big and how solid the menu is at `p`, from closed (0) to open (1). */
export function unfoldAt(p: number): { opacity: number; scale: number } {
  'worklet';
  return { opacity: interpolate(p, [0, 0.5], [0, 1], 'clamp'), scale: 0.3 + 0.7 * p };
}

/** The corner of the menu, or of the bar above, that touches the bubble. */
export function cornerOf({ mine, above }: { mine: boolean; above: boolean }) {
  return `${mine ? 'right' : 'left'} ${above ? 'bottom' : 'top'}` as const;
}

/**
 * Opens on its own and closes by going back the way it came. `onClosed` runs
 * when nothing is left on the screen.
 */
export function useMenuMotion(onClosed: () => void) {
  const p = useSharedValue(0);
  const leaving = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    p.value = withSpring(1, Springs.settle);
    return () => {
      if (leaving.current) clearTimeout(leaving.current);
    };
  }, [p]);
  /** For what opens a window or the keyboard: neither comes while the menu's own window is up. */
  const closeThen = useCallback(
    (then?: () => void) => {
      if (leaving.current) return;
      p.value = withTiming(0, { duration: Times.leave, easing: Easing.in(Easing.cubic) });
      leaving.current = setTimeout(() => {
        onClosed();
        then?.();
      }, Times.leave + 20);
    },
    [onClosed, p],
  );
  const close = useCallback(() => closeThen(), [closeThen]);
  return { p, close, closeThen };
}

export function Unfold({
  p,
  from,
  style,
  children,
}: {
  p: SharedValue<number>;
  from: ReturnType<typeof cornerOf>;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const unfolding = useAnimatedStyle(() => {
    const { opacity, scale } = unfoldAt(p.value);
    return { opacity, transform: [{ scale }] };
  });
  return <Animated.View style={[style, { transformOrigin: from }, unfolding]}>{children}</Animated.View>;
}

/** One of a row that comes up in turn, each a moment after the one before. */
export function OneByOne({
  at,
  when = true,
  style,
  children,
}: {
  at: number;
  /** For something that is kept and shown again: each time this turns true they come in anew. */
  when?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const up = useSharedValue(0);
  useEffect(() => {
    if (!when) return;
    up.value = 0;
    up.value = withDelay(40 + at * Times.step, withSpring(1, Springs.pop));
  }, [at, when, up]);
  const rising = useAnimatedStyle(() => ({
    opacity: interpolate(up.value, [0, 0.5], [0, 1], 'clamp'),
    transform: [{ translateY: (1 - up.value) * 14 }, { scale: 0.4 + 0.6 * up.value }],
  }));
  return <Animated.View style={[style, rising]}>{children}</Animated.View>;
}
